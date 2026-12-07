import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  ITINERARY_MAX_DAYS,
  ITINERARY_TITLE_MAX,
  ItineraryVisibility,
} from '../itinerary.constants';
import { ItineraryDay, ItineraryDaySchema } from './itinerary-day.schema';
import { LinkedBooking, LinkedBookingSchema } from './linked-booking.schema';
import { TransportCost, TransportCostSchema } from './transport-cost.schema';

// Attribution kept on a clone (ITN-21). authorName is a snapshot so the credit
// survives even if the original itinerary is deleted later (ITN-01).
@Schema({ _id: false })
export class ClonedFrom {
  @Prop({ type: Types.ObjectId, ref: 'Itinerary' })
  itinerary: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  author: Types.ObjectId;

  @Prop()
  authorName: string;
}
export const ClonedFromSchema = SchemaFactory.createForClass(ClonedFrom);

export type ItineraryDocument = HydratedDocument<Itinerary>;

// ITN-01: the itinerary — the ONLY real collection in this module.
// Days, activities, budget entries and transport costs are EMBEDDED inside it:
// they belong to exactly one itinerary, are bounded (max 60 days, 5 images),
// and are almost always read together — the exact case the project description
// says embedding is for. It also makes clone (ITN-21) and reorder (ITN-08)
// a single-document operation.
@Schema({
  timestamps: true, // adds createdAt + updatedAt (ITN-03 sorts by updatedAt)
  optimisticConcurrency: true, // two saves from the same old version -> 2nd fails instead of silently overwriting
})
export class Itinerary {
  // ref must equal the model name of the users collection (check Tasneem's user schema).
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  owner: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: ITINERARY_TITLE_MAX })
  title: string;

  // Country codes from the seeded list, e.g. ["EG", "FR"]. At least one.
  @Prop({
    type: [String],
    required: true,
    validate: {
      validator: (v: string[]) => Array.isArray(v) && v.length >= 1,
      message: 'An itinerary needs at least one country',
    },
  })
  countries: string[];

  // Day 1's date, stored as a date-only value (midnight UTC).
  @Prop({ required: true })
  startDate: Date;

  @Prop({
    type: String,
    enum: Object.values(ItineraryVisibility),
    default: ItineraryVisibility.PRIVATE, // ITN-01: private by default
  })
  visibility: ItineraryVisibility;

  // ORDERED: index 0 is Day 1.
  @Prop({
    type: [ItineraryDaySchema],
    default: [],
    validate: {
      validator: (v: unknown[]) => v.length <= ITINERARY_MAX_DAYS,
      message: `An itinerary can have at most ${ITINERARY_MAX_DAYS} days`,
    },
  })
  days: ItineraryDay[];

  @Prop({ type: [TransportCostSchema], default: [] })
  transportCosts: TransportCost[];

  // ITN-27: the owner's bookings linked to days. Private to the owner: never returned by the
  // public endpoints and never copied to a clone.
  @Prop({ type: [LinkedBookingSchema], default: [] })
  bookings: LinkedBooking[];

  // Only set on clones (ITN-21).
  @Prop({ type: ClonedFromSchema, default: null })
  clonedFrom?: ClonedFrom | null;

  // Admin moderation (GEN-10): hidden = visible only to the owner and admins.
  @Prop({ default: false })
  isHidden: boolean;
}

export const ItinerarySchema = SchemaFactory.createForClass(Itinerary);

// Indexes = speed for queries we KNOW are coming in Phase 2.
ItinerarySchema.index({ owner: 1, updatedAt: -1 }); // ITN-03: my itineraries, newest-updated first
ItinerarySchema.index({ visibility: 1, isHidden: 1 }); // ITN-21: public search
ItinerarySchema.index({ 'days.activities._id': 1 }); // PATCH/DELETE /api/activities/:id
ItinerarySchema.index({ 'days.budgetEntries._id': 1 }); // PATCH/DELETE /api/budgets/:id
ItinerarySchema.index({ 'transportCosts._id': 1 }); // PATCH/DELETE /api/transport-costs/:id
