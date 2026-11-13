import { BadRequestException, Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { paginateArray } from '../../common/utils/pagination.util';
import { platformCurrency } from '../payments/payments.constants';
import { toLocalTime } from '../../common/utils/timezone.util';
import { CabinInventory } from '../flights/schemas/cabin-inventory.schema';
import { Flight, FlightStatus } from '../flights/schemas/flight.schema';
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
    @InjectModel(Flight.name) private readonly flightModel: Model<Flight>,
    @InjectModel(CabinInventory.name) private readonly cabinModel: Model<CabinInventory>,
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
  // TODO: replace findFlights() with Valen's flight search service when FLT-11 lands.
  // Until then it runs a minimal route + date search directly, and only returns flights
  // that have a cabin with availableSeats >= passengers (in the requested cabin class,
  // if one is given), so every result is actually bookable.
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

    const outbound = await this.findFlights([origin], destinations, outboundDate, query);
    const inbound = roundTrip ? await this.findFlights(destinations, [origin], returnDate, query) : null;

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

  private async findFlights(from: any[], to: any[], date: string, query: ItineraryFlightsQueryDto) {
    // "Flights on this date" means the date in the DEPARTURE airport's own time zone (GEN-06)
    const windows = from.map((airport) => ({ airport, ...this.localDayInUtc(date, airport.timezone) }));
    const flights = await this.flightModel
      .find({
        status: FlightStatus.SCHEDULED,
        destination: { $in: to.map((airport) => airport._id) },
        $or: windows.map((w) => ({ origin: w.airport._id, departureTime: { $gte: w.start, $lt: w.end } })),
      })
      .sort({ departureTime: 1 })
      .lean();

    const cabinFilter: any = {
      flight: { $in: flights.map((flight) => flight._id) },
      availableSeats: { $gte: query.passengers },
    };
    if (query.cabinClass) cabinFilter.cabinClass = query.cabinClass;
    const cabins = await this.cabinModel.find(cabinFilter).lean();

    const airports = new Map([...from, ...to].map((airport) => [String(airport._id), airport]));
    return flights.flatMap((flight) => {
      const flightCabins = cabins.filter((cabin) => cabin.flight.equals(flight._id));
      if (!flightCabins.length) return []; // not enough seats in the requested cabin
      const dep = airports.get(String(flight.origin));
      const arr = airports.get(String(flight.destination));
      return [{
        _id: flight._id,
        flightNumber: flight.flightNumber,
        airline: flight.airline,
        origin: dep?.iata_code,
        destination: arr?.iata_code,
        departureLocal: dep ? toLocalTime(flight.departureTime, dep.timezone) : flight.departureTime,
        arrivalLocal: arr ? toLocalTime(flight.arrivalTime, arr.timezone) : flight.arrivalTime,
        cabins: flightCabins.map((cabin) => ({
          cabinClass: cabin.cabinClass,
          availableSeats: cabin.availableSeats,
          adultPrice: cabin.adultPrice,
          // Cabins no longer store a currency; prices are in the platform currency (PAY-04)
          currency: platformCurrency(),
        })),
      }];
    });
  }

  // The UTC instants where `date` starts and ends in `timeZone`
  private localDayInUtc(date: string, timeZone: string) {
    const midnightUtc = new Date(`${date}T00:00:00Z`);
    const offsetMs = (at: Date) => {
      const local = toLocalTime(at, timeZone); // e.g. 2026-12-20T02:00:00+02:00
      const match = local.match(/([+-])(\d{2}):(\d{2})$/);
      if (!match) return 0;
      const minutes = Number(match[2]) * 60 + Number(match[3]);
      return (match[1] === '-' ? -1 : 1) * minutes * 60 * 1000;
    };
    const start = new Date(midnightUtc.getTime() - offsetMs(midnightUtc));
    const nextMidnight = new Date(midnightUtc.getTime() + DAY_MS);
    const end = new Date(nextMidnight.getTime() - offsetMs(nextMidnight));
    return { start, end };
  }
}