import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { paginateArray, skipFor, toPaginated } from '../../common/utils/pagination.util';
import { providedFields } from '../../common/utils/provided-fields.util';
import { City, CityDocument } from '../reference/schemas/city.schema';
import { User, UserDocument, UserRole } from '../users/schemas/user.schema';
import { AssignModeratorDto } from './dto/assign-moderator.dto';
import { CreateHotelDto } from './dto/create-hotel.dto';
import { HotelDetailsQueryDto } from './dto/hotel-details-query.dto';
import { HotelSortBy, SearchHotelsDto, SortOrder } from './dto/search-hotels.dto';
import { UpdateHotelDto } from './dto/update-hotel.dto';
import { UpdatePoliciesDto } from './dto/update-policies.dto';
import { HotelAvailabilityService, RoomRecord } from './hotel-availability.service';
import { startOfTodayUtc } from './hotel-availability.util';
import { Hotel, HotelDocument } from './schemas/hotel.schema';
import { Review, ReviewDocument } from './schemas/review.schema';

type HotelRecord = Hotel & { _id: Types.ObjectId };

@Injectable()
export class HotelService {
  constructor(
    @InjectModel(Hotel.name) private hotelModel: Model<HotelDocument>,
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
    @InjectModel(City.name) private cityModel: Model<CityDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private readonly availabilityService: HotelAvailabilityService,
  ) {}

  // HTL-01
  async create(dto: CreateHotelDto) {
    await this.assertCityInCountry(dto.cityId, dto.countryCode);
    if (dto.moderatorId) await this.assertIsHotelModerator(dto.moderatorId);

    return new this.hotelModel(dto).save();
  }

  // HTL-01: a moderator can only edit the hotel assigned to them
  async update(hotelId: Types.ObjectId, dto: UpdateHotelDto, userId: string) {
    const hotel = await this.getManagedHotel(hotelId, userId);

    if (dto.cityId || dto.countryCode) {
      await this.assertCityInCountry(
        dto.cityId ?? hotel.cityId,
        dto.countryCode ?? hotel.countryCode,
      );
    }

    hotel.set(providedFields(dto));
    return hotel.save();
  }

  async assignModerator(hotelId: Types.ObjectId, dto: AssignModeratorDto) {
    await this.assertIsHotelModerator(dto.moderatorId);

    const hotel = await this.hotelModel.findById(hotelId);
    if (!hotel) throw new NotFoundException('Hotel not found');

    hotel.moderatorId = new Types.ObjectId(dto.moderatorId);
    return hotel.save();
  }

  // HTL-09, HTL-10
  async updatePolicies(hotelId: Types.ObjectId, dto: UpdatePoliciesDto, userId: string) {
    const hotel = await this.getManagedHotel(hotelId, userId);

    hotel.set(providedFields(dto));
    return hotel.save();
  }

