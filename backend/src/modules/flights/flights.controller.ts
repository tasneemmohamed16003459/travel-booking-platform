import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { BookingListQueryDto } from './dto/booking-list-query.dto';
import { CancelFlightDto } from './dto/cancel-flight.dto';
import { CreateCabinDto } from './dto/create-cabin.dto';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateCabinDto } from './dto/update-cabin.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { FlightsService } from './flights.service';
import { FlightSearchService } from './flight-search.service';
import { SearchFlightsDto } from './dto/search-flights.dto';

@ApiTags('Flights')
@UseFilters(MongooseExceptionFilter)
@Controller('api/flights')
export class FlightsController {
  constructor(private readonly flightsService: FlightsService, private readonly searchService: FlightSearchService) {}

  @Get('search')
  @ApiOperation({ summary: 'Search one-way or round-trip flights with passenger types, cabin, prices and sorting (FLT-11, FLT-12, FLT-15)' })
  search(@Query() query: SearchFlightsDto) { return this.searchService.search(query); }

  // Must stay above @Get(':id'), otherwise "mine" is read as an id.
  @Get('mine')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiOperation({ summary: "List the moderator's own flights, newest departure first, paginated (FLT-05, FLT-06)" })
  listMine(@Query() query: BookingListQueryDto, @Req() req: any) {
    return this.flightsService.listMine(req.user.userId, query.page, query.limit);
  }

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

  @Get(':id/passengers/export')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiProduces('text/csv')
  @ApiOperation({
    summary: 'Download the passenger list of an own flight as a CSV file (FLT-29)',
  })
  async exportPassengers(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const { csv, filename } = await this.flightsService.exportPassengers(id, req.user.userId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get(':id/bookings')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Bookings of an own flight, paginated (FLT-29, GEN-05)' })
  listBookings(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Query() query: BookingListQueryDto,
    @Req() req: any,
  ) {
    return this.flightsService.listBookings(id, req.user.userId, query.page, query.limit);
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
  @ApiOperation({
    summary: 'Cancel an own, scheduled flight (FLT-06)',
    description:
      'Requires confirmed: true in the body to prevent accidental cancellation. The frontend will trigger this via a confirmation dialog.',
  })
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