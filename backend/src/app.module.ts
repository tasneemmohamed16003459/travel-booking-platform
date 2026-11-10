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
<<<<<<< HEAD
import { AirlinesModule } from './modules/airlines/airlines.module';
import { FlightsModule } from './modules/flights/flights.module';
=======
import { PaymentsModule } from './modules/payments/payments.module';
import { HotelBookingsModule } from './modules/hotel-bookings/hotel-bookings.module';
>>>>>>> origin/develop

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), 
    MongooseModule.forRoot(process.env.MONGODB_URI!), 
    AuthModule,
<<<<<<< HEAD
UsersModule,
ReferenceModule,
ReportsModule,
HotelModule,
ItinerariesModule,
BlogModule,
NotificationsModule,
   AirlinesModule,
   FlightsModule,
=======
  UsersModule,
  ReferenceModule,
  ReportsModule,
  HotelModule,
  ItinerariesModule,
  BlogModule,
  NotificationsModule,
  PaymentsModule,
  HotelBookingsModule,
>>>>>>> origin/develop
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
