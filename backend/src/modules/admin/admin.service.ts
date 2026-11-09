import { Injectable } from '@nestjs/common';
import { AuditLogService } from './audit-log.service';

// Admin business logic (ACC-07a, ACC-13 to ACC-17, GEN-10) is added here step by step
@Injectable()
export class AdminService {
  constructor(private readonly auditLogService: AuditLogService) {}
}