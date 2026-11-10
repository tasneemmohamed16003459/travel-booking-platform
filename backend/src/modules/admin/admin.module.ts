import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Airline, AirlineSchema } from '../airlines/schemas/airline.schema';
import { HotelModule } from '../hotel/hotel.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import { AuditLog, AuditLogSchema } from './schemas/audit-log.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuditLog.name, schema: AuditLogSchema },
      // ACC-13, ACC-15: no airlines module is registered yet, so the admin module registers the schema
      { name: Airline.name, schema: AirlineSchema },
    ]),
    UsersModule,
    HotelModule, // ACC-13, ACC-15: Hotel model
    NotificationsModule, // ACC-15, ACC-16: in-app notices (GEN-01)
  ],
  controllers: [AdminController],
  providers: [AdminService, AuditLogService],
  exports: [AuditLogService],
})
export class AdminModule {}