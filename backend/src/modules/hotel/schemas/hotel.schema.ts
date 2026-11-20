import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type HotelDocument = Hotel & Document;

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_HOTEL_PHOTOS = 5;

// HTL-10: one tier per threshold. The array is replaced as a whole by PUT /hotels/:id/policies.
@Schema({ _id: false })
export class HotelCancellationTier {
  @Prop({
    required: true,
    min: 0,
    validate: { validator: Number.isInteger, message: 'daysBeforeCheckIn must be an integer' },
  })
  daysBeforeCheckIn: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercentage: number;
}
export const HotelCancellationTierSchema = SchemaFactory.createForClass(HotelCancellationTier);

function hasUniqueThresholds(tiers: HotelCancellationTier[]): boolean {
  return new Set(tiers.map((tier) => tier.daysBeforeCheckIn)).size === tiers.length;
}

@Schema({ timestamps: true })
export class Hotel {
  // HTL-01: hotel profile
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  address: string;

  // Holds City.city_id from the seeded reference data (GEN-12), not an ObjectId
  @Prop({ required: true })
  cityId: string;

  // Holds Country.code from the seeded reference data (GEN-12), not an ObjectId
  @Prop({ required: true, uppercase: true })
  countryCode: string;

  @Prop({ required: true, trim: true })
  description: string;

  // GEN-08: URLs of uploaded images, up to 5 per hotel
  @Prop({
    type: [String],
    default: [],
    validate: {
      validator: (photos: string[]) => photos.length <= MAX_HOTEL_PHOTOS,
      message: `A hotel can have at most ${MAX_HOTEL_PHOTOS} photos`,
    },
  })
  photos: string[];

  @Prop({
    required: true,
    min: 1,
    max: 5,
    validate: { validator: Number.isInteger, message: 'starClass must be an integer' },
  })
  starClass: number;

  @Prop({ type: [String], default: [] })
  amenities: string[];

  // Optional because an admin creates the hotel before a moderator is assigned to it
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  moderatorId?: Types.ObjectId;

  // HTL-09: standard times in 24-hour HH:mm format
  @Prop({ default: '14:00', match: [TIME_24H_REGEX, 'checkInTime must be in HH:mm format'] })
  checkInTime: string;

  @Prop({ default: '12:00', match: [TIME_24H_REGEX, 'checkOutTime must be in HH:mm format'] })
  checkOutTime: string;

  // ACC-15: an admin can deactivate a hotel. It is then hidden from search,
  // but its confirmed bookings stay valid.
  @Prop({ default: true })
  isActive: boolean;
  // HTL-10
  @Prop({
    type: [HotelCancellationTierSchema],
    default: [],
    validate: {
      validator: hasUniqueThresholds,
      message: 'Each cancellation tier must have a unique daysBeforeCheckIn',
    },
  })
   
  cancellationPolicy: HotelCancellationTier[];
}

export const HotelSchema = SchemaFactory.createForClass(Hotel);

// HTL-11: search always starts from a city
HotelSchema.index({ cityId: 1 });

// A moderator manages exactly one hotel; hotels without a moderator are not constrained
HotelSchema.index(
  { moderatorId: 1 },
  { unique: true, partialFilterExpression: { moderatorId: { $type: 'objectId' } } },
);
