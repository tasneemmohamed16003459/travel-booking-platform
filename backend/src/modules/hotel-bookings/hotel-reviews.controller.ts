import { Body, Controller, Delete, Param, Patch, Post, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewReplyDto } from './dto/review-reply.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { HotelReviewsService } from './hotel-reviews.service';

@ApiTags('Hotel Reviews')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'))
@Controller('api')
export class HotelReviewsController {
  constructor(private readonly reviewsService: HotelReviewsService) {}

  @Post('hotel-bookings/:id/review')
  @ApiOperation({
    summary: 'Rate (1-5) and review my Completed hotel stay, once per booking (HTL-23)',
  })
  create(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: CreateReviewDto,
    @Req() req: any,
  ) {
    return this.reviewsService.create(id, req.user.userId, dto);
  }

  @Patch('reviews/:id')
  @ApiOperation({ summary: 'Edit my own hotel review (HTL-23)' })
  update(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: UpdateReviewDto,
    @Req() req: any,
  ) {
    return this.reviewsService.update(id, req.user.userId, dto);
  }

  @Delete('reviews/:id')
  @ApiOperation({
    summary: 'Delete my own hotel review (HTL-23)',
    description:
      'Requires confirmed: true in the body to prevent accidental deletion. The frontend will trigger this via a confirmation dialog.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() _dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.reviewsService.remove(id, req.user.userId);
  }

  @Post('reviews/:id/reply')
  @UseGuards(RolesGuard)
  @Roles(UserRole.HOTEL_MODERATOR)
  @ApiOperation({ summary: "Reply once to a review of the moderator's own hotel (HTL-26)" })
  createReply(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ReviewReplyDto,
    @Req() req: any,
  ) {
    return this.reviewsService.createReply(id, req.user.userId, dto);
  }

  @Patch('reviews/:id/reply')
  @UseGuards(RolesGuard)
  @Roles(UserRole.HOTEL_MODERATOR)
  @ApiOperation({ summary: "Edit the reply to a review of the moderator's own hotel (HTL-26)" })
  updateReply(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ReviewReplyDto,
    @Req() req: any,
  ) {
    return this.reviewsService.updateReply(id, req.user.userId, dto);
  }
}
