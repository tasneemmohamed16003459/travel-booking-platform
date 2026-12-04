import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { hashSync } from 'bcrypt';
import cookieParser from 'cookie-parser';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import request from 'supertest';
import { FlightBookingsService } from '../src/modules/flight-bookings/flight-bookings.service';
import { FlightStatusService } from '../src/modules/flights/flight-status.service';
import { HotelHoldExpiryService } from '../src/modules/hotel-bookings/hotel-hold-expiry.service';
import { ExchangeRate } from '../src/modules/itineraries/schemas/exchange-rate.schema';
import { City } from '../src/modules/reference/schemas/city.schema';
import { Country } from '../src/modules/reference/schemas/country.schema';
import { User, UserRole } from '../src/modules/users/schemas/user.schema';

/**
 * ITN-14 / ITN-18 budget edge cases and the ITN-21 clone flow, through real HTTP, guards,
 * validation and an in-memory MongoDB. Only the FXRatesAPI network call (global fetch) is
 * replaced, so each test decides whether the provider is up, down, or never answered.
 *
 * Budget fixture: Day 1 Paris 90 EUR (food) + Day 2 Cairo 500 EGP (accommodation).
 * With USD rates EUR 0.9 and EGP 50 the total is 90/0.9 + 500/50 = 110 USD.
 */
