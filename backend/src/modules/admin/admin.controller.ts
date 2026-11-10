import { Controller, Get, Query, UseFilters, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiForbiddenResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import { AccountQueryDto } from './dto/account-query.dto';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';

// Every route in this controller: logged in (401 otherwise) AND role Admin (403 otherwise)
@ApiTags('Admin')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Logged in but not an admin' })
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
@UseFilters(MongooseExceptionFilter)
@Controller('api/admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly auditLogService: AuditLogService,
  ) {}
   @Get('accounts')
  @ApiOperation({ summary: 'List all accounts, search by name or email, filter by role and status (ACC-14)' })
  listAccounts(@Query() query: AccountQueryDto) {
    return this.adminService.listAccounts(query);
  }
  @Get('audit-logs')
  @ApiOperation({ summary: 'List admin actions, newest first, paginated (GEN-07)' })
  getAuditLogs(@Query() query: AuditLogQueryDto) {
    return this.auditLogService.findAll(query);
  }
}