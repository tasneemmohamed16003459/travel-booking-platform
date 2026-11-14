import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { hashSync } from 'bcrypt';
import cookieParser from 'cookie-parser';
import { mkdir, writeFile } from 'fs/promises';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Model, Types } from 'mongoose';
import { join } from 'path';
import Stripe from 'stripe';
import request from 'supertest';
import { configureSwagger } from '../src/swagger';
import { Airline } from '../src/modules/airlines/schemas/airline.schema';
import { BookingDirectory } from '../src/modules/booking-directory/booking-directory';
import { FlightBookingsService } from '../src/modules/flight-bookings/flight-bookings.service';
import { FlightStatusService } from '../src/modules/flights/flight-status.service';
import { HotelHoldExpiryService } from '../src/modules/hotel-bookings/hotel-hold-expiry.service';
import {
  CabinClass,
  CabinInventory,
} from '../src/modules/flights/schemas/cabin-inventory.schema';
import { FlightBooking } from '../src/modules/flights/schemas/flight-booking.schema';
import { Flight } from '../src/modules/flights/schemas/flight.schema';
import {
  Notification,
  NotificationType,
} from '../src/modules/notifications/schemas/notification.schema';
import { StripeService } from '../src/modules/payments/stripe.service';
import { PaymentsService } from '../src/modules/payments/payments.service';
import { Payment } from '../src/modules/payments/schemas/payment.schema';
import {
  Refund,
  RefundStatus,
} from '../src/modules/payments/schemas/refund.schema';
import { BookingType } from '../src/modules/payments/payments.constants';
import { Airport } from '../src/modules/reference/schemas/airport.schema';
import { Country } from '../src/modules/reference/schemas/country.schema';
import { City } from '../src/modules/reference/schemas/city.schema';
import { User, UserRole } from '../src/modules/users/schemas/user.schema';

