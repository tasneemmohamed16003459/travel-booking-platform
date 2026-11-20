import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReferenceModule } from '../reference/reference.module';
import { UsersModule } from '../users/users.module';
import { HotelAvailabilityService } from './hotel-availability.service';
import { HotelController } from './hotel.controller';
import { HotelService } from './hotel.service';
import { RoomController } from './room.controller';
import { RoomService } from './room.service';
import { HotelBooking, HotelBookingSchema } from './schemas/hotel-booking.schema';
import { Hotel, HotelSchema } from './schemas/hotel.schema';
import { Review, ReviewSchema } from './schemas/review.schema';
import { Room, RoomSchema } from './schemas/room.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Hotel.name, schema: HotelSchema },
      { name: Room.name, schema: RoomSchema },
      { name: HotelBooking.name, schema: HotelBookingSchema },
      { name: Review.name, schema: ReviewSchema },
    ]),
    ReferenceModule,
    UsersModule,
  ],
  controllers: [HotelController, RoomController],
  providers: [HotelService, RoomService, HotelAvailabilityService],
  // HotelService and HotelAvailabilityService are used by the hotel booking module (HTL-15 to HTL-22)
  exports: [MongooseModule, HotelService, HotelAvailabilityService],
})
export class HotelModule {}
