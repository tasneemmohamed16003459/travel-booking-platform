import { Body, Controller, Get, Param, Patch, Post, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { CancelFlightDto } from './dto/cancel-flight.dto';
import { CreateCabinDto } from './dto/create-cabin.dto';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateCabinDto } from './dto/update-cabin.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { FlightsService } from './flights.service';

@ApiTags('Flights')
@UseFilters(MongooseExceptionFilter)
@Controller('api/flights')
export class FlightsController {
  constructor(private readonly flightsService: FlightsService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiOperation({
    summary:
      "Create a flight for the moderator's own airline. Times are airport-local and stored in UTC (FLT-03, GEN-02)",
  })
  create(@Body() dto: CreateFlightDto, @Req() req: any) {
    return this.flightsService.create(dto, req.user.userId);
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({
    summary: 'Flight details with airline, airports, local times and cabins, public (FLT-17)',
  })
  findOne(@Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    return this.flightsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Edit the schedule of an own, scheduled flight (FLT-05)' })
  update(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: UpdateFlightDto,
    @Req() req: any,
  ) {
    return this.flightsService.update(id, dto, req.user.userId);
  }

  @Post(':id/cancel')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Cancel an own, scheduled flight (FLT-06)' })
  cancel(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: CancelFlightDto,
    @Req() req: any,
  ) {
    return this.flightsService.cancel(id, dto, req.user.userId);
  }

  @Post(':id/cabins')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Add a cabin with seats and prices to an own flight (FLT-04)' })
  addCabin(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: CreateCabinDto,
    @Req() req: any,
  ) {
    return this.flightsService.addCabin(id, dto, req.user.userId);
  }

  @Patch(':id/cabins/:cabinId')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiParam({ name: 'cabinId', type: String })
  @ApiOperation({ summary: 'Edit cabin prices and seat count of an own flight (FLT-04, FLT-05)' })
  updateCabin(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('cabinId', ParseObjectIdPipe) cabinId: Types.ObjectId,
    @Body() dto: UpdateCabinDto,
    @Req() req: any,
  ) {
    return this.flightsService.updateCabin(id, cabinId, dto, req.user.userId);
  }
}