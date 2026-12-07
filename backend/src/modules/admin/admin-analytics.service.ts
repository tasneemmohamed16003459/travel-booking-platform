import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BookingLifecycleStatus } from '../../common/booking/booking-lifecycle';
import { Airline } from '../airlines/schemas/airline.schema';
import { FlightBooking } from '../flights/schemas/flight-booking.schema';
import { HotelBooking, HotelBookingDocument } from '../hotel/schemas/hotel-booking.schema';
import { Hotel, HotelDocument } from '../hotel/schemas/hotel.schema';
import { BookingType, fromMinorUnits, platformCurrency, toMinorUnits } from '../payments/payments.constants';
import { Refund, RefundDocument } from '../payments/schemas/refund.schema';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';

const DAY_MS = 24 * 60 * 60 * 1000;

// Every status a paid booking can have. Cancelled can only be reached from Confirmed (GEN-11);
// Pending Payment and Expired bookings never earned anything.
const PAID_STATUSES = [
  BookingLifecycleStatus.CONFIRMED,
  BookingLifecycleStatus.COMPLETED,
  BookingLifecycleStatus.CANCELLED,
];

type ProviderType = 'airline' | 'hotel';

// One provider's share of a booking. A hotel booking has one; a flight booking has one per segment.
interface Share {
  type: ProviderType;
  id: string;
  name: string;
  priceMinor: number;
}

interface PaidBooking {
  id: string;
  status: BookingLifecycleStatus;
  refundPercentage?: number;
  shares: Share[];
}

// All amounts are added up in cents, so totals never drift by a rounding error
class Tally {
  bookings = 0;
  cancelledBookings = 0;
  revenueMinor = 0;
  keptMinor = 0;
  refundedMinor = 0;

  countBooking(cancelled: boolean) {
    if (cancelled) this.cancelledBookings += 1;
    else this.bookings += 1;
  }

  addMoney(cancelled: boolean, priceMinor: number, refundMinor: number) {
    this.refundedMinor += refundMinor;
    this.revenueMinor += priceMinor - refundMinor;
    if (cancelled) this.keptMinor += priceMinor - refundMinor;
  }

  toJSON() {
    return {
      bookings: this.bookings,
      cancelledBookings: this.cancelledBookings,
      revenue: fromMinorUnits(this.revenueMinor),
      keptFromCancellations: fromMinorUnits(this.keptMinor),
      refunded: fromMinorUnits(this.refundedMinor),
    };
  }
}

// BON-01: bookings and revenue per provider over a selected period
@Injectable()
export class AdminAnalyticsService {
  constructor(
    @InjectModel(HotelBooking.name) private readonly hotelBookingModel: Model<HotelBookingDocument>,
    @InjectModel(FlightBooking.name) private readonly flightBookingModel: Model<FlightBooking>,
    @InjectModel(Refund.name) private readonly refundModel: Model<RefundDocument>,
    @InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
  ) {}

  async summarize(query: AnalyticsQueryDto) {
    if (query.from && query.to && query.from > query.to) {
      throw new BadRequestException('from must be on or before to');
    }
    const filter = this.paidBookingFilter(query);
    const [hotelBookings, flightBookings] = await Promise.all([
      this.loadHotelBookings(filter),
      this.loadFlightBookings(filter),
    ]);
    const [hotelRefunds, flightRefunds] = await Promise.all([
      this.loadRefunds(BookingType.HOTEL, hotelBookings),
      this.loadRefunds(BookingType.FLIGHT, flightBookings),
    ]);

    const totals = new Tally();
    const providers = new Map<string, { type: ProviderType; id: string; name: string; tally: Tally }>();

    for (const [bookings, refunds] of [
      [hotelBookings, hotelRefunds],
      [flightBookings, flightRefunds],
    ] as const) {
      for (const booking of bookings) {
        const cancelled = booking.status === BookingLifecycleStatus.CANCELLED;
        const priceMinor = booking.shares.reduce((sum, share) => sum + share.priceMinor, 0);
        const refundMinor = this.refundFor(booking, priceMinor, refunds.get(booking.id));
        totals.countBooking(cancelled);
        totals.addMoney(cancelled, priceMinor, refundMinor);

        // A refund is split between the airlines of a booking by price. The last segment takes
        // what is left, so the parts always add up to the whole refund.
        let refundLeft = refundMinor;
        const counted = new Set<string>();
        booking.shares.forEach((share, index) => {
          const isLast = index === booking.shares.length - 1;
          const part = isLast ? refundLeft : Math.round((refundMinor * share.priceMinor) / (priceMinor || 1));
          refundLeft -= part;

          const key = `${share.type}:${share.id}`;
          const provider = providers.get(key) ?? { type: share.type, id: share.id, name: share.name, tally: new Tally() };
          providers.set(key, provider);
          provider.tally.addMoney(cancelled, share.priceMinor, part);
          // A round trip with one airline is one booking for it, not two
          if (!counted.has(key)) provider.tally.countBooking(cancelled);
          counted.add(key);
        });
      }
    }

    return {
      currency: platformCurrency(),
      from: query.from ?? null,
      to: query.to ?? null,
      totals: totals.toJSON(),
      providers: [...providers.values()]
        .map(({ tally, ...provider }) => ({ ...provider, ...tally.toJSON() }))
        .sort((a, b) => b.revenue - a.revenue || b.bookings - a.bookings || a.name.localeCompare(b.name)),
    };
  }

