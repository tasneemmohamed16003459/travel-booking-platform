import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Connection, Model, Types } from 'mongoose';
import { paginateArray, skipFor, toPaginated } from '../../common/utils/pagination.util';
import { bookingTransitionFilter } from '../../common/booking/booking-lifecycle';
import { HotelAvailabilityService, RoomRecord } from '../hotel/hotel-availability.service';
import { isRoomBookable, refundPercentageFor, startOfTodayUtc } from '../hotel/hotel-availability.util';
import { HotelService } from '../hotel/hotel.service';
import {
  HotelBooking,
  HotelBookingDocument,
  HotelBookingStatus,
} from '../hotel/schemas/hotel-booking.schema';
import { Hotel, HotelDocument } from '../hotel/schemas/hotel.schema';
import { Review, ReviewDocument } from '../hotel/schemas/review.schema';
import { Room, RoomDocument } from '../hotel/schemas/room.schema';
import {
  BookingPaymentProvider,
  BookingPolicies,
  BookingProviderRegistry,
  PayableBooking,
  PendingBookingFilter,
} from '../payments/booking-provider.registry';
import { BookingType, platformCurrency } from '../payments/payments.constants';
import { PaymentsService } from '../payments/payments.service';
import { AvailableRoomsQueryDto } from './dto/available-rooms-query.dto';
import { CreateHotelBookingDto } from './dto/create-hotel-booking.dto';
import { HotelBookingQueryDto } from './dto/hotel-booking-query.dto';
import { HotelReservationsQueryDto } from './dto/hotel-reservations-query.dto';
import { HOTEL_HOLD_MINUTES } from './hotel-bookings.constants';
import { HotelRoomNight, HotelRoomNightDocument } from './schemas/hotel-room-night.schema';
import { DAY_MS, nightsOf, parseStay, roundMoney } from './stay.util';

type HotelRecord = Hotel & { _id: Types.ObjectId };
type BookingRecord = HotelBooking & { _id: Types.ObjectId };

function isDuplicateKeyError(error: unknown): boolean {
  const err = error as { code?: number; writeErrors?: { code?: number }[] } | null;
  return err?.code === 11000 || Boolean(err?.writeErrors?.some((item) => item.code === 11000));
}

// Which expired holds to release. With no filter, every expired hold is released.
interface ExpiredHoldFilter {
  bookingId?: Types.ObjectId;
  userId?: Types.ObjectId;
  hotelId?: Types.ObjectId;
  roomIds?: Types.ObjectId[];
}

const BOOKING_POPULATE = [
  { path: 'hotelId', select: 'name address cityId countryCode photos checkInTime checkOutTime' },
  { path: 'rooms.roomId', select: 'roomNumber type beds maxOccupancy' },
];

function newReference(): string {
  return `HB-${randomBytes(4).toString('hex').toUpperCase()}`;
}

