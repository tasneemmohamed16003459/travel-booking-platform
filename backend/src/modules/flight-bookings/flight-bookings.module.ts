import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Airline, AirlineSchema } from '../airlines/schemas/airline.schema';
import { BookingDirectoryModule } from '../booking-directory/booking-directory.module';
import {
  CabinInventory,
  CabinInventorySchema,
} from '../flights/schemas/cabin-inventory.schema';
import {
  FlightBooking,
  FlightBookingSchema,
} from '../flights/schemas/flight-booking.schema';
import { Flight, FlightSchema } from '../flights/schemas/flight.schema';
import {
  Notification,
  NotificationSchema,
} from '../notifications/schemas/notification.schema';
import { PaymentsModule } from '../payments/payments.module';
import { ReferenceModule } from '../reference/reference.module';
import { FlightBookingsController } from './flight-bookings.controller';
import { FlightBookingsService } from './flight-bookings.service';
import { FlightBookingSource } from './flight-booking.source';
import { FlightTicketService } from './flight-ticket.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: CabinInventory.name, schema: CabinInventorySchema },
      { name: FlightBooking.name, schema: FlightBookingSchema },
      { name: Airline.name, schema: AirlineSchema },
      { name: Notification.name, schema: NotificationSchema },
    ]),
    ReferenceModule,
    PaymentsModule,
    BookingDirectoryModule,
  ],
  controllers: [FlightBookingsController],
  providers: [FlightBookingsService, FlightBookingSource, FlightTicketService],
  exports: [FlightBookingsService],
})
export class FlightBookingsModule {}
