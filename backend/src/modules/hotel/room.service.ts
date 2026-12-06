import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { providedFields } from '../../common/utils/provided-fields.util';
import { CreateRoomDto } from './dto/create-room.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { DateRangeDto } from './dto/date-range.dto';
import { RoomConflictsQueryDto } from './dto/room-conflicts-query.dto';
import { RoomStatusQueryDto } from './dto/room-status-query.dto';
import { UpdateRoomAvailabilityDto } from './dto/update-room-availability.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { HotelAvailabilityService, RoomRecord } from './hotel-availability.service';
import {
  buildRoomCalendar,
  DateRange,
  isRangeCovered,
  nightsBetween,
  rangesOverlap,
  startOfTodayUtc,
} from './hotel-availability.util';
import { HotelService } from './hotel.service';
import {
  HotelBooking,
  HotelBookingDocument,
  OCCUPYING_BOOKING_STATUSES,
} from './schemas/hotel-booking.schema';
import { Room, RoomDocument } from './schemas/room.schema';

const MAX_STATUS_RANGE_NIGHTS = 366;
const FAR_FUTURE = new Date('9999-12-31');

function toDateRange(range: DateRangeDto): DateRange {
  return { startDate: new Date(range.startDate), endDate: new Date(range.endDate) };
}

@Injectable()
export class RoomService {
  constructor(
    @InjectModel(Room.name) private roomModel: Model<RoomDocument>,
    @InjectModel(HotelBooking.name) private bookingModel: Model<HotelBookingDocument>,
    private readonly hotelService: HotelService,
    private readonly availabilityService: HotelAvailabilityService,
  ) {}

  // HTL-03
  async create(hotelId: Types.ObjectId, dto: CreateRoomDto, userId: string) {
    await this.hotelService.getManagedHotel(hotelId, userId);
    return new this.roomModel({ ...dto, hotelId }).save();
  }

  // HTL-05: reservations keep the price copied when booking, so a change here cannot affect them
  async update(hotelId: Types.ObjectId, roomId: Types.ObjectId, dto: UpdateRoomDto, userId: string) {
    const room = await this.getManagedRoom(hotelId, roomId, userId);
    room.set(providedFields(dto));
    return room.save();
  }

  // HTL-04
  async addAvailability(
    hotelId: Types.ObjectId,
    roomId: Types.ObjectId,
    dto: DateRangeDto,
    userId: string,
  ) {
    const room = await this.getManagedRoom(hotelId, roomId, userId);
    room.availability.push(toDateRange(dto));
    return room.save();
  }

  // HTL-05, HTL-06: each list that is sent replaces the stored one
  async updateAvailability(
    hotelId: Types.ObjectId,
    roomId: Types.ObjectId,
    dto: UpdateRoomAvailabilityDto,
    userId: string,
  ) {
    const room = await this.getManagedRoom(hotelId, roomId, userId);
    const reservations = await this.findCurrentReservations(roomId);

    if (dto.availability) {
      const availability = dto.availability.map(toDateRange);
      const uncovered = reservations.find(
        (r) => !isRangeCovered(availability, r.checkIn, r.checkOut),
      );
      if (uncovered) {
        throw new ConflictException(
          `Availability cannot be removed for dates held by reservation ${uncovered.reference}`,
        );
      }
      room.availability = availability;
    }

    if (dto.blockedDates) {
      const blockedDates = dto.blockedDates.map(toDateRange);
      const overlapping = reservations.find((r) =>
        blockedDates.some((b) => rangesOverlap(b.startDate, b.endDate, r.checkIn, r.checkOut)),
      );
      if (overlapping) {
        throw new ConflictException(
          `These dates overlap reservation ${overlapping.reference} and cannot be blocked`,
        );
      }
      room.blockedDates = blockedDates;
    }

    return room.save();
  }

  // HTL-06
  async setActive(
    hotelId: Types.ObjectId,
    roomId: Types.ObjectId,
    isActive: boolean,
    userId: string,
  ) {
    const room = await this.getManagedRoom(hotelId, roomId, userId);

    if (!isActive) {
      const reservations = await this.findCurrentReservations(roomId);
      if (reservations.length > 0) {
        throw new ConflictException(
          'This room has Confirmed or Pending Payment reservations and cannot be deactivated',
        );
      }
    }

    room.isActive = isActive;
    return room.save();
  }