describe('Itineraries: budget currency edge cases and clone (ITN-14, ITN-18, ITN-21)', () => {
  let repl: MongoMemoryReplSet;
  let app: INestApplication;
  let db: Connection;
  let fetchMock: jest.SpyInstance;
  let ownerCookie: string;
  let otherCookie: string;
  let itineraryId: string;
  const originalEnvironment = {
    MONGODB_URI: process.env.MONGODB_URI,
    JWT_SECRET: process.env.JWT_SECRET,
    PLATFORM_CURRENCY: process.env.PLATFORM_CURRENCY,
    FX_BASE_CURRENCY: process.env.FX_BASE_CURRENCY,
  };
  const passwordHash = hashSync('ItineraryTests123', 4);
  const FRESH = { success: true, date: '2026-12-04', base: 'USD', rates: { EUR: 0.9, EGP: 50, USD: 1 } };

  const fxUp = (body: object = FRESH) =>
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  const fxDown = () => fetchMock.mockRejectedValue(new Error('getaddrinfo ENOTFOUND api.fxratesapi.com'));
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
    // Disposable database; set BEFORE AppModule/ConfigModule load. Never the team's Atlas.
    process.env.MONGODB_URI = repl.getUri('itinerary_budget_test');
    process.env.JWT_SECRET = 'itinerary-integration-local-secret';
    process.env.PLATFORM_CURRENCY = 'USD';
    process.env.FX_BASE_CURRENCY = 'USD';
    const { AppModule } = require('../src/app.module') as typeof import('../src/app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    db = app.get(getConnectionToken());
    await Promise.all(db.modelNames().map((name) => db.model(name).init()));
    // No background timers racing the fixtures
    app.get(FlightBookingsService).onModuleDestroy();
    app.get(FlightStatusService).onModuleDestroy();
    app.get(HotelHoldExpiryService).onModuleDestroy();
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
    await Promise.all(db.modelNames().map((name) => db.model(name).deleteMany({})));
    fetchMock?.mockRestore();
    fetchMock = jest.spyOn(global, 'fetch');
    fxDown(); // a test that needs the provider says so explicitly

    const users = await db.model<User>(User.name).create([
      { name: 'Owner Traveler', email: 'owner@example.test', password: passwordHash, role: UserRole.USER },
      { name: 'Other Traveler', email: 'other@example.test', password: passwordHash, role: UserRole.USER },
    ]);
    const jwt = new JwtService({ secret: process.env.JWT_SECRET });
    [ownerCookie, otherCookie] = users.map((u) => `access_token=${jwt.sign({ sub: u._id.toString() })}`);

    await db.model<Country>(Country.name).create([
      { code: 'FR', name: 'France', currency: 'EUR' },
      { code: 'EG', name: 'Egypt', currency: 'EGP' },
      { code: 'US', name: 'United States', currency: 'USD' },
    ]);
    await db.model<City>(City.name).create([
      { city_id: 'paris', name: 'Paris', country_code: 'FR' },
      { city_id: 'cairo', name: 'Cairo', country_code: 'EG' },
    ]);

    // The itinerary is built through the API, like the frontend does
    const created = await http()
      .post('/api/itineraries')
      .set('Cookie', ownerCookie)
      .send({ title: 'Paris and Cairo', countries: ['FR', 'EG'], startDate: '2026-12-20' })
      .expect(201);
    itineraryId = created.body._id;
    const day1 = await http().post(`/api/itineraries/${itineraryId}/days`).set('Cookie', ownerCookie).send({ cityId: 'paris' }).expect(201);
    const day2 = await http().post(`/api/itineraries/${itineraryId}/days`).set('Cookie', ownerCookie).send({ cityId: 'cairo' }).expect(201);
    await http()
      .post(`/api/itineraries/${itineraryId}/days/${day1.body.days[0]._id}/budgets`)
      .set('Cookie', ownerCookie)
      .send({ category: 'food', amount: 90, currency: 'EUR' })
      .expect(201);
    await http()
      .post(`/api/itineraries/${itineraryId}/days/${day2.body.days[1]._id}/budgets`)
      .set('Cookie', ownerCookie)
      .send({ category: 'accommodation', amount: 500, currency: 'EGP', note: 'Nile view' })
      .expect(201);
  });

  const summary = (currency?: string, cookie = ownerCookie) =>
    http()
      .get(`/api/itineraries/${itineraryId}/budget-summary`)
      .query(currency ? { currency } : {})
      .set('Cookie', cookie);

  describe('budget summary (ITN-18)', () => {
    it('converts every entry into the display currency with fresh rates, then reuses the daily cache', async () => {
      fxUp();
      const res = await summary('USD').expect(200);
      expect(res.body.currency).toBe('USD');
      expect(res.body.total).toBeCloseTo(110, 2);
      expect(res.body.byCategory.food).toBeCloseTo(100, 2);
      expect(res.body.byCategory.accommodation).toBeCloseTo(10, 2);
      expect(res.body.byCityGroup.map((g: any) => g.cityId)).toEqual(['paris', 'cairo']);
      expect(res.body.exchangeRates).toMatchObject({ source: 'FXRatesAPI', base: 'USD', stale: false });
      expect(res.body.exchangeRates.rateDate.slice(0, 10)).toBe('2026-12-04');

      // Same day: served from the MongoDB cache, the provider is not called again
      await summary('EGP').expect(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('rejects a display currency that is not an ISO 4217 code with 400', async () => {
      const res = await summary('XYZ').expect(400);
      expect(JSON.stringify(res.body.message)).toMatch(/currency/i);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects a real but unsupported currency with 400 and lists the supported ones', async () => {
      const res = await summary('JPY').expect(400);
      expect(res.body.message).toMatch(/Unsupported currency JPY/);
      expect(res.body.message).toMatch(/EGP, EUR, USD/);
    });

    it('rejects a budget entry in an unsupported currency with 400 and stores nothing', async () => {
      const before = await http().get(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).expect(200);
      await http()
        .post(`/api/itineraries/${itineraryId}/days/${before.body.days[0]._id}/budgets`)
        .set('Cookie', ownerCookie)
        .send({ category: 'food', amount: 10, currency: 'JPY' })
        .expect(400);
      const after = await http().get(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).expect(200);
      expect(after.body.days[0].budgetEntries).toHaveLength(1);
    });

    it('uses the last cached rates with stale: true when FXRatesAPI is down', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      await db.model(ExchangeRate.name).create({
        base: 'USD',
        rates: { EUR: 0.8, EGP: 40 },
        rateDate: new Date('2026-12-03'),
        fetchedAt: yesterday, // older than today, so a refresh is attempted and fails
      });
      fxDown();

      const res = await summary('USD').expect(200);
      expect(fetchMock).toHaveBeenCalled();
      expect(res.body.exchangeRates.stale).toBe(true);
      expect(res.body.exchangeRates.rateDate.slice(0, 10)).toBe('2026-12-03');
      expect(res.body.total).toBeCloseTo(90 / 0.8 + 500 / 40, 2); // the cached rates were used
    });

    it('also falls back to the cache when the provider answers with an error', async () => {
      await db.model(ExchangeRate.name).create({
        base: 'USD',
        rates: { EUR: 0.8, EGP: 40 },
        rateDate: new Date('2026-12-03'),
        fetchedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      });
      fetchMock.mockResolvedValue(new Response('Service Unavailable', { status: 503 }));
      const res = await summary('EGP').expect(200);
      expect(res.body.exchangeRates.stale).toBe(true);
    });

    it('answers 503 with an explanation when FXRatesAPI is down and no rates were ever cached', async () => {
      fxDown();
      const res = await summary('USD').expect(503);
      expect(res.body.message).toMatch(/Exchange rates are unavailable/);
    });

    it('needs no rates when every entry is already in the display currency', async () => {
      const it = await http().get(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).expect(200);
      await http().delete(`/api/budgets/${it.body.days[1].budgetEntries[0]._id}`).set('Cookie', ownerCookie).send({ confirmed: true }).expect(200);
      fxDown();
      const res = await summary('EUR').expect(200);
      expect(res.body.total).toBe(90);
      expect(res.body.exchangeRates).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('still shows a public itinerary when rates are unavailable, with the budget error embedded', async () => {
      await http().patch(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).send({ visibility: 'public' }).expect(200);
      fxDown();
      const res = await http().get(`/api/itineraries/public/${itineraryId}`).query({ currency: 'USD' }).expect(200);
      expect(res.body.title).toBe('Paris and Cairo');
      expect(res.body.budgetSummary.error).toMatch(/Exchange rates are unavailable/);
    });

    it('does not show another user’s budget (404)', async () => {
      fxUp();
      await summary('USD', otherCookie).expect(404);
    });
  });

  describe('clone (ITN-21)', () => {
    const makePublic = () =>
      http().patch(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).send({ visibility: 'public' }).expect(200);

    it('creates an independent private copy for the cloner that credits the original author', async () => {
      await makePublic();
      const res = await http().post(`/api/itineraries/${itineraryId}/clone`).set('Cookie', otherCookie).expect(201);
      const copy = res.body;
      expect(copy._id).not.toBe(itineraryId);
      expect(copy.visibility).toBe('private');
      expect(copy.clonedFrom).toMatchObject({ itinerary: itineraryId, authorName: 'Owner Traveler' });
      expect(copy.days.map((d: any) => d.cityId)).toEqual(['paris', 'cairo']);
      expect(copy.days[0].budgetEntries[0]).toMatchObject({ amount: 90, currency: 'EUR' });

      const original = await http().get(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).expect(200);
      // New ids everywhere: editing one can never touch the other
      expect(copy.days[0]._id).not.toBe(original.body.days[0]._id);
      expect(copy.days[0].budgetEntries[0]._id).not.toBe(original.body.days[0].budgetEntries[0]._id);

      // The copy belongs to the cloner: the cloner can edit it, the original owner can't see it
      await http().patch(`/api/itineraries/${copy._id}`).set('Cookie', otherCookie).send({ title: 'My version' }).expect(200);
      await http().get(`/api/itineraries/${copy._id}`).set('Cookie', ownerCookie).expect(404);
      const unchanged = await http().get(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).expect(200);
      expect(unchanged.body.title).toBe('Paris and Cairo');

      // Deleting the original leaves the copy and its attribution intact
      await http().delete(`/api/itineraries/${itineraryId}`).set('Cookie', ownerCookie).send({ confirmed: true }).expect(200);
      const survivor = await http().get(`/api/itineraries/${copy._id}`).set('Cookie', otherCookie).expect(200);
      expect(survivor.body.days).toHaveLength(2);
      expect(survivor.body.clonedFrom.authorName).toBe('Owner Traveler');
    });

    it('refuses to clone a private itinerary (404, so its existence is not revealed)', async () => {
      await http().post(`/api/itineraries/${itineraryId}/clone`).set('Cookie', otherCookie).expect(404);
    });

    it('requires a logged-in user (401)', async () => {
      await makePublic();
      await http().post(`/api/itineraries/${itineraryId}/clone`).expect(401);
    });

    it('lists the public original in search with its author, and never the private clone', async () => {
      await makePublic();
      await http().post(`/api/itineraries/${itineraryId}/clone`).set('Cookie', otherCookie).expect(201);
      const res = await http().get('/api/itineraries/public/search').query({ city: 'cairo' }).expect(200);
      expect(res.body.total).toBe(1);
      expect(res.body.items[0]).toMatchObject({ _id: itineraryId, author: { name: 'Owner Traveler' } });
    });
  });
});
