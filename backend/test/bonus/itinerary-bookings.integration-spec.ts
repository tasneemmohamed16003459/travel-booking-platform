import { Types } from 'mongoose';
import request from 'supertest';
import { inflateSync } from 'zlib';
import { startTestApp, TestApp } from './test-app';

// PDFKit writes text as glyph ids, so a test cannot search the raw file for words.
// This maps the glyphs back to letters with the font's ToUnicode table.
function pdfText(file: Buffer): string {
  const streams: string[] = [];
  for (let at = 0; (at = file.indexOf('stream\n', at)) !== -1; ) {
    const start = at + 'stream\n'.length;
    const end = file.indexOf('endstream', start);
    try {
      streams.push(inflateSync(file.subarray(start, end)).toString('latin1'));
    } catch {
      // not a compressed stream
    }
    at = end + 'endstream'.length;
  }
  const letters = new Map<string, string>();
  for (const cmap of streams.filter((text) => text.includes('beginbfrange'))) {
    for (const [, first, list] of cmap.matchAll(/<(\w+)> <\w+> \[([^\]]*)\]/g)) {
      [...list.matchAll(/<([\w ]+)>/g)].forEach(([, hex], index) =>
        letters.set(
          (parseInt(first, 16) + index).toString(16).padStart(4, '0'),
          String.fromCharCode(...hex.replaceAll(' ', '').match(/.{4}/g)!.map((code) => parseInt(code, 16))),
        ),
      );
    }
  }
  return streams
    .filter((text) => /T[Jj]/.test(text))
    .flatMap((text) => text.split('\n'))
    .filter((row) => row.endsWith('TJ'))
    .map((row) => [...row.matchAll(/<(\w+)>/g)].flatMap(([, hex]) => hex.match(/.{4}/g)!))
    .map((glyphs) => glyphs.map((glyph) => letters.get(glyph) ?? '?').join(''))
    .join('\n');
}