  // HTL-06: any reservation in any state, including a cancelled one, prevents deletion
  async remove(hotelId: Types.ObjectId, roomId: Types.ObjectId, userId: string) {
    const room = await this.getManagedRoom(hotelId, roomId, userId);

    if (await this.bookingModel.exists({ 'rooms.roomId': roomId })) {
      throw new ConflictException(
        'Only rooms that have never been reserved can be deleted. Deactivate this room instead.',
      );
    }

    await room.deleteOne();
    return { message: 'Room deleted successfully' };
  }

  // HTL-08
  async getStatuses(hotelId: Types.ObjectId, query: RoomStatusQueryDto, userId: string) {
    await this.hotelService.getManagedHotel(hotelId, userId);

    const start = new Date(query.startDate);
    const end = new Date(query.endDate);
    if (end <= start) throw new BadRequestException('endDate must be after startDate');
    if (nightsBetween(start, end) > MAX_STATUS_RANGE_NIGHTS) {
      throw new BadRequestException(
        `The date range cannot be longer than ${MAX_STATUS_RANGE_NIGHTS} days`,
      );
    }

    const [rooms, total] = await Promise.all([
      this.roomModel
        .find({ hotelId })
        .sort({ roomNumber: 1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .lean<RoomRecord[]>()
        .exec(),
      this.roomModel.countDocuments({ hotelId }),
    ]);
    const reservations = await this.availabilityService.findReservations(
      rooms.map((room) => room._id),
      start,
      end,
      OCCUPYING_BOOKING_STATUSES,
    );

    const items = rooms.map((room) => ({
      roomId: room._id,
      roomNumber: room.roomNumber,
      type: room.type,
      isActive: room.isActive,
      days: buildRoomCalendar(room, start, end, reservations),
    }));

    return toPaginated(items, total, query);
  }

  // HTL-03: every room of the moderator's hotel, active or not, with its ranges
  async list(hotelId: Types.ObjectId, query: PaginationQueryDto, userId: string) {
    await this.hotelService.getManagedHotel(hotelId, userId);

    const [items, total] = await Promise.all([
      this.roomModel
        .find({ hotelId })
        .sort({ roomNumber: 1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .lean()
        .exec(),
      this.roomModel.countDocuments({ hotelId }),
    ]);
    return toPaginated(items, total, query);
  }

  // HTL-06: lets the dashboard warn before blocking, deactivating or deleting a room.
  // The write endpoints still enforce the same rules, so this is only a preview.
  async getConflicts(
    hotelId: Types.ObjectId,
    roomId: Types.ObjectId,
    query: RoomConflictsQueryDto,
    userId: string,
  ) {
    await this.getManagedRoom(hotelId, roomId, userId);

    if (Boolean(query.startDate) !== Boolean(query.endDate)) {
      throw new BadRequestException('startDate and endDate must be sent together');
    }
    let start = startOfTodayUtc();
    let end = FAR_FUTURE;
    if (query.startDate && query.endDate) {
      start = new Date(query.startDate);
      end = new Date(query.endDate);
      if (end <= start) throw new BadRequestException('endDate must be after startDate');
    }

    const [reservations, everReserved] = await Promise.all([
      this.availabilityService.findReservations([roomId], start, end),
      this.bookingModel.exists({ 'rooms.roomId': roomId }),
    ]);

    return {
      reservations: reservations
        .map((r) => ({ reference: r.reference, checkIn: r.checkIn, checkOut: r.checkOut }))
        .sort((a, b) => a.checkIn.getTime() - b.checkIn.getTime()),
      // Any reservation in any state, even a cancelled one, prevents deletion
      canDelete: !everReserved,
    };
  }

  private async getManagedRoom(hotelId: Types.ObjectId, roomId: Types.ObjectId, userId: string) {
    await this.hotelService.getManagedHotel(hotelId, userId);

    const room = await this.roomModel.findOne({ _id: roomId, hotelId });
    if (!room) throw new NotFoundException('Room not found');
    return room;
  }

  // Confirmed or Pending Payment reservations that have not checked out yet
  private findCurrentReservations(roomId: Types.ObjectId) {
    return this.availabilityService.findReservations([roomId], startOfTodayUtc(), FAR_FUTURE);
  }
}
