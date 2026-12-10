import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { paginateArray } from '../../common/utils/pagination.util';
import { Hotel, HotelDocument } from '../hotel/schemas/hotel.schema';
import { PUBLIC_FILTER } from '../itineraries/itineraries.service';
import { Itinerary } from '../itineraries/schemas/itinerary.schema';
import { User } from '../users/schemas/user.schema';
import { CreateFavouriteDto } from './dto/create-favourite.dto';
import { FavouritesQueryDto } from './dto/favourites-query.dto';
import { Favourite, FavouriteType } from './schemas/favourite.schema';

// ACC-15: deactivated hotels are hidden ($ne keeps hotels created before isActive existed)
const ACTIVE_HOTEL = { isActive: { $ne: false } };

@Injectable()
export class FavouritesService {
  constructor(
    @InjectModel(Favourite.name) private readonly favouriteModel: Model<Favourite>,
    @InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>,
    @InjectModel(Itinerary.name) private readonly itineraryModel: Model<Itinerary>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async add(userId: string, dto: CreateFavouriteDto) {
    const item = new Types.ObjectId(dto.id);
    const [available] = await this.availableIds(dto.type, [item]);
    if (!available) {
      throw new NotFoundException(dto.type === FavouriteType.HOTEL ? 'Hotel not found' : 'Public itinerary not found');
    }

    const favourite = { user: new Types.ObjectId(userId), type: dto.type, item };
    try {
      // Creates it only if it is not there yet, so a double click or retry is harmless
      await this.favouriteModel.updateOne(favourite, { $setOnInsert: favourite }, { upsert: true });
    } catch (error) {
      // Two requests at the same moment: the unique index refused the second, so it is saved
      if ((error as { code?: number }).code !== 11000) throw error;
    }
    return { type: dto.type, id: dto.id, saved: true };
  }

  async remove(userId: string, type: FavouriteType, item: Types.ObjectId) {
    await this.favouriteModel.deleteOne({ user: new Types.ObjectId(userId), type, item });
    return { type, id: item.toString(), saved: false };
  }

  async ids(userId: string) {
    const saved = await this.favouriteModel.find({ user: new Types.ObjectId(userId) }).lean().exec();
    const idsOf = (type: FavouriteType) => saved.filter((f) => f.type === type).map((f) => f.item.toString());
    return { hotel: idsOf(FavouriteType.HOTEL), itinerary: idsOf(FavouriteType.ITINERARY) };
  }

  // Items that were deleted, deactivated, hidden or made private are left out before paging, so
  // every page is full. They stay saved, and come back if they become available again.
  async list(userId: string, query: FavouritesQueryDto) {
    const saved = await this.favouriteModel
      .find({ user: new Types.ObjectId(userId), ...(query.type ? { type: query.type } : {}) })
      .sort({ createdAt: -1, _id: -1 })
      .lean()
      .exec();
    const itemsOf = (favourites: Favourite[], type: FavouriteType) =>
      favourites.filter((f) => f.type === type).map((f) => f.item);

    const available = new Set(
      (
        await Promise.all(
          Object.values(FavouriteType).map((type) => this.availableIds(type, itemsOf(saved, type))),
        )
      ).flat(),
    );
    const page = paginateArray(
      saved.filter((f) => available.has(f.item.toString())),
      query,
    );

    // Details are only loaded for the page being shown
    const [hotels, itineraries] = await Promise.all([
      this.hotelSummaries(itemsOf(page.items, FavouriteType.HOTEL)),
      this.itinerarySummaries(itemsOf(page.items, FavouriteType.ITINERARY)),
    ]);
    const details = new Map([...hotels, ...itineraries].map((item) => [String(item._id), item]));

    return {
      ...page,
      items: page.items.flatMap((f) => {
        const item = details.get(f.item.toString());
        return item ? [{ type: f.type, savedAt: f.createdAt, item }] : [];
      }),
    };
  }

  private async availableIds(type: FavouriteType, ids: Types.ObjectId[]): Promise<string[]> {
    if (!ids.length) return [];
    const found =
      type === FavouriteType.HOTEL
        ? await this.hotelModel.find({ _id: { $in: ids }, ...ACTIVE_HOTEL }).select('_id').lean().exec()
        : await this.itineraryModel.find({ _id: { $in: ids }, ...PUBLIC_FILTER }).select('_id').lean().exec();
    return found.map((doc) => String(doc._id));
  }

  private hotelSummaries(ids: Types.ObjectId[]): Promise<{ _id: unknown }[]> {
    return this.hotelModel
      .find({ _id: { $in: ids }, ...ACTIVE_HOTEL })
      .select('name cityId countryCode starClass photos')
      .lean()
      .exec();
  }

  private itinerarySummaries(ids: Types.ObjectId[]): Promise<{ _id: unknown }[]> {
    return this.itineraryModel.aggregate([
      { $match: { _id: { $in: ids }, ...PUBLIC_FILTER } },
      {
        $lookup: {
          from: this.userModel.collection.name,
          localField: 'owner',
          foreignField: '_id',
          as: 'author',
          pipeline: [{ $project: { name: 1 } }], // never leak email / password
        },
      },
      {
        $project: {
          title: 1,
          countries: 1,
          startDate: 1,
          dayCount: { $size: '$days' },
          author: { $first: '$author' },
        },
      },
    ]);
  }
}
