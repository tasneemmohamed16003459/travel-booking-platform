import { BadRequestException, Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { paginateArray } from '../../common/utils/pagination.util';
import { FlightSearchService } from '../flights/flight-search.service';
import { SearchFlightsDto } from '../flights/dto/search-flights.dto';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service';
import { SearchHotelsDto } from '../hotel/dto/search-hotels.dto';
import { HotelService } from '../hotel/hotel.service';
import { Airport } from '../reference/schemas/airport.schema';
import { ItineraryFlightsQueryDto, TripType } from './dto/itinerary-flights-query.dto';
import { ItineraryHotelsQueryDto } from './dto/itinerary-hotels-query.dto';
import { ItinerariesService } from './itineraries.service';
import { DAY_MS } from './itinerary.constants';
import { buildCityGroups, dayDate, toDateOnly } from './itinerary-view.util';

// ITN-25 and ITN-26: hotel and flight search from inside an itinerary.
// The itinerary fills in the city and dates; the actual searching is reused, not rewritten.
@Injectable()
export class ItineraryTravelService {
  constructor(
    private readonly itineraries: ItinerariesService,
     private readonly moduleRef: ModuleRef,
    @InjectModel(Airport.name) private readonly airportModel: Model<Airport>,
  ) {}

  
  // HotelService (Layla's HotelModule) is looked up when first needed instead of importing
  // HotelModule: that import would close the cycle UsersModule -> BlogModule ->
  // ItinerariesModule -> HotelModule -> UsersModule and crash Nest at startup.
  // strict: false = "find it in whichever module registered it" (HotelModule, via AppModule).
  private get hotelService(): HotelService {
    return this.moduleRef.get(HotelService, { strict: false });
  }

  // ITN-25: hotels for one city group. check-in = the group's first day,
  // check-out = the day AFTER its last day. Reuses Layla's HotelService.search (HTL-11).
  async hotels(id: Types.ObjectId, query: ItineraryHotelsQueryDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    const groups = buildCityGroups(itinerary.days as any[], itinerary.startDate);
    const group = groups[query.group - 1];
    if (!group) {
      throw new BadRequestException(
        groups.length ? `group must be between 1 and ${groups.length}` : 'This itinerary has no days yet',
      );
    }

    const checkIn = group.startDate;
    const checkOut = toDateOnly(new Date(new Date(group.endDate).getTime() + DAY_MS));

    // Ask HTL-11 for ALL matching hotels, then keep those with enough free rooms and
    // paginate ourselves (HotelService.search has no "number of rooms" filter)
    const search = Object.assign(new SearchHotelsDto(), {
      cityId: group.cityId,
      checkIn,
      checkOut,
      guests: query.guests,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      minRating: query.minRating,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      page: 1,
      limit: 1000,
    });
    const all = await this.hotelService.search(search);
    const hotels = all.items.filter((hotel: any) => hotel.availableRoomCount >= query.rooms);

    return {
      stay: { group: group.group, cityId: group.cityId, checkIn, checkOut, guests: query.guests, rooms: query.rooms },
      results: paginateArray(hotels, query),
    };
  }

  // ITN-26: flights from a chosen origin airport to ANY airport in the city of Day 1.
  // Outbound defaults to the start date, return to the last day's date.
  async flights(id: Types.ObjectId, query: ItineraryFlightsQueryDto, userId: string) {
    const itinerary = await this.itineraries.findOwnedOrFail(id, userId);
    if (!itinerary.days.length) throw new BadRequestException('Add at least one day before searching flights');

    const origin = await this.airportModel.findOne({ iata_code: query.origin.toUpperCase() }).lean();
    if (!origin) throw new BadRequestException(`Unknown origin airport: ${query.origin}`);

    const destinationCity = itinerary.days[0].cityId;
    const destinations = await this.airportModel.find({ city_id: destinationCity }).lean();
    if (!destinations.length) throw new BadRequestException(`There is no airport in ${destinationCity}`);

    const outboundDate = query.outboundDate ?? toDateOnly(itinerary.startDate);
    const returnDate =
      query.returnDate ?? toDateOnly(dayDate(itinerary.startDate, itinerary.days.length - 1));
    const roundTrip = query.tripType === TripType.ROUND_TRIP;
    if (roundTrip && returnDate < outboundDate) {
      throw new BadRequestException('returnDate cannot be before outboundDate');
    }

    const search = this.moduleRef.get(FlightSearchService, { strict: false });
    await this.moduleRef.get(FlightBookingsService, { strict: false }).releaseExpiredHolds();
    const criteria = Object.assign(new SearchFlightsDto(), { adults: query.passengers, cabinClass: query.cabinClass });
    const outbound = await search.findOptions([origin], destinations, outboundDate, criteria);
    const inbound = roundTrip ? await search.findOptions(destinations, [origin], returnDate, criteria) : null;

    return {
      criteria: {
        tripType: query.tripType,
        origin: origin.iata_code,
        destinationCity,
        destinationAirports: destinations.map((airport) => airport.iata_code),
        outboundDate,
        returnDate: roundTrip ? returnDate : null,
        passengers: query.passengers,
        cabinClass: query.cabinClass ?? null,
      },
      outbound: paginateArray(outbound, query),
      return: inbound ? paginateArray(inbound, query) : null,
    };
  }

}
