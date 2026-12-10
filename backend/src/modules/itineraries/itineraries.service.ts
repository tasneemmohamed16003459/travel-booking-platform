import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { providedFields } from '../../common/utils/provided-fields.util';
import { User } from '../users/schemas/user.schema';
import { ImageUploadService } from '../../common/uploads/image-upload.service';
import { CreateDayDto } from './dto/create-day.dto';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { ReorderDaysDto } from './dto/reorder-days.dto';
import { SearchPublicItinerariesDto } from './dto/search-public-itineraries.dto';
import { UpdateDayDto } from './dto/update-day.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';
import { ITINERARY_MAX_DAYS, ItineraryVisibility } from './itinerary.constants';
import { toItineraryView } from './itinerary-view.util';
import { ReferenceDataService } from './reference-data.service';
import { Itinerary, ItineraryDocument } from './schemas/itinerary.schema';

// Typed helper: the schema class says ItineraryDay[], but at runtime it is a mongoose
// DocumentArray, which has .id(), .pull() etc.
export function daysOf(itinerary: ItineraryDocument): Types.DocumentArray<any> {
  return itinerary.days as unknown as Types.DocumentArray<any>;
}

// Used in every "public" query: Public and not hidden by an admin (GEN-10)
export const PUBLIC_FILTER = { visibility: ItineraryVisibility.PUBLIC, isHidden: { $ne: true } };

@Injectable()
export class ItinerariesService {
  constructor(
    @InjectModel(Itinerary.name) private readonly itineraryModel: Model<Itinerary>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly referenceData: ReferenceDataService,
    private readonly images: ImageUploadService,
  ) {}

  // ---------- ownership (used by every private endpoint) ----------

  // Private itineraries are only visible to their owner. Another user gets 404, not 403,
  // so they cannot even learn that the id exists.
  async findOwnedOrFail(id: Types.ObjectId | string, userId: string): Promise<ItineraryDocument> {
    const itinerary = await this.itineraryModel.findOne({ _id: id, owner: this.toObjectId(userId) });
    if (!itinerary) throw new NotFoundException('Itinerary not found');
    return itinerary;
  }

  // ITN-28: the owner can always read it; everyone else only while it is public
  async findReadableOrFail(id: Types.ObjectId, userId?: string) {
    const own = userId && (await this.itineraryModel.findOne({ _id: id, owner: this.toObjectId(userId) }));
    return own
      ? { itinerary: own, isOwner: true }
      : { itinerary: await this.getPublicOrFail(id), isOwner: false };
  }

  // For /api/activities/:id, /api/budgets/:id, /api/transport-costs/:id: find the owner's
  // itinerary that contains the embedded item with this id
  async findOwnedContaining(path: string, itemId: Types.ObjectId, userId: string, label: string) {
    const itinerary = await this.itineraryModel.findOne({
      [path]: itemId,
      owner: this.toObjectId(userId),
    });
    if (!itinerary) throw new NotFoundException(`${label} not found`);
    return itinerary;
  }

  async view(itinerary: ItineraryDocument | any) {
    const cityIds = (itinerary.days ?? []).map((day: any) => day.cityId);
    return toItineraryView(itinerary, await this.referenceData.cityNames(cityIds));
  }

  // ---------- ITN-01: create / edit / delete ----------

  async create(dto: CreateItineraryDto, userId: string) {
    await this.referenceData.assertCountriesExist(dto.countries);
    const itinerary = await this.itineraryModel.create({
      owner: this.toObjectId(userId),
      title: dto.title,
      countries: dto.countries.map((code) => code.toUpperCase()),
      startDate: new Date(dto.startDate),
      // visibility defaults to private in the schema (ITN-01)
    });
    return this.view(itinerary);
  }

  // ITN-01 edit + ITN-20 visibility
  async update(id: Types.ObjectId, dto: UpdateItineraryDto, userId: string) {
    const itinerary = await this.findOwnedOrFail(id, userId);
    const changes: any = providedFields(dto);

    if (changes.countries) {
      changes.countries = changes.countries.map((code: string) => code.toUpperCase());
      await this.referenceData.assertCountriesExist(changes.countries);
      await this.assertDaysStayInCountries(itinerary, changes.countries);
    }
    if (changes.startDate) changes.startDate = new Date(changes.startDate);

    // Setting visibility to private removes it from public search immediately (ITN-20),
    // because public search only ever queries visibility = public.
    itinerary.set(changes);
    await itinerary.save();
    return this.view(itinerary);
  }

  async remove(id: Types.ObjectId, userId: string) {
    const itinerary = await this.findOwnedOrFail(id, userId);
    const imageUrls = daysOf(itinerary).flatMap((day) =>
      day.activities.flatMap((activity: any) => activity.images.map((image: any) => image.url)),
    );
    await itinerary.deleteOne();
    // Clones are separate documents with their own image files, so they are unaffected (ITN-01)
    await this.images.remove(imageUrls);
    return { message: 'Itinerary deleted' };
  }

  // ---------- ITN-03: my itineraries ----------

