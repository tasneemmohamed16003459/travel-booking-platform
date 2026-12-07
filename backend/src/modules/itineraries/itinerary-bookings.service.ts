import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { BookingLifecycleStatus } from '../../common/booking/booking-lifecycle';
import { toLocalTime } from '../../common/utils/timezone.util';
import { FlightBooking } from '../flights/schemas/flight-booking.schema';
import { HotelBooking } from '../hotel/schemas/hotel-booking.schema';
import { Hotel } from '../hotel/schemas/hotel.schema';
import { BookingType } from '../payments/payments.constants';
import { LinkBookingDto } from './dto/link-booking.dto';
import { ItinerariesService } from './itineraries.service';
import { toDateOnly } from './itinerary-view.util';
import { ItineraryDocument } from './schemas/itinerary.schema';

// What the itinerary pages and the PDF show about a booking
export interface BookingSummary {
  bookingType: BookingType;
  bookingId: string;
  reference: string;
  status: BookingLifecycleStatus;
  title: string;
  details: string[];
  startDate: string; // YYYY-MM-DD: departure (airport's local date) or check-in
  price: number;
  currency: string;
  inBudget: boolean;
}

export interface LinkedBookingView extends BookingSummary {
  _id: string; // the link, used to remove it
  dayId: string;
}

// A cancelled or expired booking stays visible but no longer counts in the budget
const COUNTED = [BookingLifecycleStatus.CONFIRMED, BookingLifecycleStatus.COMPLETED];

// ITN-27: links the owner's booked flights and hotels to itinerary days.
// Every query also filters by the itinerary's owner, so other people's bookings never show.
@Injectable()
export class ItineraryBookingsService {
  constructor(
    @InjectModel(FlightBooking.name) private readonly flightBookings: Model<FlightBooking>,
    @InjectModel(HotelBooking.name) private readonly hotelBookings: Model<HotelBooking>,
    @InjectModel(Hotel.name) private readonly hotels: Model<Hotel>,
    private readonly itineraries: ItinerariesService,
  ) {}

  // The linked bookings, and the Confirmed ones that can still be linked
  async list(id: Types.ObjectId, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    const confirmed = { status: BookingLifecycleStatus.CONFIRMED };
    const [linked, mine] = await Promise.all([
      this.linked(itinerary),
      this.find(itinerary.owner, confirmed, confirmed),
    ]);
    const taken = new Set(linked.map((booking) => booking.bookingId));
    return { linked, available: mine.filter((booking) => !taken.has(booking.bookingId)) };
  }

  async link(id: Types.ObjectId, dto: LinkBookingDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    if (!itinerary.days.some((day: any) => day._id.equals(dto.dayId))) {
      throw new BadRequestException('dayId is not a day of this itinerary');
    }
    const bookingId = new Types.ObjectId(dto.bookingId);
    const [booking] = await this.findByIds(itinerary.owner, [{ bookingType: dto.bookingType, bookingId }]);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== BookingLifecycleStatus.CONFIRMED) {
      throw new ConflictException('Only Confirmed bookings can be attached to an itinerary');
    }
    if (itinerary.bookings.some((link) => link.bookingId.equals(bookingId))) {
      throw new ConflictException('This booking is already attached to this itinerary');
    }
    itinerary.bookings.push({
      dayId: new Types.ObjectId(dto.dayId),
      bookingType: dto.bookingType,
      bookingId,
    } as any);
    // Optimistic concurrency: of two simultaneous requests, the second save gets a 409
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  // Removes the link only; the booking itself is never changed
  async unlink(id: Types.ObjectId, linkId: Types.ObjectId, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    const remaining = itinerary.bookings.filter((link) => !link._id.equals(linkId));
    if (remaining.length === itinerary.bookings.length) {
      throw new NotFoundException('This booking is not attached to this itinerary');
    }
    itinerary.bookings = remaining;
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  // OWNER ONLY: callers must have checked that the itinerary belongs to the current user
  async linked(itinerary: ItineraryDocument): Promise<LinkedBookingView[]> {
    const links = itinerary.bookings ?? [];
    if (!links.length) return [];
    const bookings = await this.findByIds(itinerary.owner, links);
    return bookings.map((booking) => {
      const link = links.find((item) => String(item.bookingId) === booking.bookingId)!;
      return { ...booking, _id: String(link._id), dayId: String(link.dayId) };
    });
  }

  // ---------- helpers ----------

  private findByIds(owner: Types.ObjectId, links: { bookingType: BookingType; bookingId: Types.ObjectId }[]) {
    const ids = (type: BookingType) => ({
      _id: { $in: links.filter((link) => link.bookingType === type).map((link) => link.bookingId) },
    });
    return this.find(owner, ids(BookingType.FLIGHT), ids(BookingType.HOTEL));
  }

  // The owner's bookings, earliest first
  private async find(owner: Types.ObjectId, flightFilter: object, hotelFilter: object): Promise<BookingSummary[]> {
    const [flights, stays] = await Promise.all([
      this.flightBookings.find({ ...flightFilter, user: owner }).lean(),
      this.hotelBookings.find({ ...hotelFilter, userId: owner }).lean(),
    ]);
    const hotels = await this.hotels
      .find({ _id: { $in: stays.map((stay) => stay.hotelId) } })
      .select('name')
      .lean();
    const hotelNames = new Map(hotels.map((hotel) => [String(hotel._id), hotel.name]));
    return [
      ...flights.map((booking) => this.flightSummary(booking)),
      ...stays.map((booking) => this.hotelSummary(booking, hotelNames.get(String(booking.hotelId)))),
    ].sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  private flightSummary(booking: FlightBooking & { _id: Types.ObjectId }): BookingSummary {
    const { segments } = booking;
    // GEN-06: flight times are always local to the airport
    const departure = (segment: (typeof segments)[number]) =>
      toLocalTime(segment.departureTime, segment.origin.timezone).slice(0, 16).replace('T', ' ');
    return {
      bookingType: BookingType.FLIGHT,
      bookingId: String(booking._id),
      reference: booking.bookingReference,
      status: booking.status,
      title: `Flight ${segments.map((s) => `${s.origin.iataCode} to ${s.destination.iataCode}`).join(', ')}`,
      details: segments.map(
        (s) => `${s.airlineName} ${s.flightNumber}, departs ${s.origin.iataCode} ${departure(s)} (local time)`,
      ),
      startDate: departure(segments[0]).slice(0, 10),
      price: booking.totalPrice,
      currency: booking.currency,
      inBudget: COUNTED.includes(booking.status),
    };
  }

  private hotelSummary(booking: HotelBooking & { _id: Types.ObjectId }, hotelName = 'Hotel'): BookingSummary {
    const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
    return {
      bookingType: BookingType.HOTEL,
      bookingId: String(booking._id),
      reference: booking.reference,
      status: booking.status,
      title: hotelName,
      details: [
        `${toDateOnly(booking.checkIn)} to ${toDateOnly(booking.checkOut)}, ` +
          `${plural(booking.nights, 'night')}, ${plural(booking.guests, 'guest')}`,
      ],
      startDate: toDateOnly(booking.checkIn),
      price: booking.totalPrice,
      currency: booking.currency,
      inBudget: COUNTED.includes(booking.status),
    };
  }
}
