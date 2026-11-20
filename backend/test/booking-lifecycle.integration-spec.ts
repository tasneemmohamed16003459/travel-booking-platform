import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { createHmac } from 'crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Types } from 'mongoose';
import Stripe from 'stripe';
import request from 'supertest';
import { BookingLifecycleStatus as Status } from '../src/common/booking/booking-lifecycle';
import { Airline } from '../src/modules/airlines/schemas/airline.schema';
import { FlightBookingsService } from '../src/modules/flight-bookings/flight-bookings.service';
import { FlightStatusService } from '../src/modules/flights/flight-status.service';
import {
  CabinClass,
  CabinInventory,
} from '../src/modules/flights/schemas/cabin-inventory.schema';
import { Flight } from '../src/modules/flights/schemas/flight.schema';
import { HotelBookingsService } from '../src/modules/hotel-bookings/hotel-bookings.service';
import { HotelHoldExpiryService } from '../src/modules/hotel-bookings/hotel-hold-expiry.service';
import { HotelRoomNight } from '../src/modules/hotel-bookings/schemas/hotel-room-night.schema';
import { Hotel } from '../src/modules/hotel/schemas/hotel.schema';
import { Room } from '../src/modules/hotel/schemas/room.schema';
import {
  Notification,
  NotificationType,
} from '../src/modules/notifications/schemas/notification.schema';
import { BookingProviderRegistry } from '../src/modules/payments/booking-provider.registry';
import { BookingType } from '../src/modules/payments/payments.constants';
import { Payment } from '../src/modules/payments/schemas/payment.schema';
import { Refund } from '../src/modules/payments/schemas/refund.schema';
import { StripeService } from '../src/modules/payments/stripe.service';
import { Airport } from '../src/modules/reference/schemas/airport.schema';
import { User, UserRole } from '../src/modules/users/schemas/user.schema';

