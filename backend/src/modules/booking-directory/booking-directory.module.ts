import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlightBooking, FlightBookingSchema } from '../flights/schemas/flight-booking.schema';
import { HotelBooking, HotelBookingSchema } from '../hotel/schemas/hotel-booking.schema';
import { BookingDirectory } from './booking-directory';
import { FlightBookingSource } from './flight-booking.source';
import { HotelBookingSource } from './hotel-booking.source';

// ACC-12, ACC-17: one place that knows about every booking type.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HotelBooking.name, schema: HotelBookingSchema },
      { name: FlightBooking.name, schema: FlightBookingSchema },
    ]),
  ],
  providers: [
    BookingDirectory, 
    HotelBookingSource,
    FlightBookingSource,
  ],
  exports: [BookingDirectory],
})
export class BookingDirectoryModule {}