import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Notification, NotificationSchema } from '../notifications/schemas/notification.schema';
import { BookingPoliciesController } from './booking-policies.controller';
import { BookingProviderRegistry } from './booking-provider.registry';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { RefundsController } from './refunds.controller';
import { Payment, PaymentSchema } from './schemas/payment.schema';
import { Refund, RefundSchema } from './schemas/refund.schema';
import { StripeService } from './stripe.service';

// Shared by hotel and flight bookings. See README.md in this folder.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Payment.name, schema: PaymentSchema },
      { name: Refund.name, schema: RefundSchema },
      { name: Notification.name, schema: NotificationSchema },
    ]),
  ],
  controllers: [PaymentsController, RefundsController, BookingPoliciesController],
  providers: [PaymentsService, StripeService, BookingProviderRegistry],
  exports: [PaymentsService, BookingProviderRegistry],
})
export class PaymentsModule {}
