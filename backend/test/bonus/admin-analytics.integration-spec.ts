import { Types } from 'mongoose';
import request from 'supertest';
import { Airline } from '../../src/modules/airlines/schemas/airline.schema';
import { FlightBooking } from '../../src/modules/flights/schemas/flight-booking.schema';
import { HotelBooking } from '../../src/modules/hotel/schemas/hotel-booking.schema';
import { Hotel } from '../../src/modules/hotel/schemas/hotel.schema';
import { Refund } from '../../src/modules/payments/schemas/refund.schema';
import { UserRole } from '../../src/modules/users/schemas/user.schema';
import { startTestApp, TestApp } from './test-app';

describe('Admin analytics (BON-01)', () => {
  let t: TestApp;
  let admin: { id: string; cookie: string };
  let user: { id: string; cookie: string };
  let hotelId: Types.ObjectId;
  let airlineA: Types.ObjectId;
  let airlineB: Types.ObjectId;

  const http = () => request(t.app.getHttpServer());
  const analytics = async (query: object = {}) =>
    (await http().get('/api/admin/analytics').query(query).set('Cookie', admin.cookie).expect(200)).body;
  const collection = (name: string) => t.db.model(name).collection;

  // Only the fields the analytics read, written directly to the in-memory database
  const addHotelBooking = async (status: string, totalPrice: number, extra: object = {}) =>
    (
      await collection(HotelBooking.name).insertOne({
        reference: new Types.ObjectId().toString(),
        hotelId,
        status,
        totalPrice,
        currency: 'USD',
        confirmedAt: new Date('2026-11-15T12:00:00Z'),
        ...extra,
      })
    ).insertedId;
  const addFlightBooking = async (status: string, segments: [Types.ObjectId, number][], extra: object = {}) =>
    (
      await collection(FlightBooking.name).insertOne({
        bookingReference: new Types.ObjectId().toString(),
        status,
        segments: segments.map(([airline, totalPrice]) => ({ airline, airlineName: 'Old name', totalPrice })),
        currency: 'USD',
        confirmedAt: new Date('2026-11-15T12:00:00Z'),
        ...extra,
      })
    ).insertedId;
  const addRefund = (bookingType: string, bookingId: unknown, amountMinor: number, status = 'Refunded') =>
    collection(Refund.name).insertOne({ bookingType, bookingId, amountMinor, status } as any);

  beforeAll(async () => {
    t = await startTestApp();
    admin = await t.login('TEST Admin', UserRole.ADMIN);
    user = await t.login('TEST User');
    hotelId = (
      await t.db.model<Hotel>(Hotel.name).create({
        name: 'TEST Hotel',
        address: 'TEST street',
        cityId: 'cairo',
        countryCode: 'EG',
        description: 'TEST',
        starClass: 4,
      } as any)
    )._id as Types.ObjectId;
    const airlines = await t.db.model<Airline>(Airline.name).create([
      { name: 'TEST Air A', iataCode: 'TA', contactEmail: 'a@example.test' },
      { name: 'TEST Air B', iataCode: 'TB', contactEmail: 'b@example.test' },
    ] as any[]);
    [airlineA, airlineB] = airlines.map((a) => a._id);
  });
  afterAll(() => t?.stop());
  beforeEach(() =>
    Promise.all([HotelBooking.name, FlightBooking.name, Refund.name].map((name) => collection(name).deleteMany({}))),
  );

  it('is admin only and validates the dates', async () => {
    await http().get('/api/admin/analytics').expect(401);
    await http().get('/api/admin/analytics').set('Cookie', user.cookie).expect(403);
    const get = (query: object) => http().get('/api/admin/analytics').query(query).set('Cookie', admin.cookie);
    await get({ from: 'yesterday' }).expect(400);
    await get({ from: '2026-12-02', to: '2026-12-01' }).expect(400);
  });

  it('returns zeros when there are no bookings', async () => {
    const zeros = { bookings: 0, cancelledBookings: 0, revenue: 0, keptFromCancellations: 0, refunded: 0 };
    expect(await analytics()).toEqual({ currency: 'USD', from: null, to: null, totals: zeros, providers: [] });
  });

  it('counts Confirmed and Completed, and only the money kept from cancelled bookings', async () => {
    await addHotelBooking('Confirmed', 100.1);
    await addHotelBooking('Completed', 200.2);
    await addHotelBooking('Pending Payment', 999);
    await addHotelBooking('Expired', 999);
    const half = await addHotelBooking('Cancelled', 80, { refundPercentage: 50 });
    await addRefund('hotel', half, 4000);
    const { totals, providers } = await analytics();
    expect(totals).toEqual({
      bookings: 2,
      cancelledBookings: 1,
      revenue: 340.3,
      keptFromCancellations: 40,
      refunded: 40,
    });
    expect(providers).toEqual([{ type: 'hotel', id: hotelId.toString(), name: 'TEST Hotel', ...totals }]);
  });

  it('does not count refunds that are failed or not recorded yet as revenue', async () => {
    const failed = await addHotelBooking('Cancelled', 100, { refundPercentage: 100 });
    await addRefund('hotel', failed, 10000, 'Failed');
    await addHotelBooking('Cancelled', 100, { refundPercentage: 25 });
    await addHotelBooking('Cancelled', 100);
    expect((await analytics()).totals).toMatchObject({ revenue: 75, refunded: 225, bookings: 0 });
  });

  it('splits a two-airline round trip by segment, and the totals count it once', async () => {
    await addFlightBooking('Confirmed', [[airlineA, 100], [airlineB, 50]]);
    await addFlightBooking('Confirmed', [[airlineA, 10], [airlineA, 20]]);
    const { totals, providers } = await analytics();
    expect(totals).toMatchObject({ bookings: 2, revenue: 180 });
    expect(providers).toMatchObject([
      { name: 'TEST Air A', bookings: 2, revenue: 130 },
      { name: 'TEST Air B', bookings: 1, revenue: 50 },
    ]);
  });

  it('splits a refund between two airlines without losing a cent', async () => {
    const id = await addFlightBooking('Cancelled', [[airlineA, 33.33], [airlineB, 66.68]], { refundPercentage: 50 });
    await addRefund('flight', id, 5000);
    const { totals, providers } = await analytics();
    const sum = (field: string) => providers.reduce((all: number, p: any) => all + Math.round(p[field] * 100), 0);
    expect(totals).toMatchObject({ revenue: 50.01, refunded: 50 });
    expect([sum('revenue'), sum('refunded')]).toEqual([5001, 5000]);
  });

  it('uses the confirmation date and includes both end days', async () => {
    await addHotelBooking('Confirmed', 1, { confirmedAt: new Date('2026-10-31T23:59:59Z') });
    await addHotelBooking('Confirmed', 10, { confirmedAt: new Date('2026-11-01T00:00:00Z') });
    await addHotelBooking('Confirmed', 100, { confirmedAt: new Date('2026-11-30T23:59:59Z') });
    await addHotelBooking('Confirmed', 1000, { confirmedAt: new Date('2026-12-01T00:00:00Z') });
    expect((await analytics({ from: '2026-11-01', to: '2026-11-30' })).totals.revenue).toBe(110);
    expect((await analytics({ from: '2026-11-30' })).totals.revenue).toBe(1100);
    expect((await analytics()).totals.revenue).toBe(1111);
  });
});
