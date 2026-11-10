import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model, Types } from 'mongoose';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { Airline, AirlineDocument } from '../airlines/schemas/airline.schema';
import { Hotel, HotelDocument } from '../hotel/schemas/hotel.schema';
import { ProviderType, User, UserDocument, UserRole } from '../users/schemas/user.schema';
import { AuditLogService } from './audit-log.service';
import { AccountQueryDto, AccountStatus } from './dto/account-query.dto';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuditAction } from './schemas/audit-log.schema';

// Fields an admin never needs to see
const PRIVATE_FIELDS = '-password -failedLoginAttempts -lockUntil';

// Makes user input safe to use inside a regular expression
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Removes private fields from a user document before it is returned
function toSafeUser(user: UserDocument) {
  const { password, failedLoginAttempts, lockUntil, ...safe } = user.toObject();
  return safe;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Hotel.name) private hotelModel: Model<HotelDocument>,
    @InjectModel(Airline.name) private airlineModel: Model<AirlineDocument>,
    private readonly auditLogService: AuditLogService,
  ) {}

  // ACC-14: paginated list of all accounts, search by name or email, filter by role and status
  async listAccounts(query: AccountQueryDto) {
    const filter: Record<string, any> = {};

    if (query.search) {
      const pattern = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
    if (query.role) filter.role = query.role;

    if (query.status === AccountStatus.ACTIVE) {
      filter.isSuspended = { $ne: true };
      filter.isDeactivated = { $ne: true };
    } else if (query.status === AccountStatus.SUSPENDED) {
      filter.isSuspended = true;
    } else if (query.status === AccountStatus.DEACTIVATED) {
      filter.isDeactivated = true;
    }

    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select(PRIVATE_FIELDS)
        .sort({ createdAt: -1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .lean()
        .exec(),
      this.userModel.countDocuments(filter),
    ]);

    // One readable status per account, so the admin dashboard doesn't have to work it out
    const items = users.map((user) => ({
      ...user,
      status: user.isDeactivated
        ? AccountStatus.DEACTIVATED
        : user.isSuspended
          ? AccountStatus.SUSPENDED
          : AccountStatus.ACTIVE,
    }));

    return toPaginated(items, total, query);
  }

  // ACC-13: create a hotel or airline moderator linked to exactly one provider,
  // with a temporary password that must be changed at first login
  async createModerator(dto: CreateModeratorDto, adminId: string) {
    if (await this.userModel.exists({ email: dto.email })) {
      throw new ConflictException('Email already registered');
    }

    const providerId = new Types.ObjectId(dto.providerId);
    const isHotel = dto.providerType === ProviderType.HOTEL;

    // The provider must exist and must not already have a moderator
    if (isHotel) {
      const hotel = await this.hotelModel.findById(providerId).select('moderatorId').lean();
      if (!hotel) throw new NotFoundException('Hotel not found');
      if (hotel.moderatorId) throw new ConflictException('This hotel already has a moderator');
    } else {
      if (!(await this.airlineModel.exists({ _id: providerId }))) {
        throw new NotFoundException('Airline not found');
      }
      const taken = await this.userModel.exists({ providerType: ProviderType.AIRLINE, providerId });
      if (taken) throw new ConflictException('This airline already has a moderator');
    }

    const moderator = await this.userModel.create({
      name: dto.name,
      email: dto.email,
      password: await bcrypt.hash(dto.temporaryPassword, 10),
      role: isHotel ? UserRole.HOTEL_MODERATOR : UserRole.AIRLINE_MODERATOR,
      providerType: dto.providerType,
      providerId,
      mustChangePassword: true,
    });

    // The hotel module checks ownership through Hotel.moderatorId, so link it there too.
    // The condition makes this safe if two admins assign the same hotel at the same time.
    if (isHotel) {
      const linked = await this.hotelModel.updateOne(
        { _id: providerId, $or: [{ moderatorId: { $exists: false } }, { moderatorId: null }] },
        { $set: { moderatorId: moderator._id } },
      );
      if (linked.modifiedCount === 0) {
        await this.userModel.deleteOne({ _id: moderator._id });
        throw new ConflictException('This hotel already has a moderator');
      }
    }

    // GEN-07
    await this.auditLogService.log({
      adminId,
      action: AuditAction.CREATE_MODERATOR,
      targetType: 'User',
      targetId: moderator._id.toString(),
      details: `${moderator.role} for ${dto.providerType} ${dto.providerId}`,
    });

    return { message: 'Moderator created successfully', moderator: toSafeUser(moderator) };
  }

  // ACC-07a: admin-assisted password reset for a registered user or moderator.
  // The user gets a temporary password and must choose a new one at next login.
  async resetPassword(userId: Types.ObjectId, dto: ResetPasswordDto, adminId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (user.role === UserRole.ADMIN) {
      throw new BadRequestException("An admin account's password cannot be reset here");
    }

    user.password = await bcrypt.hash(dto.temporaryPassword, 10);
    user.mustChangePassword = true;
    // A user who asked for a reset is often locked out (ACC-05), so the lock is cleared too
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    // GEN-07
    await this.auditLogService.log({
      adminId,
      action: AuditAction.RESET_PASSWORD,
      targetType: 'User',
      targetId: user._id.toString(),
      details: `Temporary password set for ${user.email}`,
    });

    return { message: 'Password reset. The user must change it at next login.', user: toSafeUser(user) };
  }

}