describe('Itinerary bookings and PDF (ITN-27, ITN-28)', () => {
  let t: TestApp;
  let owner: { id: string; cookie: string };
  let other: { id: string; cookie: string };
  let id: string;
  let days: string[];
  let hotelBooking: string;
  let flightBooking: string;

  const http = () => request(t.app.getHttpServer());
  const url = (path = '') => `/api/itineraries/${id}${path}`;
  const get = async (path: string, cookie = owner.cookie) =>
    (await http().get(url(path)).set('Cookie', cookie).expect(200)).body;
  const attach = (body: object, cookie = owner.cookie) =>
    http().post(url('/bookings')).set('Cookie', cookie).send(body);
  const attachBoth = async () => {
    await attach({ dayId: days[0], bookingType: 'flight', bookingId: flightBooking }).expect(201);
    await attach({ dayId: days[1], bookingType: 'hotel', bookingId: hotelBooking }).expect(201);
  };
  const pdf = (cookie?: string) => {
    const req = http().get(url('/pdf'));
    if (cookie) req.set('Cookie', cookie);
    return req.buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });
  };
  const setStatus = (status: string) =>
    t.db.model('HotelBooking').collection.updateOne({ _id: new Types.ObjectId(hotelBooking) }, { $set: { status } });

  // Only the fields this feature reads
  const addHotelBooking = async (userId: string, status = 'Confirmed') => {
    const hotel = await t.db.model('Hotel').collection.insertOne({ name: 'TEST Nile Hotel' });
    const { insertedId } = await t.db.model('HotelBooking').collection.insertOne({
      reference: `TEST-${new Types.ObjectId()}`,
      userId: new Types.ObjectId(userId),
      hotelId: hotel.insertedId,
      status,
      checkIn: new Date('2027-01-11'),
      checkOut: new Date('2027-01-13'),
      nights: 2,
      guests: 1,
      totalPrice: 200,
      currency: 'USD',
    });
    return String(insertedId);
  };

  beforeAll(async () => {
    t = await startTestApp();
    owner = await t.login('TEST Owner');
    other = await t.login('TEST Other');
    await t.db.model('Country').create({ code: 'EG', name: 'Egypt', currency: 'EGP' });
    await t.db.model('Country').create({ code: 'US', name: 'United States', currency: 'USD' });
    await t.db.model('City').create({ city_id: 'cairo', name: 'Cairo', country_code: 'EG' });
  });
  afterAll(() => t?.stop());

  beforeEach(async () => {
    await t.db.model('HotelBooking').collection.deleteMany({});
    await t.db.model('FlightBooking').collection.deleteMany({});
    const itinerary: any = await t.db.model('Itinerary').create({
      owner: new Types.ObjectId(owner.id),
      title: 'TEST Nile trip',
      countries: ['EG'],
      startDate: new Date('2027-01-10'),
      visibility: 'public',
      days: [
        { cityId: 'cairo', notes: 'TEST مرحبا بالعالم notes', activities: [{ name: 'TEST Pyramids', description: 'TEST walk', cost: 30, currency: 'USD' }] },
        { cityId: 'cairo' },
      ],
    });
    id = String(itinerary._id);
    days = itinerary.days.map((day: any) => String(day._id));
    hotelBooking = await addHotelBooking(owner.id);
    const airport = (iataCode: string, timezone: string) => ({ iataCode, name: iataCode, timezone });
    const flight = await t.db.model('FlightBooking').collection.insertOne({
      bookingReference: `TESTF-${new Types.ObjectId()}`,
      user: new Types.ObjectId(owner.id),
      status: 'Confirmed',
      totalPrice: 300,
      currency: 'USD',
      segments: [
        {
          airlineName: 'TEST Air',
          flightNumber: 'TA1',
          origin: airport('FRA', 'Europe/Berlin'),
          destination: airport('CAI', 'Africa/Cairo'),
          // Already 10 January in Frankfurt
          departureTime: new Date('2027-01-09T23:30:00Z'),
          arrivalTime: new Date('2027-01-10T03:30:00Z'),
        },
      ],
    });
    flightBooking = String(flight.insertedId);
  });

  it('offers only my Confirmed bookings and moves them to "linked" once attached', async () => {
    await addHotelBooking(owner.id, 'Pending Payment');
    await addHotelBooking(other.id);
    const before = await get('/bookings');
    expect(before.linked).toEqual([]);
    expect(before.available.map((b: any) => [b.title, b.startDate])).toEqual([
      ['Flight FRA to CAI', '2027-01-10'],
      ['TEST Nile Hotel', '2027-01-11'],
    ]);
    await attachBoth();
    const after = await get('/bookings');
    expect(after.available).toEqual([]);
    expect(after.linked.map((b: any) => b.dayId)).toEqual(days);
  });

  it('rejects guests, other users, other people\'s bookings, unconfirmed bookings, duplicates and bad input', async () => {
    const body = { dayId: days[0], bookingType: 'hotel', bookingId: hotelBooking };
    await http().post(url('/bookings')).send(body).expect(401);
    await http().get(url('/bookings')).set('Cookie', other.cookie).expect(404);
    await attach(body, other.cookie).expect(404);
    await attach({ ...body, bookingId: await addHotelBooking(other.id) }).expect(404);
    await attach({ ...body, bookingType: 'flight' }).expect(404);
    for (const status of ['Pending Payment', 'Cancelled', 'Completed', 'Expired']) {
      await attach({ ...body, bookingId: await addHotelBooking(owner.id, status) }).expect(409);
    }
    await attach({ ...body, dayId: new Types.ObjectId() }).expect(400);
    await attach({ ...body, bookingType: 'train' }).expect(400);
    await attach({ ...body, bookingId: 'nope' }).expect(400);
    await attach(body).expect(201);
    await attach({ ...body, dayId: days[1] }).expect(409);
  });

  it('attaches a booking once when two requests arrive together', async () => {
    const body = { dayId: days[0], bookingType: 'hotel', bookingId: hotelBooking };
    const results = await Promise.all([attach(body), attach(body)]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    expect((await get('')).bookings).toHaveLength(1);
  });

  it('feeds the budget with the live price, until the booking is cancelled', async () => {
    await attachBoth();
    const summary = await get('/budget-summary');
    expect(summary.total).toBe(530);
    expect(summary.byCategory).toMatchObject({ intercity_transport: 300, accommodation: 200, activities: 30 });
    expect(summary.byDay.map((day: any) => day.total)).toEqual([330, 200]);
    await setStatus('Completed');
    expect((await get('/budget-summary')).total).toBe(530);
    await setStatus('Cancelled');
    expect((await get('/budget-summary')).total).toBe(330);
    expect((await get('/bookings')).linked[1]).toMatchObject({ status: 'Cancelled', inBudget: false });
  });

  it('never shows bookings or their costs to others, and never clones them', async () => {
    await attachBoth();
    const shown = (await http().get(`/api/itineraries/public/${id}`).expect(200)).body;
    expect(shown).not.toHaveProperty('bookings');
    expect(shown.budgetSummary.total).toBe(30);
    expect(JSON.stringify(shown)).not.toContain(hotelBooking);
    const clone = await http().post(url('/clone')).set('Cookie', other.cookie).expect(201);
    expect(clone.body.bookings).toEqual([]);
  });

  it('removes a link only with confirmation, and with its day, but keeps the booking', async () => {
    await attachBoth();
    const [flight] = (await get('')).bookings;
    const remove = (cookie: string, body: object) =>
      http().delete(url(`/bookings/${flight._id}`)).set('Cookie', cookie).send(body);
    await remove(owner.cookie, {}).expect(400);
    await remove(other.cookie, { confirmed: true }).expect(404);
    expect((await remove(owner.cookie, { confirmed: true }).expect(200)).body.bookings).toHaveLength(1);
    await remove(owner.cookie, { confirmed: true }).expect(404);
    const left = await http().delete(url(`/days/${days[1]}`)).set('Cookie', owner.cookie).send({ confirmed: true }).expect(200);
    expect(left.body.bookings).toEqual([]);
    expect((await get('/bookings')).available).toHaveLength(2);
  });

  it('gives the owner a PDF with bookings, and everyone else one without them', async () => {
    await attachBoth();
    const mine = await pdf(owner.cookie).expect(200).expect('Content-Type', /application\/pdf/);
    expect(mine.headers['cache-control']).toBe('private, no-store');
    const text = pdfText(mine.body);
    for (const part of ['TEST Nile trip', 'Day 2: Cairo', 'TEST Pyramids', 'TEST Nile Hotel', 'Flight FRA to CAI', 'Total: 530.00 USD']) {
      expect(text).toContain(part);
    }
    for (const cookie of [undefined, other.cookie, 'access_token=expired']) {
      const shared = pdfText((await pdf(cookie).expect(200)).body);
      expect(shared).toContain('TEST Pyramids');
      expect(shared).toContain('Total: 30.00 USD');
      expect(shared).not.toMatch(/Booking:|TEST Nile Hotel|TESTF-/);
    }
  });

  it.each([{ visibility: 'private' }, { isHidden: true }])('keeps the PDF to the owner when %j', async (change) => {
    await t.db.model('Itinerary').updateOne({ _id: id }, { $set: change });
    await pdf().expect(404);
    await pdf(other.cookie).expect(404);
    await pdf(owner.cookie).expect(200);
  });
});
