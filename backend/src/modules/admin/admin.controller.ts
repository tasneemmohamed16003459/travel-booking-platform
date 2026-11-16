import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { Types } from 'mongoose';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { ProviderPathType } from './admin.constants';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import { AccountQueryDto } from './dto/account-query.dto';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { StatusChangeDto } from './dto/status-change.dto';
import { ConfirmedStatusChangeDto } from './dto/confirmed-status-change.dto';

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

  @Post('moderators')
  @ApiOperation({ summary: 'Create a hotel or airline moderator with a temporary password (ACC-13)' })
  @ApiNotFoundResponse({ description: 'Hotel or airline not found' })
  @ApiConflictResponse({ description: 'Email already registered, or the provider already has a moderator' })
  createModerator(@Body() dto: CreateModeratorDto, @Req() req: any) {
    return this.adminService.createModerator(dto, req.user.userId);
  }

  @Post('users/:id/reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: "Reset a user's or moderator's password to a temporary one (ACC-07a)" })
  @ApiParam({ name: 'id', type: String, description: 'The _id of the user or moderator' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiBadRequestResponse({ description: 'Invalid id or password, or the account is an admin' })
  resetPassword(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ResetPasswordDto,
    @Req() req: any,
  ) {
    return this.adminService.resetPassword(id, dto, req.user.userId);
  }

  // ACC-15 (moderators), ACC-16 (registered users)
  @Patch('accounts/:id/suspend')
  @ApiOperation({
  summary: 'Suspend a registered user or moderator; they can no longer log in (ACC-15, ACC-16)',
  description: 'Requires confirmed: true in the request body to confirm account suspension.',
})
  @ApiParam({ name: 'id', type: String, description: 'The _id of the account' })
  @ApiNotFoundResponse({ description: 'Account not found' })
  @ApiBadRequestResponse({ description: 'Invalid id, or the account is an admin' })
  @ApiConflictResponse({ description: 'Account is already suspended' })
  suspendAccount(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmedStatusChangeDto,
    @Req() req: any,
  ) {
    return this.adminService.setAccountSuspended(id, true, dto, req.user.userId);
  }

  @Patch('accounts/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate a suspended user or moderator (ACC-15, ACC-16)' })
  @ApiParam({ name: 'id', type: String, description: 'The _id of the account' })
  @ApiNotFoundResponse({ description: 'Account not found' })
  @ApiConflictResponse({ description: 'Account is not suspended' })
  reactivateAccount(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: StatusChangeDto,
    @Req() req: any,
  ) {
    return this.adminService.setAccountSuspended(id, false, dto, req.user.userId);
  }

  // ACC-15: hotels and airlines
  @Patch('providers/:type/:id/deactivate')
    @ApiOperation({
    summary: 'Deactivate a hotel or airline: hidden from search, bookings stay valid (ACC-15)',
    description: 'Requires confirmed: true in the request body to confirm provider deactivation.',
  })
  @ApiParam({ name: 'type', enum: ProviderPathType })
  @ApiParam({ name: 'id', type: String, description: 'The _id of the hotel or airline' })
  @ApiNotFoundResponse({ description: 'Hotel or airline not found' })
  @ApiConflictResponse({ description: 'Already deactivated' })
  deactivateProvider(
    @Param('type', new ParseEnumPipe(ProviderPathType)) type: ProviderPathType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmedStatusChangeDto,
    @Req() req: any,
  ) {
    return this.adminService.setProviderActive(type, id, false, dto, req.user.userId);
  }

  @Patch('providers/:type/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate a hotel or airline (ACC-15)' })
  @ApiParam({ name: 'type', enum: ProviderPathType })
  @ApiParam({ name: 'id', type: String, description: 'The _id of the hotel or airline' })
  @ApiNotFoundResponse({ description: 'Hotel or airline not found' })
  @ApiConflictResponse({ description: 'Already active' })
  reactivateProvider(
    @Param('type', new ParseEnumPipe(ProviderPathType)) type: ProviderPathType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: StatusChangeDto,
    @Req() req: any,
  ) {
    return this.adminService.setProviderActive(type, id, true, dto, req.user.userId);
  }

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