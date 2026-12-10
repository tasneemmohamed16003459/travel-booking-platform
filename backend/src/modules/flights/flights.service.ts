import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { toCsv } from '../../common/utils/csv.util';
import { toLocalTime } from '../../common/utils/timezone.util';
import { Airline } from '../airlines/schemas/airline.schema';
import { Airport, AirportDocument } from '../reference/schemas/airport.schema';
import { CancelFlightDto } from './dto/cancel-flight.dto';
import { CreateCabinDto } from './dto/create-cabin.dto';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateCabinDto } from './dto/update-cabin.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { CabinInventory } from './schemas/cabin-inventory.schema';
import { FlightBooking, FlightBookingStatus } from './schemas/flight-booking.schema';
import { Flight, FlightDocument, FlightStatus } from './schemas/flight.schema';
import { localToUtc } from './utils/local-time.util';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service';
import { partyFare } from '../flight-bookings/flight-booking.util';
import { platformCurrency } from '../payments/payments.constants';

type AirportInfo = { iata_code: string; timezone: string };

@Injectable()
export class FlightsService {
  constructor(
    @InjectModel(Flight.name) private readonly flightModel: Model<Flight>,
    @InjectModel(CabinInventory.name) private readonly cabinModel: Model<CabinInventory>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
    @InjectModel(Airport.name) private readonly airportModel: Model<AirportDocument>,
    @InjectModel(FlightBooking.name) private readonly bookingModel: Model<FlightBooking>,
    private readonly bookings: FlightBookingsService,
  ) {}

  // FLT-17: public flight details with airline, airports, local times and cabins
  async findOne(id: Types.ObjectId) {
    await this.bookings.releaseExpiredHolds();
    const flight = await this.flightModel.findById(id).lean();
    if (!flight) throw new NotFoundException('Flight not found');

    const [airline, origin, destination, cabins] = await Promise.all([
      this.airlineModel
        .findById(flight.airline)
        .select('name iataCode logoUrl status baggagePolicy cancellationPolicy')
        .lean(),
      this.airportModel.findById(flight.origin).lean(),
      this.airportModel.findById(flight.destination).lean(),
      this.cabinModel.find({ flight: flight._id }).sort({ adultPrice: 1 }).lean(),
    ]);

    // Deactivated airlines are hidden from the public (ACC-15)
    if (!airline || airline.status !== 'active') throw new NotFoundException('Flight not found');
    if (!origin || !destination) throw new NotFoundException('Flight airport not found');

    return {
      ...flight,
      airline,
      origin: {
        iataCode: origin.iata_code,
        name: origin.name,
        cityId: origin.city_id,
        countryCode: origin.country_code,
        timezone: origin.timezone,
      },
      destination: {
        iataCode: destination.iata_code,
        name: destination.name,
        cityId: destination.city_id,
        countryCode: destination.country_code,
        timezone: destination.timezone,
      },
      departureLocal: toLocalTime(flight.departureTime, origin.timezone),
      arrivalLocal: toLocalTime(flight.arrivalTime, destination.timezone),
      durationMinutes: (flight.arrivalTime.getTime() - flight.departureTime.getTime()) / 60_000,
      currency: platformCurrency(),
      cabins: cabins.map((cabin) => ({ ...cabin, ...partyFare(cabin.adultPrice, 1, 0, 0),
        baggageAllowance: { bags: cabin.freeCheckedPieces ?? airline.baggagePolicy.freeCheckedPieces, maxWeightKg: cabin.freeCheckedMaxKg ?? airline.baggagePolicy.freeCheckedMaxKg },
      })),
    };
  }

