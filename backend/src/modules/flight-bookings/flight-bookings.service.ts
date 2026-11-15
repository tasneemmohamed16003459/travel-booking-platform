import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { bookingTransitionFilter } from '../../common/booking/booking-lifecycle';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { toLocalTime } from '../../common/utils/timezone.util';
import { Airline } from '../airlines/schemas/airline.schema';
import { CabinInventory } from '../flights/schemas/cabin-inventory.schema';
import {
  BookingPassenger,
  FlightBooking,
  FlightBookingSegment,
  FlightBookingStatus,
  PassengerType,
} from '../flights/schemas/flight-booking.schema';
import { Flight, FlightStatus } from '../flights/schemas/flight.schema';
import {
  Notification,
  NotificationType,
} from '../notifications/schemas/notification.schema';
import {
  BookingPaymentProvider,
  BookingPolicies,
  BookingProviderRegistry,
  PayableBooking,
  PendingBookingFilter,
} from '../payments/booking-provider.registry';
import {
  BookingType,
  fromMinorUnits,
  platformCurrency,
  toMinorUnits,
} from '../payments/payments.constants';
import { PaymentsService } from '../payments/payments.service';
import { PaymentStatus } from '../payments/schemas/payment.schema';
import { RefundStatus } from '../payments/schemas/refund.schema';
import { Airport } from '../reference/schemas/airport.schema';
import { CreateFlightBookingDto } from './dto/create-flight-booking.dto';
import {
  FLIGHT_HOLD_MS,
  flightRefundPercentage,
  partyFare,
  validateParty,
  validatePassengerAge,
} from './flight-booking.util';

type BookingRecord = FlightBooking & { _id: Types.ObjectId };