// Real MongoDB replica-set transactions and HTTP guards. Only the Stripe network is replaced.
describe('Valen Phase 3 flights', () => {
  let repl: MongoMemoryReplSet;
  let app: INestApplication;
  let db: Connection;
  let bookings: FlightBookingsService;
  let bookingModel: Model<FlightBooking>;
  let cabinModel: Model<CabinInventory>;
  let flightModel: Model<Flight>;
  let airlineModel: Model<Airline>;
  let notifications: Model<Notification>;
  let userCookie: string;
  let otherCookie: string;
  let moderatorCookie: string;
  let returnModeratorCookie: string;
  let adminCookie: string;
  let userId: Types.ObjectId;
  let outbound: Types.ObjectId;
  let inbound: Types.ObjectId;
  let departure: Date;
  let airlineId: Types.ObjectId;
  const originalEnvironment = {
    MONGODB_URI: process.env.MONGODB_URI,
    JWT_SECRET: process.env.JWT_SECRET,
    PLATFORM_CURRENCY: process.env.PLATFORM_CURRENCY,
  };
  const fixturePassword = 'FlightTests123';
  const fixtureHash = hashSync(fixturePassword, 4);
  const intents = new Map<string, any>();
  const stripeRefunds = new Map<string, any>();
  const signer = new Stripe('sk_test_local_fixture');
  const webhookSecret = 'whsec_flight_integration_fixture';
  const stripe = {
    paymentIntents: {
      create: jest.fn(async (input: any) => {
        const intent = {
          ...input,
          id: `pi_${new Types.ObjectId()}`,
          object: 'payment_intent',
          status: 'requires_payment_method',
          client_secret: 'test_client_secret',
        };
        intents.set(intent.id, intent);
        return { ...intent };
      }),
      retrieve: jest.fn(async (id: string) => ({ ...intents.get(id) })),
      confirm: jest.fn(async (id: string, input: any) => {
        const intent = intents.get(id)!;
        intent.status =
          input.payment_method === 'pm_card_visa_chargeDeclined'
            ? 'requires_payment_method'
            : 'succeeded';
        intent.last_payment_error =
          intent.status === 'succeeded' ? null : { message: 'Card declined' };
        return { ...intent };
      }),
      cancel: jest.fn(async (id: string) => {
        const intent = intents.get(id)!;
        if (intent.status === 'succeeded') throw new Error('Already paid');
        intent.status = 'canceled';
        return { ...intent };
      }),
    },
    refunds: {
      create: jest.fn(
        async (input: any, options: { idempotencyKey: string }) => {
          const existing = stripeRefunds.get(options.idempotencyKey);
          if (existing) return { ...existing };
          const result = {
            ...input,
            id: `re_${new Types.ObjectId()}`,
            status: 'succeeded',
          };
          stripeRefunds.set(options.idempotencyKey, result);
          return { ...result };
        },
      ),
    },
  };

  beforeAll(async () => {
    repl = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    // Set the disposable URI BEFORE loading AppModule/ConfigModule. No test ever
    // connects to the team's Atlas database or uses real Stripe credentials.
    process.env.MONGODB_URI = repl.getUri('flight_phase3_test');
    process.env.JWT_SECRET = 'flight-integration-local-secret';
    process.env.PLATFORM_CURRENCY = 'USD';
    const { AppModule } =
      require('../src/app.module') as typeof import('../src/app.module');
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(StripeService)
      .useValue({
        stripe,
        constructWebhookEvent: (body: Buffer, signature: string) =>
          signer.webhooks.constructEvent(body, signature, webhookSecret),
      })
      .compile();
    app = module.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    configureSwagger(app);
    await app.init();
    db = app.get(getConnectionToken());
    await Promise.all(db.modelNames().map((name) => db.model(name).init()));
    bookings = app.get(FlightBookingsService);
    // Exercise maintenance explicitly without a background timer racing fixture cleanup.
    bookings.onModuleDestroy();
    app.get(FlightStatusService).onModuleDestroy();
    app.get(HotelHoldExpiryService).onModuleDestroy();
    bookingModel = db.model<FlightBooking>(FlightBooking.name);
    cabinModel = db.model<CabinInventory>(CabinInventory.name);
    flightModel = db.model<Flight>(Flight.name);
    airlineModel = db.model<Airline>(Airline.name);
    notifications = db.model<Notification>(Notification.name);
  });

  afterAll(async () => {
    if (app) await app.close();
    if (repl) await repl.stop();
    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  beforeEach(async () => {
    await Promise.all(
      db.modelNames().map((name) => db.model(name).deleteMany({})),
    );
    intents.clear();
    stripeRefunds.clear();
    jest.clearAllMocks();
    process.env.PLATFORM_CURRENCY = 'USD';
    const users = await db.model<User>(User.name).create([
      {
        name: 'Traveler',
        email: 'user@example.test',
        password: fixtureHash,
        role: UserRole.USER,
      },
      {
        name: 'Other traveler',
        email: 'other@example.test',
        password: fixtureHash,
        role: UserRole.USER,
      },
      {
        name: 'Moderator',
        email: 'mod@example.test',
        password: fixtureHash,
        role: UserRole.AIRLINE_MODERATOR,
      },
      {
        name: 'Return moderator',
        email: 'return@example.test',
        password: fixtureHash,
        role: UserRole.AIRLINE_MODERATOR,
      },
      {
        name: 'Admin',
        email: 'admin@example.test',
        password: fixtureHash,
        role: UserRole.ADMIN,
      },
    ]);
    const jwt = new JwtService({
      secret: process.env.JWT_SECRET || 'super-secret-key',
    });
    const cookies = users.map(
      (u) => `access_token=${jwt.sign({ sub: u._id.toString() })}`,
    );
    [
      userCookie,
      otherCookie,
      moderatorCookie,
      returnModeratorCookie,
      adminCookie,
    ] = cookies;
    userId = users[0]._id;
    await db.model<Country>(Country.name).create([
      { code: 'EG', name: 'Egypt', currency: 'EGP' },
      { code: 'AE', name: 'United Arab Emirates', currency: 'AED' },
    ]);
    await db.model<City>(City.name).create([
      { city_id: 'cairo', name: 'Cairo', country_code: 'EG' },
      { city_id: 'dubai', name: 'Dubai', country_code: 'AE' },
    ]);
    const airports = await db.model(Airport.name).create([
      {
        iata_code: 'CAI',
        name: 'Cairo International Airport',
        city_id: 'cairo',
        country_code: 'EG',
        timezone: 'Africa/Cairo',
      },
      {
        iata_code: 'DXB',
        name: 'Dubai International Airport',
        city_id: 'dubai',
        country_code: 'AE',
        timezone: 'Asia/Dubai',
      },
    ]);
    const airlines = await airlineModel.create([
      {
        name: 'Outbound Air',
        iataCode: 'OA',
        contactEmail: 'out@example.test',
        moderatorId: users[2]._id,
        baggagePolicy: {
          extraBagFee: 25,
          maxExtraBags: 2,
          freeCheckedPieces: 1,
          freeCheckedMaxKg: 23,
        },
        cancellationPolicy: {
          tiers: [
            { daysBeforeDeparture: 7, refundPercent: 80 },
            { daysBeforeDeparture: 0, refundPercent: 20 },
          ],
        },
      },
      {
        name: 'Return Air',
        iataCode: 'RA',
        contactEmail: 'return@example.test',
        moderatorId: users[3]._id,
        cancellationPolicy: {
          tiers: [{ daysBeforeDeparture: 0, refundPercent: 0 }],
        },
      },
    ]);
    airlineId = airlines[0]._id;
    departure = new Date(Date.now() + 40 * 86_400_000);
    departure.setUTCHours(12, 0, 0, 0);
    const flights = await flightModel.create([
      {
        airline: airlines[0]._id,
        flightNumber: 'OA100',
        origin: airports[0]._id,
        destination: airports[1]._id,
        departureTime: departure,
        arrivalTime: new Date(+departure + 3 * 3_600_000),
      },
      {
        airline: airlines[1]._id,
        flightNumber: 'RA200',
        origin: airports[1]._id,
        destination: airports[0]._id,
        departureTime: new Date(+departure + 7 * 86_400_000),
        arrivalTime: new Date(+departure + 7 * 86_400_000 + 4 * 3_600_000),
      },
    ]);
    [outbound, inbound] = flights.map((f) => f._id);
    await cabinModel.create([
      {
        flight: outbound,
        cabinClass: CabinClass.ECONOMY,
        totalSeats: 2,
        availableSeats: 2,
        adultPrice: 100,
        childPrice: 3,
        infantPrice: 90,
      },
      {
        flight: inbound,
        cabinClass: CabinClass.BUSINESS,
        totalSeats: 2,
        availableSeats: 2,
        adultPrice: 200,
      },
    ]);
  });

  const adult = () => ({
    name: 'Alex Smith',
    type: 'adult',
    dateOfBirth: '1990-01-01',
    passportNumber: 'P12345678',
    extraBags: 0,
    extraBagWeights: [] as number[],
  });
  const payload = (roundTrip = false) => ({
    segments: [
      { flightId: outbound.toString(), cabinClass: 'economy' },
      ...(roundTrip
        ? [{ flightId: inbound.toString(), cabinClass: 'business' }]
        : []),
    ],
    passengers: [adult()],
  });
  const search = (extra: Record<string, unknown> = {}) => ({
    originIata: 'CAI',
    destinationIata: 'DXB',
    departureDate: departure.toISOString().slice(0, 10),
    ...extra,
  });
  const hold = async (roundTrip = false) =>
    (
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(payload(roundTrip))
        .expect(201)
    ).body;
  const accept = (id: string) =>
    request(app.getHttpServer())
      .post(`/api/bookings/flight/${id}/accept-policies`)
      .set('Cookie', userCookie)
      .send({ accepted: true })
      .expect(201);
  const pay = (id: string, paymentMethodId: string | null = 'pm_card_visa') =>
    request(app.getHttpServer())
      .post('/api/payments')
      .set('Cookie', userCookie)
      .send({
        bookingType: 'flight',
        bookingId: id,
        ...(paymentMethodId ? { paymentMethodId } : {}),
      });
  const paid = async (roundTrip = false) => {
    const booking = await hold(roundTrip);
    await accept(booking._id);
    await pay(booking._id).expect(201);
    return booking;
  };
  const webhook = (intent: any, valid = true) => {
    const body = JSON.stringify({
      id: `evt_${new Types.ObjectId()}`,
      object: 'event',
      type: 'payment_intent.succeeded',
      data: { object: intent },
    });
    const signature = valid
      ? signer.webhooks.generateTestHeaderString({
          payload: body,
          secret: webhookSecret,
        })
      : 'invalid';
    return request(app.getHttpServer())
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', signature)
      .send(body);
  };

  it('searches publicly by passenger type and cabin; children pay full fare and infants use no seat', async () => {
    const result = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(
        search({
          adults: 1,
          children: 1,
          infants: 1,
          minPrice: 210,
          maxPrice: 210,
          cabinClass: 'economy',
        }),
      )
      .expect(200);
    expect(result.body.seatsRequired).toBe(2);
    expect(result.body.outbound.items[0].price).toBe(210);
    const detail = await request(app.getHttpServer())
      .get(`/api/flights/${outbound}`)
      .expect(200);
    expect(detail.body.durationMinutes).toBe(180);
    expect(detail.body.cabins[0]).toMatchObject({
      childPrice: 100,
      infantPrice: 10,
      baggageAllowance: { bags: 1, maxWeightKg: 23 },
    });
  });

  it('uses local departure dates and excludes stale Scheduled flights whose departure already passed', async () => {
    const targetDate = departure.toISOString().slice(0, 10);
    await flightModel.updateOne(
      { _id: outbound },
      {
        departureTime: new Date(
          +new Date(`${targetDate}T00:00:00Z`) - 90 * 60_000,
        ),
      },
    );
    const result = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search())
      .expect(200);
    expect(result.body.outbound.total).toBe(1);
    await flightModel.updateOne(
      { _id: outbound },
      { departureTime: new Date(Date.now() - 60_000) },
    );
    const past = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search())
      .expect(200);
    expect(past.body.outbound.total).toBe(0);
  });

  it('returns round-trip options and rejects invalid dates, airports, counts and price ranges', async () => {
    const result = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(
        search({
          tripType: 'round_trip',
          returnDate: new Date(+departure + 7 * 86_400_000)
            .toISOString()
            .slice(0, 10),
        }),
      )
      .expect(200);
    expect(result.body.return.items[0]._id).toBe(inbound.toString());
    for (const extra of [
      { minPrice: 20, maxPrice: 10 },
      { infants: 2 },
      { adults: 0 },
      { destinationIata: 'ZZZ' },
      { departureDate: '2027-02-30' },
      { tripType: 'round_trip' },
      { limit: 11 },
    ]) {
      await request(app.getHttpServer())
        .get('/api/flights/search')
        .query(search(extra))
        .expect(400);
    }
  });

  it('sorts and paginates results without losing the search criteria', async () => {
    const original = (await flightModel.findById(outbound).lean())!;
    for (let i = 0; i < 12; i++) {
      const flight = await flightModel.create({
        ...original,
        _id: new Types.ObjectId(),
        flightNumber: `OA${i + 300}`,
        departureTime: new Date(+departure + i * 60_000),
      });
      await cabinModel.create({
        flight: flight._id,
        cabinClass: CabinClass.ECONOMY,
        adultPrice: 110 + i,
        totalSeats: 2,
        availableSeats: 2,
      });
    }
    const result = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search({ page: 2, sortBy: 'price', sortOrder: 'desc' }))
      .expect(200);
    expect(result.body.outbound).toMatchObject({
      total: 13,
      page: 2,
      limit: 10,
      totalPages: 2,
    });
    expect(result.body.outbound.items.map((f: any) => f.price)).toEqual([
      111, 110, 100,
    ]);
  });

  it('enforces authentication, roles and nested passenger validation on the backend', async () => {
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .send(payload())
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', moderatorCookie)
      .send(payload())
      .expect(403);
    const invalid = payload();
    invalid.passengers[0].dateOfBirth = '2027-02-30';
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', userCookie)
      .send(invalid)
      .expect(400);
  });

  it('quotes without holding seats, then creates one ten-minute hold with server-calculated baggage', async () => {
    const body = payload(true);
    body.passengers[0].extraBags = 1;
    body.passengers[0].extraBagWeights = [20];
    const quote = await request(app.getHttpServer())
      .post('/api/flight-bookings')
      .set('Cookie', userCookie)
      .send(body)
      .expect(201);
    expect(quote.body.totalPrice).toBe(325);
    expect(await bookingModel.countDocuments()).toBe(0);
    expect(
      (await cabinModel.findOne({ flight: outbound }))!.availableSeats,
    ).toBe(2);
    const started = Date.now();
    const booking = (
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(body)
        .expect(201)
    ).body;
    expect(booking).toMatchObject({
      status: 'Pending Payment',
      seats: 1,
      totalPrice: 325,
    });
    expect(Date.parse(booking.holdExpiresAt) - started).toBeGreaterThanOrEqual(
      600_000,
    );
    expect((await cabinModel.findOne({ flight: outbound }))!.heldSeats).toBe(1);
  });

  it('checks DOB against passenger type and rejects excess or overweight baggage', async () => {
    for (const change of [
      { type: 'child' },
      { extraBags: 3, extraBagWeights: [1, 1, 1] },
      { extraBags: 1, extraBagWeights: [24] },
      { extraBags: 1, extraBagWeights: [] },
    ]) {
      const body = payload();
      Object.assign(body.passengers[0], change);
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(body)
        .expect(400);
    }
    expect(await bookingModel.countDocuments()).toBe(0);
  });

  it('never oversells the last seat under eight concurrent HTTP requests', async () => {
    await cabinModel.updateOne(
      { flight: outbound },
      { totalSeats: 1, availableSeats: 1 },
    );
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app.getHttpServer())
          .post('/api/flight-bookings/hold')
          .set('Cookie', userCookie)
          .send(payload()),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await bookingModel.countDocuments()).toBe(1);
    expect(await cabinModel.findOne({ flight: outbound }).lean()).toMatchObject(
      { availableSeats: 0, heldSeats: 1, bookedSeats: 0 },
    );
  });

  it('rolls back the entire round trip if the return has no seats', async () => {
    await cabinModel.updateOne(
      { flight: inbound },
      { availableSeats: 0, bookedSeats: 2 },
    );
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', userCookie)
      .send(payload(true))
      .expect(409);
    expect(await cabinModel.findOne({ flight: outbound }).lean()).toMatchObject(
      { availableSeats: 2, heldSeats: 0 },
    );
    expect(await bookingModel.countDocuments()).toBe(0);
  });

  it('holds both last seats together under concurrent round-trip requests', async () => {
    await cabinModel.updateMany({}, { totalSeats: 1, availableSeats: 1 });
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app.getHttpServer())
          .post('/api/flight-bookings/hold')
          .set('Cookie', userCookie)
          .send(payload(true)),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    expect(
      (await cabinModel.find().lean()).every(
        (c) => c.availableSeats === 0 && c.heldSeats === 1,
      ),
    ).toBe(true);
    expect(await bookingModel.countDocuments()).toBe(1);
  });

  it('releases both segments exactly once when expiry races itself', async () => {
    const booking = await hold(true);
    await bookingModel.updateOne(
      { _id: booking._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    await Promise.all([
      bookings.releaseExpiredHolds(),
      bookings.releaseExpiredHolds(),
    ]);
    expect((await bookingModel.findById(booking._id))!.status).toBe('Expired');
    expect(
      (await cabinModel.find().lean()).every(
        (c) => c.availableSeats === 2 && c.heldSeats === 0,
      ),
    ).toBe(true);
  });

  it('blocks payment before policy acceptance, confirms once after verification, and ignores duplicate webhooks', async () => {
    const booking = await hold(true);
    await pay(booking._id).expect(400);
    await accept(booking._id);
    const result = await pay(booking._id).expect(201);
    expect(result.body.payment.status).toBe('Succeeded');
    const intent = intents.get(result.body.payment.stripePaymentIntentId)!;
    await webhook(intent).expect(200);
    await webhook(intent).expect(200);
    expect(await bookingModel.findById(booking._id).lean()).toMatchObject({
      status: 'Confirmed',
    });
    expect(
      (await cabinModel.find().lean()).every(
        (c) =>
          c.availableSeats === 1 && c.heldSeats === 0 && c.bookedSeats === 1,
      ),
    ).toBe(true);
    expect(
      await notifications.countDocuments({
        type: NotificationType.BOOKING_CONFIRMATION,
      }),
    ).toBe(1);
    expect(
      (await notifications.findOne({
        type: NotificationType.BOOKING_CONFIRMATION,
      }))!.message,
    ).toContain('OA100 CAI to DXB');
    await webhook(intent, false).expect(400);
  });

  it('lets a declined payment retry within the hold', async () => {
    const booking = await hold();
    await accept(booking._id);
    const failed = await pay(booking._id, 'pm_card_visa_chargeDeclined').expect(
      201,
    );
    expect(failed.body.payment.status).toBe('Failed');
    expect((await bookingModel.findById(booking._id))!.status).toBe(
      'Pending Payment',
    );
    await request(app.getHttpServer())
      .post(`/api/payments/${failed.body.payment._id}/retry`)
      .set('Cookie', userCookie)
      .send({ paymentMethodId: 'pm_card_visa' })
      .expect(201);
    expect((await bookingModel.findById(booking._id))!.status).toBe(
      'Confirmed',
    );
  });

  it('recovers a verified payment whose booking callback was interrupted without charging again', async () => {
    const booking = await hold();
    await accept(booking._id);
    const callback = jest
      .spyOn(bookings, 'confirmPaidBooking')
      .mockRejectedValueOnce(
        new Error('Simulated interrupted booking callback'),
      );
    await pay(booking._id).expect(500);
    expect((await bookingModel.findById(booking._id))!.status).toBe(
      'Pending Payment',
    );
    await pay(booking._id).expect(201);
    callback.mockRestore();
    expect((await bookingModel.findById(booking._id))!.status).toBe(
      'Confirmed',
    );
    expect(stripe.paymentIntents.create).toHaveBeenCalledTimes(1);
    expect(
      await notifications.countDocuments({
        type: NotificationType.BOOKING_CONFIRMATION,
      }),
    ).toBe(1);
  });

  it('resumes an interrupted cancellation refund using the persisted Stripe idempotency key', async () => {
    const booking = await paid();
    const refundCall = jest
      .spyOn(app.get(PaymentsService), 'refundBooking')
      .mockRejectedValueOnce(
        new Error('Simulated interruption before refund request'),
      );
    await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(500);
    refundCall.mockRestore();
    const payment = (await db
      .model<Payment>(Payment.name)
      .findOne({ bookingId: booking._id }))!;
    const refund = await db.model<Refund>(Refund.name).create({
      paymentId: payment._id,
      bookingType: BookingType.FLIGHT,
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      userId,
      currency: 'USD',
      amount: 80,
      amountMinor: 8000,
      percentage: 80,
      reason: 'Interrupted cancellation',
      status: RefundStatus.PENDING,
    });
    const result = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(result.body.refund).toMatchObject({
      status: 'Refunded',
      amount: 80,
    });
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 8000 }),
      { idempotencyKey: `refund-${refund._id.toString()}` },
    );
    expect(
      (await cabinModel.findOne({ flight: outbound }))!.availableSeats,
    ).toBe(2);
  });

  it('cancels an expired PaymentIntent and fully refunds a late success without reclaiming seats', async () => {
    const booking = await hold();
    await accept(booking._id);
    const payment = (await pay(booking._id, null).expect(201)).body.payment;
    await bookingModel.updateOne(
      { _id: booking._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    await bookings.releaseExpiredHolds();
    const intent = intents.get(payment.stripePaymentIntentId)!;
    intent.status = 'succeeded';
    await webhook(intent).expect(200);
    expect((await bookingModel.findById(booking._id))!.status).toBe('Expired');
    expect(
      (await cabinModel.findOne({ flight: outbound }))!.availableSeats,
    ).toBe(2);
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 10000 }),
      expect.anything(),
    );
  });

  it('retries Stripe cleanup after a temporary network failure without releasing seats twice', async () => {
    const booking = await hold();
    await accept(booking._id);
    await pay(booking._id, null).expect(201);
    await bookingModel.updateOne(
      { _id: booking._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    stripe.paymentIntents.cancel.mockRejectedValueOnce(
      new Error('Temporary network failure'),
    );
    stripe.paymentIntents.retrieve.mockRejectedValueOnce(
      new Error('Temporary network failure'),
    );
    await bookings.releaseExpiredHolds();
    expect(await bookingModel.findById(booking._id).lean()).toMatchObject({
      status: 'Expired',
      paymentCleanupPending: true,
    });
    await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(
      (await bookingModel.findById(booking._id))!.paymentCleanupPending,
    ).toBe(false);
    expect(
      (await cabinModel.findOne({ flight: outbound }))!.availableSeats,
    ).toBe(2);
  });

  it('previews and cancels a round trip using the snapshotted outbound tier, then refunds once', async () => {
    const booking = await paid(true);
    await airlineModel.updateOne(
      { _id: airlineId },
      { 'cancellationPolicy.tiers': [] },
    );
    const preview = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}/cancellation-preview`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(preview.body).toMatchObject({
      refundPercentage: 80,
      refundAmount: 240,
    });
    await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({})
      .expect(400);
    const result = await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(201);
    expect(result.body.refund).toMatchObject({
      amount: 240,
      status: 'Refunded',
    });
    await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(201);
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
    expect(
      (await cabinModel.find().lean()).every(
        (c) => c.availableSeats === 2 && c.bookedSeats === 0,
      ),
    ).toBe(true);
    expect(
      await notifications.countDocuments({
        type: NotificationType.BOOKING_CANCELLATION,
      }),
    ).toBe(1);
  });

  it('blocks cancellation after outbound departure and keeps private bookings owner-only', async () => {
    const booking = await paid();
    await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', otherCookie)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', otherCookie)
      .send({ confirmed: true })
      .expect(404);
    await bookingModel.updateOne(
      { _id: booking._id },
      { departureTime: new Date(Date.now() - 1) },
    );
    await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(400);
  });

  it('hides inactive providers and blocks new holds while preserving confirmed bookings', async () => {
    const booking = await paid();
    await airlineModel.updateOne({ _id: airlineId }, { status: 'inactive' });
    const result = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search())
      .expect(200);
    expect(result.body.outbound.total).toBe(0);
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', userCookie)
      .send(payload())
      .expect(409);
    const existing = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(existing.body.status).toBe('Confirmed');
  });

  it('cancels the whole booking at 100% when the return airline cancels its flight', async () => {
    const booking = await paid(true);
    await request(app.getHttpServer())
      .post(`/api/flights/${inbound}/cancel`)
      .set('Cookie', returnModeratorCookie)
      .send({ reason: 'Aircraft maintenance' })
      .expect(201);
    const result = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(result.body).toMatchObject({
      status: 'Cancelled',
      refundPercentage: 100,
      refund: { amount: 300 },
    });
    expect(
      (await cabinModel.find().lean()).every((c) => c.availableSeats === 2),
    ).toBe(true);
  });

  it('updates booking times and notifies confirmed travelers when a schedule changes', async () => {
    const booking = await paid();
    const localDate = departure.toISOString().slice(0, 10);
    await request(app.getHttpServer())
      .patch(`/api/flights/${outbound}`)
      .set('Cookie', moderatorCookie)
      .send({
        departureTime: `${localDate}T17:00`,
        arrivalTime: `${localDate}T22:00`,
      })
      .expect(200);
    const result = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(result.body.segments[0].departureLocal).toContain('T17:00:00');
    expect(
      await notifications.countDocuments({
        type: NotificationType.FLIGHT_SCHEDULE_CHANGE,
      }),
    ).toBe(1);
  });

  it('uses the return segment cabin in moderator lists/CSV and rejects another airline moderator', async () => {
    const body = payload(true);
    body.passengers[0].name = '=SUM(1,2)';
    const booking = (
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(body)
        .expect(201)
    ).body;
    await accept(booking._id);
    await pay(booking._id).expect(201);
    const list = await request(app.getHttpServer())
      .get(`/api/flights/${inbound}/bookings`)
      .set('Cookie', returnModeratorCookie)
      .expect(200);
    expect(list.body.data[0]).toMatchObject({
      cabinClass: 'business',
      seats: 1,
    });
    expect(list.body.cabins[0].availableSeats).toBe(1);
    const csv = await request(app.getHttpServer())
      .get(`/api/flights/${inbound}/passengers/export`)
      .set('Cookie', returnModeratorCookie)
      .expect(200);
    expect(csv.headers['content-disposition']).toContain(
      'RA200-passengers.csv',
    );
    expect(csv.text).toContain('business');
    expect(csv.text).toContain("'=SUM(1,2)");
    await request(app.getHttpServer())
      .get(`/api/flights/${inbound}/passengers/export`)
      .set('Cookie', moderatorCookie)
      .expect(403);
  });

  it('downloads a paid owner-only PDF e-ticket and rejects pending bookings', async () => {
    const booking = await hold(true);
    await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}/e-ticket`)
      .set('Cookie', userCookie)
      .expect(409);
    await accept(booking._id);
    await pay(booking._id).expect(201);
    await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}/e-ticket`)
      .set('Cookie', otherCookie)
      .expect(404);
    const pdf = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}/e-ticket`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['cache-control']).toBe('private, no-store');
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    if (process.env.E_TICKET_QA_DIR) {
      await mkdir(process.env.E_TICKET_QA_DIR, { recursive: true });
      await writeFile(
        join(process.env.E_TICKET_QA_DIR, 'round-trip-e-ticket.pdf'),
        pdf.body,
      );
    }
  });

  it('registers flights with admin/account checks and completes bookings after the final arrival', async () => {
    const booking = await paid(true);
    expect(await app.get(BookingDirectory).countUpcomingConfirmed(userId)).toBe(
      1,
    );
    const list = await request(app.getHttpServer())
      .get('/api/admin/bookings')
      .set('Cookie', adminCookie)
      .query({ type: 'flight', status: 'Confirmed' })
      .expect(200);
    expect(list.body.items[0]).toMatchObject({
      reference: booking.bookingReference,
      type: 'flight',
      totalPrice: 300,
    });
    await request(app.getHttpServer())
      .get('/api/admin/bookings')
      .set('Cookie', userCookie)
      .expect(403);
    await bookingModel.updateOne(
      { _id: booking._id },
      { arrivalTime: new Date(Date.now() - 1) },
    );
    const mine = await request(app.getHttpServer())
      .get('/api/flight-bookings')
      .set('Cookie', userCookie)
      .expect(200);
    expect(mine.body.past.total).toBe(1);
    expect(mine.body.upcoming.total).toBe(0);
    expect(await app.get(BookingDirectory).countUpcomingConfirmed(userId)).toBe(
      0,
    );
  });

  it('boots the complete app and documents flight routes, DTOs and cookie authentication', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
    await request(app.getHttpServer()).get('/api').expect(200);
    const { body: document } = await request(app.getHttpServer())
      .get('/api-json')
      .expect(200);
    expect(document.components.securitySchemes.access_token).toMatchObject({
      type: 'apiKey',
      in: 'cookie',
      name: 'access_token',
    });
    expect(document.components.schemas.CreateFlightBookingDto.required).toEqual(
      expect.arrayContaining(['segments', 'passengers']),
    );
    for (const [path, operations] of Object.entries(document.paths) as [
      string,
      Record<string, any>,
    ][]) {
      if (
        !path.startsWith('/api/flight-bookings') &&
        !path.startsWith('/api/flights')
      )
        continue;
      for (const operation of Object.values(operations)) {
        expect(operation.summary).toBeTruthy();
        expect(operation.tags).not.toHaveLength(0);
        for (const parameter of operation.parameters ?? [])
          if (parameter.in === 'path')
            expect(parameter.schema.type).toBe('string');
      }
    }
  });

  it('uses a real login cookie and rejects that session after account suspension', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'user@example.test', password: fixturePassword })
      .expect(201);
    const cookies = login.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((cookie) => cookie.includes('HttpOnly'))).toBe(true);
    const cookie = cookies
      .find((value) => value.startsWith('access_token='))!
      .split(';')[0];
    const booking = await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', cookie)
      .send(payload())
      .expect(201);
    expect(booking.body.user).toBe(userId.toString());
    await request(app.getHttpServer())
      .patch(`/api/admin/accounts/${userId.toString()}/suspend`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Integration test' })
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/flight-bookings')
      .set('Cookie', cookie)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/api/admin/accounts/${userId.toString()}/reactivate`)
      .set('Cookie', adminCookie)
      .send({})
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/flight-bookings')
      .set('Cookie', cookie)
      .expect(200);
  });

  it('sorts by duration/departure and keeps only cabins within inclusive price bounds', async () => {
    const original = (await flightModel.findById(outbound).lean())!;
    const faster = await flightModel.create({
      ...original,
      _id: new Types.ObjectId(),
      flightNumber: 'OA101',
      departureTime: new Date(+departure + 3_600_000),
      arrivalTime: new Date(+departure + 2 * 3_600_000),
    });
    await cabinModel.create({
      flight: faster._id,
      cabinClass: CabinClass.ECONOMY,
      totalSeats: 2,
      availableSeats: 2,
      adultPrice: 120,
    });
    await cabinModel.create({
      flight: outbound,
      cabinClass: CabinClass.BUSINESS,
      totalSeats: 2,
      availableSeats: 2,
      adultPrice: 70,
    });
    const duration = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search({ sortBy: 'duration' }))
      .expect(200);
    expect(duration.body.outbound.items.map((f: any) => f._id)).toEqual([
      faster._id.toString(),
      outbound.toString(),
    ]);
    const latest = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search({ sortBy: 'departureTime', sortOrder: 'desc' }))
      .expect(200);
    expect(latest.body.outbound.items[0]._id).toBe(faster._id.toString());
    const filtered = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search({ minPrice: 100, maxPrice: 100 }))
      .expect(200);
    expect(filtered.body.outbound.items).toHaveLength(1);
    expect(
      filtered.body.outbound.items[0].cabins.map((c: any) => c.cabinClass),
    ).toEqual(['economy']);
  });

  it('returns a friendly paginated empty state when no requested cabin exists', async () => {
    const result = await request(app.getHttpServer())
      .get('/api/flights/search')
      .query(search({ cabinClass: 'first' }))
      .expect(200);
    expect(result.body).toMatchObject({
      message: 'No flights found',
      outbound: { items: [], total: 0, page: 1, limit: 10, totalPages: 0 },
      return: null,
    });
  });

  it('holds and charges adult/child/infant passengers with two seats and per-segment baggage', async () => {
    const dateOfBirth = (age: number) => {
      const date = new Date(departure);
      date.setUTCFullYear(date.getUTCFullYear() - age);
      return date.toISOString().slice(0, 10);
    };
    const body = payload(true);
    body.passengers[0].extraBags = 1;
    body.passengers[0].extraBagWeights = [20];
    body.passengers.push({
      ...adult(),
      name: 'Child Traveler',
      type: 'child',
      dateOfBirth: dateOfBirth(7),
      passportNumber: 'CH123',
    });
    body.passengers.push({
      ...adult(),
      name: 'Infant Traveler',
      type: 'infant',
      dateOfBirth: dateOfBirth(1),
      passportNumber: 'IN123',
    });
    const { body: booking } = await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', userCookie)
      .send(body)
      .expect(201);
    expect(booking).toMatchObject({
      seats: 2,
      totalPrice: 655,
      currency: 'USD',
    });
    expect(booking.segments.map((segment: any) => segment.fareTotal)).toEqual([
      210, 420,
    ]);
    await accept(booking._id);
    await pay(booking._id).expect(201);
    expect(
      (await cabinModel.find().lean()).every(
        (c) =>
          c.availableSeats === 0 && c.bookedSeats === 2 && c.heldSeats === 0,
      ),
    ).toBe(true);
    expect(stripe.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 65500, currency: 'usd' }),
      expect.anything(),
    );
  });

  it.each([
    'duplicate flight',
    'same-direction return',
    'return before outbound arrival',
  ])('rejects an invalid round trip: %s', async (condition) => {
    const body = payload(true);
    if (condition === 'duplicate flight')
      body.segments[1] = { ...body.segments[0] };
    else if (condition === 'same-direction return') {
      const flight = (await flightModel.findById(outbound))!;
      await flightModel.updateOne(
        { _id: inbound },
        { origin: flight.origin, destination: flight.destination },
      );
    } else
      await flightModel.updateOne(
        { _id: inbound },
        { departureTime: new Date(+departure + 60_000) },
      );
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', userCookie)
      .send(body)
      .expect(400);
    expect(await bookingModel.countDocuments()).toBe(0);
    expect(
      (await cabinModel.find().lean()).every(
        (c) => c.availableSeats === 2 && c.heldSeats === 0,
      ),
    ).toBe(true);
  });

  it('ignores forged client prices, owner, status, reference and hold expiry', async () => {
    const selection = {
      ...payload(),
      totalPrice: 1,
      user: new Types.ObjectId().toString(),
      status: 'Confirmed',
      bookingReference: 'FORGED',
      seats: 0,
      currency: 'EUR',
      holdExpiresAt: '2099-01-01T00:00:00Z',
    };
    const { body: booking } = await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', userCookie)
      .send(selection)
      .expect(201);
    expect(booking).toMatchObject({
      user: userId.toString(),
      status: 'Pending Payment',
      totalPrice: 100,
      currency: 'USD',
      seats: 1,
    });
    expect(booking.bookingReference).not.toBe('FORGED');
    expect(Date.parse(booking.holdExpiresAt)).toBeLessThan(
      Date.now() + 601_000,
    );
    await accept(booking._id);
    await request(app.getHttpServer())
      .post('/api/payments')
      .set('Cookie', userCookie)
      .send({
        bookingType: 'flight',
        bookingId: booking._id,
        paymentMethodId: 'pm_card_visa',
        amount: 1,
        currency: 'EUR',
      })
      .expect(201);
    expect(stripe.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 10000, currency: 'usd' }),
      expect.anything(),
    );
  });

  it('keeps policy acceptance owner-only and timestamp-idempotent, and rejects expired acceptance', async () => {
    const booking = await hold();
    await request(app.getHttpServer())
      .get(`/api/bookings/flight/${booking._id}/policies`)
      .set('Cookie', otherCookie)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/bookings/flight/${booking._id}/accept-policies`)
      .set('Cookie', otherCookie)
      .send({ accepted: true })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/bookings/flight/${booking._id}/accept-policies`)
      .set('Cookie', userCookie)
      .send({ accepted: false })
      .expect(400);
    const first = await accept(booking._id);
    const second = await accept(booking._id);
    expect(first.body.acceptedAt).toBe(second.body.acceptedAt);
    await bookingModel.updateOne(
      { _id: booking._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    await request(app.getHttpServer())
      .post(`/api/bookings/flight/${booking._id}/accept-policies`)
      .set('Cookie', userCookie)
      .send({ accepted: true })
      .expect(409);
  });

  it.each(['amount', 'currency'])(
    'never confirms a signed Stripe event with mismatched %s',
    async (field) => {
      const booking = await hold();
      await accept(booking._id);
      const payment = (await pay(booking._id, null).expect(201)).body.payment;
      const intent = intents.get(payment.stripePaymentIntentId)!;
      intent.status = 'succeeded';
      if (field === 'amount') intent.amount += 1;
      else intent.currency = 'eur';
      await webhook(intent).expect(200);
      expect((await bookingModel.findById(booking._id))!.status).toBe(
        'Pending Payment',
      );
      expect(
        (await db.model<Payment>(Payment.name).findById(payment._id))!.status,
      ).toBe('Failed');
      expect(
        await cabinModel.findOne({ flight: outbound }).lean(),
      ).toMatchObject({ availableSeats: 1, heldSeats: 1, bookedSeats: 0 });
      expect(
        await notifications.countDocuments({
          type: NotificationType.BOOKING_CONFIRMATION,
        }),
      ).toBe(0);
    },
  );

  it('handles simultaneous verified webhooks without confirming or notifying twice', async () => {
    const booking = await hold(true);
    await accept(booking._id);
    const payment = (await pay(booking._id, null).expect(201)).body.payment;
    const intent = intents.get(payment.stripePaymentIntentId)!;
    intent.status = 'succeeded';
    const results = await Promise.all(
      Array.from({ length: 4 }, () => webhook(intent)),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(
      (await cabinModel.find().lean()).every(
        (c) =>
          c.availableSeats === 1 && c.heldSeats === 0 && c.bookedSeats === 1,
      ),
    ).toBe(true);
    expect(
      await notifications.countDocuments({
        type: NotificationType.BOOKING_CONFIRMATION,
      }),
    ).toBe(1);
  });

  it('refunds a payment if an admin deactivates the airline between hold and payment', async () => {
    const booking = await hold();
    await accept(booking._id);
    await request(app.getHttpServer())
      .patch(`/api/admin/providers/airline/${airlineId.toString()}/deactivate`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Integration test' })
      .expect(200);
    const result = await pay(booking._id).expect(201);
    expect(result.body.payment.status).toBe('Refunded');
    expect((await bookingModel.findById(booking._id))!.status).toBe('Expired');
    expect(
      (await cabinModel.findOne({ flight: outbound }))!.availableSeats,
    ).toBe(2);
    expect(
      (await db.model<Refund>(Refund.name).findOne({ bookingId: booking._id }))!
        .amount,
    ).toBe(100);
  });

  it('expires both pending segments and cancels their PaymentIntent on provider cancellation', async () => {
    const booking = await hold(true);
    await accept(booking._id);
    const payment = (await pay(booking._id, null).expect(201)).body.payment;
    await request(app.getHttpServer())
      .post(`/api/flights/${inbound.toString()}/cancel`)
      .set('Cookie', returnModeratorCookie)
      .send({ reason: 'Integration provider cancellation' })
      .expect(201);
    expect((await bookingModel.findById(booking._id))!.status).toBe('Expired');
    expect(
      (await db.model<Payment>(Payment.name).findById(payment._id))!.status,
    ).toBe('Cancelled');
    expect(
      (await cabinModel.find().lean()).every(
        (c) => c.availableSeats === 2 && c.heldSeats === 0,
      ),
    ).toBe(true);
    expect(await db.model<Refund>(Refund.name).countDocuments()).toBe(0);
  });

  it('handles simultaneous cancellations with one inventory release and one durable refund', async () => {
    const booking = await paid(true);
    const results = await Promise.all(
      Array.from({ length: 2 }, () =>
        request(app.getHttpServer())
          .post(`/api/flight-bookings/${booking._id}/cancel`)
          .set('Cookie', userCookie)
          .send({ confirmed: true }),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(
      await db
        .model<Refund>(Refund.name)
        .countDocuments({ bookingId: booking._id }),
    ).toBe(1);
    expect(
      new Set(
        stripe.refunds.create.mock.calls.map(
          (call) => (call[1] as any)?.idempotencyKey,
        ),
      ).size,
    ).toBe(1);
    expect(
      (await cabinModel.find().lean()).every(
        (c) => c.availableSeats === 2 && c.bookedSeats === 0,
      ),
    ).toBe(true);
    expect(
      await notifications.countDocuments({
        type: NotificationType.BOOKING_CANCELLATION,
      }),
    ).toBe(1);
  });

  it('resolves an expiry/webhook race with a full refund and no inventory reclamation', async () => {
    const booking = await hold(true);
    await accept(booking._id);
    const payment = (await pay(booking._id, null).expect(201)).body.payment;
    await bookingModel.updateOne(
      { _id: booking._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    const intent = intents.get(payment.stripePaymentIntentId)!;
    intent.status = 'succeeded';
    const [event] = await Promise.all([
      webhook(intent),
      bookings.releaseExpiredHolds(),
    ]);
    expect(event.status).toBe(200);
    expect((await bookingModel.findById(booking._id))!.status).toBe('Expired');
    expect(
      (await cabinModel.find().lean()).every(
        (c) =>
          c.availableSeats === 2 && c.heldSeats === 0 && c.bookedSeats === 0,
      ),
    ).toBe(true);
    expect(
      await db
        .model<Refund>(Refund.name)
        .countDocuments({ bookingId: booking._id }),
    ).toBe(1);
    expect(
      (await db.model<Refund>(Refund.name).findOne({ bookingId: booking._id }))!
        .amount,
    ).toBe(300);
  });

  it('preserves a held fare after a moderator changes the current cabin price', async () => {
    const booking = await hold();
    const cabin = (await cabinModel.findOne({ flight: outbound }))!;
    await request(app.getHttpServer())
      .patch(
        `/api/flights/${outbound.toString()}/cabins/${cabin._id.toString()}`,
      )
      .set('Cookie', moderatorCookie)
      .send({ adultPrice: 900 })
      .expect(200);
    const quote = await request(app.getHttpServer())
      .post('/api/flight-bookings')
      .set('Cookie', userCookie)
      .send(payload())
      .expect(201);
    expect(quote.body.totalPrice).toBe(900);
    await accept(booking._id);
    const payment = await pay(booking._id).expect(201);
    expect(payment.body.payment.amount).toBe(100);
    expect((await bookingModel.findById(booking._id))!.totalPrice).toBe(100);
  });

  it('protects held seats from capacity reductions and restores the edited capacity on expiry', async () => {
    const selection = payload();
    selection.passengers.push({
      ...adult(),
      name: 'Second Adult',
      passportNumber: 'SECOND',
    });
    const booking = (
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(selection)
        .expect(201)
    ).body;
    const cabin = (await cabinModel.findOne({ flight: outbound }))!;
    const path = `/api/flights/${outbound.toString()}/cabins/${cabin._id.toString()}`;
    await request(app.getHttpServer())
      .patch(path)
      .set('Cookie', moderatorCookie)
      .send({ totalSeats: 1 })
      .expect(409);
    await request(app.getHttpServer())
      .patch(path)
      .set('Cookie', moderatorCookie)
      .send({ totalSeats: 3 })
      .expect(200);
    await bookingModel.updateOne(
      { _id: booking._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    await bookings.releaseExpiredHolds();
    expect(await cabinModel.findById(cabin._id).lean()).toMatchObject({
      totalSeats: 3,
      availableSeats: 3,
      heldSeats: 0,
    });
  });

  it('paginates only the owner bookings in each group', async () => {
    await cabinModel.updateOne(
      { flight: outbound },
      { totalSeats: 20, availableSeats: 20 },
    );
    for (let i = 0; i < 12; i++) await hold();
    await request(app.getHttpServer())
      .post('/api/flight-bookings/hold')
      .set('Cookie', otherCookie)
      .send(payload())
      .expect(201);
    const result = await request(app.getHttpServer())
      .get('/api/flight-bookings')
      .set('Cookie', userCookie)
      .query({ page: 2 })
      .expect(200);
    expect(result.body.upcoming).toMatchObject({
      total: 12,
      page: 2,
      limit: 10,
      totalPages: 2,
    });
    expect(result.body.upcoming.items).toHaveLength(2);
    expect(
      result.body.upcoming.items.every(
        (b: any) => b.user === userId.toString(),
      ),
    ).toBe(true);
  });

  it('reuses flight search and availability rules through a private itinerary', async () => {
    const itinerary = (
      await request(app.getHttpServer())
        .post('/api/itineraries')
        .set('Cookie', userCookie)
        .send({
          title: 'Flight search integration',
          countries: ['AE'],
          startDate: departure.toISOString().slice(0, 10),
        })
        .expect(201)
    ).body;
    await request(app.getHttpServer())
      .post(`/api/itineraries/${itinerary._id}/days`)
      .set('Cookie', userCookie)
      .send({ cityId: 'dubai' })
      .expect(201);
    const path = `/api/itineraries/${itinerary._id}/flights`;
    const query = {
      origin: 'CAI',
      passengers: 2,
      tripType: 'round_trip',
      returnDate: new Date(+departure + 7 * 86_400_000)
        .toISOString()
        .slice(0, 10),
    };
    const initial = await request(app.getHttpServer())
      .get(path)
      .set('Cookie', userCookie)
      .query(query)
      .expect(200);
    expect(initial.body.outbound.items[0]._id).toBe(outbound.toString());
    expect(initial.body.return.items[0]._id).toBe(inbound.toString());
    await request(app.getHttpServer())
      .get(path)
      .set('Cookie', otherCookie)
      .query(query)
      .expect(404);
    const held = await hold();
    const reduced = await request(app.getHttpServer())
      .get(path)
      .set('Cookie', userCookie)
      .query(query)
      .expect(200);
    expect(reduced.body.outbound.total).toBe(0);
    await bookingModel.updateOne(
      { _id: held._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    const restored = await request(app.getHttpServer())
      .get(path)
      .set('Cookie', userCookie)
      .query(query)
      .expect(200);
    expect(restored.body.outbound.total).toBe(1);
    await airlineModel.updateOne({ _id: airlineId }, { status: 'inactive' });
    const hidden = await request(app.getHttpServer())
      .get(path)
      .set('Cookie', userCookie)
      .query(query)
      .expect(200);
    expect(hidden.body.outbound.total).toBe(0);
  });

  it('blocks account deactivation until the confirmed flight booking is cancelled', async () => {
    const booking = await paid(true);
    await request(app.getHttpServer())
      .delete('/api/users/me')
      .set('Cookie', userCookie)
      .send({ password: fixturePassword })
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(201);
    await request(app.getHttpServer())
      .delete('/api/users/me')
      .set('Cookie', userCookie)
      .send({ password: fixturePassword })
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}`)
      .set('Cookie', userCookie)
      .expect(401);
    expect((await bookingModel.findById(booking._id))!.user.toString()).toBe(
      userId.toString(),
    );
  });

  it('shows failed refunds without retaining seats and keeps refund status owner/admin-only', async () => {
    const booking = await paid();
    stripe.refunds.create.mockRejectedValueOnce(
      new Error('Simulated Stripe refund failure'),
    );
    const result = await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(201);
    expect(result.body).toMatchObject({
      status: 'Cancelled',
      refund: { status: 'Failed', amount: 80 },
    });
    await request(app.getHttpServer())
      .get(`/api/refunds/${result.body.refund._id}`)
      .set('Cookie', userCookie)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/refunds/${result.body.refund._id}`)
      .set('Cookie', otherCookie)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/refunds/${result.body.refund._id}`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(
      (await cabinModel.findOne({ flight: outbound }))!.availableSeats,
    ).toBe(2);
  });

  it('handles a non-refundable booking without calling the Stripe Refunds API', async () => {
    await airlineModel.updateOne(
      { _id: airlineId },
      { 'cancellationPolicy.nonRefundable': true },
    );
    const booking = await paid();
    const preview = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}/cancellation-preview`)
      .set('Cookie', userCookie)
      .expect(200);
    expect(preview.body).toMatchObject({
      refundPercentage: 0,
      refundAmount: 0,
    });
    const result = await request(app.getHttpServer())
      .post(`/api/flight-bookings/${booking._id}/cancel`)
      .set('Cookie', userCookie)
      .send({ confirmed: true })
      .expect(201);
    expect(result.body.refund).toMatchObject({ amount: 0, status: 'Refunded' });
    expect(stripe.refunds.create).not.toHaveBeenCalled();
  });

  it('recovers expired holds and interrupted provider cancellations through the actual maintenance lifecycle', async () => {
    const confirmed = await paid();
    const pending = await hold();
    await bookingModel.updateOne(
      { _id: pending._id },
      { holdExpiresAt: new Date(Date.now() - 1) },
    );
    await flightModel.updateOne(
      { _id: outbound },
      {
        status: 'cancelled',
        cancellationReason: 'Simulated interrupted provider cancellation',
      },
    );
    bookings.onModuleInit();
    try {
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const cancelled = await bookingModel.findById(confirmed._id).lean();
        if (cancelled?.status === 'Cancelled' && !cancelled.refundPending)
          break;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      expect((await bookingModel.findById(confirmed._id))!.status).toBe(
        'Cancelled',
      );
      expect((await bookingModel.findById(pending._id))!.status).toBe(
        'Expired',
      );
      expect(
        await cabinModel.findOne({ flight: outbound }).lean(),
      ).toMatchObject({ availableSeats: 2, heldSeats: 0, bookedSeats: 0 });
      expect(
        (await db
          .model<Refund>(Refund.name)
          .findOne({ bookingId: confirmed._id }))!.amount,
      ).toBe(100);
    } finally {
      bookings.onModuleDestroy();
    }
  });

  it('exports quoted multilingual names and prevents CSV formula execution', async () => {
    const body = payload(true);
    body.passengers[0].name = 'Zoë "Müller", أحمد';
    body.passengers.push({
      ...adult(),
      name: '=HYPERLINK("https://example.test")',
      passportNumber: 'CSV2',
    });
    const booking = (
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(body)
        .expect(201)
    ).body;
    await accept(booking._id);
    await pay(booking._id).expect(201);
    const csv = await request(app.getHttpServer())
      .get(`/api/flights/${inbound.toString()}/passengers/export`)
      .set('Cookie', returnModeratorCookie)
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.charCodeAt(0)).toBe(0xfeff);
    expect(csv.text).toContain('"Zoë ""Müller"", أحمد"');
    expect(csv.text).toContain("'=HYPERLINK");
    if (process.env.E_TICKET_QA_DIR) {
      await mkdir(process.env.E_TICKET_QA_DIR, { recursive: true });
      await writeFile(
        join(process.env.E_TICKET_QA_DIR, 'multilingual-passengers.csv'),
        csv.text,
        'utf8',
      );
    }
  });

  it('paginates a PDF with long multilingual passenger names and every segment', async () => {
    await cabinModel.updateMany({}, { totalSeats: 20, availableSeats: 20 });
    const selection = payload(true);
    selection.passengers = Array.from({ length: 12 }, (_, index) => ({
      ...adult(),
      name:
        index === 0
          ? 'أحمد محمد'
          : `Passenger ${index + 1} Zoë Müller A Long Name That Must Wrap Without Clipping The Ticket Layout`,
      passportNumber: `PDF${index + 1}`,
    }));
    const booking = (
      await request(app.getHttpServer())
        .post('/api/flight-bookings/hold')
        .set('Cookie', userCookie)
        .send(selection)
        .expect(201)
    ).body;
    await accept(booking._id);
    await pay(booking._id).expect(201);
    const pdf = await request(app.getHttpServer())
      .get(`/api/flight-bookings/${booking._id}/e-ticket`)
      .set('Cookie', userCookie)
      .expect(200);
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    if (process.env.E_TICKET_QA_DIR) {
      await mkdir(process.env.E_TICKET_QA_DIR, { recursive: true });
      await writeFile(
        join(process.env.E_TICKET_QA_DIR, 'long-passenger-e-ticket.pdf'),
        pdf.body,
      );
      await writeFile(
        join(process.env.E_TICKET_QA_DIR, 'long-passenger-expectations.json'),
        JSON.stringify({
          reference: booking.bookingReference,
          names: selection.passengers.map((p) => p.name),
          total: booking.totalPrice,
          currency: booking.currency,
        }),
      );
    }
  });
});
