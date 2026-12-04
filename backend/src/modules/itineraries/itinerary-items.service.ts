import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { providedFields } from '../../common/utils/provided-fields.util';
import { UploadFolder } from '../../common/uploads/image-upload.constants';
import { ImageUploadService, UploadedImageFile } from '../../common/uploads/image-upload.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { CreateBudgetEntryDto } from './dto/create-budget-entry.dto';
import { CreateTransportCostDto } from './dto/create-transport-cost.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { UpdateBudgetEntryDto } from './dto/update-budget-entry.dto';
import { UpdateTransportCostDto } from './dto/update-transport-cost.dto';
import { ItinerariesService, daysOf } from './itineraries.service';
import { ACTIVITY_MAX_IMAGES } from './itinerary.constants';
import { ReferenceDataService } from './reference-data.service';
import { ItineraryDocument } from './schemas/itinerary.schema';

// The things that live INSIDE an itinerary and have their own top-level URLs:
// activities + images (ITN-10, ITN-12), budget entries (ITN-14), transport costs (ITN-16).
// Every method first loads the itinerary through an ownership check.
@Injectable()
export class ItineraryItemsService {
  constructor(
    private readonly itineraries: ItinerariesService,
    private readonly referenceData: ReferenceDataService,
    private readonly images: ImageUploadService,
  ) {}

  // ---------- ITN-10: activities ----------