@Injectable()
export class FlightBookingsService
  implements BookingPaymentProvider, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(FlightBookingsService.name);
  private timer?: NodeJS.Timeout;
  private maintaining = false;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(FlightBooking.name)
    private readonly bookingModel: Model<FlightBooking>,
    @InjectModel(Flight.name) private readonly flightModel: Model<Flight>,
    @InjectModel(CabinInventory.name)
    private readonly cabinModel: Model<CabinInventory>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
    @InjectModel(Airport.name) private readonly airportModel: Model<Airport>,
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<Notification>,
    private readonly payments: PaymentsService,
    private readonly registry: BookingProviderRegistry,
  ) {}

  onModuleInit() {
    this.registry.register(BookingType.FLIGHT, this);
    void this.maintain();
    this.timer = setInterval(() => void this.maintain(), 30_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // FLT-19/21: a non-persisted summary; seats are only taken when proceeding to payment.
  async quote(dto: CreateFlightBookingDto) {
    await this.releaseExpiredHolds();
    return {
      ...(await this.buildSummary(dto)),
      message:
        'Review the summary, then POST the same selection to /api/flight-bookings/hold. Prices and availability are checked again.',
    };
  }

  // FLT-22: one transaction for the full party and both segments.
  async hold(dto: CreateFlightBookingDto, userId: string) {
    await this.releaseExpiredHolds();
    const bookingId = new Types.ObjectId();
    const bookingReference = `FB-${randomBytes(8).toString('hex').toUpperCase()}`;
    await this.connection.transaction(async (session) => {
      const summary = await this.buildSummary(dto, session);
      for (const segment of summary.segments) {
        const reserved = await this.cabinModel.updateOne(
          { _id: segment.cabin, availableSeats: { $gte: summary.seats } },
          {
            $inc: { availableSeats: -summary.seats, heldSeats: summary.seats },
          },
          { session },
        );
        if (reserved.modifiedCount !== 1)
          throw new ConflictException(
            'There are no longer enough seats in the selected cabin',
          );
      }
      await this.bookingModel.create(
        [
          {
            _id: bookingId,
            bookingReference,
            user: new Types.ObjectId(userId),
            flight: summary.segments[0].flight,
            cabinClass: summary.segments[0].cabinClass,
            ...summary,
            status: FlightBookingStatus.PENDING_PAYMENT,
            holdExpiresAt: new Date(Date.now() + FLIGHT_HOLD_MS),
          },
        ],
        { session },
      );
    });
    return {
      ...(await this.findMine(bookingId, userId)),
      nextSteps: [
        `GET /api/bookings/flight/${bookingId}/policies`,
        `POST /api/bookings/flight/${bookingId}/accept-policies`,
        'POST /api/payments',
      ],
    };
  }

  private async buildSummary(
    dto: CreateFlightBookingDto,
    session: ClientSession | null = null,
  ) {
    const adults = dto.passengers.filter(
      (p) => p.type === PassengerType.ADULT,
    ).length;
    const children = dto.passengers.filter(
      (p) => p.type === PassengerType.CHILD,
    ).length;
    const infants = dto.passengers.filter(
      (p) => p.type === PassengerType.INFANT,
    ).length;
    validateParty(adults, children, infants);
    if (
      new Set(dto.segments.map((s) => s.flightId)).size !== dto.segments.length
    )
      throw new BadRequestException('A flight cannot be selected twice');
    const seats = adults + children;
    const segments: FlightBookingSegment[] = [];
    const flights: (Flight & { _id: Types.ObjectId })[] = [];
    for (const selected of dto.segments) {
      const flightId = new Types.ObjectId(selected.flightId);
      // Writing the flight/provider prevents a concurrent cancellation or deactivation from
      // slipping between the availability check and the inventory decrement.
      const filter = {
        _id: flightId,
        status: FlightStatus.SCHEDULED,
        departureTime: { $gt: new Date() },
      };
      const flight = session
        ? await this.flightModel
            .findOneAndUpdate(
              filter,
              { $inc: { __v: 1 } },
              { session, returnDocument: 'after' },
            )
            .lean()
        : await this.flightModel.findOne(filter).lean();
      if (!flight)
        throw new ConflictException(
          'The selected flight is no longer bookable',
        );
      const airline = session
        ? await this.airlineModel
            .findOneAndUpdate(
              { _id: flight.airline, status: 'active' },
              { $inc: { __v: 1 } },
              { session, returnDocument: 'after' },
            )
            .lean()
        : await this.airlineModel
            .findOne({ _id: flight.airline, status: 'active' })
            .lean();
      if (!airline)
        throw new ConflictException('The selected airline is inactive');
      // Keep all operations sequential within MongoDB transactions.
      const origin = await this.airportModel
        .findById(flight.origin)
        .session(session)
        .lean();
      const destination = await this.airportModel
        .findById(flight.destination)
        .session(session)
        .lean();
      const cabin = await this.cabinModel
        .findOne({ flight: flightId, cabinClass: selected.cabinClass })
        .session(session)
        .lean();
      if (!origin || !destination || !cabin)
        throw new NotFoundException('Flight airport or cabin not found');
      if (toMinorUnits(cabin.adultPrice) < 1)
        throw new ConflictException(
          'The cabin needs a positive fare before it can be booked',
        );
      if (cabin.availableSeats < seats)
        throw new ConflictException('Not enough available seats');
      const baggagePolicy = {
        ...airline.baggagePolicy,
        freeCheckedPieces:
          cabin.freeCheckedPieces ?? airline.baggagePolicy.freeCheckedPieces,
        freeCheckedMaxKg:
          cabin.freeCheckedMaxKg ?? airline.baggagePolicy.freeCheckedMaxKg,
      };
      for (const p of dto.passengers) {
        const bags = p.extraBags ?? 0;
        const weights = p.extraBagWeights ?? [];
        if (bags > baggagePolicy.maxExtraBags)
          throw new BadRequestException(
            `Extra bags exceed the airline maximum for ${p.name}`,
          );
        if (weights.length !== bags)
          throw new BadRequestException(
            `Provide one weight per extra bag for ${p.name}`,
          );
        if (weights.some((w) => w > baggagePolicy.freeCheckedMaxKg))
          throw new BadRequestException(
            `An extra bag exceeds ${baggagePolicy.freeCheckedMaxKg} kg for ${p.name}`,
          );
      }
      const fare = partyFare(cabin.adultPrice, adults, children, infants);
      const baggageMinor = dto.passengers.reduce(
        (sum, p) =>
          sum + (p.extraBags ?? 0) * toMinorUnits(baggagePolicy.extraBagFee),
        0,
      );
      segments.push({
        flight: flightId,
        airline: airline._id,
        cabin: cabin._id,
        airlineName: airline.name,
        flightNumber: flight.flightNumber,
        cabinClass: cabin.cabinClass,
        origin: {
          iataCode: origin.iata_code,
          name: origin.name,
          timezone: origin.timezone,
        },
        destination: {
          iataCode: destination.iata_code,
          name: destination.name,
          timezone: destination.timezone,
        },
        departureTime: flight.departureTime,
        arrivalTime: flight.arrivalTime,
        adultPrice: fare.adultPrice,
        infantPrice: fare.infantPrice,
        fareTotal: fare.totalPrice,
        baggageTotal: fromMinorUnits(baggageMinor),
        totalPrice: fromMinorUnits(
          toMinorUnits(fare.totalPrice) + baggageMinor,
        ),
        baggagePolicy,
        cancellationPolicy: airline.cancellationPolicy,
      });
      flights.push(flight);
    }
    const [outbound, inbound] = flights;
    if (
      inbound &&
      (!outbound.origin.equals(inbound.destination) ||
        !outbound.destination.equals(inbound.origin) ||
        inbound.departureTime <= outbound.arrivalTime)
    ) {
      throw new BadRequestException(
        'Return flight must reverse the outbound route and depart after outbound arrival',
      );
    }
    for (const passenger of dto.passengers)
      validatePassengerAge(
        passenger.dateOfBirth,
        passenger.type,
        outbound.departureTime,
        segments[0].origin.timezone,
      );
    const passengers: BookingPassenger[] = dto.passengers.map((p) => ({
      name: p.name,
      type: p.type,
      dateOfBirth: new Date(`${p.dateOfBirth}T00:00:00Z`),
      passportNumber: p.passportNumber,
      extraBags: p.extraBags ?? 0,
      extraBagWeights: p.extraBagWeights ?? [],
    }));
    return {
      segments,
      passengers,
      seats,
      currency: platformCurrency(),
      totalPrice: fromMinorUnits(
        segments.reduce(
          (sum, segment) => sum + toMinorUnits(segment.totalPrice),
          0,
        ),
      ),
      departureTime: segments[0].departureTime,
      arrivalTime: segments.at(-1)!.arrivalTime,
    };
  }

  async listMine(userId: string, query: PaginationQueryDto) {
    await this.releaseExpiredHolds();
    await this.completeFinishedBookings();
    const group = async (statuses: FlightBookingStatus[]) => {
      const filter = {
        user: new Types.ObjectId(userId),
        status: { $in: statuses },
      };
      const [items, total] = await Promise.all([
        this.bookingModel
          .find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skipFor(query))
          .limit(query.limit)
          .lean(),
        this.bookingModel.countDocuments(filter),
      ]);
      return toPaginated(
        items.map((b) => this.present(b)),
        total,
        query,
      );
    };
    const [upcoming, past, cancelled, expired] = await Promise.all([
      group([
        FlightBookingStatus.PENDING_PAYMENT,
        FlightBookingStatus.CONFIRMED,
      ]),
      group([FlightBookingStatus.COMPLETED]),
      group([FlightBookingStatus.CANCELLED]),
      group([FlightBookingStatus.EXPIRED]),
    ]);
    return { upcoming, past, cancelled, expired };
  }

  async findMine(id: Types.ObjectId, userId: string) {
    // Check ownership before triggering any side effects for a supplied id.
    await this.owned(id.toString(), userId);
    await this.releaseExpiredHolds(id);
    await this.completeFinishedBookings();
    await this.settleExternalWork(id);
    const booking = await this.owned(id.toString(), userId);
    return {
      ...this.present(booking),
      ...(await this.payments.findForBooking(
        BookingType.FLIGHT,
        id.toString(),
      )),
    };
  }

  async cancellationPreview(id: Types.ObjectId, userId: string) {
    const booking = await this.owned(id.toString(), userId);
    this.assertCancellable(booking);
    const refundPercentage = flightRefundPercentage(
      booking.segments[0].cancellationPolicy,
      booking.departureTime,
    );
    return {
      bookingId: id.toString(),
      bookingReference: booking.bookingReference,
      refundPercentage,
      refundAmount: fromMinorUnits(
        Math.floor(
          (toMinorUnits(booking.totalPrice, booking.currency) *
            refundPercentage) /
            100,
        ),
        booking.currency,
      ),
      currency: booking.currency,
      cancellationPolicy: booking.segments[0].cancellationPolicy,
      message:
        'Cancels the entire booking, including the return flight. Confirm with { "confirmed": true }.',
    };
  }

  async cancel(id: Types.ObjectId, userId: string) {
    await this.owned(id.toString(), userId);
    await this.connection.transaction(async (session) => {
      const booking = await this.bookingModel
        .findOne({ _id: id, user: new Types.ObjectId(userId) })
        .session(session)
        .lean();
      if (!booking) throw new NotFoundException('Booking not found');
      if (booking.status === FlightBookingStatus.CANCELLED) return;
      this.assertCancellable(booking);
      await this.cancelInTransaction(
        booking,
        flightRefundPercentage(
          booking.segments[0].cancellationPolicy,
          booking.departureTime,
        ),
        'Cancelled by traveler under the accepted outbound airline policy',
        session,
      );
    });
    await this.settleExternalWork(id);
    return this.findMine(id, userId);
  }

  private assertCancellable(booking: BookingRecord) {
    if (booking.status !== FlightBookingStatus.CONFIRMED)
      throw new ConflictException('Only Confirmed bookings can be cancelled');
    if (booking.departureTime <= new Date())
      throw new BadRequestException(
        'A booking cannot be cancelled after outbound departure',
      );
  }

  private async cancelInTransaction(
    booking: BookingRecord,
    percentage: number,
    reason: string,
    session: ClientSession,
  ) {
    await this.bookingModel.updateOne(
      {
        _id: booking._id,
        ...bookingTransitionFilter(
          FlightBookingStatus.CONFIRMED,
          FlightBookingStatus.CANCELLED,
        ),
      },
      {
        $set: {
          status: FlightBookingStatus.CANCELLED,
          cancelledAt: new Date(),
          refundPercentage: percentage,
          cancellationReason: reason,
          refundPending: true,
        },
      },
      { session },
    );
    await this.releaseSeats(booking, 'bookedSeats', session);
    await this.notificationModel.create(
      [
        {
          recipient: booking.user,
          type: NotificationType.BOOKING_CANCELLATION,
          message: `Flight booking ${booking.bookingReference} cancelled. ${percentage}% refund. ${reason}`,
        },
      ],
      { session },
    );
  }

  private async releaseSeats(
    booking: BookingRecord,
    counter: 'heldSeats' | 'bookedSeats',
    session: ClientSession,
  ) {
    for (const segment of booking.segments) {
      const released = await this.cabinModel.updateOne(
        { _id: segment.cabin },
        {
          $inc: { availableSeats: booking.seats, [counter]: -booking.seats },
        },
        { session },
      );
      if (released.matchedCount !== 1)
        throw new ConflictException('Booked cabin inventory is missing');
    }
  }

  // Expiry and confirmation contend on the same booking; only one can commit.
  async releaseExpiredHolds(id?: Types.ObjectId) {
    const due = await this.bookingModel
      .find({
        ...(id ? { _id: id } : {}),
        ...bookingTransitionFilter(
          FlightBookingStatus.PENDING_PAYMENT,
          FlightBookingStatus.EXPIRED,
        ),
        $or: [
          { holdExpiresAt: { $lte: new Date() } },
          { departureTime: { $lte: new Date() } },
        ],
      })
      .select('_id')
      .lean();
    for (const item of due) await this.expire(item._id);
    return due.length;
  }

  private async expire(id: Types.ObjectId, force = false) {
    await this.connection.transaction(async (session) => {
      const booking = await this.bookingModel
        .findOneAndUpdate(
          {
            _id: id,
            ...bookingTransitionFilter(
              FlightBookingStatus.PENDING_PAYMENT,
              FlightBookingStatus.EXPIRED,
            ),
            ...(!force
              ? {
                  $or: [
                    { holdExpiresAt: { $lte: new Date() } },
                    { departureTime: { $lte: new Date() } },
                  ],
                }
              : {}),
          },
          {
            $set: {
              status: FlightBookingStatus.EXPIRED,
              paymentCleanupPending: true,
            },
          },
          { session },
        )
        .lean();
      if (booking) await this.releaseSeats(booking, 'heldSeats', session);
    });
    await this.settleExternalWork(id);
  }

  async completeFinishedBookings() {
    return this.bookingModel.updateMany(
      {
        ...bookingTransitionFilter(
          FlightBookingStatus.CONFIRMED,
          FlightBookingStatus.COMPLETED,
        ),
        arrivalTime: { $lte: new Date() },
      },
      {
        $set: {
          status: FlightBookingStatus.COMPLETED,
          completedAt: new Date(),
        },
      },
    );
  }

  async getPayableBooking(id: string): Promise<PayableBooking | null> {
    await this.releaseExpiredHolds(new Types.ObjectId(id));
    const booking = await this.bookingModel.findById(id).lean();
    return booking
      ? {
          bookingId: id,
          reference: booking.bookingReference,
          userId: booking.user.toString(),
          amount: booking.totalPrice,
          currency: booking.currency,
          awaitingPayment:
            booking.status === FlightBookingStatus.PENDING_PAYMENT,
          holdExpiresAt: booking.holdExpiresAt,
          policiesAcceptedAt: booking.policiesAcceptedAt,
          confirmationMessage: `Flight booking ${booking.bookingReference} confirmed: ${booking.segments.map((s) => `${s.flightNumber} ${s.origin.iataCode} to ${s.destination.iataCode}, ${toLocalTime(s.departureTime, s.origin.timezone)}`).join('; ')}. ${booking.passengers.length} passenger(s), total ${booking.totalPrice} ${booking.currency}.`,
        }
      : null;
  }

  async getPolicies(id: string, userId: string): Promise<BookingPolicies> {
    await this.owned(id, userId);
    await this.releaseExpiredHolds(new Types.ObjectId(id));
    return this.toPolicies(await this.owned(id, userId));
  }

  async acceptPolicies(id: string, userId: string): Promise<BookingPolicies> {
    await this.owned(id, userId);
    await this.releaseExpiredHolds(new Types.ObjectId(id));
    const now = new Date();
    const booking = await this.bookingModel
      .findOneAndUpdate(
        {
          _id: id,
          user: new Types.ObjectId(userId),
          status: FlightBookingStatus.PENDING_PAYMENT,
          holdExpiresAt: { $gt: now },
          departureTime: { $gt: now },
        },
        [
          {
            $set: {
              policiesAcceptedAt: { $ifNull: ['$policiesAcceptedAt', now] },
            },
          },
        ],
        { returnDocument: 'after', updatePipeline: true },
      )
      .lean();
    if (!booking)
      throw new ConflictException(
        'The booking is no longer awaiting payment or its hold expired',
      );
    return this.toPolicies(booking);
  }

  async confirmPaidBooking(
    id: string,
    paymentId: string,
    transitionFilter: PendingBookingFilter = bookingTransitionFilter(
      FlightBookingStatus.PENDING_PAYMENT,
      FlightBookingStatus.CONFIRMED,
    ),
  ): Promise<boolean> {
    const confirmationFilter = bookingTransitionFilter(
      transitionFilter.status,
      FlightBookingStatus.CONFIRMED,
    );
    const accepted = await this.connection.transaction(async (session) => {
      const booking = await this.bookingModel
        .findById(id)
        .session(session)
        .lean();
      if (!booking) return false;
      if (
        [FlightBookingStatus.CONFIRMED, FlightBookingStatus.COMPLETED].includes(
          booking.status,
        )
      )
        return Boolean(booking.paymentId?.equals(paymentId));
      if (
        booking.status !== FlightBookingStatus.PENDING_PAYMENT ||
        !booking.policiesAcceptedAt ||
        !booking.holdExpiresAt ||
        booking.holdExpiresAt <= new Date()
      )
        return false;
      for (const segment of booking.segments) {
        const flight = await this.flightModel.updateOne(
          {
            _id: segment.flight,
            status: FlightStatus.SCHEDULED,
            departureTime: { $gt: new Date() },
          },
          { $inc: { __v: 1 } },
          { session },
        );
        if (flight.matchedCount !== 1) return false;
        const airline = await this.airlineModel.updateOne(
          { _id: segment.airline, status: 'active' },
          { $inc: { __v: 1 } },
          { session },
        );
        if (airline.matchedCount !== 1) return false;
      }
      const confirmed = await this.bookingModel.updateOne(
        {
          _id: id,
          ...confirmationFilter,
          holdExpiresAt: { $gt: new Date() },
          departureTime: { $gt: new Date() },
        },
        {
          $set: {
            status: FlightBookingStatus.CONFIRMED,
            paymentId: new Types.ObjectId(paymentId),
            confirmedAt: new Date(),
            holdExpiresAt: null,
          },
        },
        { session },
      );
      if (confirmed.modifiedCount !== 1) return false;
      for (const segment of booking.segments)
        await this.cabinModel.updateOne(
          { _id: segment.cabin },
          { $inc: { heldSeats: -booking.seats, bookedSeats: booking.seats } },
          { session },
        );
      return true;
    });
    if (!accepted) await this.expire(new Types.ObjectId(id), true);
    return Boolean(accepted);
  }

  async cancelForFlight(flightId: Types.ObjectId, reason: string) {
    const affected = await this.bookingModel
      .find({
        'segments.flight': flightId,
        status: {
          $in: [
            FlightBookingStatus.PENDING_PAYMENT,
            FlightBookingStatus.CONFIRMED,
          ],
        },
      })
      .select('_id')
      .lean();
    for (const { _id } of affected) {
      await this.connection.transaction(async (session) => {
        const booking = await this.bookingModel
          .findById(_id)
          .session(session)
          .lean();
        if (booking?.status === FlightBookingStatus.CONFIRMED)
          await this.cancelInTransaction(booking, 100, reason, session);
        else if (booking?.status === FlightBookingStatus.PENDING_PAYMENT) {
          await this.bookingModel.updateOne(
            {
              _id,
              ...bookingTransitionFilter(
                FlightBookingStatus.PENDING_PAYMENT,
                FlightBookingStatus.EXPIRED,
              ),
            },
            {
              $set: {
                status: FlightBookingStatus.EXPIRED,
                paymentCleanupPending: true,
              },
            },
            { session },
          );
          await this.releaseSeats(booking, 'heldSeats', session);
        }
      });
      await this.settleExternalWork(_id);
    }
  }

  async notifyScheduleChange(
    flightId: Types.ObjectId,
    departureTime: Date,
    arrivalTime: Date,
  ) {
    const affected = await this.bookingModel
      .find({
        'segments.flight': flightId,
        status: {
          $in: [
            FlightBookingStatus.PENDING_PAYMENT,
            FlightBookingStatus.CONFIRMED,
          ],
        },
      })
      .lean();
    for (const booking of affected) {
      await this.connection.transaction(async (session) => {
        const current = await this.bookingModel
          .findById(booking._id)
          .session(session)
          .lean();
        if (
          !current ||
          ![
            FlightBookingStatus.PENDING_PAYMENT,
            FlightBookingStatus.CONFIRMED,
          ].includes(current.status)
        )
          return;
        const segments = current.segments.map((s) =>
          s.flight.equals(flightId) ? { ...s, departureTime, arrivalTime } : s,
        );
        await this.bookingModel.updateOne(
          { _id: current._id },
          {
            $set: {
              segments,
              departureTime: segments[0].departureTime,
              arrivalTime: segments.at(-1)!.arrivalTime,
            },
          },
          { session },
        );
        if (current.status === FlightBookingStatus.CONFIRMED)
          await this.notificationModel.create(
            [
              {
                recipient: current.user,
                type: NotificationType.FLIGHT_SCHEDULE_CHANGE,
                message: `Schedule changed for booking ${current.bookingReference}, flight ${segments.find((s) => s.flight.equals(flightId))!.flightNumber}. Check booking details for the new airport-local times.`,
              },
            ],
            { session },
          );
      });
    }
  }

  async owned(id: string, userId: string): Promise<BookingRecord> {
    const booking = await this.bookingModel
      .findOne({ _id: id, user: new Types.ObjectId(userId) })
      .lean();
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  private present(booking: BookingRecord) {
    return {
      ...booking,
      segments: booking.segments.map((s) => ({
        ...s,
        departureLocal: toLocalTime(s.departureTime, s.origin.timezone),
        arrivalLocal: toLocalTime(s.arrivalTime, s.destination.timezone),
        durationMinutes:
          (s.arrivalTime.getTime() - s.departureTime.getTime()) / 60_000,
      })),
    };
  }

  private toPolicies(booking: BookingRecord): BookingPolicies {
    return {
      bookingType: BookingType.FLIGHT,
      bookingId: booking._id.toString(),
      reference: booking.bookingReference,
      amount: booking.totalPrice,
      currency: booking.currency,
      accepted: Boolean(booking.policiesAcceptedAt),
      acceptedAt: booking.policiesAcceptedAt,
      policies: {
        segments: booking.segments.map((s) => ({
          flightNumber: s.flightNumber,
          airline: s.airlineName,
          baggagePolicy: s.baggagePolicy,
          cancellationPolicy: s.cancellationPolicy,
        })),
        cancellationRule:
          'The whole booking uses the outbound airline cancellation tiers.',
        holdExpiresAt: booking.holdExpiresAt,
      },
    };
  }

  private async settleExternalWork(id: Types.ObjectId) {
    const booking = await this.bookingModel.findById(id).lean();
    if (!booking) return;
    if (booking.paymentCleanupPending) {
      const settled = await this.payments.cancelOpenPayments(
        BookingType.FLIGHT,
        id.toString(),
      );
      const billing = await this.payments.findForBooking(
        BookingType.FLIGHT,
        id.toString(),
      );
      if (
        billing.payments.some((p) => p.status === PaymentStatus.SUCCEEDED) &&
        (!billing.refund ||
          (billing.refund.status === RefundStatus.PENDING &&
            !billing.refund.stripeRefundId))
      ) {
        await this.payments.refundBooking(
          BookingType.FLIGHT,
          id.toString(),
          100,
          'Flight hold expired before the booking was confirmed',
        );
      }
      if (settled)
        await this.bookingModel.updateOne(
          { _id: id },
          { $set: { paymentCleanupPending: false } },
        );
    }
    if (booking.refundPending) {
      // The shared refunds collection has a unique payment index. A retry reads the
      // existing result instead of issuing another refund.
      const billing = await this.payments.findForBooking(
        BookingType.FLIGHT,
        id.toString(),
      );
      if (
        !billing.refund ||
        (billing.refund.status === RefundStatus.PENDING &&
          !billing.refund.stripeRefundId)
      ) {
        try {
          await this.payments.refundBooking(
            BookingType.FLIGHT,
            id.toString(),
            booking.refundPercentage ?? 0,
            booking.cancellationReason ?? 'Flight cancelled',
          );
        } catch (error) {
          // Another server may have completed the same cancellation's external work.
          const current = await this.payments.findForBooking(
            BookingType.FLIGHT,
            id.toString(),
          );
          if (!(error instanceof ConflictException) || !current.refund)
            throw error;
        }
      }
      await this.bookingModel.updateOne(
        { _id: id },
        { $set: { refundPending: false } },
      );
    }
  }

  private async maintain() {
    if (this.maintaining) return;
    this.maintaining = true;
    try {
      await this.releaseExpiredHolds();
      // Recover bookings if a server stopped after the provider cancellation committed.
      const cancelled = await this.flightModel
        .find({ status: FlightStatus.CANCELLED })
        .select('_id cancellationReason')
        .lean();
      for (const flight of cancelled)
        await this.cancelForFlight(
          flight._id,
          flight.cancellationReason ?? 'Flight cancelled by airline',
        );
      await this.completeFinishedBookings();
      const outstanding = await this.bookingModel
        .find({
          $or: [{ paymentCleanupPending: true }, { refundPending: true }],
        })
        .select('_id')
        .lean();
      for (const { _id } of outstanding) await this.settleExternalWork(_id);
    } catch (error) {
      this.logger.error(
        `Flight booking maintenance: ${(error as Error).message}`,
      );
    } finally {
      this.maintaining = false;
    }
  }
}
