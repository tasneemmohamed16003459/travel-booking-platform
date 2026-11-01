import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { Activity, ActivitySchema } from './activity.schema';
import { BudgetEntry, BudgetEntrySchema } from './budget-entry.schema';

// ITN-05: one day of an itinerary.
//
// Notice what is NOT stored here: no dayNumber and no date.
//   - dayNumber = (position in the itinerary's days array) + 1
//   - date      = itinerary.startDate + (dayNumber - 1) days
// Because they are calculated, deleting (ITN-07) or reordering (ITN-08) days
// can never leave numbers/dates out of sync — there's nothing to forget to update.
@Schema({ _id: true, timestamps: true })
export class ItineraryDay {
  _id: Types.ObjectId;

  // city_id from the seeded reference data (e.g. "cairo", "new_york").
  // Required (ITN-09).
  @Prop({ required: true, trim: true, lowercase: true })
  cityId: string;

  @Prop({ trim: true, maxlength: 1000, default: '' })
  notes: string;

  @Prop({ type: [ActivitySchema], default: [] })
  activities: Activity[];

  @Prop({ type: [BudgetEntrySchema], default: [] })
  budgetEntries: BudgetEntry[];
}
export const ItineraryDaySchema = SchemaFactory.createForClass(ItineraryDay);