  async listMine(userId: string, query: PaginationQueryDto) {
    const filter = { owner: this.toObjectId(userId) };
    const [items, total] = await Promise.all([
      this.itineraryModel.aggregate([
        { $match: filter },
        { $sort: { updatedAt: -1 } }, // most recently updated first
        { $skip: skipFor(query) },
        { $limit: query.limit },
        {
          $project: {
            title: 1,
            countries: 1,
            startDate: 1,
            visibility: 1,
            updatedAt: 1,
            dayCount: { $size: '$days' },
          },
        },
      ]),
      this.itineraryModel.countDocuments(filter),
    ]);
    return toPaginated(items, total, query);
  }

  async getMine(id: Types.ObjectId, userId: string) {
    return this.view(await this.findOwnedOrFail(id, userId));
  }

  // ---------- ITN-05 / ITN-07 / ITN-08: days ----------

  async addDay(id: Types.ObjectId, dto: CreateDayDto, userId: string) {
    const itinerary = await this.findOwnedOrFail(id, userId);
    if (itinerary.days.length >= ITINERARY_MAX_DAYS) {
      throw new BadRequestException(`An itinerary can have at most ${ITINERARY_MAX_DAYS} days`);
    }
    const cityId = await this.assertCityInItinerary(itinerary, dto.cityId);
    daysOf(itinerary).push({ cityId, notes: dto.notes ?? '' });
    await itinerary.save();
    return this.view(itinerary);
  }

  async updateDay(id: Types.ObjectId, dayId: Types.ObjectId, dto: UpdateDayDto, userId: string) {
    const itinerary = await this.findOwnedOrFail(id, userId);
    const day = this.findDayOrFail(itinerary, dayId);
    const changes: any = providedFields(dto);
    if (changes.cityId) changes.cityId = await this.assertCityInItinerary(itinerary, changes.cityId);
    day.set(changes);
    await itinerary.save();
    return this.view(itinerary);
  }

  // ITN-07: the remaining days renumber themselves, because numbers/dates are calculated
  async removeDay(id: Types.ObjectId, dayId: Types.ObjectId, userId: string) {
    const itinerary = await this.findOwnedOrFail(id, userId);
    const day = this.findDayOrFail(itinerary, dayId);
    const imageUrls = day.activities.flatMap((activity: any) =>
      activity.images.map((image: any) => image.url),
    );

    daysOf(itinerary).pull(day._id);
    // A transport cost belongs to one day; without that day it would point at nothing
    itinerary.transportCosts = itinerary.transportCosts.filter(
      (cost) => !cost.dayId.equals(day._id),
    );
    // ITN-27: same for links to bookings (the bookings themselves are not touched)
    itinerary.bookings = itinerary.bookings.filter((link) => !link.dayId.equals(day._id));
    await itinerary.save();
    await this.images.remove(imageUrls);
    return this.view(itinerary);
  }

  // ITN-08: move one day to a new 1-based position
  async reorderDays(id: Types.ObjectId, dto: ReorderDaysDto, userId: string) {
    const itinerary = await this.findOwnedOrFail(id, userId);
    const days = [...daysOf(itinerary)];
    const from = days.findIndex((day) => day._id.equals(dto.dayId));
    if (from === -1) throw new NotFoundException('Day not found in this itinerary');
    if (dto.newPosition > days.length) {
      throw new BadRequestException(`newPosition must be between 1 and ${days.length}`);
    }

    const [moved] = days.splice(from, 1);
    days.splice(dto.newPosition - 1, 0, moved);
    itinerary.set('days', days.map((day) => day.toObject()));
    await itinerary.save();
    return this.view(itinerary);
  }

  findDayOrFail(itinerary: ItineraryDocument, dayId: Types.ObjectId | string) {
    const day = daysOf(itinerary).id(dayId);
    if (!day) throw new NotFoundException('Day not found in this itinerary');
    return day;
  }

  // ---------- ITN-20 / ITN-21: public search, public view, clone ----------

