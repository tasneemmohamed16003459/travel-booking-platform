import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import Stripe from 'stripe';
import {
  BookingLifecycleStatus,
  bookingTransitionFilter,
} from '../../common/booking/booking-lifecycle';
import { UserRole } from '../users/schemas/user.schema';
import {
  Notification,
  NotificationDocument,
  NotificationType,
} from '../notifications/schemas/notification.schema';
import {
  BookingPaymentProvider,
  BookingProviderRegistry,
  PayableBooking,
} from './booking-provider.registry';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RetryPaymentDto } from './dto/retry-payment.dto';
import { BookingType, fromMinorUnits, platformCurrency, toMinorUnits } from './payments.constants';
import {
  OPEN_PAYMENT_STATUSES,
  Payment,
  PaymentDocument,
  PaymentStatus,
} from './schemas/payment.schema';
import { Refund, RefundDocument, RefundStatus } from './schemas/refund.schema';
import { StripeService } from './stripe.service';

// The user as set on req.user by the JWT strategy
interface AuthUser {
  userId: string;
  role?: string;
}

export interface PaymentAttemptResult {
  payment: unknown;
  stripeStatus: string;
  clientSecret: string | null;
}

function isDuplicateKeyError(error: unknown): boolean {
  const err = error as { code?: number; writeErrors?: { code?: number }[] } | null;
  return err?.code === 11000 || Boolean(err?.writeErrors?.some((item) => item.code === 11000));
}

