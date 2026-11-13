import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelBooking, HotelBookingSchema } from '../hotel/schemas/hotel-booking.schema';
import { BookingDirectory } from './booking-directory';
import { HotelBookingSource } from './hotel-booking.source';

// ACC-12, ACC-17: one place that knows about every booking type.
// The HotelBooking schema is registered here directly (not through HotelModule) to avoid
// a circular import: HotelModule imports UsersModule, which imports this module.
// Flights: see FLIGHTS.md in this folder.
@Module({
  imports: [MongooseModule.forFeature([{ name: HotelBooking.name, schema: HotelBookingSchema }])],
  providers: [BookingDirectory, HotelBookingSource],
  exports: [BookingDirectory],
})
export class BookingDirectoryModule {}