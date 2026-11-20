import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelModule } from '../hotel/hotel.module';
import { PaymentsModule } from '../payments/payments.module';
import { HotelBookingsController } from './hotel-bookings.controller';
import { HotelBookingsService } from './hotel-bookings.service';
import { HotelReviewsController } from './hotel-reviews.controller';
import { HotelReviewsService } from './hotel-reviews.service';
import { HotelHoldExpiryService } from './hotel-hold-expiry.service';
import { HotelRoomsController } from './hotel-rooms.controller';
import { HotelRoomNight, HotelRoomNightSchema } from './schemas/hotel-room-night.schema';

@Module({
  imports: [
    // Gives access to the Hotel, Room and HotelBooking models, HotelService and HotelAvailabilityService
    HotelModule,
    PaymentsModule,
    MongooseModule.forFeature([{ name: HotelRoomNight.name, schema: HotelRoomNightSchema }]),
  ],
  controllers: [HotelBookingsController, HotelRoomsController, HotelReviewsController],
  providers: [HotelBookingsService, HotelHoldExpiryService, HotelReviewsService],
})
export class HotelBookingsModule {}
