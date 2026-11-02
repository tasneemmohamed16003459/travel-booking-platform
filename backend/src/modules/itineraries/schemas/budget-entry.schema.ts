import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { BudgetCategory } from '../itinerary.constants';

// ITN-14: one budget line for ONE day (food / accommodation / in-city transport / activities).
// Embedded inside the day it belongs to.
@Schema({ _id: true, timestamps: true })
export class BudgetEntry {
  _id: Types.ObjectId;

  @Prop({ type: String, required: true, enum: Object.values(BudgetCategory) })
  category: BudgetCategory;

  // Non-negative, as ITN-14 requires.
  @Prop({ required: true, min: 0 })
  amount: number;

  // Currency the user entered the amount in. Conversion to the user's
  // preferred currency happens at read time (ITN-18, Phase 2), so we
  // ALWAYS keep the original amount + currency here.
  @Prop({ required: true, uppercase: true, trim: true })
  currency: string;

  @Prop({ trim: true, maxlength: 200 })
  note?: string;
}
export const BudgetEntrySchema = SchemaFactory.createForClass(BudgetEntry);
