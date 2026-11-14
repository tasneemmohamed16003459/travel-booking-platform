import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { CancelFlightBookingDto } from './dto/cancel-flight-booking.dto';
import { CreateFlightBookingDto } from './dto/create-flight-booking.dto';
import { FlightBookingsService } from './flight-bookings.service';
import { FlightTicketService } from './flight-ticket.service';

@ApiTags('Flight Bookings')
@ApiCookieAuth('access_token')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.USER)
@UseFilters(MongooseExceptionFilter)
@Controller('api/flight-bookings')
export class FlightBookingsController {
  constructor(
    private readonly bookings: FlightBookingsService,
    private readonly tickets: FlightTicketService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Review passenger, baggage and price summary (FLT-19, FLT-21)',
    description:
      'Does not reserve seats. Submit the same payload to /hold when proceeding to payment.',
  })
  quote(@Body() dto: CreateFlightBookingDto) {
    return this.bookings.quote(dto);
  }

  @Post('hold')
  @ApiOperation({
    summary:
      'Atomically hold all selected segments for 10 minutes (FLT-12, FLT-22)',
  })
  hold(
    @Body() dto: CreateFlightBookingDto,
    @Req() req: { user: { userId: string } },
  ) {
    return this.bookings.hold(dto, req.user.userId);
  }

  @Get()
  @ApiOperation({
    summary:
      'My bookings grouped as Upcoming, Past, Cancelled and Expired (FLT-25)',
  })
  list(
    @Query() query: PaginationQueryDto,
    @Req() req: { user: { userId: string } },
  ) {
    return this.bookings.listMine(req.user.userId, query);
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({
    summary: 'Own booking with payment and refund status (FLT-25, PAY-03)',
  })
  find(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Req() req: { user: { userId: string } },
  ) {
    return this.bookings.findMine(id, req.user.userId);
  }

  @Get(':id/cancellation-preview')
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({
    summary:
      'Preview whole-booking refund using accepted outbound policy (FLT-26)',
  })
  previewCancellation(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Req() req: { user: { userId: string } },
  ) {
    return this.bookings.cancellationPreview(id, req.user.userId);
  }

  @Post(':id/cancel')
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({
    summary:
      'Confirm whole-booking cancellation before outbound departure (FLT-26, GEN-03)',
  })
  cancel(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() _dto: CancelFlightBookingDto,
    @Req() req: { user: { userId: string } },
  ) {
    return this.bookings.cancel(id, req.user.userId);
  }

  @Get(':id/e-ticket')
  @ApiParam({ name: 'id', type: String })
  @ApiProduces('application/pdf')
  @ApiOperation({
    summary: 'Download an own paid booking e-ticket PDF (FLT-23)',
  })
  async ticket(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Req() req: { user: { userId: string } },
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.tickets.generate(
      id,
      req.user.userId,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buffer);
  }
}
