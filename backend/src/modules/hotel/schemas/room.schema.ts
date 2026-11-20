import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type RoomDocument = Room & Document;

// HTL-04: a bookable range covers startDate up to, but not including, endDate.
// endDate works like a check-out date, so one range may start on the day another ends.
@Schema()
export class AvailabilityRange {
  @Prop({ required: true })
  startDate: Date;

  @Prop({ required: true })
  endDate: Date;
}
export const AvailabilityRangeSchema = SchemaFactory.createForClass(AvailabilityRange);

function withBothDates(ranges: AvailabilityRange[]): AvailabilityRange[] {
  return ranges.filter((range) => range.startDate && range.endDate);
}

function endsAfterStart(ranges: AvailabilityRange[]): boolean {
  return withBothDates(ranges).every((range) => range.endDate > range.startDate);
}

function hasNoOverlaps(ranges: AvailabilityRange[]): boolean {
  const sorted = withBothDates(ranges).sort(
    (a, b) => a.startDate.getTime() - b.startDate.getTime(),
  );
  return sorted.every((range, i) => i === 0 || range.startDate >= sorted[i - 1].endDate);
}

// optimisticConcurrency: two moderators saving the same room get a 409 instead of one overwriting the other
@Schema({ timestamps: true, optimisticConcurrency: true })
export class Room {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Hotel', required: true })
  hotelId: Types.ObjectId;

  // HTL-03: room number or name, unique within the hotel (see index below)
  @Prop({ required: true, trim: true })
  roomNumber: string;

  @Prop({ required: true, trim: true })
  type: string;

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'beds must be an integer' },
  })
  beds: number;

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'maxOccupancy must be an integer' },
  })
  maxOccupancy: number;

  @Prop({
    required: true,
    validate: {
      validator: (price: number) => price > 0,
      message: 'pricePerNight must be greater than 0',
    },
  })
  pricePerNight: number;

  // HTL-04: embedded so that a room and its ranges are always updated atomically
  @Prop({
    type: [AvailabilityRangeSchema],
    default: [],
    validate: [
      { validator: endsAfterStart, message: 'endDate must be after startDate' },
      { validator: hasNoOverlaps, message: 'Availability ranges must not overlap' },
    ],
  })
  availability: AvailabilityRange[];

  // HTL-06: closed by the moderator, same start-inclusive, end-exclusive rule as availability
  @Prop({
    type: [AvailabilityRangeSchema],
    default: [],
    validate: [
      { validator: endsAfterStart, message: 'endDate must be after startDate' },
      { validator: hasNoOverlaps, message: 'Blocked ranges must not overlap' },
    ],
  })
  blockedDates: AvailabilityRange[];

  // HTL-06: deactivated rooms are excluded from search
  @Prop({ default: true })
  isActive: boolean;
}

export const RoomSchema = SchemaFactory.createForClass(Room);

RoomSchema.index({ hotelId: 1, roomNumber: 1 }, { unique: true });
