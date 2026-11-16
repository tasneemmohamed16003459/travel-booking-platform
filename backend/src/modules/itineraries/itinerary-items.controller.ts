import {
  Body, Controller, Delete, Param, Patch, Post, Req, UploadedFiles, UseFilters, UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { ImageUpload } from '../../common/uploads/image-upload.decorator';
import type { UploadedImageFile } from '../../common/uploads/image-upload.service';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { UpdateBudgetEntryDto } from './dto/update-budget-entry.dto';
import { UpdateTransportCostDto } from './dto/update-transport-cost.dto';
import { ACTIVITY_MAX_IMAGES } from './itinerary.constants';
import { ItineraryItemsService } from './itinerary-items.service';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';

// The project description gives activities, budget entries and transport costs their own
// top-level URLs (/api/activities/:id ...), so they get their own controllers.
// Same rules as ItinerariesController: logged-in Registered User + ownership check.

@ApiTags('Itineraries')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.USER)
@Controller('api/activities')
export class ActivitiesController {
  constructor(private readonly items: ItineraryItemsService) {}

  @Patch(':id')
  @ApiOperation({ summary: 'Edit an activity (ITN-10)' })
  update(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdateActivityDto, @Req() req: any) {
    return this.items.updateActivity(id, dto, req.user.userId);
  }

    @Delete(':id')
  @ApiOperation({
    summary: 'Delete an activity and its images (ITN-10)',
    description: 'Requires confirmed: true in the request body to confirm deletion.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.items.removeActivity(id, req.user.userId);
  }

  @Post(':id/images')
  @ApiOperation({ summary: 'Upload JPG/PNG images, max 5 MB each and 5 per activity (ITN-12, GEN-08)' })
  @ImageUpload('images', ACTIVITY_MAX_IMAGES) // GEN-08 shared upload handling
  addImages(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @UploadedFiles() files: UploadedImageFile[],
    @Req() req: any,
  ) {
    return this.items.addImages(id, files, req.user.userId);
  }

    @Delete(':id/images/:imageId')
  @ApiOperation({
    summary: 'Remove an image from an activity (ITN-12)',
    description: 'Requires confirmed: true in the request body to confirm image removal.',
  })
  removeImage(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('imageId', ParseObjectIdPipe) imageId: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.items.removeImage(id, imageId, req.user.userId);
  }
}

@ApiTags('Itineraries')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.USER)
@Controller('api/budgets')
export class BudgetsController {
  constructor(private readonly items: ItineraryItemsService) {}

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a budget entry (ITN-14)' })
  update(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdateBudgetEntryDto, @Req() req: any) {
    return this.items.updateBudgetEntry(id, dto, req.user.userId);
  }

    @Delete(':id')
  @ApiOperation({
    summary: 'Delete a budget entry (ITN-14)',
    description: 'Requires confirmed: true in the request body to confirm deletion.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.items.removeBudgetEntry(id, req.user.userId);
  }
}

@ApiTags('Itineraries')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.USER)
@Controller('api/transport-costs')
export class TransportCostsController {
  constructor(private readonly items: ItineraryItemsService) {}

  @Patch(':id')
  @ApiOperation({ summary: 'Edit an intercity transport cost (ITN-16)' })
  update(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdateTransportCostDto, @Req() req: any) {
    return this.items.updateTransportCost(id, dto, req.user.userId);
  }

    @Delete(':id')
  @ApiOperation({
    summary: 'Delete an intercity transport cost (ITN-16)',
    description: 'Requires confirmed: true in the request body to confirm deletion.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.items.removeTransportCost(id, req.user.userId);
  }
}
