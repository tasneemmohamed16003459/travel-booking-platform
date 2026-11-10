import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { User, UserDocument } from '../users/schemas/user.schema';
import { AuditLogService } from './audit-log.service';
import { AccountQueryDto, AccountStatus } from './dto/account-query.dto';

// Fields an admin never needs to see
const PRIVATE_FIELDS = '-password -failedLoginAttempts -lockUntil';

// Makes user input safe to use inside a regular expression
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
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
}