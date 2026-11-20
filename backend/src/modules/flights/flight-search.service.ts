import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { paginateArray } from '../../common/utils/pagination.util';
import { toLocalTime } from '../../common/utils/timezone.util';
import { Airline } from '../airlines/schemas/airline.schema';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service';
import {
  localDayUtcRange,
  partyFare,
  validateParty,
} from '../flight-bookings/flight-booking.util';
import { platformCurrency } from '../payments/payments.constants';
import { Airport } from '../reference/schemas/airport.schema';
import {
  FlightSortBy,
  FlightSortOrder,
  FlightTripType,
  SearchFlightsDto,
} from './dto/search-flights.dto';
import { CabinInventory } from './schemas/cabin-inventory.schema';
import { Flight, FlightStatus } from './schemas/flight.schema';

type AirportRecord = Airport & { _id: Types.ObjectId };

@Injectable()
export class FlightSearchService {
  constructor(
    @InjectModel(Flight.name) private readonly flightModel: Model<Flight>,
    @InjectModel(CabinInventory.name)
    private readonly cabinModel: Model<CabinInventory>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
    @InjectModel(Airport.name) private readonly airportModel: Model<Airport>,
    private readonly bookings: FlightBookingsService,
  ) {}

  async search(query: SearchFlightsDto) {
    this.validate(query);
    const origin = await this.airportModel
      .findOne({ iata_code: query.originIata })
      .lean();
    const destination = await this.airportModel
      .findOne({ iata_code: query.destinationIata })
      .lean();
    if (!origin || !destination)
      throw new BadRequestException(
        'Select origin and destination from the seeded airports',
      );
    await this.bookings.releaseExpiredHolds();
    const outbound = await this.findOptions(
      [origin],
      [destination],
      query.departureDate,
      query,
    );
    const inbound =
      query.tripType === FlightTripType.ROUND_TRIP
        ? await this.findOptions(
            [destination],
            [origin],
            query.returnDate!,
            query,
          )
        : null;
    return {
      criteria: query,
      currency: platformCurrency(),
      seatsRequired: query.adults + query.children,
      outbound: paginateArray(outbound, query),
      return: inbound ? paginateArray(inbound, query) : null,
      message:
        outbound.length && (!inbound || inbound.length)
          ? null
          : 'No flights found',
    };
  }

  private validate(query: SearchFlightsDto) {
    validateParty(query.adults, query.children, query.infants);
    if (query.originIata === query.destinationIata)
      throw new BadRequestException(
        'Origin and destination must be different airports',
      );
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    )
      throw new BadRequestException('minPrice cannot exceed maxPrice');
    if (query.tripType === FlightTripType.ROUND_TRIP && !query.returnDate)
      throw new BadRequestException(
        'returnDate is required for round-trip search',
      );
    if (query.tripType === FlightTripType.ONE_WAY && query.returnDate)
      throw new BadRequestException(
        'returnDate is only allowed for round-trip search',
      );
    if (query.returnDate && query.returnDate < query.departureDate)
      throw new BadRequestException(
        'returnDate cannot be before departureDate',
      );
  }

  async findOptions(
    from: AirportRecord[],
    to: AirportRecord[],
    date: string,
    query: SearchFlightsDto,
  ) {
    validateParty(query.adults, query.children, query.infants);
    const airlines = await this.airlineModel
      .find({ status: 'active' })
      .select('name iataCode logoUrl baggagePolicy cancellationPolicy')
      .lean();
    const airlineById = new Map(airlines.map((a) => [a._id.toString(), a]));
    const flights = await this.flightModel
      .find({
        status: FlightStatus.SCHEDULED,
        airline: { $in: airlines.map((a) => a._id) },
        destination: { $in: to.map((a) => a._id) },
        $or: from.map((airport) => {
          const { start, end } = localDayUtcRange(date, airport.timezone);
          return {
            origin: airport._id,
            departureTime: {
              $gte: new Date(Math.max(start.getTime(), Date.now() + 1)),
              $lt: end,
            },
          };
        }),
      })
      .lean();
    const cabins = await this.cabinModel
      .find({
        flight: { $in: flights.map((f) => f._id) },
        availableSeats: { $gte: query.adults + query.children },
        ...(query.cabinClass ? { cabinClass: query.cabinClass } : {}),
      })
      .lean();
    const airports = new Map(
      [...from, ...to].map((airport) => [airport._id.toString(), airport]),
    );
    const options = flights.flatMap((flight) => {
      const airline = airlineById.get(flight.airline.toString())!;
      const origin = airports.get(flight.origin.toString())!;
      const destination = airports.get(flight.destination.toString())!;
      const availableCabins = cabins
        .filter((c) => c.flight.equals(flight._id))
        .map((c) => ({
          _id: c._id,
          cabinClass: c.cabinClass,
          availableSeats: c.availableSeats,
          currency: platformCurrency(),
          ...partyFare(
            c.adultPrice,
            query.adults,
            query.children,
            query.infants,
          ),
          baggageAllowance: {
            bags:
              c.freeCheckedPieces ?? airline.baggagePolicy.freeCheckedPieces,
            maxWeightKg:
              c.freeCheckedMaxKg ?? airline.baggagePolicy.freeCheckedMaxKg,
          },
        }))
        .filter(
          (c) =>
            (query.minPrice === undefined || c.totalPrice >= query.minPrice) &&
            (query.maxPrice === undefined || c.totalPrice <= query.maxPrice),
        )
        .sort(
          (a, b) =>
            a.totalPrice - b.totalPrice ||
            a.cabinClass.localeCompare(b.cabinClass),
        );
      if (!availableCabins.length) return [];
      return [
        {
          _id: flight._id,
          flightNumber: flight.flightNumber,
          airline: {
            _id: airline._id,
            name: airline.name,
            iataCode: airline.iataCode,
            logoUrl: airline.logoUrl,
          },
          origin: origin.iata_code,
          destination: destination.iata_code,
          originTimezone: origin.timezone,
          destinationTimezone: destination.timezone,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
          departureLocal: toLocalTime(flight.departureTime, origin.timezone),
          arrivalLocal: toLocalTime(flight.arrivalTime, destination.timezone),
          durationMinutes:
            (flight.arrivalTime.getTime() - flight.departureTime.getTime()) /
            60_000,
          price: availableCabins[0].totalPrice,
          currency: platformCurrency(),
          cabins: availableCabins,
        },
      ];
    });
    const direction = query.sortOrder === FlightSortOrder.DESC ? -1 : 1;
    return options.sort((a, b) => {
      const left =
        query.sortBy === FlightSortBy.PRICE
          ? a.price
          : query.sortBy === FlightSortBy.DURATION
            ? a.durationMinutes
            : a.departureTime.getTime();
      const right =
        query.sortBy === FlightSortBy.PRICE
          ? b.price
          : query.sortBy === FlightSortBy.DURATION
            ? b.durationMinutes
            : b.departureTime.getTime();
      return (
        (left - right) * direction ||
        a._id.toString().localeCompare(b._id.toString())
      );
    });
  }
}
