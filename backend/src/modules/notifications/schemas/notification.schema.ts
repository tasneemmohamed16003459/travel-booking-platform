import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type NotificationDocument = Notification & Document;

export enum NotificationType {
  BOOKING_CONFIRMATION = 'Booking Confirmation',
  BOOKING_CANCELLATION = 'Booking Cancellation',
  REFUND = 'Refund',
  FLIGHT_SCHEDULE_CHANGE = 'Flight Schedule Change',
  ACCOUNT_PROVIDER_SUSPENSION = 'Account or Provider Suspension',
}

@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  recipient: Types.ObjectId;

  @Prop({ enum: NotificationType, required: true })
  type: NotificationType;

  @Prop({ required: true })
  message: string;

  @Prop({ default: false })
  isRead: boolean;
}

export const NotificationSchema =
  SchemaFactory.createForClass(Notification);