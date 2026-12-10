import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type ReviewDocument = Review & Document;

// HTL-26: the longest reply a hotel moderator may write (same limit as a review)
export const REVIEW_REPLY_MAX_LENGTH = 1000;

// HTL-26: the hotel's public answer to a review. Embedded, because it belongs to exactly one
// review and is always read with it. It does not store who wrote it: it speaks for the hotel.
@Schema({ _id: false })
export class ReviewReply {
  @Prop({ required: true, trim: true, maxlength: REVIEW_REPLY_MAX_LENGTH })
  comment: string;

  @Prop({ required: true })
  createdAt: Date;

  // Only set once the reply has been edited
  @Prop()
  editedAt?: Date;
}

export const ReviewReplySchema = SchemaFactory.createForClass(ReviewReply);

// Read by the hotel page and search (HTL-02, HTL-12). Written by the review flow (HTL-23).
@Schema({ timestamps: true })
export class Review {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Hotel', required: true })
  hotelId: Types.ObjectId;

  // Unique: one review per completed reservation
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'HotelBooking', required: true, unique: true })
  bookingId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({
    required: true,
    min: 1,
    max: 5,
    validate: { validator: Number.isInteger, message: 'rating must be an integer' },
  })
  rating: number;

  // HTL-23: optional, at most 1000 characters
  @Prop({ trim: true, maxlength: 1000 })
  comment?: string;

  // GEN-10: hidden by an admin = visible only to the author and admins
  @Prop({ default: false })
  isHidden: boolean;

  // HTL-26: at most one reply per review
  @Prop({ type: ReviewReplySchema })
  reply?: ReviewReply;
}

export const ReviewSchema = SchemaFactory.createForClass(Review);

ReviewSchema.index({ hotelId: 1, createdAt: -1 });