function refundStatusFrom(stripeStatus: string | null | undefined): RefundStatus {
  if (stripeStatus === 'succeeded') return RefundStatus.REFUNDED;
  if (stripeStatus === 'failed' || stripeStatus === 'canceled') return RefundStatus.FAILED;
  return RefundStatus.PENDING;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectModel(Payment.name) private paymentModel: Model<PaymentDocument>,
    @InjectModel(Refund.name) private refundModel: Model<RefundDocument>,
    private readonly stripeService: StripeService,
    private readonly registry: BookingProviderRegistry,
    @InjectModel(Notification.name) private notificationModel: Model<NotificationDocument>,
  ) {}

  // PAY-01: starts or continues the payment of a booking that is awaiting payment
  async pay(dto: CreatePaymentDto, userId: string): Promise<PaymentAttemptResult> {
    const provider = this.registry.get(dto.bookingType);
    const booking = await this.getOwnedPayableBooking(provider, dto.bookingId, userId);
    this.assertReadyForPayment(booking);

    // Reuse a pending, failed or verified payment whose booking callback needs recovery.
    const open = await this.paymentModel.findOne({
      bookingType: dto.bookingType,
      bookingId: new Types.ObjectId(dto.bookingId),
      status: { $in: [...OPEN_PAYMENT_STATUSES, PaymentStatus.SUCCEEDED] },
    });
    const payment = open ?? (await this.createPayment(dto.bookingType, booking));

    return this.attempt(payment, dto.paymentMethodId);
  }

  // PAY-01
  async retry(
    paymentId: Types.ObjectId,
    dto: RetryPaymentDto,
    userId: string,
  ): Promise<PaymentAttemptResult> {
    const payment = await this.paymentModel.findById(paymentId);
    if (!payment || !payment.userId.equals(userId)) throw new NotFoundException('Payment not found');
    if (!OPEN_PAYMENT_STATUSES.includes(payment.status)) {
      throw new ConflictException(`This payment is ${payment.status} and cannot be retried`);
    }

    const provider = this.registry.get(payment.bookingType);
    const booking = await this.getOwnedPayableBooking(provider, payment.bookingId.toString(), userId);
    this.assertReadyForPayment(booking);

    return this.attempt(payment, dto.paymentMethodId);
  }

  // PAY-01: Stripe calls this. The signature check proves the event really came from Stripe.
  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody) {
      throw new BadRequestException('Raw request body is missing. Enable rawBody in main.ts.');
    }
    if (!signature) throw new BadRequestException('Missing Stripe-Signature header');

    let event: Stripe.Event;
    try {
      event = this.stripeService.constructWebhookEvent(rawBody, signature);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Invalid Stripe webhook signature');
    }

    const type = event.type as string;
    const object = event.data.object as { id: string; object: string };

    if (object.object === 'payment_intent') {
      const payment = await this.paymentModel.findOne({ stripePaymentIntentId: object.id });
      if (payment) {
        // Fetch the latest state instead of trusting the order events arrive in
        const intent = await this.stripeCall(() =>
          this.stripeService.stripe.paymentIntents.retrieve(object.id),
        );
        await this.syncFromIntent(payment._id as Types.ObjectId, intent);
      }
    } else if (object.object === 'refund') {
      const refund = object as unknown as Stripe.Refund;
      await this.refundModel.updateOne(
        { stripeRefundId: refund.id },
        { status: refundStatusFrom(refund.status), failureReason: refund.failure_reason ?? undefined },
      );
    } else {
      this.logger.debug(`Ignored Stripe event ${type}`);
    }

    return { received: true };
  }

  // PAY-01: users can only see their own payments; admins can see all of them
  async findPayment(paymentId: Types.ObjectId, user: AuthUser) {
    const payment = await this.paymentModel.findById(paymentId);
    if (!payment || !this.canView(payment.userId, user)) throw new NotFoundException('Payment not found');

    // Without a webhook running locally, check Stripe directly so the status is never stale
    if (payment.status === PaymentStatus.PENDING) {
      try {
        const intent = await this.stripeService.stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
        await this.syncFromIntent(payment._id as Types.ObjectId, intent);
      } catch (error) {
        this.logger.warn(`Could not refresh payment ${payment.id}: ${(error as Error).message}`);
      }
    }

    const [fresh, refund] = await Promise.all([
      this.paymentModel.findById(paymentId).lean().exec(),
      this.refundModel.findOne({ paymentId }).lean().exec(),
    ]);
    return { ...fresh, refund };
  }

  // PAY-03
  async findRefund(refundId: Types.ObjectId, user: AuthUser) {
    const refund = await this.refundModel.findById(refundId);
    if (!refund || !this.canView(refund.userId, user)) throw new NotFoundException('Refund not found');

    if (refund.status === RefundStatus.PENDING && refund.stripeRefundId) {
      try {
        const stripeRefund = await this.stripeService.stripe.refunds.retrieve(refund.stripeRefundId);
        refund.status = refundStatusFrom(stripeRefund.status);
        refund.failureReason = stripeRefund.failure_reason ?? undefined;
        await refund.save();
      } catch (error) {
        this.logger.warn(`Could not refresh refund ${refund.id}: ${(error as Error).message}`);
      }
    }

    return refund.toObject();
  }

  // Used by booking modules to show payment and refund status on a booking
  async findForBooking(bookingType: BookingType, bookingId: string) {
    const filter = { bookingType, bookingId: new Types.ObjectId(bookingId) };
    const [payments, refund] = await Promise.all([
      this.paymentModel.find(filter).sort({ createdAt: -1 }).lean().exec(),
      this.refundModel.findOne(filter).lean().exec(),
    ]);
    return { payments, refund };
  }

  // PAY-03: refunds the given share of a booking's successful payment.
  // Returns null when the booking was never paid.
  async refundBooking(bookingType: BookingType, bookingId: string, percentage: number, reason: string) {
    const payment = await this.paymentModel.findOne({
      bookingType,
      bookingId: new Types.ObjectId(bookingId),
      status: PaymentStatus.SUCCEEDED,
    });
    if (!payment) return null;
    return this.refundPayment(payment, percentage, reason);
  }

  // Called when a hold expires or is cancelled before it was paid. Stops any charge in progress.
  async cancelOpenPayments(bookingType: BookingType, bookingId: string) {
    let allSettled = true;
    const open = await this.paymentModel.find({
      bookingType,
      bookingId: new Types.ObjectId(bookingId),
      status: { $in: OPEN_PAYMENT_STATUSES },
    });

    for (const payment of open) {
      const paymentId = payment._id as Types.ObjectId;
      try {
        const intent = await this.stripeService.stripe.paymentIntents.cancel(payment.stripePaymentIntentId);
        await this.syncFromIntent(paymentId, intent);
      } catch {
        // Stripe refuses to cancel an intent that has just succeeded. Sync it, so the money is refunded.
        try {
          const intent = await this.stripeService.stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
          await this.syncFromIntent(paymentId, intent);
        } catch (error) {
          allSettled = false;
          this.logger.error(`Could not cancel payment ${payment.id}: ${(error as Error).message}`);
        }
      }
    }
    return allSettled;
  }

  private async getOwnedPayableBooking(provider: BookingPaymentProvider, bookingId: string, userId: string) {
    const booking = await provider.getPayableBooking(bookingId);
    if (!booking || booking.userId !== userId) throw new NotFoundException('Booking not found');
    return booking;
  }

  private assertReadyForPayment(booking: PayableBooking) {
    if (!booking.awaitingPayment) throw new ConflictException('This booking is not awaiting payment');
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
      throw new ConflictException('The hold on this booking has expired. Please make a new booking.');
    }
    // PAY-02: policies must be accepted before any payment is processed
    if (!booking.policiesAcceptedAt) {
      throw new BadRequestException(
        'Accept the booking policies first: POST /api/bookings/:type/:id/accept-policies (PAY-02)',
      );
    }
    // PAY-04: only the platform currency can be charged
    if (booking.currency.toUpperCase() !== platformCurrency()) {
      throw new BadRequestException(
        `This booking is priced in ${booking.currency}, but payments are only taken in ${platformCurrency()} (PAY-04)`,
      );
    }
    if (toMinorUnits(booking.amount) < 1) throw new BadRequestException('Nothing to pay for this booking');
  }

  private async createPayment(bookingType: BookingType, booking: PayableBooking): Promise<PaymentDocument> {
    const _id = new Types.ObjectId();
    const currency = platformCurrency();
    const amountMinor = toMinorUnits(booking.amount, currency);

    const intent = await this.stripeCall(() =>
      this.stripeService.stripe.paymentIntents.create(
        {
          amount: amountMinor,
          currency: currency.toLowerCase(),
          // Card payments without redirects, so test cards can be confirmed straight from Swagger
          automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
          description: `${bookingType} booking ${booking.reference}`,
          metadata: {
            paymentId: _id.toString(),
            bookingType,
            bookingId: booking.bookingId,
            userId: booking.userId,
          },
        },
        { idempotencyKey: `payment-${_id.toString()}` },
      ),
    );

    try {
      return await this.paymentModel.create({
        _id,
        bookingType,
        bookingId: new Types.ObjectId(booking.bookingId),
        bookingReference: booking.reference,
        userId: new Types.ObjectId(booking.userId),
        currency,
        amount: fromMinorUnits(amountMinor, currency),
        amountMinor,
        stripePaymentIntentId: intent.id,
      });
    } catch (error) {
      await this.stripeService.stripe.paymentIntents.cancel(intent.id).catch(() => undefined);
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('A payment for this booking is already in progress');
      }
      throw error;
    }
  }

  private async attempt(
    payment: PaymentDocument,
    paymentMethodId?: string,
  ): Promise<PaymentAttemptResult> {
    const paymentId = payment._id as Types.ObjectId;
    const stripe = this.stripeService.stripe;
    let intent = await this.stripeCall(() => stripe.paymentIntents.retrieve(payment.stripePaymentIntentId));

    const canConfirm = ['requires_payment_method', 'requires_confirmation'].includes(intent.status);
    if (paymentMethodId && canConfirm) {
      await this.paymentModel.updateOne(
        { _id: paymentId },
        { $inc: { attempts: 1 }, $set: { status: PaymentStatus.PENDING }, $unset: { failureReason: 1 } },
      );
      try {
        intent = await stripe.paymentIntents.confirm(intent.id, { payment_method: paymentMethodId });
      } catch (error) {
        // A declined card is a normal outcome: the intent records why, and the sync below marks it Failed
        if (!(error instanceof Stripe.errors.StripeCardError)) throw this.toHttpError(error);
        intent = await this.stripeCall(() => stripe.paymentIntents.retrieve(intent.id));
      }
    }

    const updated = await this.syncFromIntent(paymentId, intent);
    const needsFrontend = ['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(
      intent.status,
    );

    return {
      payment: updated,
      stripeStatus: intent.status,
      // Only for the frontend's Stripe.js. It is not stored anywhere.
      clientSecret: needsFrontend ? intent.client_secret : null,
    };
  }

  // Updates the payment from the PaymentIntent. This is the only place a booking gets confirmed.
  private async syncFromIntent(paymentId: Types.ObjectId, intent: Stripe.PaymentIntent) {
    const payment = await this.paymentModel.findById(paymentId);
    if (!payment) return null;

    // Section 6.4 and PAY-04: never accept an intent that does not match what was asked for
    if (intent.amount !== payment.amountMinor || intent.currency.toUpperCase() !== payment.currency) {
      this.logger.error(`PaymentIntent ${intent.id} does not match payment ${payment.id}`);
      return this.setStatusIfOpen(paymentId, PaymentStatus.FAILED, 'Amount or currency mismatch');
    }

    switch (intent.status) {
      case 'succeeded':
        return this.markSucceeded(paymentId);
      case 'canceled':
        return this.setStatusIfOpen(paymentId, PaymentStatus.CANCELLED, intent.cancellation_reason ?? 'Cancelled');
      case 'requires_payment_method':
        return intent.last_payment_error
          ? this.setStatusIfOpen(
              paymentId,
              PaymentStatus.FAILED,
              intent.last_payment_error.message ?? 'The payment was declined',
            )
          : payment.toObject();
      default:
        // processing, requires_action, requires_confirmation: still Pending
        return payment.toObject();
    }
  }

  private async setStatusIfOpen(paymentId: Types.ObjectId, status: PaymentStatus, failureReason: string) {
    const updated = await this.paymentModel
      .findOneAndUpdate(
        { _id: paymentId, status: { $in: OPEN_PAYMENT_STATUSES } },
        { status, failureReason },
        { new: true },
      )
      .lean()
      .exec();
    return updated ?? this.paymentModel.findById(paymentId).lean().exec();
  }

  private async markSucceeded(paymentId: Types.ObjectId) {
    // Recording Stripe success and confirming inventory are separate durable steps.
    // If a callback is interrupted, another webhook retries the idempotent booking callback.
    let claimed = await this.paymentModel.findOneAndUpdate(
      { _id: paymentId, status: { $in: [...OPEN_PAYMENT_STATUSES, PaymentStatus.CANCELLED] } },
      { $set: { status: PaymentStatus.SUCCEEDED, paidAt: new Date() }, $unset: { failureReason: 1 } },
      { new: true },
    );
    if (!claimed) {
      claimed = await this.paymentModel.findOne({
        _id: paymentId, status: PaymentStatus.SUCCEEDED, bookingProcessedAt: null,
      });
    }
    if (!claimed) return this.paymentModel.findById(paymentId).lean().exec();

    // Webhooks and direct Stripe verification share this GEN-11 transition.
    // The provider applies the source-state filter atomically with booking/inventory changes.
    const confirmationFilter = bookingTransitionFilter(
      BookingLifecycleStatus.PENDING_PAYMENT,
      BookingLifecycleStatus.CONFIRMED,
    );
    const confirmed = await this.registry
      .get(claimed.bookingType)
      .confirmPaidBooking(
        claimed.bookingId.toString(),
        paymentId.toString(),
        confirmationFilter,
      );

    if (!confirmed) {
      // Section 6.4: a booking that was not confirmed must not keep the guest's money
      this.logger.warn(`Booking ${claimed.bookingReference} could not be confirmed, refunding in full`);
      await this.refundPayment(claimed, 100, 'The booking hold expired or was cancelled before payment completed');
    } else {
      const booking = await this.registry.get(claimed.bookingType).getPayableBooking(claimed.bookingId.toString());
      const processed = await this.paymentModel.updateOne(
        { _id: paymentId, bookingProcessedAt: null },
        { $set: { bookingProcessedAt: new Date() } },
      );
      if (processed.modifiedCount === 1) {
        await this.createNotification(
          claimed.userId,
          NotificationType.BOOKING_CONFIRMATION,
          booking?.confirmationMessage ?? `Booking ${claimed.bookingReference} is confirmed.`,
        );
      }
    }
    if (!confirmed) {
      await this.paymentModel.updateOne({ _id: paymentId }, { $set: { bookingProcessedAt: new Date() } });
    }

    return this.paymentModel.findById(paymentId).lean().exec();
  }

  private async refundPayment(payment: PaymentDocument, percentage: number, reason: string) {
    let amountMinor = Math.floor((payment.amountMinor * percentage) / 100);

    let refund: RefundDocument;
    try {
      refund = await this.refundModel.create({
        paymentId: payment._id,
        bookingType: payment.bookingType,
        bookingId: payment.bookingId,
        bookingReference: payment.bookingReference,
        userId: payment.userId,
        currency: payment.currency,
        amount: fromMinorUnits(amountMinor, payment.currency),
        amountMinor,
        percentage,
        reason,
        // A 0% refund is recorded so the guest can see why nothing was returned
        status: amountMinor === 0 ? RefundStatus.REFUNDED : RefundStatus.PENDING,
      });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const existing = await this.refundModel.findOne({ bookingType: payment.bookingType, bookingId: payment.bookingId });
      if (!existing) throw error;
      if (existing.status !== RefundStatus.PENDING || existing.stripeRefundId) return existing.toObject();
      // Resume after an interruption using the SAME Stripe idempotency key and amount.
      refund = existing;
      amountMinor = existing.amountMinor;
    }

    if (amountMinor === 0) {
      await this.notifyRefund(refund);
      return refund.toObject();
    }

    try {
      const stripeRefund = await this.stripeService.stripe.refunds.create(
        {
          payment_intent: payment.stripePaymentIntentId,
          amount: amountMinor,
          reason: 'requested_by_customer',
          metadata: {
            refundId: refund._id.toString(),
            bookingType: payment.bookingType,
            bookingId: payment.bookingId.toString(),
          },
        },
        { idempotencyKey: `refund-${refund._id.toString()}` },
      );
      refund.stripeRefundId = stripeRefund.id;
      refund.status = refundStatusFrom(stripeRefund.status);
    } catch (error) {
      this.logger.error(`Stripe refund failed for ${payment.bookingReference}: ${(error as Error).message}`);
      refund.status = RefundStatus.FAILED;
      refund.failureReason = (error as Error).message;
    }
    await refund.save();
    await this.notifyRefund(refund);

    if (refund.status !== RefundStatus.FAILED) {
      await this.paymentModel.updateOne(
        { _id: payment._id },
        {
          refundedAmountMinor: amountMinor,
          status: amountMinor >= payment.amountMinor ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED,
        },
      );
    }

    return refund.toObject();
  }

  private notifyRefund(refund: RefundDocument) {
    return this.createNotification(
      refund.userId,
      NotificationType.REFUND,
      `Refund for booking ${refund.bookingReference}: ${refund.status}, ${refund.amount} ${refund.currency}.`,
    );
  }

  private async createNotification(
    recipient: Types.ObjectId,
    type: NotificationType,
    message: string,
  ) {
    try {
      await this.notificationModel.create({ recipient, type, message });
    } catch (error) {
      this.logger.warn(`Could not create ${type} notification: ${(error as Error).message}`);
    }
  }

  private canView(ownerId: Types.ObjectId, user: AuthUser) {
    return ownerId.equals(user.userId) || user.role === UserRole.ADMIN;
  }

  private async stripeCall<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  // Stripe errors would otherwise reach the client as a 500
  private toHttpError(error: unknown): Error {
    if (error instanceof HttpException) return error;
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      return new BadRequestException(`Stripe: ${error.message}`);
    }
    if (error instanceof Stripe.errors.StripeError) {
      return new BadGatewayException(`Stripe: ${error.message}`);
    }
    return error as Error;
  }
}
