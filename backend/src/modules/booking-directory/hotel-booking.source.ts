import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  HotelBooking,
  HotelBookingDocument,
  HotelBookingStatus,
} from '../hotel/schemas/hotel-booking.schema';
import { BookingType } from '../payments/payments.constants';
import { BookingDirectory, BookingListFilter, BookingSource, DirectoryBooking } from './booking-directory';

// ACC-12, ACC-17: hotel reservations in the booking directory
@Injectable()
export class HotelBookingSource implements BookingSource, OnModuleInit {
  constructor(
    @InjectModel(HotelBooking.name) private hotelBookingModel: Model<HotelBookingDocument>,
    private readonly directory: BookingDirectory,
  ) {}

  onModuleInit() {
    this.directory.register(BookingType.HOTEL, this);
  }

  async list(filter: BookingListFilter, skip: number, limit: number) {
    const query: Record<string, any> = {};
    if (filter.status) query.status = filter.status;
    if (filter.from || filter.to) {
      query.checkIn = {};
      if (filter.from) query.checkIn.$gte = filter.from;
      if (filter.to) query.checkIn.$lte = filter.to;
    }

    const [bookings, total] = await Promise.all([
      this.hotelBookingModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'name email')
        .populate('hotelId', 'name cityId')
        .lean()
        .exec(),
      this.hotelBookingModel.countDocuments(query),
    ]);

    const items: DirectoryBooking[] = bookings.map((booking: any) => ({
      type: BookingType.HOTEL,
      bookingId: booking._id.toString(),
      reference: booking.reference,
      status: booking.status,
      user: booking.userId,
      startDate: booking.checkIn,
      endDate: booking.checkOut,
      totalPrice: booking.totalPrice,
      currency: booking.currency,
      createdAt: booking.createdAt,
      details: {
        hotel: booking.hotelId,
        rooms: booking.rooms?.length ?? 0,
        nights: booking.nights,
        guests: booking.guests,
      },
    }));

    return { items, total };
  }

  // A stay counts as upcoming until its check-out date has passed
  countUpcomingConfirmed(userId: Types.ObjectId) {
    return this.hotelBookingModel.countDocuments({
      userId,
      status: HotelBookingStatus.CONFIRMED,
      checkOut: { $gt: new Date() },
    });
  }
}