import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type UserDocument = User & Document;

export enum UserRole {
  USER = 'Registered User',
  ADMIN = 'Admin',
  HOTEL_MODERATOR = 'Hotel Moderator',
  AIRLINE_MODERATOR = 'Airline Moderator',
}

// ACC-13: which kind of provider a moderator manages
export enum ProviderType {
  HOTEL = 'Hotel',
  AIRLINE = 'Airline',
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

  // ACC-15, ACC-16: suspended accounts cannot log in
  @Prop({ default: false })
  isSuspended: boolean;

  // ACC-12: the user deactivated their own account (soft delete)
  @Prop({ default: false })
  isDeactivated: boolean;

  @Prop({ type: Date, default: null })
  deactivatedAt: Date | null;

  // ACC-09: editable profile fields
  @Prop({ trim: true })
  phone?: string;

  // ACC-09: currency code from the seeded countries, e.g. "EGP"
  @Prop({ uppercase: true, trim: true })
  preferredCurrency?: string;

  // ACC-05: lock for 15 minutes after 5 failed logins in a row
  @Prop({ default: 0 })
  failedLoginAttempts: number;

  @Prop({ type: Date, default: null })
  lockUntil: Date | null;

  // ACC-07a, ACC-13: temporary password, must be changed at next login
  @Prop({ default: false })
  mustChangePassword: boolean;

  // ACC-13: the one hotel or airline this moderator manages (empty for other roles)
  @Prop({ enum: ProviderType })
  providerType?: ProviderType;

  @Prop({ type: MongooseSchema.Types.ObjectId })
  providerId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

// ACC-14: admin account list filters by role and status
UserSchema.index({ role: 1, isSuspended: 1 });