  // Dashboard list: the flights of the logged-in moderator's own airline,
  // latest departure first, with route codes, airport-local times and cabins.
  async listMine(userId: string, page = 1, limit = 10) {
    const airline = await this.airlineModel
      .findOne({ moderatorId: new Types.ObjectId(userId) })
      .select('_id')
      .lean();
    if (!airline) throw new ForbiddenException('You are not assigned to an airline');

    const filter = { airline: airline._id };
    const [flights, total] = await Promise.all([
      this.flightModel
        .find(filter)
        .sort({ departureTime: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.flightModel.countDocuments(filter),
    ]);

    const airportIds = [
      ...new Set(flights.flatMap((f) => [f.origin.toString(), f.destination.toString()])),
    ];
    const [airports, cabins] = await Promise.all([
      this.airportModel.find({ _id: { $in: airportIds } }).lean(),
      this.cabinModel
        .find({ flight: { $in: flights.map((f) => f._id) } })
        .select('flight cabinClass totalSeats availableSeats adultPrice')
        .lean(),
    ]);
    const airportById = new Map(airports.map((a) => [a._id.toString(), a]));

    const data = flights.map((flight) => {
      const origin = airportById.get(flight.origin.toString());
      const destination = airportById.get(flight.destination.toString());
      return {
        ...flight,
        originIata: origin?.iata_code,
        destinationIata: destination?.iata_code,
        originTimezone: origin?.timezone,
        destinationTimezone: destination?.timezone,
        departureLocal: origin ? toLocalTime(flight.departureTime, origin.timezone) : undefined,
        arrivalLocal: destination ? toLocalTime(flight.arrivalTime, destination.timezone) : undefined,
        cabins: cabins.filter((c) => c.flight.equals(flight._id)),
      };
    });

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // FLT-03: the airline always comes from the logged-in moderator, never from the request body
  async create(dto: CreateFlightDto, userId: string) {
    const airline = await this.airlineModel
      .findOne({ moderatorId: new Types.ObjectId(userId) })
      .select('_id')
      .lean();
    if (!airline) throw new ForbiddenException('You are not assigned to an airline');

    const originCode = dto.originIata.toUpperCase();
    const destinationCode = dto.destinationIata.toUpperCase();
    if (originCode === destinationCode) {
      throw new BadRequestException('Origin and destination must be different airports');
    }

    const [origin, destination] = await Promise.all([
      this.airportModel.findOne({ iata_code: originCode }).lean(),
      this.airportModel.findOne({ iata_code: destinationCode }).lean(),
    ]);
    if (!origin) throw new NotFoundException(`Unknown airport: ${originCode}`);
    if (!destination) throw new NotFoundException(`Unknown airport: ${destinationCode}`);

    // Times are entered in each airport's local time and stored in UTC
    const departureTime = this.parseLocal(dto.departureTime, origin.timezone, 'departureTime');
    const arrivalTime = this.parseLocal(dto.arrivalTime, destination.timezone, 'arrivalTime');
    this.checkSchedule(departureTime, arrivalTime);

    const flightNumber = dto.flightNumber.toUpperCase();
    if (await this.flightNumberTaken(airline._id, flightNumber, departureTime)) {
      throw new ConflictException('Flight number already exists for that airline on that date');
    }

    const flight = await this.flightModel.create({
      airline: airline._id,
      flightNumber,
      origin: origin._id,
      destination: destination._id,
      departureTime,
      arrivalTime,
    });

    return this.present(flight, origin, destination);
  }

  // FLT-05: edit the schedule of a scheduled flight of the moderator's own airline
  async update(id: Types.ObjectId, dto: UpdateFlightDto, userId: string) {
    const flight = await this.getOwnedFlight(id, userId);
    if (flight.status !== FlightStatus.SCHEDULED) {
      throw new BadRequestException('Only scheduled flights can be edited');
    }

    const [origin, destination] = await Promise.all([
      this.airportModel.findById(flight.origin).lean(),
      this.airportModel.findById(flight.destination).lean(),
    ]);
    if (!origin || !destination) throw new NotFoundException('Flight airport not found');

    const departureTime = dto.departureTime
      ? this.parseLocal(dto.departureTime, origin.timezone, 'departureTime')
      : flight.departureTime;
    const arrivalTime = dto.arrivalTime
      ? this.parseLocal(dto.arrivalTime, destination.timezone, 'arrivalTime')
      : flight.arrivalTime;
    this.checkSchedule(departureTime, arrivalTime);

    if (
      dto.departureTime &&
      (await this.flightNumberTaken(flight.airline, flight.flightNumber, departureTime, flight._id))
    ) {
      throw new ConflictException('Flight number already exists for that airline on that date');
    }

    const changed = departureTime.getTime() !== flight.departureTime.getTime() || arrivalTime.getTime() !== flight.arrivalTime.getTime();
    const updated = await this.flightModel.findOneAndUpdate(
      { _id: id, status: FlightStatus.SCHEDULED, departureTime: { $gt: new Date() } },
      { $set: { departureTime, arrivalTime }, $inc: { __v: 1 } }, { new: true },
    );
    if (!updated) throw new ConflictException('Flight is no longer editable');
    if (changed) await this.bookings.notifyScheduleChange(id, departureTime, arrivalTime);
    return this.present(updated, origin, destination);
  }

  // FLT-06: cancel a scheduled flight. The check and the update are one atomic operation.
  async cancel(id: Types.ObjectId, dto: CancelFlightDto, userId: string) {
    const flight = await this.getOwnedFlight(id, userId);

    const cancelled = await this.flightModel.findOneAndUpdate(
      { _id: flight._id, status: FlightStatus.SCHEDULED, departureTime: { $gt: new Date() } },
      {
        $set: {
          status: FlightStatus.CANCELLED,
          cancellationReason: dto.reason,
          cancelledAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    );
    if (!cancelled) {
      throw new BadRequestException('Only scheduled flights that have not departed can be cancelled');
    }
    await this.bookings.cancelForFlight(id, dto.reason);

    return cancelled;
  }

  // FLT-04: add a cabin. availableSeats always starts equal to totalSeats.
  async addCabin(flightId: Types.ObjectId, dto: CreateCabinDto, userId: string) {
    const flight = await this.getOwnedFlight(flightId, userId);
    if (flight.status !== FlightStatus.SCHEDULED) {
      throw new BadRequestException('Cabins can only be added to scheduled flights');
    }

    return this.cabinModel.create({
      flight: flight._id,
      ...dto,
      availableSeats: dto.totalSeats,
    });
  }

  // FLT-04, FLT-05: edit prices and seat count. Seats that are already sold or held
  // can never be taken away, and the check is atomic so concurrent holds stay safe.
  async updateCabin(
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    dto: UpdateCabinDto,
    userId: string,
  ) {
    const flight = await this.getOwnedFlight(flightId, userId);
    if (flight.status !== FlightStatus.SCHEDULED) {
      throw new BadRequestException('Cabins can only be edited on scheduled flights');
    }

    const cabin = await this.cabinModel.findOne({ _id: cabinId, flight: flight._id });
    if (!cabin) throw new NotFoundException('Cabin not found on this flight');

    const { totalSeats, ...prices } = dto;
    const changes = Object.fromEntries(Object.entries(prices).filter(([, value]) => value !== undefined));

    const filter: Record<string, any> = { _id: cabin._id };
    const update: Record<string, any> = {};

    if (totalSeats !== undefined && totalSeats !== cabin.totalSeats) {
      const delta = totalSeats - cabin.totalSeats;
      changes.totalSeats = totalSeats;
      update.$inc = { availableSeats: delta };
      filter.totalSeats = cabin.totalSeats; // detects a concurrent change
      filter.availableSeats = { $gte: -delta }; // availableSeats + delta must stay >= 0
    }
    if (Object.keys(changes).length === 0) return cabin;
    update.$set = changes;

    const updated = await this.cabinModel.findOneAndUpdate(filter, update, { returnDocument: 'after' });
    if (!updated) {
      throw new ConflictException(
        'Seats cannot go below the number already sold or held, or the cabin changed at the same time. Try again.',
      );
    }
    return updated;
  }

  // Include either segment of a round trip in the corresponding flight manifest.
  private findConfirmedBookings(flightId: Types.ObjectId) {
    return this.bookingModel
      .find({ 'segments.flight': flightId, status: { $in: [FlightBookingStatus.CONFIRMED, FlightBookingStatus.COMPLETED] } })
      .sort({ createdAt: 1 })
      .lean();
  }

  // FLT-29: CSV manifest of the passengers on an own flight, one row per passenger
  async exportPassengers(flightId: Types.ObjectId, userId: string) {
    const flight = await this.getOwnedFlight(flightId, userId);
    const bookings = await this.findConfirmedBookings(flight._id);

    const rows = bookings.flatMap((booking) =>
      booking.passengers.map((passenger) => [
        booking.bookingReference,
        passenger.name,
        passenger.type,
        passenger.dateOfBirth ? passenger.dateOfBirth.toISOString().slice(0, 10) : '',
        passenger.passportNumber,
        booking.segments.find((segment) => segment.flight.equals(flightId))!.cabinClass,
        passenger.extraBags,
        booking.status,
      ]),
    );

    const csv = toCsv(
      [
        'Booking reference',
        'Passenger name',
        'Passenger type',
        'Date of birth',
        'Passport number',
        'Cabin class',
        'Extra bags',
        'Booking status',
      ],
      rows,
    );
    return { csv, filename: `${flight.flightNumber}-passengers.csv` };
  }

  // FLT-29: paginated list of the bookings of an own flight, for the airline moderator
  async listBookings(flightId: Types.ObjectId, userId: string, page: number, limit: number) {
    const flight = await this.getOwnedFlight(flightId, userId);
    const filter = { 'segments.flight': flight._id, status: { $in: [FlightBookingStatus.CONFIRMED, FlightBookingStatus.COMPLETED, FlightBookingStatus.CANCELLED] } };

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.bookingModel.countDocuments(filter),
    ]);

    const cabins = await this.cabinModel.find({ flight: flight._id }).select('cabinClass totalSeats availableSeats heldSeats bookedSeats').lean();
    return { data: data.map((booking) => ({ ...booking, cabinClass: booking.segments.find((segment) => segment.flight.equals(flightId))!.cabinClass })), total, page, limit, totalPages: Math.ceil(total / limit), cabins };
  }

  // The flight must exist and belong to the airline of the logged-in moderator
  private async getOwnedFlight(flightId: Types.ObjectId, userId: string): Promise<FlightDocument> {
    const airline = await this.airlineModel
      .findOne({ moderatorId: new Types.ObjectId(userId) })
      .select('_id')
      .lean();
    if (!airline) throw new ForbiddenException('You are not assigned to an airline');

    const flight = await this.flightModel.findById(flightId);
    if (!flight) throw new NotFoundException('Flight not found');
    if (!flight.airline.equals(airline._id)) {
      throw new ForbiddenException('You can only manage flights of your own airline');
    }
    return flight;
  }

  // FLT-03: the same airline cannot reuse a flight number on the same (UTC) departure day
  private async flightNumberTaken(
    airlineId: Types.ObjectId,
    flightNumber: string,
    departureTime: Date,
    excludeId?: Types.ObjectId,
  ) {
    const dayStart = new Date(departureTime);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

    const filter: Record<string, any> = {
      airline: airlineId,
      flightNumber,
      departureTime: { $gte: dayStart, $lt: dayEnd },
    };
    if (excludeId) filter._id = { $ne: excludeId };
    return !!(await this.flightModel.exists(filter));
  }

  private checkSchedule(departureTime: Date, arrivalTime: Date) {
    if (arrivalTime <= departureTime) {
      throw new BadRequestException('Arrival must be after departure');
    }
    if (departureTime <= new Date()) {
      throw new BadRequestException('Departure must be in the future');
    }
  }

  // Rejects dates that don't exist (2026-02-30) or fall in a daylight-saving gap
  private parseLocal(local: string, timeZone: string, field: string): Date {
    const utc = localToUtc(local, timeZone);
    if (Number.isNaN(utc.getTime()) || toLocalTime(utc, timeZone).slice(0, 16) !== local) {
      throw new BadRequestException(`${field} is not a valid local time at that airport`);
    }
    return utc;
  }

  private present(flight: FlightDocument, origin: AirportInfo, destination: AirportInfo) {
    return {
      ...flight.toObject(),
      originIata: origin.iata_code,
      destinationIata: destination.iata_code,
      departureLocal: toLocalTime(flight.departureTime, origin.timezone),
      arrivalLocal: toLocalTime(flight.arrivalTime, destination.timezone),
    };
  }
}