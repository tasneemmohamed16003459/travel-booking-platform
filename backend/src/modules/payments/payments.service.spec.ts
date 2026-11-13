import { Types } from 'mongoose';
import { PaymentStatus } from './schemas/payment.schema';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  it('confirms a booking after Stripe directly verifies a successful payment method', async () => {
    const paymentId = new Types.ObjectId();
    const payment = {
      _id: paymentId,
      amountMinor: 12500,
      currency: 'USD',
      stripePaymentIntentId: 'pi_test',
      status: PaymentStatus.PENDING,
      toObject: jest.fn().mockReturnValue({ status: PaymentStatus.PENDING }),
    };
    const pendingIntent = {
      id: 'pi_test',
      amount: 12500,
      currency: 'usd',
      status: 'requires_payment_method',
    };
    const succeededIntent = { ...pendingIntent, status: 'succeeded' };
    const paymentModel = {
      findById: jest.fn().mockResolvedValue(payment),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    };
    const stripe = {
      paymentIntents: {
        retrieve: jest.fn().mockResolvedValue(pendingIntent),
        confirm: jest.fn().mockResolvedValue(succeededIntent),
      },
    };
    const stripeService = {
      get stripe() {
        return stripe;
      },
    };
    const service = new PaymentsService(
      paymentModel as never,
      {} as never,
      stripeService as never,
      {} as never,
      {} as never,
    );
    const markSucceeded = jest
      .spyOn(service as never, 'markSucceeded' as never)
      .mockResolvedValue(payment as never);

    await (service as any).attempt(payment, 'pm_card_visa');
    expect(stripe.paymentIntents.confirm).toHaveBeenCalledWith('pi_test', {
      payment_method: 'pm_card_visa',
    });
    expect(markSucceeded).toHaveBeenCalledWith(paymentId);
  });
});