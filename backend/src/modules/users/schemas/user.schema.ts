import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

export enum UserRole {
  USER = 'Registered User',
  ADMIN = 'Admin',
  HOTEL_MODERATOR = 'Hotel Moderator',
  AIRLINE_MODERATOR = 'Airline Moderator',
}

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  password?: string; // Optional because we strip it out in responses

  @Prop({ enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @Prop({ default: false })
  isSuspended: boolean;

  createdAt: Date;
updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);