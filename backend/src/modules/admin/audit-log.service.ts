import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import { AuditAction, AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

export interface AuditEntry {
  adminId: string;
  action: AuditAction;
  targetType: string;
  targetId: string;
  details?: string;
}

// GEN-07: every admin action calls log(); admins read the log through findAll()
@Injectable()
export class AuditLogService {
  constructor(@InjectModel(AuditLog.name) private auditLogModel: Model<AuditLogDocument>) {}

  async log(entry: AuditEntry) {
    return this.auditLogModel.create({
      admin: new Types.ObjectId(entry.adminId),
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      details: entry.details,
    });
  }

  async findAll(query: AuditLogQueryDto) {
    const filter: Record<string, any> = {};
    if (query.action) filter.action = query.action;
    if (query.adminId) filter.admin = new Types.ObjectId(query.adminId);
    if (query.from || query.to) {
      filter.createdAt = {};
      if (query.from) filter.createdAt.$gte = new Date(query.from);
      if (query.to) {
        // Include the whole "to" day
        const end = new Date(query.to);
        end.setUTCHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const [items, total] = await Promise.all([
      this.auditLogModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .populate('admin', 'name email')
        .lean()
        .exec(),
      this.auditLogModel.countDocuments(filter),
    ]);

    return toPaginated(items, total, query);
  }
}