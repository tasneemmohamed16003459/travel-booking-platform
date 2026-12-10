import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type FavouriteDocument = HydratedDocument<Favourite>;

export enum FavouriteType {
  HOTEL = 'hotel',
  ITINERARY = 'itinerary',
}

// BON-02: one document per saved item. Only the reference is stored, so the list always shows
// the hotel or itinerary as it is now.
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Favourite {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  @Prop({ type: String, required: true, enum: FavouriteType })
  type: FavouriteType;

  // A hotel id or an itinerary id, depending on type
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  item: Types.ObjectId;

  createdAt: Date;
}

export const FavouriteSchema = SchemaFactory.createForClass(Favourite);

// No duplicates, even when the same item is saved twice at the same moment
FavouriteSchema.index({ user: 1, type: 1, item: 1 }, { unique: true });
