import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { CreateRoomDto } from './dto/create-room.dto';
import { DateRangeDto } from './dto/date-range.dto';
import { RoomStatusQueryDto } from './dto/room-status-query.dto';
import { UpdateRoomAvailabilityDto } from './dto/update-room-availability.dto';
import { UpdateRoomStatusDto } from './dto/update-room-status.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { RoomService } from './room.service';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';

@ApiTags('Hotel Rooms')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.HOTEL_MODERATOR)
@Controller('api/hotels/:id')
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Post('rooms')
  @ApiOperation({ summary: 'Add a bookable room (HTL-03)' })
  create(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: CreateRoomDto, @Req() req: any) {
    return this.roomService.create(id, dto, req.user.userId);
  }

  @Patch('rooms/:roomId')
  @ApiOperation({ summary: 'Edit beds, occupancy and price (HTL-05)' })
  update(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('roomId', ParseObjectIdPipe) roomId: Types.ObjectId,
    @Body() dto: UpdateRoomDto,
    @Req() req: any,
  ) {
    return this.roomService.update(id, roomId, dto, req.user.userId);
  }

    @Delete('rooms/:roomId')
  @ApiOperation({
    summary: 'Delete a room that has never been reserved (HTL-06)',
    description:
      'Requires confirmed: true in the body to prevent accidental deletion. The frontend will trigger this via a confirmation dialog.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('roomId', ParseObjectIdPipe) roomId: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.roomService.remove(id, roomId, req.user.userId);
  }

  @Patch('rooms/:roomId/status')
  @ApiOperation({ summary: 'Deactivate or reactivate a room (HTL-06)' })
  setActive(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('roomId', ParseObjectIdPipe) roomId: Types.ObjectId,
    @Body() dto: UpdateRoomStatusDto,
    @Req() req: any,
  ) {
    return this.roomService.setActive(id, roomId, dto.isActive, req.user.userId);
  }

  @Post('rooms/:roomId/availability')
  @ApiOperation({ summary: 'Add a bookable date range (HTL-04)' })
  addAvailability(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('roomId', ParseObjectIdPipe) roomId: Types.ObjectId,
    @Body() dto: DateRangeDto,
    @Req() req: any,
  ) {
    return this.roomService.addAvailability(id, roomId, dto, req.user.userId);
  }

  @Patch('rooms/:roomId/availability')
  @ApiOperation({ summary: 'Replace bookable ranges and blocked dates (HTL-05, HTL-06)' })
  updateAvailability(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('roomId', ParseObjectIdPipe) roomId: Types.ObjectId,
    @Body() dto: UpdateRoomAvailabilityDto,
    @Req() req: any,
  ) {
    return this.roomService.updateAvailability(id, roomId, dto, req.user.userId);
  }

  @Get('availability')
  @ApiOperation({
    summary: "Each room's status per night: Available, Booked with reference, or Blocked (HTL-08, GEN-05)",
  })
  getStatuses(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: RoomStatusQueryDto, @Req() req: any) {
    return this.roomService.getStatuses(id, query, req.user.userId);
  }
}
