import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { Airline, AirlineDocument } from '../airlines/schemas/airline.schema';
import { Hotel, HotelDocument } from '../hotel/schemas/hotel.schema';
import { ProviderType, User, UserDocument } from '../users/schemas/user.schema';
import { ProviderPathType } from './admin.constants';
import { AccountStatus } from './dto/account-query.dto';
import { ProviderQueryDto } from './dto/provider-query.dto';

const PRIVATE_FIELDS = '-password -failedLoginAttempts -lockUntil';

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function statusOf(user: { isSuspended?: boolean; isDeactivated?: boolean }): AccountStatus {
  if (user.isDeactivated) return AccountStatus.DEACTIVATED;
  if (user.isSuspended) return AccountStatus.SUSPENDED;
  return AccountStatus.ACTIVE;
}

// Read-only lookups for the admin dashboard pages (Milestone 2):
// /admin/accounts/[id] and /admin/providers (and the provider picker in "Create moderator")
@Injectable()
export class AdminDirectoryService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Hotel.name) private hotelModel: Model<HotelDocument>,
    @InjectModel(Airline.name) private airlineModel: Model<AirlineDocument>,
  ) {}

  // ACC-14, ACC-15, ACC-16, ACC-07a: one account, with the provider a moderator manages
  async getAccount(id: Types.ObjectId) {
    const user = await this.userModel.findById(id).select(PRIVATE_FIELDS).lean().exec();
    if (!user) throw new NotFoundException('Account not found');

    let provider: { type: string; _id: Types.ObjectId; name: string } | null = null;
    if (user.providerId && user.providerType) {
      const model: Model<any> =
        user.providerType === ProviderType.HOTEL ? this.hotelModel : this.airlineModel;
      const doc = await model.findById(user.providerId).select('name').lean().exec();
      if (doc) provider = { type: user.providerType, _id: user.providerId, name: (doc as any).name };
    }

    return { ...user, status: statusOf(user), provider };
  }

  // ACC-15: hotels or airlines, including deactivated ones (search hides those from travellers),
  // each with its moderator if it has one
  async listProviders(query: ProviderQueryDto) {
    const filter: Record<string, any> = {};
    if (query.search) filter.name = new RegExp(escapeRegex(query.search), 'i');

    const isHotel = query.type === ProviderPathType.HOTEL;
    if (query.status) {
      if (isHotel) {
        // Hotels created before isActive existed count as active
        filter.isActive = query.status === 'active' ? { $ne: false } : false;
      } else {
        filter.status = query.status;
      }
    }

    const model: Model<any> = isHotel ? this.hotelModel : this.airlineModel;
    const fields = isHotel ? 'name cityId countryCode isActive' : 'name iataCode country status';

    const [docs, total] = await Promise.all([
      model.find(filter).select(fields).sort({ name: 1 }).skip(skipFor(query)).limit(query.limit).lean().exec(),
      model.countDocuments(filter),
    ]);

    // Moderators of the providers on this page, in one query
    const moderators = await this.userModel
      .find({
        providerType: isHotel ? ProviderType.HOTEL : ProviderType.AIRLINE,
        providerId: { $in: docs.map((doc: any) => doc._id) },
      })
      .select('name email providerId isSuspended isDeactivated')
      .lean()
      .exec();
    const moderatorFor = new Map(moderators.map((m: any) => [m.providerId.toString(), m]));

    const items = docs.map((doc: any) => {
      const moderator: any = moderatorFor.get(doc._id.toString());
      return {
        type: query.type,
        _id: doc._id,
        name: doc.name,
        location: isHotel ? [doc.cityId, doc.countryCode].filter(Boolean).join(', ') : doc.country ?? null,
        code: isHotel ? null : doc.iataCode,
        isActive: isHotel ? doc.isActive !== false : doc.status !== 'inactive',
        moderator: moderator
          ? { _id: moderator._id, name: moderator.name, email: moderator.email, status: statusOf(moderator) }
          : null,
      };
    });

    return toPaginated(items, total, query);
  }
}