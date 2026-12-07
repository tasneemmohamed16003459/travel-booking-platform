import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ReferenceModule } from './modules/reference/reference.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ItinerariesModule } from './modules/itineraries/itineraries.module';
import { HotelModule } from './modules/hotel/hotel.module';
import { BlogModule } from './modules/blog/blog.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AirlinesModule } from './modules/airlines/airlines.module';
import { FlightsModule } from './modules/flights/flights.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { HotelBookingsModule } from './modules/hotel-bookings/hotel-bookings.module';
import { AdminModule } from './modules/admin/admin.module';
import { FlightBookingsModule } from './modules/flight-bookings/flight-bookings.module';
import { FavouritesModule } from './modules/favourites/favourites.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRoot(process.env.MONGODB_URI!),
    AuthModule,
    UsersModule,
    ReferenceModule,
    ReportsModule,
    HotelModule,
    ItinerariesModule,
    BlogModule,
    NotificationsModule,
    AirlinesModule,
    FlightsModule,
    PaymentsModule,
    HotelBookingsModule,
    AdminModule,
    FlightBookingsModule,
    FavouritesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}