  async addActivity(id: Types.ObjectId, dayId: Types.ObjectId, dto: CreateActivityDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    const day = this.itineraries.findDayOrFail(itinerary, dayId);
    const activity: any = { ...dto };
    if (dto.cost !== undefined && dto.cost !== null) {
      activity.currency = await this.referenceData.assertCurrencySupported(dto.currency!);
    } else {
      delete activity.currency; // a currency without a cost means nothing
    }
    day.activities.push(activity);
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  async updateActivity(activityId: Types.ObjectId, dto: UpdateActivityDto, userId: string) {
    const { itinerary, activity } = await this.findActivity(activityId, userId);
    const changes: any = providedFields(dto);
    if (changes.currency) {
      changes.currency = await this.referenceData.assertCurrencySupported(changes.currency);
    }
    activity.set(changes);
    // providedFields() skips null, so an explicit null is how the client removes an optional
    // value (ITN-10: time and cost are optional). Removing the cost removes its currency too.
    if ((dto as any).time === null) activity.time = undefined;
    if ((dto as any).cost === null) {
      activity.cost = undefined;
      activity.currency = undefined;
    }
    if (activity.cost !== undefined && activity.cost !== null && !activity.currency) {
      throw new BadRequestException('currency is required when the activity has a cost');
    }
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  async removeActivity(activityId: Types.ObjectId, userId: string) {
    const { itinerary, day, activity } = await this.findActivity(activityId, userId);
    const urls = activity.images.map((image: any) => image.url);
    day.activities.pull(activity._id);
    await itinerary.save();
    await this.images.remove(urls);
    return this.itineraries.view(itinerary);
  }

  // ---------- ITN-12: activity images (GEN-08 rules) ----------

  async addImages(activityId: Types.ObjectId, files: UploadedImageFile[], userId: string) {
    const { itinerary, activity } = await this.findActivity(activityId, userId);
    // GEN-08 shared rules: JPG/PNG by content, max 5 MB each, max 5 per activity
    this.images.validate(files, activity.images.length, ACTIVITY_MAX_IMAGES);
    const saved = await this.images.saveAll(UploadFolder.ITINERARIES, files);
    saved.forEach((image) => activity.images.push(image));
    try {
      await itinerary.save();
    } catch (error) {
      await this.images.remove(saved.map((image) => image.url)); // don't leave orphan files
      throw error;
    }
    return this.itineraries.view(itinerary);
  }

  async removeImage(activityId: Types.ObjectId, imageId: Types.ObjectId, userId: string) {
    const { itinerary, activity } = await this.findActivity(activityId, userId);
    const image = activity.images.id(imageId);
    if (!image) throw new NotFoundException('Image not found on this activity');
    const url = image.url;
    activity.images.pull(image._id);
    await itinerary.save();
    await this.images.remove([url]);
    return this.itineraries.view(itinerary);
  }

  // ---------- ITN-14: budget entries ----------

  async addBudgetEntry(id: Types.ObjectId, dayId: Types.ObjectId, dto: CreateBudgetEntryDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    const day = this.itineraries.findDayOrFail(itinerary, dayId);
    const currency = await this.referenceData.assertCurrencySupported(dto.currency);
    day.budgetEntries.push({ ...dto, currency });
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  async updateBudgetEntry(entryId: Types.ObjectId, dto: UpdateBudgetEntryDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedContaining(
      'days.budgetEntries._id', entryId, userId, 'Budget entry',
    );
    const entry = this.findInDays(itinerary, 'budgetEntries', entryId).item;
    const changes: any = providedFields(dto);
    if (changes.currency) {
      changes.currency = await this.referenceData.assertCurrencySupported(changes.currency);
    }
    entry.set(changes);
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  async removeBudgetEntry(entryId: Types.ObjectId, userId: string) {
    const itinerary = await this.itineraries.findOwnedContaining(
      'days.budgetEntries._id', entryId, userId, 'Budget entry',
    );
    const { day, item } = this.findInDays(itinerary, 'budgetEntries', entryId);
    day.budgetEntries.pull(item._id);
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  // ---------- ITN-16: intercity transport costs ----------

  async addTransportCost(id: Types.ObjectId, dto: CreateTransportCostDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    const cost = await this.checkTransportCost(itinerary, dto);
    (itinerary.transportCosts as any).push(cost);
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  async updateTransportCost(costId: Types.ObjectId, dto: UpdateTransportCostDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedContaining(
      'transportCosts._id', costId, userId, 'Transport cost',
    );
    const cost = (itinerary.transportCosts as any).id(costId);
    cost.set(await this.checkTransportCost(itinerary, providedFields(dto)));
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  async removeTransportCost(costId: Types.ObjectId, userId: string) {
    const itinerary = await this.itineraries.findOwnedContaining(
      'transportCosts._id', costId, userId, 'Transport cost',
    );
    (itinerary.transportCosts as any).pull(costId);
    await itinerary.save();
    return this.itineraries.view(itinerary);
  }

  // ---------- helpers ----------

  // Checks only the fields that were sent, so it works for both create and update
  private async checkTransportCost(itinerary: ItineraryDocument, dto: Partial<CreateTransportCostDto>) {
    const cost: any = { ...dto };
    if (dto.fromCityId) cost.fromCityId = (await this.referenceData.getCityOrFail(dto.fromCityId)).city_id;
    if (dto.toCityId) cost.toCityId = (await this.referenceData.getCityOrFail(dto.toCityId)).city_id;
    if (dto.currency) cost.currency = await this.referenceData.assertCurrencySupported(dto.currency);
    if (dto.dayId) {
      this.itineraries.findDayOrFail(itinerary, dto.dayId); // the day must be in THIS itinerary
      cost.dayId = new Types.ObjectId(dto.dayId);
    }
    return cost;
  }

  private async findActivity(activityId: Types.ObjectId, userId: string) {
    const itinerary = await this.itineraries.findOwnedContaining(
      'days.activities._id', activityId, userId, 'Activity',
    );
    const { day, item } = this.findInDays(itinerary, 'activities', activityId);
    return { itinerary, day, activity: item };
  }

  private findInDays(itinerary: ItineraryDocument, field: 'activities' | 'budgetEntries', id: Types.ObjectId) {
    for (const day of daysOf(itinerary)) {
      const item = day[field].id(id);
      if (item) return { day, item };
    }
    throw new NotFoundException('Item not found'); // unreachable: the query already matched it
  }
}
