import { Body, Controller, Get, Param, Post, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { CreateHotelBookingDto } from './dto/create-hotel-booking.dto';
import { HotelBookingQueryDto } from './dto/hotel-booking-query.dto';
import { HOTEL_HOLD_MINUTES } from './hotel-bookings.constants';
import { HotelBookingsService } from './hotel-bookings.service';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';

@ApiTags('Hotel Bookings')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'))
@Controller('api/hotel-bookings')
export class HotelBookingsController {
  constructor(private readonly bookingsService: HotelBookingsService) {}

  @Post()
  @ApiOperation({
    summary: `Hold one or more rooms of one hotel as a single booking. Pay within ${HOTEL_HOLD_MINUTES} minutes (HTL-16, HTL-18)`,
  })
  create(@Body() dto: CreateHotelBookingDto, @Req() req: any) {
    return this.bookingsService.create(dto, req.user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'My hotel bookings grouped by Upcoming, Past, Cancelled and Expired (HTL-20, GEN-05)' })
  listMine(@Query() query: HotelBookingQueryDto, @Req() req: any) {
    return this.bookingsService.listMine(req.user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my hotel bookings, with payment and refund status (HTL-20, PAY-01, PAY-03)' })
  findMine(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.bookingsService.findMine(id, req.user.userId);
  }

  @Post(':id/release')
  @ApiOperation({
    summary: 'Release my unpaid hold early, so its rooms can be booked again (HTL-18)',
    description:
      'Used when the guest goes back to change rooms or guests. The Pending Payment booking becomes Expired, ' +
      'exactly as if its 10 minutes had run out. Paid bookings are cancelled with /cancel instead.',
  })
  release(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.bookingsService.release(id, req.user.userId);
  }

  @Post(':id/cancel')
  @ApiOperation({
    summary: 'Cancel my Confirmed booking',
    description:
      'Requires confirmed: true in the body to prevent accidental cancellation. The frontend will trigger this via a confirmation dialog.',
  })
  cancel(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.bookingsService.cancel(id, req.user.userId);
  }
}