  async searchPublic(query: SearchPublicItinerariesDto) {
    if (query.minDays && query.maxDays && query.minDays > query.maxDays) {
      throw new BadRequestException('minDays cannot be greater than maxDays');
    }

    const filter: any = { ...PUBLIC_FILTER };
    const and: any[] = [];

    if (query.keyword?.trim()) {
      const pattern = new RegExp(this.escapeRegex(query.keyword.trim()), 'i');
      const { countryCodes, cityIds } = await this.referenceData.matchKeyword(pattern);
      and.push({
        $or: [
          { title: pattern },
          { countries: { $in: countryCodes } },
          { 'days.cityId': { $in: cityIds } },
        ],
      });
    }
    if (query.country) filter.countries = query.country.toUpperCase();
    if (query.city) filter['days.cityId'] = query.city.toLowerCase();
    if (query.minDays) and.push({ $expr: { $gte: [{ $size: '$days' }, query.minDays] } });
    if (query.maxDays) and.push({ $expr: { $lte: [{ $size: '$days' }, query.maxDays] } });
    if (and.length) filter.$and = and;

    const [items, total] = await Promise.all([
      this.itineraryModel.aggregate([
        { $match: filter },
        { $sort: { updatedAt: -1 } },
        { $skip: skipFor(query) },
        { $limit: query.limit },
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
            updatedAt: 1,
            dayCount: { $size: '$days' },
            cities: { $setUnion: ['$days.cityId', []] },
            author: { $first: '$author' },
            clonedFrom: 1,
          },
        },
      ]),
      this.itineraryModel.countDocuments(filter),
    ]);
    return toPaginated(items, total, query);
  }

  async getPublicOrFail(id: Types.ObjectId): Promise<ItineraryDocument> {
    const itinerary = await this.itineraryModel.findOne({ _id: id, ...PUBLIC_FILTER });
    if (!itinerary) throw new NotFoundException('Public itinerary not found');
    return itinerary;
  }

  // BLG-12 (author page): public, non-hidden itineraries of one author. Exported so the
  // blog module uses the SAME visibility rules instead of re-writing the query.
  async listPublicByAuthor(authorId: Types.ObjectId | string, query: PaginationQueryDto) {
    const filter = { ...PUBLIC_FILTER, owner: new Types.ObjectId(String(authorId)) };
    const [items, total] = await Promise.all([
      this.itineraryModel.aggregate([
        { $match: filter },
        { $sort: { updatedAt: -1 } },
        { $skip: skipFor(query) },
        { $limit: query.limit },
        { $project: { title: 1, countries: 1, startDate: 1, updatedAt: 1, dayCount: { $size: '$days' } } },
      ]),
      this.itineraryModel.countDocuments(filter),
    ]);
    return toPaginated(items, total, query);
  }

  async authorOf(itinerary: ItineraryDocument) {
    const author = await this.userModel.findById(itinerary.owner).select('name').lean();
    return { _id: itinerary.owner, name: author?.name ?? 'Deleted user' };
  }

  // ITN-21: an independent private copy that credits the original author
  async clone(id: Types.ObjectId, userId: string) {
    const original = await this.getPublicOrFail(id);
    const author = await this.authorOf(original);
    const source: any = original.toObject();

    // New _ids everywhere, and the old day ids remembered so transport costs can follow
    const newDayIds = new Map<string, Types.ObjectId>();
    const days: any[] = [];
    for (const day of source.days) {
      const newDayId = new Types.ObjectId();
      newDayIds.set(String(day._id), newDayId);
      const activities: any[] = [];
      for (const activity of day.activities) {
        const images: any[] = [];
        for (const image of activity.images) {
          // Each clone gets its OWN copy of every image file, so deleting the original
          // (or one of its images) never breaks the clone
          const url = await this.images.copy(image.url);
          if (url) images.push({ url, originalName: image.originalName });
        }
        activities.push({ ...this.withoutMeta(activity), _id: new Types.ObjectId(), images });
      }
      days.push({
        ...this.withoutMeta(day),
        _id: newDayId,
        activities,
        budgetEntries: day.budgetEntries.map((entry: any) => ({
          ...this.withoutMeta(entry),
          _id: new Types.ObjectId(),
        })),
      });
    }

    const clone = await this.itineraryModel.create({
      owner: this.toObjectId(userId),
      title: source.title,
      countries: source.countries,
      startDate: source.startDate,
      visibility: ItineraryVisibility.PRIVATE, // a clone is always private
      days,
      transportCosts: source.transportCosts.map((cost: any) => ({
        ...this.withoutMeta(cost),
        _id: new Types.ObjectId(),
        dayId: newDayIds.get(String(cost.dayId)),
      })),
      // authorName is a snapshot so the credit survives even if the original is deleted
      clonedFrom: { itinerary: original._id, author: author._id, authorName: author.name },
    });
    return this.view(clone);
  }

  // ---------- helpers ----------

  // ITN-05: a day's city must exist and belong to one of the itinerary's countries
  private async assertCityInItinerary(itinerary: ItineraryDocument, cityId: string) {
    const city = await this.referenceData.getCityOrFail(cityId);
    if (!itinerary.countries.includes(city.country_code)) {
      throw new BadRequestException(
        `${city.name} is in ${city.country_code}, which is not one of this itinerary's countries`,
      );
    }
    return city.city_id;
  }

  // Editing countries must not leave days in a country that was removed
  private async assertDaysStayInCountries(itinerary: ItineraryDocument, countries: string[]) {
    for (const day of itinerary.days) {
      const city = await this.referenceData.getCityOrFail(day.cityId);
      if (!countries.includes(city.country_code)) {
        throw new BadRequestException(
          `Cannot remove ${city.country_code}: the itinerary still has days in ${city.name}`,
        );
      }
    }
  }

  private withoutMeta(item: any) {
    const { _id, createdAt, updatedAt, ...rest } = item;
    return rest;
  }

  private escapeRegex(text: string) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private toObjectId(id: string) {
    return new Types.ObjectId(id);
  }
}