  // HTL-02
  async getDetails(hotelId: Types.ObjectId, query: HotelDetailsQueryDto) {
    if (Boolean(query.checkIn) !== Boolean(query.checkOut)) {
      throw new BadRequestException('checkIn and checkOut must be sent together');
    }

    const hotel = await this.hotelModel.findById(hotelId).select('-moderatorId').lean().exec();
    if (!hotel) throw new NotFoundException('Hotel not found');

    const [ratings, reviews] = await Promise.all([
      this.getRatings([hotelId]),
      this.reviewModel
               // GEN-10: reviews hidden by an admin are not shown publicly
        .find({ hotelId, isHidden: { $ne: true } })
        .sort({ createdAt: -1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .populate('userId', 'name')
        .lean()
        .exec(),
    ]);
    const rating = ratings.get(hotelId.toString());

    const result = {
      ...hotel,
      averageRating: rating?.averageRating ?? null,
      reviewCount: rating?.reviewCount ?? 0,
      reviews: toPaginated(reviews, rating?.reviewCount ?? 0, query),
    };

    if (!query.checkIn || !query.checkOut) return result;

    const { start, end } = this.parseStay(query.checkIn, query.checkOut);
    const rooms = await this.availabilityService.findAvailableRooms([hotelId], start, end);
    return { ...result, availableRooms: rooms.map((room) => this.toPublicRoom(room)) };
  }

  // HTL-11, HTL-12
  async search(query: SearchHotelsDto) {
    const { start, end } = this.parseStay(query.checkIn, query.checkOut);

    const hotels = await this.hotelModel
          // ACC-15: deactivated hotels are hidden ($ne keeps hotels created before isActive existed)
      .find({ cityId: query.cityId, isActive: { $ne: false } })
      .select('-moderatorId')
      .lean<HotelRecord[]>()
      .exec();
    const hotelIds = hotels.map((hotel) => hotel._id);

    const [rooms, ratings] = await Promise.all([
      this.availabilityService.findAvailableRooms(hotelIds, start, end),
      this.getRatings(hotelIds),
    ]);

    const results = hotels.flatMap((hotel) => {
      const hotelRooms = rooms.filter(
        (room) =>
          room.hotelId.equals(hotel._id) &&
          room.pricePerNight >= (query.minPrice ?? 0) &&
          room.pricePerNight <= (query.maxPrice ?? Infinity),
      );

      // The guests may be split across several rooms of the same hotel
      const capacity = hotelRooms.reduce((sum, room) => sum + room.maxOccupancy, 0);
      if (capacity < query.guests) return [];

      const rating = ratings.get(hotel._id.toString());
      const averageRating = rating?.averageRating ?? null;
      if (query.minRating && (averageRating ?? 0) < query.minRating) return [];

      return [
        {
          ...hotel,
          lowestPricePerNight: Math.min(...hotelRooms.map((room) => room.pricePerNight)),
          availableRoomCount: hotelRooms.length,
          averageRating,
          reviewCount: rating?.reviewCount ?? 0,
        },
      ];
    });

    const direction = query.sortOrder === SortOrder.ASC ? 1 : -1;
    results.sort((a, b) => {
      const difference =
        query.sortBy === HotelSortBy.RATING
          ? (a.averageRating ?? 0) - (b.averageRating ?? 0)
          : a.lowestPricePerNight - b.lowestPricePerNight;
      return direction * difference || a.name.localeCompare(b.name);
    });

    return paginateArray(results, query);
  }

  // HTL-01: the logged-in moderator's own hotel. A moderator the admin has not
  // assigned to a hotel yet gets a clear 404 instead of an empty dashboard.
  async findMine(userId: string) {
    const hotel = await this.hotelModel
      .findOne({ moderatorId: new Types.ObjectId(userId) })
      .lean()
      .exec();
    if (!hotel) throw new NotFoundException('You are not assigned to a hotel yet');
    return hotel;
  }

  async getManagedHotel(hotelId: Types.ObjectId, userId: string): Promise<HotelDocument> {
    const hotel = await this.hotelModel.findById(hotelId);
    if (!hotel) throw new NotFoundException('Hotel not found');
    if (!hotel.moderatorId?.equals(userId)) {
      throw new ForbiddenException('You can only manage the hotel assigned to you');
    }
    return hotel;
  }

  private parseStay(checkIn: string, checkOut: string) {
    const start = new Date(checkIn);
    const end = new Date(checkOut);

    if (end <= start) throw new BadRequestException('checkOut must be after checkIn');
    if (start < startOfTodayUtc()) throw new BadRequestException('checkIn cannot be in the past');

    return { start, end };
  }

  private async getRatings(hotelIds: Types.ObjectId[]) {
    const rows = await this.reviewModel.aggregate<{
      _id: Types.ObjectId;
      averageRating: number;
      reviewCount: number;
    }>([
         // GEN-10: hidden reviews do not count towards the public rating
      { $match: { hotelId: { $in: hotelIds }, isHidden: { $ne: true } } },
      {
        $group: {
          _id: '$hotelId',
          averageRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
        },
      },
    ]);

    return new Map(
      rows.map((row) => [
        row._id.toString(),
        { averageRating: Math.round(row.averageRating * 10) / 10, reviewCount: row.reviewCount },
      ]),
    );
  }

  private toPublicRoom(room: RoomRecord) {
    const { _id, roomNumber, type, beds, maxOccupancy, pricePerNight } = room;
    return { _id, roomNumber, type, beds, maxOccupancy, pricePerNight };
  }

  private async assertCityInCountry(cityId: string, countryCode: string) {
    const city = await this.cityModel.exists({
      city_id: cityId,
      country_code: countryCode.toUpperCase(),
    });
    if (!city) throw new BadRequestException('cityId and countryCode must match the reference data');
  }

  private async assertIsHotelModerator(userId: string) {
    const moderator = await this.userModel.exists({ _id: userId, role: UserRole.HOTEL_MODERATOR });
    if (!moderator) throw new BadRequestException('moderatorId must belong to a hotel moderator');
  }
}
