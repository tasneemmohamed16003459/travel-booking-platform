import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  BookingDirectory,
  BookingListFilter,
  BookingSource,
  DirectoryBooking,
} from '../booking-directory/booking-directory';
import {
  FlightBooking,
  FlightBookingStatus,
} from '../flights/schemas/flight-booking.schema';
import { BookingType } from '../payments/payments.constants';

@Injectable()
export class FlightBookingSource implements BookingSource, OnModuleInit {
  constructor(
    @InjectModel(FlightBooking.name)
    private readonly model: Model<FlightBooking>,
    private readonly directory: BookingDirectory,
  ) {}
  onModuleInit() {
    this.directory.register(BookingType.FLIGHT, this);
  }

  async list(filter: BookingListFilter, skip: number, limit: number) {
    const query: Record<string, unknown> = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.from || filter.to
        ? {
            departureTime: {
              ...(filter.from ? { $gte: filter.from } : {}),
              ...(filter.to ? { $lte: filter.to } : {}),
            },
          }
        : {}),
    };
    const [bookings, total] = await Promise.all([
      this.model
        .find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email')
        .lean(),
      this.model.countDocuments(query),
    ]);
    const items: DirectoryBooking[] = bookings.map((booking) => ({
      type: BookingType.FLIGHT,
      bookingId: booking._id.toString(),
      reference: booking.bookingReference,
      status: booking.status,
      user: booking.user,
      startDate: booking.departureTime,
      endDate: booking.arrivalTime,
      totalPrice: booking.totalPrice,
      currency: booking.currency,
      createdAt: booking.createdAt,
      details: {
        segments: booking.segments,
        seats: booking.seats,
        passengers: booking.passengers.length,
      },
    }));
    return { items, total };
  }

  countUpcomingConfirmed(userId: Types.ObjectId) {
    return this.model.countDocuments({
      user: userId,
      status: FlightBookingStatus.CONFIRMED,
      arrivalTime: { $gt: new Date() },
    });
  }
}