@Injectable()
export class HotelBookingsService implements BookingPaymentProvider, OnModuleInit {
  private readonly logger = new Logger(HotelBookingsService.name);

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(HotelBooking.name) private bookingModel: Model<HotelBookingDocument>,
    @InjectModel(Hotel.name) private hotelModel: Model<HotelDocument>,
    @InjectModel(Room.name) private roomModel: Model<RoomDocument>,
    @InjectModel(HotelRoomNight.name) private nightModel: Model<HotelRoomNightDocument>,
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
    private readonly hotelService: HotelService,
    private readonly availabilityService: HotelAvailabilityService,
    private readonly paymentsService: PaymentsService,
    private readonly registry: BookingProviderRegistry,
  ) {}

  // Lets the shared payments module take payments and policy acceptance for hotel bookings
  onModuleInit() {
    this.registry.register(BookingType.HOTEL, this);
  }

  // HTL-15: rooms of one hotel that can be booked for the whole stay
  async findAvailableRooms(hotelId: Types.ObjectId, query: AvailableRoomsQueryDto) {
    const { start, end, nights } = parseStay(query.checkIn, query.checkOut);

    const hotel = await this.hotelModel.findById(hotelId).select('name').lean<HotelRecord>().exec();
    if (!hotel) throw new NotFoundException('Hotel not found');

    const rooms = await this.availabilityService.findAvailableRooms([hotelId], start, end);
    const sorted = rooms
      .sort((a, b) => a.pricePerNight - b.pricePerNight || a.roomNumber.localeCompare(b.roomNumber))
      .map((room) => ({
        _id: room._id,
        roomNumber: room.roomNumber,
        type: room.type,
        beds: room.beds,
        maxOccupancy: room.maxOccupancy,
        pricePerNight: room.pricePerNight,
        totalPrice: roundMoney(room.pricePerNight * nights),
      }));
    const totalCapacity = sorted.reduce((sum, room) => sum + room.maxOccupancy, 0);

    return {
      hotelId,
      hotelName: hotel.name,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      nights,
      currency: platformCurrency(),
      totalCapacity,
      fitsGuests: query.guests ? totalCapacity >= query.guests : null,
      rooms: paginateArray(sorted, query),
    };
  }

  // HTL-16, HTL-18: holds one or more rooms of one hotel as a single Pending Payment booking
  async create(dto: CreateHotelBookingDto, userId: string) {
    const { start, end, nights } = parseStay(dto.checkIn, dto.checkOut);
    const hotelId = new Types.ObjectId(dto.hotelId);
    const assignments = new Map(
      dto.guestAssignments.map((assignment) => [assignment.roomId, assignment]),
    );
    const roomIds = dto.guestAssignments.map((assignment) => new Types.ObjectId(assignment.roomId));
    const totalAdults = dto.guestAssignments.reduce((sum, assignment) => sum + assignment.adults, 0);
    const totalGuests = dto.guestAssignments.reduce(
      (sum, assignment) => sum + assignment.adults + (assignment.childrenAges?.length ?? 0),
      0,
    );

    if (totalAdults < 1) throw new BadRequestException('At least one adult is required for the reservation');

    const hotel = await this.hotelModel.findById(hotelId).lean<HotelRecord>().exec();
    if (!hotel) throw new NotFoundException('Hotel not found');
    const rooms = await this.roomModel.find({ _id: { $in: roomIds } }).lean<RoomRecord[]>().exec();
    if (rooms.length !== roomIds.length) throw new NotFoundException('One or more rooms were not found');
    if (rooms.some((room) => !room.hotelId.equals(hotelId))) {
      throw new BadRequestException('All selected rooms must belong to the same hotel');
    }

    for (const room of rooms) {
      const assignment = assignments.get(room._id.toString());
      if (!assignment) throw new BadRequestException(`Room ${room.roomNumber} needs a guest assignment`);
      const roomGuestCount = assignment.adults + (assignment.childrenAges?.length ?? 0);
      if (roomGuestCount < 1) {
        throw new BadRequestException(`Room ${room.roomNumber} must have at least one guest`);
      }
      if (roomGuestCount > room.maxOccupancy) {
        throw new BadRequestException(`Room ${room.roomNumber} sleeps at most ${room.maxOccupancy} guests`);
      }
    }

    // Release expired holds on these rooms first, so their nights can be booked again
    await this.releaseExpiredHolds({ roomIds });

    // A friendly early check with a clear message. The transaction below is what guarantees it.
    const available = await this.availabilityService.findAvailableRooms([hotelId], start, end);
    const unavailable = rooms.filter((room) => !available.some((a) => a._id.equals(room._id)));
    if (unavailable.length > 0) {
      const numbers = unavailable.map((room) => room.roomNumber).join(', ');
      throw new ConflictException(`Room ${numbers} is not available for these dates`);
    }

    const bookingId = new Types.ObjectId();
    const holdExpiresAt = new Date(Date.now() + HOTEL_HOLD_MINUTES * 60 * 1000);
    const session = await this.connection.startSession();

    try {
      // HTL-18: everything below succeeds together or not at all, so a multi-room booking
      // can never end up holding only some of its rooms
      await session.withTransaction(async () => {
        // Bumping the version means a moderator who edits or blocks one of these rooms at the same
        // moment gets a conflict instead of silently overlapping this booking (HTL-04, HTL-06)
        await this.roomModel.updateMany({ _id: { $in: roomIds } }, { $inc: { __v: 1 } }, { session });

        const fresh = await this.roomModel
          .find({ _id: { $in: roomIds } })
          .session(session)
          .lean<RoomRecord[]>()
          .exec();
        if (
          fresh.length !== roomIds.length ||
          fresh.some((room) => {
            const assignment = assignments.get(room._id.toString());
            if (!assignment) return true;
            const roomGuestCount = assignment.adults + (assignment.childrenAges?.length ?? 0);
            return roomGuestCount > room.maxOccupancy || !isRoomBookable(room, start, end, []);
          })
        ) {
          throw new ConflictException('One or more rooms were just changed and are no longer available');
        }

        // The unique index on (roomId, night) rejects this if anyone already holds one of these nights
        const stayNights = nightsOf(start, end);
        await this.nightModel.insertMany(
          roomIds.flatMap((roomId) => stayNights.map((night) => ({ roomId, night, bookingId }))),
          { session },
        );

        const pricePerNightTotal = fresh.reduce((sum, room) => sum + room.pricePerNight, 0);
        await this.bookingModel.create(
          [
            {
              _id: bookingId,
              reference: newReference(),
              userId: new Types.ObjectId(userId),
              hotelId,
              // HTL-05: each room's price is copied now, so later price edits never change this booking
              rooms: fresh.map((room) => {
                const assignment = assignments.get(room._id.toString());
                if (!assignment) throw new ConflictException('A selected room is missing its guest assignment');
                return {
                  roomId: room._id,
                  pricePerNight: room.pricePerNight,
                  adults: assignment.adults,
                  childrenAges: assignment.childrenAges ?? [],
                };
              }),
              checkIn: start,
              checkOut: end,
              guests: totalGuests,
              nights,
              totalPrice: roundMoney(pricePerNightTotal * nights),
              currency: platformCurrency(),
              status: HotelBookingStatus.PENDING_PAYMENT,
              holdExpiresAt,
              policySnapshot: {
                checkInTime: hotel.checkInTime,
                checkOutTime: hotel.checkOutTime,
                cancellationPolicy: hotel.cancellationPolicy,
              },
            },
          ],
          { session },
        );
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          'Another guest has just reserved one of these rooms for these dates. Please choose other rooms or dates.',
        );
      }
      throw error;
    } finally {
      await session.endSession();
    }

    const booking = await this.findOwnedBooking(bookingId, userId);
    return {
      ...booking,
      nextSteps: [
        `GET /api/bookings/hotel/${bookingId.toString()}/policies`,
        `POST /api/bookings/hotel/${bookingId.toString()}/accept-policies`,
        'POST /api/payments',
      ],
    };
  }

  // HTL-20
  async listMine(userId: string, query: HotelBookingQueryDto) {
    const owner = new Types.ObjectId(userId);
    await this.releaseExpiredHolds({ userId: owner });
    await this.completeFinishedStays();

    const today = startOfTodayUtc();
    const [upcoming, past, cancelled, expired] = await Promise.all([
      this.listMineGroup(owner, [HotelBookingStatus.PENDING_PAYMENT, HotelBookingStatus.CONFIRMED], query, {
        checkOut: { $gt: today },
      }),
      this.listMineGroup(owner, [HotelBookingStatus.COMPLETED], query),
      this.listMineGroup(owner, [HotelBookingStatus.CANCELLED], query),
      this.listMineGroup(owner, [HotelBookingStatus.EXPIRED], query),
    ]);

    return { upcoming, past, cancelled, expired };
  }

  // HTL-20: one booking with its payment and refund status (PAY-01, PAY-03), and the
  // guest's own review if they wrote one (HTL-23), so the frontend can offer to edit it
  async findMine(bookingId: Types.ObjectId, userId: string) {
    await this.getOwnedBooking(bookingId.toString(), userId);
    await this.releaseExpiredHolds({ bookingId });
    await this.completeFinishedStays();
    const booking = await this.findOwnedBooking(bookingId, userId);
    const [billing, review] = await Promise.all([
      this.paymentsService.findForBooking(BookingType.HOTEL, bookingId.toString()),
      this.reviewModel
        .findOne({ bookingId, userId: new Types.ObjectId(userId) })
        .select('rating comment isHidden createdAt updatedAt')
        .lean()
        .exec(),
    ]);
    return { ...booking, ...billing, review: review ?? null };
  }

  // HTL-21, PAY-03
  async cancel(bookingId: Types.ObjectId, userId: string) {
    await this.releaseExpiredHolds({ bookingId });
    const booking = await this.getOwnedBooking(bookingId.toString(), userId);
    const now = new Date();

    if (booking.status !== HotelBookingStatus.CONFIRMED) {
      throw new ConflictException(`A booking that is ${booking.status} cannot be cancelled`);
    }
    if (booking.checkIn <= now) {
      throw new BadRequestException('This stay has already started and can no longer be cancelled');
    }

    // HTL-10: refund from the policy the guest accepted, not the hotel's current one
    const daysBeforeCheckIn = Math.floor((booking.checkIn.getTime() - now.getTime()) / DAY_MS);
    const refundPercentage = refundPercentageFor(booking.policySnapshot.cancellationPolicy, daysBeforeCheckIn);

    // GEN-11: commit the status and room release together. A retry or a racing
    // cancellation cannot release inventory twice or leave terminal bookings holding rooms.
    const cancelled = await this.connection.transaction(async (session) => {
      const changed = await this.bookingModel.findOneAndUpdate(
        {
          _id: bookingId,
          userId: booking.userId,
          ...bookingTransitionFilter(HotelBookingStatus.CONFIRMED, HotelBookingStatus.CANCELLED),
          checkIn: { $gt: new Date() },
        },
        { status: HotelBookingStatus.CANCELLED, cancelledAt: now, refundPercentage },
        { returnDocument: 'after', session },
      );
      if (!changed) throw new ConflictException('This booking has just changed. Please reload it.');
      await this.nightModel.deleteMany({ bookingId }, { session });
      return changed.toObject();
    });

    const refund = await this.paymentsService.refundBooking(
      BookingType.HOTEL,
      bookingId.toString(),
      refundPercentage,
      `Cancelled ${daysBeforeCheckIn} day(s) before check-in: ${refundPercentage}% refund under the hotel policy`,
    );

    return {
      message: `Booking cancelled. ${refundPercentage}% of the payment will be refunded.`,
      daysBeforeCheckIn,
      refundPercentage,
      booking: cancelled,
      refund,
    };
  }

  // HTL-18: the guest gives up an unpaid hold (for example to change guests). It ends the
  // same way as a hold whose time ran out: Expired, rooms freed, open payment cancelled.
  async release(bookingId: Types.ObjectId, userId: string) {
    const booking = await this.getOwnedBooking(bookingId.toString(), userId);
    if (booking.status !== HotelBookingStatus.PENDING_PAYMENT) {
      throw new ConflictException(`A booking that is ${booking.status} cannot be released`);
    }

    const released = await this.connection.transaction(async (session) => {
      const changed = await this.bookingModel.findOneAndUpdate(
        {
          _id: bookingId,
          userId: booking.userId,
          ...bookingTransitionFilter(HotelBookingStatus.PENDING_PAYMENT, HotelBookingStatus.EXPIRED),
        },
        { status: HotelBookingStatus.EXPIRED },
        { session },
      );
      if (!changed) return false;
      await this.nightModel.deleteMany({ bookingId }, { session });
      return true;
    });
    if (!released) throw new ConflictException('This booking has just changed. Please reload it.');

    await this.paymentsService.cancelOpenPayments(BookingType.HOTEL, bookingId.toString());
    return {
      message: 'Hold released. The rooms are free again.',
      bookingId,
      status: HotelBookingStatus.EXPIRED,
    };
  }

  // HTL-22: reservations of the moderator's own hotel
  async listForHotel(hotelId: Types.ObjectId, userId: string, query: HotelReservationsQueryDto) {
    await this.hotelService.getManagedHotel(hotelId, userId);
    await this.releaseExpiredHolds({ hotelId });

    const filter = {
      hotelId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.from ? { checkOut: { $gt: new Date(query.from) } } : {}),
      ...(query.to ? { checkIn: { $lt: new Date(query.to) } } : {}),
    };
    const [items, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .sort({ checkIn: 1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .populate([
          { path: 'userId', select: 'name email' },
          { path: 'rooms.roomId', select: 'roomNumber type' },
        ])
        .lean()
        .exec(),
      this.bookingModel.countDocuments(filter),
    ]);
    return toPaginated(items, total, query);
  }

  // HTL-18: marks holds whose time has run out as Expired and frees their rooms.
  // Safe to run on several servers at once: each booking is only expired by one of them.
  async releaseExpiredHolds(filter: ExpiredHoldFilter = {}): Promise<number> {
    const expiryFilter = bookingTransitionFilter(
      HotelBookingStatus.PENDING_PAYMENT,
      HotelBookingStatus.EXPIRED,
    );
    const expired = await this.bookingModel
      .find({
        ...expiryFilter,
        holdExpiresAt: { $lte: new Date() },
        ...(filter.bookingId ? { _id: filter.bookingId } : {}),
        ...(filter.userId ? { userId: filter.userId } : {}),
        ...(filter.hotelId ? { hotelId: filter.hotelId } : {}),
        ...(filter.roomIds ? { 'rooms.roomId': { $in: filter.roomIds } } : {}),
      })
      .select('_id')
      .lean<{ _id: Types.ObjectId }[]>()
      .exec();

    let released = 0;
    for (const { _id } of expired) {
      const updated = await this.connection.transaction(async (session) => {
        const changed = await this.bookingModel.findOneAndUpdate(
          {
            _id,
            ...expiryFilter,
            holdExpiresAt: { $lte: new Date() },
          },
          { status: HotelBookingStatus.EXPIRED },
          { session },
        );
        if (!changed) return false;
        await this.nightModel.deleteMany({ bookingId: _id }, { session });
        return true;
      });
      if (!updated) continue;
      await this.paymentsService.cancelOpenPayments(BookingType.HOTEL, _id.toString());
      released++;
    }
    return released;
  }

  // Confirmed stays whose check-out date has arrived become Completed (used later for reviews, HTL-23)
  async completeFinishedStays(): Promise<number> {
    const result = await this.bookingModel.updateMany(
      {
        ...bookingTransitionFilter(HotelBookingStatus.CONFIRMED, HotelBookingStatus.COMPLETED),
        checkOut: { $lte: startOfTodayUtc() },
      },
      { status: HotelBookingStatus.COMPLETED, completedAt: new Date() },
    );
    return result.modifiedCount;
  }

  // ----- BookingPaymentProvider: called by the shared payments module -----

  async getPayableBooking(bookingId: string): Promise<PayableBooking | null> {
    await this.releaseExpiredHolds({ bookingId: new Types.ObjectId(bookingId) });
    const booking = await this.bookingModel.findById(bookingId).lean<BookingRecord>().exec();
    if (!booking) return null;

    return {
      bookingId: booking._id.toString(),
      reference: booking.reference,
      userId: booking.userId.toString(),
      amount: booking.totalPrice,
      currency: booking.currency,
      awaitingPayment: booking.status === HotelBookingStatus.PENDING_PAYMENT,
      holdExpiresAt: booking.holdExpiresAt,
      policiesAcceptedAt: booking.policiesAcceptedAt,
    };
  }

  // PAY-02
  async getPolicies(bookingId: string, userId: string): Promise<BookingPolicies> {
    await this.getOwnedBooking(bookingId, userId);
    await this.releaseExpiredHolds({ bookingId: new Types.ObjectId(bookingId) });
    const booking = await this.getOwnedBooking(bookingId, userId);
    return this.toPolicies(booking);
  }

  // PAY-02: stores when the guest accepted. The first acceptance time is kept.
  async acceptPolicies(bookingId: string, userId: string): Promise<BookingPolicies> {
    await this.getOwnedBooking(bookingId, userId);
    await this.releaseExpiredHolds({ bookingId: new Types.ObjectId(bookingId) });
    const booking = await this.getOwnedBooking(bookingId, userId);
    if (booking.status !== HotelBookingStatus.PENDING_PAYMENT) {
      throw new ConflictException('Policies can only be accepted while the booking is awaiting payment');
    }
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
      throw new ConflictException('The hold on this booking has expired. Please make a new booking.');
    }

    const updated = await this.bookingModel
      .findOneAndUpdate(
        {
          _id: booking._id,
          status: HotelBookingStatus.PENDING_PAYMENT,
          holdExpiresAt: { $gt: new Date() },
        },
        [{ $set: { policiesAcceptedAt: { $ifNull: ['$policiesAcceptedAt', new Date()] } } }],
        { returnDocument: 'after', updatePipeline: true },
      )
      .lean<BookingRecord>()
      .exec();

    if (!updated) throw new ConflictException('The booking changed or its hold expired');
    return this.toPolicies(updated);
  }

  // HTL-17: confirm the reservation after payment succeeds, while its room hold is valid.
  async confirmPaidBooking(
    bookingId: string,
    paymentId: string,
    transitionFilter: PendingBookingFilter = bookingTransitionFilter(
      HotelBookingStatus.PENDING_PAYMENT,
      HotelBookingStatus.CONFIRMED,
    ),
  ): Promise<boolean> {
    const confirmationFilter = bookingTransitionFilter(
      transitionFilter.status,
      HotelBookingStatus.CONFIRMED,
    );
    await this.releaseExpiredHolds({ bookingId: new Types.ObjectId(bookingId) });
    const now = new Date();
    const confirmed = await this.bookingModel.findOneAndUpdate(
      {
        _id: bookingId,
        ...confirmationFilter,
        holdExpiresAt: { $gt: now },
        policiesAcceptedAt: { $ne: null },
      },
      {
        status: HotelBookingStatus.CONFIRMED,
        confirmedAt: now,
        paymentId: new Types.ObjectId(paymentId),
        holdExpiresAt: null,
      },
      { returnDocument: 'after' },
    );
    if (confirmed) {
      this.logger.log(`Hotel booking ${confirmed.reference} confirmed`);
      return true;
    }

    // A completed booking also acknowledges a retry of its own paid callback.
    const current = await this.bookingModel.findById(bookingId).lean<BookingRecord>().exec();
    return Boolean(
      current && [HotelBookingStatus.CONFIRMED, HotelBookingStatus.COMPLETED].includes(current.status)
      && current.paymentId?.equals(paymentId),
    );
  }

  // ----- helpers -----

  private async getOwnedBooking(bookingId: string, userId: string): Promise<BookingRecord> {
    const booking = await this.bookingModel.findById(bookingId).lean<BookingRecord>().exec();
    // 404 rather than 403, so users cannot find out which booking ids exist
    if (!booking || !booking.userId.equals(userId)) throw new NotFoundException('Booking not found');
    return booking;
  }

  private async listMineGroup(
    userId: Types.ObjectId,
    statuses: HotelBookingStatus[],
    query: HotelBookingQueryDto,
    conditions: Record<string, unknown> = {},
  ) {
    const status = query.status
      ? statuses.includes(query.status)
        ? query.status
        : { $in: [] }
      : { $in: statuses };
    const filter = { userId, status, ...conditions };
    const [items, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .populate(BOOKING_POPULATE)
        .lean()
        .exec(),
      this.bookingModel.countDocuments(filter),
    ]);
    return toPaginated(items, total, query);
  }

  private async findOwnedBooking(bookingId: Types.ObjectId, userId: string) {
    const booking = await this.bookingModel
      .findOne({ _id: bookingId, userId: new Types.ObjectId(userId) })
      .populate(BOOKING_POPULATE)
      .lean()
      .exec();
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  private toPolicies(booking: BookingRecord): BookingPolicies {
    const tiers = [...booking.policySnapshot.cancellationPolicy].sort(
      (a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn,
    );

    return {
      bookingType: BookingType.HOTEL,
      bookingId: booking._id.toString(),
      reference: booking.reference,
      amount: booking.totalPrice,
      currency: booking.currency,
      policies: {
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        nights: booking.nights,
        checkInTime: booking.policySnapshot.checkInTime,
        checkOutTime: booking.policySnapshot.checkOutTime,
        cancellationPolicy: tiers.map((tier) => ({
          daysBeforeCheckIn: tier.daysBeforeCheckIn,
          refundPercentage: tier.refundPercentage,
          description: `Cancel ${tier.daysBeforeCheckIn} or more days before check-in: ${tier.refundPercentage}% refund`,
        })),
        otherCancellations: 'Cancellations not covered by a tier above are not refunded',
        holdExpiresAt: booking.holdExpiresAt,
      },
      accepted: Boolean(booking.policiesAcceptedAt),
      acceptedAt: booking.policiesAcceptedAt ?? null,
    };
  }
}
