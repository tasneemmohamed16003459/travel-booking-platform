import { Controller, Get, Param, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AvailableRoomsQueryDto } from './dto/available-rooms-query.dto';
import { HotelReservationsQueryDto } from './dto/hotel-reservations-query.dto';
import { HotelBookingsService } from './hotel-bookings.service';

// Hotel routes that belong to the booking flow. Kept apart from Layla's HotelController and the
// moderator-only RoomController, because available rooms must be public.
@ApiTags('Hotels')
@UseFilters(MongooseExceptionFilter)
@Controller('api/hotels')
export class HotelRoomsController {
  constructor(private readonly bookingsService: HotelBookingsService) {}

  @Get(':id/rooms/available')
  @ApiOperation({ summary: 'Rooms that can be booked for the whole stay, cheapest first (HTL-15, GEN-05)' })
  findAvailableRooms(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: AvailableRoomsQueryDto) {
    return this.bookingsService.findAvailableRooms(id, query);
  }

  @Get(':id/reservations')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.HOTEL_MODERATOR)
  @ApiOperation({ summary: "Reservations of the moderator's own hotel (HTL-22, GEN-05)" })
  listReservations(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Query() query: HotelReservationsQueryDto,
    @Req() req: any,
  ) {
    return this.bookingsService.listForHotel(id, req.user.userId, query);
  }
}
