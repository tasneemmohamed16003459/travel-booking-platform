import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { ACTIVITY_MAX_IMAGES } from '../itinerary.constants';

// One uploaded image of an activity (filled by ITN-12 in Phase 2).
// It gets its own _id so DELETE /api/activities/:id/images/:imageId can target it.
@Schema({ _id: true })
export class ActivityImage {
  _id: Types.ObjectId;

  @Prop({ required: true })
  url: string;

  @Prop()
  originalName?: string;
}
export const ActivityImageSchema = SchemaFactory.createForClass(ActivityImage);

// ITN-10: an activity inside ONE itinerary day.
// EMBEDDED inside the day (not its own collection) because it is owned by
// that day and never shared with anything else.
@Schema({ _id: true, timestamps: true })
export class Activity {
  _id: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @Prop({ required: true, trim: true, maxlength: 1000 })
  description: string;

  // Optional time of day as "HH:mm". NOT a full Date, because the day's
  // date changes whenever days are reordered (ITN-08) — the time doesn't.
  @Prop()
  time?: string;

  // Optional cost. Counted under the "activities" category in totals (ITN-14).
  @Prop({ min: 0 })
  cost?: number;

  // ISO-4217 code, e.g. "EGP". Required only when cost is set (checked in the DTO).
  @Prop({ uppercase: true, trim: true })
  currency?: string;

  @Prop({
    type: [ActivityImageSchema],
    default: [],
    validate: {
      validator: (v: unknown[]) => v.length <= ACTIVITY_MAX_IMAGES,
      message: `An activity can have at most ${ACTIVITY_MAX_IMAGES} images`,
    },
  })
  images: ActivityImage[];
}
export const ActivitySchema = SchemaFactory.createForClass(Activity);