  private paidBookingFilter({ from, to }: AnalyticsQueryDto) {
    // createdAt is the fallback for bookings saved without a confirmation date
    const date = { $ifNull: ['$confirmedAt', '$createdAt'] };
    const conditions = [
      ...(from ? [{ $gte: [date, new Date(from)] }] : []),
      // Up to the start of the next day, so the whole "to" day is included
      ...(to ? [{ $lt: [date, new Date(new Date(to).getTime() + DAY_MS)] }] : []),
    ];
    return {
      status: { $in: PAID_STATUSES },
      currency: platformCurrency(), // PAY-04: never add up different currencies
      ...(conditions.length ? { $expr: { $and: conditions } } : {}),
    };
  }

  private async loadHotelBookings(filter: Record<string, unknown>): Promise<PaidBooking[]> {
    const bookings = await this.hotelBookingModel
      .find(filter)
      .select('hotelId status totalPrice refundPercentage')
      .lean()
      .exec();
    const hotels = await this.hotelModel
      .find({ _id: { $in: bookings.map((b) => b.hotelId) } })
      .select('name')
      .lean()
      .exec();
    const names = new Map(hotels.map((h) => [String(h._id), h.name]));
    return bookings.map((b) => ({
      id: String(b._id),
      status: b.status,
      refundPercentage: b.refundPercentage,
      shares: [
        {
          type: 'hotel',
          id: String(b.hotelId),
          name: names.get(String(b.hotelId)) ?? 'Deleted hotel',
          priceMinor: toMinorUnits(b.totalPrice),
        },
      ],
    }));
  }

  private async loadFlightBookings(filter: Record<string, unknown>): Promise<PaidBooking[]> {
    const bookings = await this.flightBookingModel
      .find(filter)
      .select('status refundPercentage segments.airline segments.airlineName segments.totalPrice')
      .lean()
      .exec();
    const airlines = await this.airlineModel
      .find({ _id: { $in: bookings.flatMap((b) => b.segments.map((s) => s.airline)) } })
      .select('name')
      .lean()
      .exec();
    const names = new Map(airlines.map((a) => [String(a._id), a.name]));
    return bookings.map((b) => ({
      id: String(b._id),
      status: b.status,
      refundPercentage: b.refundPercentage,
      shares: b.segments.map((s) => ({
        type: 'airline' as const,
        id: String(s.airline),
        name: names.get(String(s.airline)) ?? s.airlineName,
        priceMinor: toMinorUnits(s.totalPrice),
      })),
    }));
  }

  // Pending and failed refunds count too: that money is owed to the customer, so it is not revenue
  private async loadRefunds(bookingType: BookingType, bookings: PaidBooking[]) {
    const refunds = await this.refundModel
      .find({ bookingType, bookingId: { $in: bookings.map((b) => b.id) } })
      .select('bookingId amountMinor')
      .lean()
      .exec();
    return new Map(refunds.map((r) => [String(r.bookingId), r.amountMinor]));
  }

  private refundFor(booking: PaidBooking, priceMinor: number, recorded: number | undefined) {
    if (recorded !== undefined) return Math.min(recorded, priceMinor);
    if (booking.status !== BookingLifecycleStatus.CANCELLED) return 0;
    // Cancelled a moment ago and the refund is not recorded yet: use the agreed percentage.
    // With no percentage either, assume nothing was kept.
    return Math.floor((priceMinor * (booking.refundPercentage ?? 100)) / 100);
  }
}