describe('GEN-11 shared flight/hotel lifecycle', () => {
  let app: INestApplication;
  let repl: MongoMemoryReplSet;
  let db: Connection;
  let ownerCookie: string;
  let otherCookie: string;
  let flightId: Types.ObjectId;
  let hotelId: Types.ObjectId;
  let roomIds: Types.ObjectId[];
  let start: Date;
  const webhookSecret = 'whsec_gen11_local_test';
  const originalEnv = {
    MONGODB_URI: process.env.MONGODB_URI,
    JWT_SECRET: process.env.JWT_SECRET,
    PLATFORM_CURRENCY: process.env.PLATFORM_CURRENCY,
  };
  const intents = new Map<string, any>();
  const refunds = new Map<string, any>();
  const stripe = {
    paymentIntents: {
      create: jest.fn(async (input: any) => {
        const intent = {
          ...input,
          object: 'payment_intent',
          id: `pi_${new Types.ObjectId().toString()}`,
          status: 'requires_payment_method',
          client_secret: 'local_gen11_secret',
        };
        intents.set(intent.id, intent);
        return { ...intent };
      }),
      retrieve: jest.fn(async (id: string) => ({ ...intents.get(id) })),
      confirm: jest.fn(
        async (id: string, options: { payment_method: string }) => {
          const intent = intents.get(id)!;
          const failed =
            options.payment_method === 'pm_card_visa_chargeDeclined';
          Object.assign(intent, {
            status: failed ? 'requires_payment_method' : 'succeeded',
            last_payment_error: failed
              ? { message: 'Declined test card' }
              : null,
          });
          return { ...intent };
        },
      ),
      cancel: jest.fn(async (id: string) => {
        const intent = intents.get(id)!;
        if (intent.status === 'succeeded') throw new Error('Already succeeded');
        intent.status = 'canceled';
        return { ...intent };
      }),
    },
    refunds: {
      create: jest.fn(
        async (input: any, options: { idempotencyKey: string }) => {
          if (!refunds.has(options.idempotencyKey))
            refunds.set(options.idempotencyKey, {
              ...input,
              id: `re_${new Types.ObjectId().toString()}`,
              status: 'succeeded',
            });
          return { ...refunds.get(options.idempotencyKey) };
        },
      ),
    },
  };

  beforeAll(async () => {
    repl = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    process.env.MONGODB_URI = repl.getUri('gen11_local_test');
    process.env.JWT_SECRET = 'gen11_local_jwt_secret';
    process.env.PLATFORM_CURRENCY = 'USD';
    const { AppModule } =
      require('../src/app.module') as typeof import('../src/app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StripeService)
      .useValue({
        stripe,
        constructWebhookEvent: (body: Buffer, signature: string) =>
          Stripe.webhooks.constructEvent(body, signature, webhookSecret),
      })
      .compile();
    app = module.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    db = app.get(getConnectionToken());
    await Promise.all(db.modelNames().map((name) => db.model(name).init()));
    app.get(FlightBookingsService).onModuleDestroy();
    app.get(FlightStatusService).onModuleDestroy();
    app.get(HotelHoldExpiryService).onModuleDestroy();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (repl) await repl.stop();
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    intents.clear();
    refunds.clear();
    process.env.PLATFORM_CURRENCY = 'USD';
    await Promise.all(
      db.modelNames().map((name) => db.model(name).deleteMany({})),
    );
    const users = await db.model<User>(User.name).create([
      {
        name: 'GEN11 Owner',
        email: 'gen11-owner@example.test',
        password: 'local-fixture-only',
        role: UserRole.USER,
      },
      {
        name: 'Other Owner',
        email: 'gen11-other@example.test',
        password: 'local-fixture-only',
        role: UserRole.USER,
      },
    ]);
    const jwt = new JwtService({ secret: process.env.JWT_SECRET });
    [ownerCookie, otherCookie] = users.map(
      (u) => `access_token=${jwt.sign({ sub: u._id.toString() })}`,
    );
    const airports = await db.model<Airport>(Airport.name).create([
      {
        iata_code: 'CAI',
        name: 'Cairo',
        city_id: 'cairo',
        country_code: 'EG',
        timezone: 'Africa/Cairo',
      },
      {
        iata_code: 'DXB',
        name: 'Dubai',
        city_id: 'dubai',
        country_code: 'AE',
        timezone: 'Asia/Dubai',
      },
    ]);
    const airline = await db.model<Airline>(Airline.name).create({
      name: 'Lifecycle Air',
      iataCode: 'LC',
      contactEmail: 'air@example.test',
      cancellationPolicy: {
        tiers: [{ daysBeforeDeparture: 0, refundPercent: 80 }],
      },
    });
    start = new Date(Date.now() + 40 * 86_400_000);
    start.setUTCHours(0, 0, 0, 0);
    const departureTime = new Date(+start + 12 * 3_600_000);
    const flight = await db.model<Flight>(Flight.name).create({
      airline: airline._id,
      flightNumber: 'LC101',
      origin: airports[0]._id,
      destination: airports[1]._id,
      departureTime,
      arrivalTime: new Date(+departureTime + 3 * 3_600_000),
    });
    flightId = flight._id;
    await db.model<CabinInventory>(CabinInventory.name).create({
      flight: flightId,
      cabinClass: CabinClass.ECONOMY,
      totalSeats: 4,
      availableSeats: 4,
      adultPrice: 137.25,
    });
    const hotel = await db.model<Hotel>(Hotel.name).create({
      name: 'Lifecycle Hotel',
      address: 'Test street',
      cityId: 'cairo',
      countryCode: 'EG',
      description: 'Local test fixture',
      starClass: 4,
      cancellationPolicy: [{ daysBeforeCheckIn: 0, refundPercentage: 80 }],
    });
    hotelId = hotel._id;
    const rooms = await db.model<Room>(Room.name).create(
      [123.45, 56.78].map((pricePerNight, index) => ({
        hotelId,
        roomNumber: String(index + 1),
        type: 'Double',
        beds: 1,
        maxOccupancy: 2,
        pricePerNight,
        availability: [
          { startDate: start, endDate: new Date(+start + 30 * 86_400_000) },
        ],
      })),
    );
    roomIds = rooms.map((room) => room._id);
  });

  const collection = (type: BookingType) =>
    db.collection(
      type === BookingType.FLIGHT ? 'flightbookings' : 'hotelbookings',
    );
  const route = (type: BookingType) =>
    `/api/${type === BookingType.FLIGHT ? 'flight-bookings' : 'hotel-bookings'}`;
  const rawBooking = (type: BookingType, id: string) =>
    collection(type).findOne({ _id: new Types.ObjectId(id) });
  const payload = (type: BookingType) =>
    type === BookingType.FLIGHT
      ? {
          segments: [{ flightId: flightId.toString(), cabinClass: 'economy' }],
          passengers: [
            {
              name: 'Lifecycle Traveler',
              type: 'adult',
              dateOfBirth: '1990-01-01',
              passportNumber: 'GEN11123',
            },
          ],
        }
      : {
          hotelId: hotelId.toString(),
          guestAssignments: roomIds.map((id) => ({
            roomId: id.toString(),
            adults: 1,
          })),
          checkIn: start.toISOString().slice(0, 10),
          checkOut: new Date(+start + 2 * 86_400_000)
            .toISOString()
            .slice(0, 10),
        };
  const create = async (
    type: BookingType,
    extra: Record<string, unknown> = {},
  ) =>
    (
      await request(app.getHttpServer())
        .post(`${route(type)}${type === BookingType.FLIGHT ? '/hold' : ''}`)
        .set('Cookie', ownerCookie)
        .send({ ...payload(type), ...extra })
        .expect(201)
    ).body;
  const accept = (type: BookingType, id: string) =>
    request(app.getHttpServer())
      .post(`/api/bookings/${type}/${id}/accept-policies`)
      .set('Cookie', ownerCookie)
      .send({ accepted: true })
      .expect(201);
  const pay = (
    type: BookingType,
    id: string,
    method: string | null = 'pm_card_visa',
  ) =>
    request(app.getHttpServer())
      .post('/api/payments')
      .set('Cookie', ownerCookie)
      .send({
        bookingType: type,
        bookingId: id,
        ...(method ? { paymentMethodId: method } : {}),
      });
  const paid = async (type: BookingType) => {
    const booking = await create(type);
    await accept(type, booking._id);
    const result = await pay(type, booking._id).expect(201);
    return { booking, payment: result.body.payment };
  };
  const cancel = (type: BookingType, id: string) =>
    request(app.getHttpServer())
      .post(`${route(type)}/${id}/cancel`)
      .set('Cookie', ownerCookie)
      .send({ confirmed: true });
  const get = (type: BookingType, id: string) =>
    request(app.getHttpServer())
      .get(`${route(type)}/${id}`)
      .set('Cookie', ownerCookie);
  const webhook = (intent: any) => {
    const body = JSON.stringify({
      id: `evt_${new Types.ObjectId().toString()}`,
      object: 'event',
      type: 'payment_intent.succeeded',
      data: { object: intent },
    });
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = createHmac('sha256', webhookSecret)
      .update(`${timestamp}.${body}`)
      .digest('hex');
    return request(app.getHttpServer())
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', `t=${timestamp},v1=${digest}`)
      .send(body);
  };
  const sweep = (type: BookingType) =>
    type === BookingType.FLIGHT
      ? app.get(FlightBookingsService).releaseExpiredHolds()
      : app.get(HotelBookingsService).releaseExpiredHolds();
  const scheduledSweep = (type: BookingType) =>
    type === BookingType.FLIGHT
      ? (
          app.get(FlightBookingsService) as unknown as {
            maintain(): Promise<void>;
          }
        ).maintain()
      : (
          app.get(HotelHoldExpiryService) as unknown as {
            sweep(): Promise<void>;
          }
        ).sweep();
  const complete = (type: BookingType) =>
    type === BookingType.FLIGHT
      ? app.get(FlightBookingsService).completeFinishedBookings()
      : app.get(HotelBookingsService).completeFinishedStays();
  const endTrip = (type: BookingType, id: string) =>
    collection(type).updateOne(
      { _id: new Types.ObjectId(id) },
      {
        $set:
          type === BookingType.FLIGHT
            ? { arrivalTime: new Date(Date.now() - 60_000) }
            : { checkOut: new Date(Date.now() - 86_400_000) },
      },
    );
  const expectInventory = async (
    type: BookingType,
    id: string,
    reserved: boolean,
  ) => {
    if (type === BookingType.FLIGHT)
      expect(
        (await db
          .model<CabinInventory>(CabinInventory.name)
          .findOne({ flight: flightId }))!.availableSeats,
      ).toBe(reserved ? 3 : 4);
    else
      expect(
        await db
          .model(HotelRoomNight.name)
          .countDocuments({ bookingId: new Types.ObjectId(id) }),
      ).toBe(reserved ? 4 : 0);
  };

  describe.each([BookingType.FLIGHT, BookingType.HOTEL])(
    '%s bookings',
    (type) => {
      it('starts in Pending Payment and ignores a client-forged lifecycle status', async () => {
        const booking = await create(type, { status: Status.COMPLETED });
        expect(booking.status).toBe(Status.PENDING_PAYMENT);
        expect(await db.model(Payment.name).countDocuments()).toBe(0);
        await expectInventory(type, booking._id, true);
      });

      it('does not confirm before mandatory policy acceptance', async () => {
        const booking = await create(type);
        await pay(type, booking._id).expect(400);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
        expect(stripe.paymentIntents.create).not.toHaveBeenCalled();
      });

      it("confirms through Farah's registered provider and shared Stripe with the correct amount in USD", async () => {
        process.env.PLATFORM_CURRENCY = 'EUR'; // The canonical project currency must still be USD.
        const { booking, payment } = await paid(type);
        expect(booking.currency).toBe('USD');
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.CONFIRMED,
        );
        expect(payment.currency).toBe('USD');
        expect(stripe.paymentIntents.create).toHaveBeenCalledTimes(1);
        expect(stripe.paymentIntents.create).toHaveBeenCalledWith(
          expect.objectContaining({
            currency: 'usd',
            amount: type === BookingType.FLIGHT ? 13725 : 36046,
          }),
          expect.anything(),
        );
        expect(app.get(BookingProviderRegistry).get(type)).toBe(
          type === BookingType.FLIGHT
            ? app.get(FlightBookingsService)
            : app.get(HotelBookingsService),
        );
        expect(app.get(StripeService).stripe).toBe(stripe);
        await expectInventory(type, booking._id, true);
      });

      it('keeps a declined payment Pending Payment and confirms only after a verified retry', async () => {
        const booking = await create(type);
        await accept(type, booking._id);
        const result = await pay(
          type,
          booking._id,
          'pm_card_visa_chargeDeclined',
        ).expect(201);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
        await request(app.getHttpServer())
          .post(`/api/payments/${result.body.payment._id}/retry`)
          .set('Cookie', ownerCookie)
          .send({ paymentMethodId: 'pm_card_visa' })
          .expect(201);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.CONFIRMED,
        );
      });

      it('passes the pending-state filter through signed successful webhooks and confirms inventory only once', async () => {
        const booking = await create(type);
        await accept(type, booking._id);
        const payment = (await pay(type, booking._id, null).expect(201)).body
          .payment;
        const provider = app.get(BookingProviderRegistry).get(type);
        const confirm = jest.spyOn(provider, 'confirmPaidBooking');
        const intent = intents.get(payment.stripePaymentIntentId)!;
        intent.status = 'succeeded';

        const events = await Promise.all([webhook(intent), webhook(intent)]);

        expect(events.map((event) => event.status)).toEqual([200, 200]);
        expect(confirm).toHaveBeenCalledWith(booking._id, payment._id, {
          status: Status.PENDING_PAYMENT,
        });
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.CONFIRMED,
        );
        await expectInventory(type, booking._id, true);
        if (type === BookingType.FLIGHT) {
          expect(
            await db
              .model(CabinInventory.name)
              .findOne({ flight: flightId })
              .lean(),
          ).toMatchObject({
            heldSeats: 0,
            bookedSeats: 1,
          });
        }
        expect(
          await db.model(Notification.name).countDocuments({
            type: NotificationType.BOOKING_CONFIRMATION,
          }),
        ).toBe(1);
        expect(await db.model(Refund.name).countDocuments()).toBe(0);
      });

      it('rejects an invalid source-state filter without changing the booking or inventory', async () => {
        const booking = await create(type);
        await accept(type, booking._id);
        const provider = app.get(BookingProviderRegistry).get(type);

        await expect(
          provider.confirmPaidBooking(
            booking._id,
            new Types.ObjectId().toString(),
            { status: Status.CANCELLED } as never,
          ),
        ).rejects.toThrow(
          'Booking cannot transition from Cancelled to Confirmed',
        );

        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
        await expectInventory(type, booking._id, true);
      });

      it.each([Status.CONFIRMED, Status.COMPLETED, Status.CANCELLED])(
        'the scheduled expiry job preserves %s even when an old hold deadline remains',
        async (status) => {
          const { booking } = await paid(type);
          if (status === Status.COMPLETED) {
            await endTrip(type, booking._id);
            await complete(type);
          } else if (status === Status.CANCELLED) {
            await cancel(type, booking._id).expect(201);
          }
          await collection(type).updateOne(
            { _id: new Types.ObjectId(booking._id) },
            { $set: { holdExpiresAt: new Date(Date.now() - 60_000) } },
          );

          await scheduledSweep(type);

          expect((await rawBooking(type, booking._id))!.status).toBe(status);
          await expectInventory(type, booking._id, status !== Status.CANCELLED);
        },
      );

      it('rejects Pending Payment -> Cancelled and keeps the inventory held until timeout', async () => {
        const booking = await create(type);
        await cancel(type, booking._id).expect(409);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
        await expectInventory(type, booking._id, true);
      });

      it('expires the hold atomically and refunds late verified success without reviving it', async () => {
        const booking = await create(type);
        await accept(type, booking._id);
        const payment = (await pay(type, booking._id, null).expect(201)).body
          .payment;
        await collection(type).updateOne(
          { _id: new Types.ObjectId(booking._id) },
          { $set: { holdExpiresAt: new Date(Date.now() - 1) } },
        );
        await scheduledSweep(type);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.EXPIRED,
        );
        await expectInventory(type, booking._id, false);
        const intent = intents.get(payment.stripePaymentIntentId)!;
        intent.status = 'succeeded';
        await webhook(intent).expect(200);
        await scheduledSweep(type);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.EXPIRED,
        );
        const refund = (await db
          .model<Refund>(Refund.name)
          .findOne({ bookingId: booking._id }))!;
        expect(refund.amount).toBe(booking.totalPrice);
        expect(refund.currency).toBe('USD');
        await pay(type, booking._id).expect(409);
        await cancel(type, booking._id).expect(409);
        await expectInventory(type, booking._id, false);
      });

      it('cancels only Confirmed bookings and keeps Cancelled terminal on duplicate events', async () => {
        const { booking, payment } = await paid(type);
        await cancel(type, booking._id).expect(201);
        await webhook(intents.get(payment.stripePaymentIntentId)).expect(200);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.CANCELLED,
        );
        await pay(type, booking._id).expect(409);
        await expectInventory(type, booking._id, false);
        expect(
          await db
            .model(Refund.name)
            .countDocuments({ bookingId: booking._id }),
        ).toBe(1);
      });

      it('completes a Confirmed trip and treats a matching paid callback as idempotent after completion', async () => {
        const { booking, payment } = await paid(type);
        await endTrip(type, booking._id);
        await get(type, booking._id).expect(200);
        const finished = (await rawBooking(type, booking._id))!;
        expect(finished.status).toBe(Status.COMPLETED);
        expect(finished.completedAt).toBeTruthy();
        const provider = app.get(BookingProviderRegistry).get(type);
        expect(
          await provider.confirmPaidBooking(booking._id, payment._id),
        ).toBe(true);
        expect(
          await provider.confirmPaidBooking(
            booking._id,
            new Types.ObjectId().toString(),
          ),
        ).toBe(false);
        await webhook(intents.get(payment.stripePaymentIntentId)).expect(200);
        await cancel(type, booking._id).expect(409);
        await pay(type, booking._id).expect(409);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.COMPLETED,
        );
        expect(await db.model(Refund.name).countDocuments()).toBe(0);
      });

      it('never skips payment confirmation when a completion sweep runs', async () => {
        const booking = await create(type);
        await endTrip(type, booking._id);
        await complete(type);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
      });

      it('resolves an expiry/payment race without confirming released inventory', async () => {
        const booking = await create(type);
        await accept(type, booking._id);
        const payment = (await pay(type, booking._id, null).expect(201)).body
          .payment;
        await collection(type).updateOne(
          { _id: new Types.ObjectId(booking._id) },
          { $set: { holdExpiresAt: new Date(Date.now() - 1) } },
        );
        const intent = intents.get(payment.stripePaymentIntentId)!;
        intent.status = 'succeeded';
        const [event] = await Promise.all([
          webhook(intent),
          scheduledSweep(type),
        ]);
        expect(event.status).toBe(200);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.EXPIRED,
        );
        await expectInventory(type, booking._id, false);
        expect(
          await db
            .model(Refund.name)
            .countDocuments({ bookingId: booking._id }),
        ).toBe(1);
      });

      it('rolls the lifecycle state back if inventory release fails, then expires safely on retry', async () => {
        const booking = await create(type);
        await collection(type).updateOne(
          { _id: new Types.ObjectId(booking._id) },
          { $set: { holdExpiresAt: new Date(Date.now() - 1) } },
        );
        const model = app.get(
          getModelToken(
            type === BookingType.FLIGHT
              ? CabinInventory.name
              : HotelRoomNight.name,
          ),
        );
        const release = jest
          .spyOn(
            model,
            type === BookingType.FLIGHT ? 'updateOne' : 'deleteMany',
          )
          .mockRejectedValueOnce(
            new Error('Simulated inventory release failure'),
          );
        await expect(sweep(type)).rejects.toThrow(
          'Simulated inventory release failure',
        );
        release.mockRestore();
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
        await expectInventory(type, booking._id, true);
        await sweep(type);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.EXPIRED,
        );
        await expectInventory(type, booking._id, false);
      });

      it('keeps Confirmed and its inventory intact if cancellation fails before the transaction commits', async () => {
        const { booking } = await paid(type);
        const model = app.get(
          getModelToken(
            type === BookingType.FLIGHT
              ? CabinInventory.name
              : HotelRoomNight.name,
          ),
        );
        const release = jest
          .spyOn(
            model,
            type === BookingType.FLIGHT ? 'updateOne' : 'deleteMany',
          )
          .mockRejectedValueOnce(
            new Error('Simulated cancellation release failure'),
          );
        await cancel(type, booking._id).expect(500);
        release.mockRestore();
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.CONFIRMED,
        );
        await expectInventory(type, booking._id, true);
        expect(await db.model(Refund.name).countDocuments()).toBe(0);
        await cancel(type, booking._id).expect(201);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.CANCELLED,
        );
        await expectInventory(type, booking._id, false);
      });

      it('enforces ownership on lifecycle routes', async () => {
        const booking = await create(type);
        await request(app.getHttpServer())
          .post(`${route(type)}/${booking._id}/cancel`)
          .set('Cookie', otherCookie)
          .send({ confirmed: true })
          .expect(404);
        await request(app.getHttpServer())
          .post(`/api/bookings/${type}/${booking._id}/accept-policies`)
          .set('Cookie', otherCookie)
          .send({ accepted: true })
          .expect(404);
        expect((await rawBooking(type, booking._id))!.status).toBe(
          Status.PENDING_PAYMENT,
        );
      });
    },
  );
});
