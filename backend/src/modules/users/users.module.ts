import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BlogModule } from '../blog/blog.module';
import { BookingDirectoryModule } from '../booking-directory/booking-directory.module';
import { ItinerariesModule } from '../itineraries/itineraries.module';
import { ReferenceModule } from '../reference/reference.module';
import { User, UserSchema } from './schemas/user.schema';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    ReferenceModule, // ACC-09: to check preferredCurrency against the seeded countries
    forwardRef(() => BlogModule), // ACC-12: hide the user's posts (Blog also imports Users)
    ItinerariesModule, // ACC-12: hide the user's public itineraries
    BookingDirectoryModule, // ACC-12: upcoming confirmed bookings block deactivation
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, MongooseModule],
})
export class UsersModule {}