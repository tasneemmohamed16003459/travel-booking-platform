import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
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
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { ModeratedContentType } from './admin.constants';
import { ReportQueryDto } from './dto/report-query.dto';
import { ResolveReportDto } from './dto/resolve-report.dto';
import { StatusChangeDto } from './dto/status-change.dto';
import { ModerationService } from './moderation.service';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';

// GEN-10: same protection as the rest of /api/admin: logged in (401) AND role Admin (403)
@ApiTags('Admin')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Logged in but not an admin' })
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
@UseFilters(MongooseExceptionFilter)
@Controller('api/admin')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get('reports')
  @ApiOperation({ summary: 'List reports (open by default) with a preview of the content (GEN-09, GEN-10)' })
  listReports(@Query() query: ReportQueryDto) {
    return this.moderationService.listReports(query);
  }

  @Patch('reports/:id')
  @ApiOperation({
  summary: 'Resolve a report: dismiss it, hide the content or delete the content (GEN-10)',
  description: 'Requires confirmed: true in the request body when action is delete. Dismiss and hide do not require confirmation.',
})
  @ApiParam({ name: 'id', type: String, description: 'The _id of the report' })
  @ApiNotFoundResponse({ description: 'Report or content not found' })
  @ApiConflictResponse({ description: 'Report already resolved, or content already hidden' })
    @ApiBadRequestResponse({
    description: 'Deletion requires confirmed: true when action is delete.',
  })
  resolveReport(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ResolveReportDto,
    @Req() req: any,
  ) {
    return this.moderationService.resolveReport(id, dto, req.user.userId);
  }
  @Get('content/:type/:id')
  @ApiOperation({ summary: 'View one post, comment, review or itinerary, including hidden ones, with its reports (GEN-10)' })
  @ApiParam({ name: 'type', enum: ModeratedContentType })
  @ApiParam({ name: 'id', type: String })
  @ApiNotFoundResponse({ description: 'Content not found' })
  getContent(
    @Param('type', new ParseEnumPipe(ModeratedContentType)) type: ModeratedContentType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
  ) {
    return this.moderationService.getContent(ModerationService.fromPath(type), id);
  }
  @Patch('content/:type/:id/hide')
  @ApiOperation({ summary: 'Hide a post, comment, review or itinerary; only its author and admins can see it (GEN-10)' })
  @ApiParam({ name: 'type', enum: ModeratedContentType })
  @ApiParam({ name: 'id', type: String })
  @ApiNotFoundResponse({ description: 'Content not found' })
  @ApiConflictResponse({ description: 'Already hidden' })
  hideContent(
    @Param('type', new ParseEnumPipe(ModeratedContentType)) type: ModeratedContentType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: StatusChangeDto,
    @Req() req: any,
  ) {
    return this.moderationService.hideContent(ModerationService.fromPath(type), id, true, req.user.userId, dto.reason);
  }

  @Patch('content/:type/:id/unhide')
  @ApiOperation({ summary: 'Make hidden content visible again (GEN-10)' })
  @ApiParam({ name: 'type', enum: ModeratedContentType })
  @ApiParam({ name: 'id', type: String })
  @ApiNotFoundResponse({ description: 'Content not found' })
  @ApiConflictResponse({ description: 'Not hidden' })
  unhideContent(
    @Param('type', new ParseEnumPipe(ModeratedContentType)) type: ModeratedContentType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: StatusChangeDto,
    @Req() req: any,
  ) {
    return this.moderationService.hideContent(ModerationService.fromPath(type), id, false, req.user.userId, dto.reason);
  }

    @Delete('content/:type/:id')
  @ApiOperation({
    summary: 'Delete a post, comment, review or itinerary (GEN-10)',
    description: 'Requires confirmed: true in the request body to confirm deletion.',
  })
  @ApiParam({ name: 'type', enum: ModeratedContentType })
  @ApiParam({ name: 'id', type: String })
  @ApiNotFoundResponse({ description: 'Content not found' })
  @ApiBadRequestResponse({ description: 'Invalid type or id' })
  deleteContent(
    @Param('type', new ParseEnumPipe(ModeratedContentType)) type: ModeratedContentType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.moderationService.deleteContent(ModerationService.fromPath(type), id, req.user.userId);
  }
}