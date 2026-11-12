import {
  Body, Controller, Delete, Param, Patch, Post, Req, UploadedFiles, UseFilters, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import type { UploadedImageFile } from './activity-image.storage';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { UpdateBudgetEntryDto } from './dto/update-budget-entry.dto';
import { UpdateTransportCostDto } from './dto/update-transport-cost.dto';
import { ACTIVITY_MAX_IMAGES, MAX_IMAGE_BYTES } from './itinerary.constants';
import { ItineraryItemsService } from './itinerary-items.service';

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
  @ApiOperation({ summary: 'Delete an activity and its images (ITN-10)' })
  remove(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.items.removeActivity(id, req.user.userId);
  }

  @Post(':id/images')
  @ApiOperation({ summary: 'Upload JPG/PNG images, max 5 MB each and 5 per activity (ITN-12, GEN-08)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } },
      required: ['images'],
    },
  })
  // multer rejects files over 5 MB (413) or more than 5 files (400) before our code runs
  @UseInterceptors(FilesInterceptor('images', ACTIVITY_MAX_IMAGES, { limits: { fileSize: MAX_IMAGE_BYTES } }))
  addImages(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @UploadedFiles() files: UploadedImageFile[],
    @Req() req: any,
  ) {
    return this.items.addImages(id, files, req.user.userId);
  }

  @Delete(':id/images/:imageId')
  @ApiOperation({ summary: 'Remove an image from an activity (ITN-12)' })
  removeImage(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('imageId', ParseObjectIdPipe) imageId: Types.ObjectId,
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
  @ApiOperation({ summary: 'Delete a budget entry (ITN-14)' })
  remove(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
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
  @ApiOperation({ summary: 'Delete an intercity transport cost (ITN-16)' })
  remove(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.items.removeTransportCost(id, req.user.userId);
  }
}
