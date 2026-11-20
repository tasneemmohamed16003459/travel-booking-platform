import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Room, RoomDocument } from './schemas/room.schema';
import {
  ACTIVE_BOOKING_STATUSES,
  HotelBooking,
  HotelBookingDocument,
  HotelBookingStatus,
} from './schemas/hotel-booking.schema';
import { isRoomBookable, Reservation, RoomRules } from './hotel-availability.util';

export type RoomRecord = Room & RoomRules;

@Injectable()
export class HotelAvailabilityService {
  constructor(
    @InjectModel(Room.name) private roomModel: Model<RoomDocument>,
    @InjectModel(HotelBooking.name) private bookingModel: Model<HotelBookingDocument>,
  ) {}

  findReservations(
    roomIds: Types.ObjectId[],
    start: Date,
    end: Date,
    statuses: HotelBookingStatus[] = ACTIVE_BOOKING_STATUSES,
  ): Promise<Reservation[]> {
    return this.bookingModel
      .find({
        'rooms.roomId': { $in: roomIds },
        status: { $in: statuses },
        checkIn: { $lt: end },
        checkOut: { $gt: start },
        // HTL-18: a hold whose time has run out no longer keeps the room,
        // even before the clean-up job has marked it Expired
        $nor: [{ status: HotelBookingStatus.PENDING_PAYMENT, holdExpiresAt: { $lte: new Date() } }],
      })
      .lean<Reservation[]>()
      .exec();
  }

  // HTL-11: active rooms of these hotels that can be booked for the whole stay
  async findAvailableRooms(
    hotelIds: Types.ObjectId[],
    start: Date,
    end: Date,
  ): Promise<RoomRecord[]> {
    const rooms = await this.roomModel
      .find({ hotelId: { $in: hotelIds }, isActive: true })
      .lean<RoomRecord[]>()
      .exec();
    const reservations = await this.findReservations(rooms.map((room) => room._id), start, end);

    return rooms.filter((room) => isRoomBookable(room, start, end, reservations));
  }
}
