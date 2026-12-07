import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { BudgetSummaryQueryDto } from './dto/budget-summary-query.dto';
import { CreateActivityDto } from './dto/create-activity.dto';
import { CreateBudgetEntryDto } from './dto/create-budget-entry.dto';
import { CreateDayDto } from './dto/create-day.dto';
import { CreateItineraryDto } from './dto/create-itinerary.dto';
import { CreateTransportCostDto } from './dto/create-transport-cost.dto';
import { ItineraryFlightsQueryDto } from './dto/itinerary-flights-query.dto';
import { ItineraryHotelsQueryDto } from './dto/itinerary-hotels-query.dto';
import { LinkBookingDto } from './dto/link-booking.dto';
import { ReorderDaysDto } from './dto/reorder-days.dto';
import { UpdateDayDto } from './dto/update-day.dto';
import { UpdateItineraryDto } from './dto/update-itinerary.dto';
import { ItinerariesService } from './itineraries.service';
import { ItineraryBookingsService } from './itinerary-bookings.service';
import { ItineraryBudgetService } from './itinerary-budget.service';
import { ItineraryItemsService } from './itinerary-items.service';
import { ItineraryTravelService } from './itinerary-travel.service';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';

// Everything here is private to the itinerary's owner: logged in (JWT cookie) as a
// Registered User, and every service method checks ownership on the server.
@ApiTags('Itineraries')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.USER)
@Controller('api/itineraries')
export class ItinerariesController {
  constructor(
    private readonly itineraries: ItinerariesService,
    private readonly items: ItineraryItemsService,
    private readonly budget: ItineraryBudgetService,
    private readonly travel: ItineraryTravelService,
    private readonly bookings: ItineraryBookingsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create an itinerary, private by default (ITN-01)' })
  create(@Body() dto: CreateItineraryDto, @Req() req: any) {
    return this.itineraries.create(dto, req.user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'List my itineraries, most recently updated first (ITN-03, GEN-05)' })
  listMine(@Query() query: PaginationQueryDto, @Req() req: any) {
    return this.itineraries.listMine(req.user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my itineraries with numbered, dated days and city groups (ITN-03, ITN-09)' })
  getMine(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.itineraries.getMine(id, req.user.userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit title, countries, start date or visibility (ITN-01, ITN-20)' })
  update(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdateItineraryDto, @Req() req: any) {
    return this.itineraries.update(id, dto, req.user.userId);
  }

    @Delete(':id')
  @ApiOperation({
    summary: 'Delete my itinerary; clones made by others are unaffected (ITN-01)',
    description:
      'Requires confirmed: true in the body to prevent accidental deletion. The frontend will trigger this via a confirmation dialog.',
  })
  remove(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.itineraries.remove(id, req.user.userId);
  }

  // ---------- days ----------

  @Post(':id/days')
  @ApiOperation({ summary: 'Add a day at the end, max 60 (ITN-05)' })
  addDay(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: CreateDayDto, @Req() req: any) {
    return this.itineraries.addDay(id, dto, req.user.userId);
  }

  // Declared before :dayId so that "reorder" is not read as a day id
  @Patch(':id/days/reorder')
  @ApiOperation({ summary: 'Move a day to a new position; days renumber and re-date (ITN-08)' })
  reorderDays(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: ReorderDaysDto, @Req() req: any) {
    return this.itineraries.reorderDays(id, dto, req.user.userId);
  }

  @Patch(':id/days/:dayId')
  @ApiOperation({ summary: "Edit a day's city or notes (ITN-05)" })
  updateDay(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('dayId', ParseObjectIdPipe) dayId: Types.ObjectId,
    @Body() dto: UpdateDayDto,
    @Req() req: any,
  ) {
    return this.itineraries.updateDay(id, dayId, dto, req.user.userId);
  }

    @Delete(':id/days/:dayId')
  @ApiOperation({
    summary: 'Delete a day; the rest renumber and totals recalculate (ITN-07)',
    description:
      'Requires confirmed: true in the body to prevent accidental deletion. The frontend will trigger this via a confirmation dialog.',
  })
  removeDay(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('dayId', ParseObjectIdPipe) dayId: Types.ObjectId,
    @Body() dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.itineraries.removeDay(id, dayId, req.user.userId);
  }

  // ---------- things added to a day / the itinerary ----------

  @Post(':id/days/:dayId/activities')
  @ApiOperation({ summary: 'Add an activity to a day (ITN-10)' })
  addActivity(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('dayId', ParseObjectIdPipe) dayId: Types.ObjectId,
    @Body() dto: CreateActivityDto,
    @Req() req: any,
  ) {
    return this.items.addActivity(id, dayId, dto, req.user.userId);
  }

  @Post(':id/days/:dayId/budgets')
  @ApiOperation({ summary: 'Add a budget entry to a day (ITN-14)' })
  addBudgetEntry(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('dayId', ParseObjectIdPipe) dayId: Types.ObjectId,
    @Body() dto: CreateBudgetEntryDto,
    @Req() req: any,
  ) {
    return this.items.addBudgetEntry(id, dayId, dto, req.user.userId);
  }

  @Post(':id/transport-costs')
  @ApiOperation({ summary: 'Add an intercity transport cost (ITN-16)' })
  addTransportCost(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: CreateTransportCostDto,
    @Req() req: any,
  ) {
    return this.items.addTransportCost(id, dto, req.user.userId);
  }

  // ---------- booked flights and hotels ----------

  @Get(':id/bookings')
  @ApiOperation({
    summary: 'Bookings attached to my itinerary, and my Confirmed bookings that can still be attached (ITN-27)',
  })
  listBookings(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.bookings.list(id, req.user.userId);
  }

  @Post(':id/bookings')
  @ApiOperation({
    summary: 'Attach one of my Confirmed flight or hotel bookings to a day (ITN-27)',
    description:
      "The booking's current price counts in my budget until it is cancelled. " +
      'Attached bookings are never shown to other users.',
  })
  linkBooking(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: LinkBookingDto, @Req() req: any) {
    return this.bookings.link(id, dto, req.user.userId);
  }

  @Delete(':id/bookings/:linkId')
  @ApiOperation({
    summary: 'Remove an attached booking from my itinerary; the booking itself is kept (ITN-27)',
    description: 'Requires confirmed: true in the body.',
  })
  unlinkBooking(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('linkId', ParseObjectIdPipe) linkId: Types.ObjectId,
    @Body() _dto: ConfirmDeletionDto,
    @Req() req: any,
  ) {
    return this.bookings.unlink(id, linkId, req.user.userId);
  }

  // ---------- budget, hotels, flights ----------

  @Get(':id/budget-summary')
  @ApiOperation({
    summary: 'Total budget by category, day and city group, in one display currency (ITN-09, ITN-14, ITN-18)',
  })
  async budgetSummary(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Query() query: BudgetSummaryQueryDto,
    @Req() req: any,
  ) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, req.user.userId);
    const currency = await this.budget.resolveCurrency(query.currency, req.user.userId);
    return this.budget.summarize(itinerary, currency, await this.bookings.linked(itinerary));
  }

  @Get(':id/hotels')
  @ApiOperation({ summary: "Hotels available for a city group's dates, reusing hotel search (ITN-25, HTL-11)" })
  hotels(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: ItineraryHotelsQueryDto, @Req() req: any) {
    return this.travel.hotels(id, query, req.user.userId);
  }

  @Get(':id/flights')
  @ApiOperation({
    summary: 'Flights to the city of Day 1, dates defaulting from the itinerary (ITN-26)',
    description:
      'Only bookable flights are returned: at least `passengers` free seats in the chosen cabin. ' +
      'Reuses the FLT-11 search service, including airline status and airport-local travel dates.',
  })
  flights(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: ItineraryFlightsQueryDto, @Req() req: any) {
    return this.travel.flights(id, query, req.user.userId);
  }

  @Post(':id/clone')
  @ApiOperation({ summary: 'Clone a public itinerary into my own private copy (ITN-21)' })
  clone(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.itineraries.clone(id, req.user.userId);
  }
}
