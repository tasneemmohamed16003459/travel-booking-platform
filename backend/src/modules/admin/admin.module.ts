import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Airline, AirlineSchema } from '../airlines/schemas/airline.schema';
import { BlogModule } from '../blog/blog.module';
import { BookingDirectoryModule } from '../booking-directory/booking-directory.module';
import { FlightBooking, FlightBookingSchema } from '../flights/schemas/flight-booking.schema';
import { HotelModule } from '../hotel/hotel.module';
import { ItinerariesModule } from '../itineraries/itineraries.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { Refund, RefundSchema } from '../payments/schemas/refund.schema';
import { ReportsModule } from '../reports/reports.module';
import { UsersModule } from '../users/users.module';
import { AdminAnalyticsController } from './admin-analytics.controller';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminBookingsController } from './admin-bookings.controller';
import { AdminDirectoryController } from './admin-directory.controller';
import { AdminDirectoryService } from './admin-directory.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';
import { AuditLog, AuditLogSchema } from './schemas/audit-log.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuditLog.name, schema: AuditLogSchema },
      // ACC-13, ACC-15: no airlines module is registered yet, so the admin module registers the schema
      { name: Airline.name, schema: AirlineSchema },
      // BON-01: read-only, for revenue per provider (HotelBooking comes from HotelModule)
      { name: FlightBooking.name, schema: FlightBookingSchema },
      { name: Refund.name, schema: RefundSchema },
    ]),
    UsersModule,
    HotelModule, // ACC-13, ACC-15: Hotel model
    NotificationsModule, // ACC-15, ACC-16: in-app notices (GEN-01)
    ReportsModule, // GEN-10: Report model
    BlogModule, // GEN-10: Post and Comment models
    ItinerariesModule, // GEN-10: Itinerary model (Review comes from HotelModule)
    BookingDirectoryModule, // ACC-17: flight and hotel bookings
  ],
  controllers: [AdminController, ModerationController, AdminBookingsController, AdminDirectoryController, AdminAnalyticsController],
  providers: [AdminService, AuditLogService, ModerationService,AdminDirectoryService, AdminAnalyticsService],
  exports: [AuditLogService],
})
export class AdminModule {}