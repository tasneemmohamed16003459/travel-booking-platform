import { Types } from 'mongoose';
import request from 'supertest';
import { Favourite } from '../../src/modules/favourites/schemas/favourite.schema';
import { Hotel } from '../../src/modules/hotel/schemas/hotel.schema';
import { Itinerary } from '../../src/modules/itineraries/schemas/itinerary.schema';
import { UserRole } from '../../src/modules/users/schemas/user.schema';
import { startTestApp, TestApp } from './test-app';

describe('Favourites (BON-02)', () => {
  const URL = '/api/users/me/favourites';
  let t: TestApp;
  let me: { id: string; cookie: string };
  let other: { id: string; cookie: string };
  let moderator: { id: string; cookie: string };
  let hotelId: string;
  let itineraryId: string;
  let privateId: string;

  const http = () => request(t.app.getHttpServer());
  const save = (type: string, id: string, cookie = me.cookie) =>
    http().post(URL).set('Cookie', cookie).send({ type, id });
  const unsave = (type: string, id: string, cookie = me.cookie) =>
    http().delete(`${URL}/${type}/${id}`).set('Cookie', cookie);
  const list = async (query: object = {}, cookie = me.cookie) =>
    (await http().get(URL).query(query).set('Cookie', cookie).expect(200)).body;
  const hotelData = (name: string) => ({
    name,
    address: 'TEST street',
    cityId: 'cairo',
    countryCode: 'EG',
    description: 'TEST hotel',
    starClass: 4,
  });

  beforeAll(async () => {
    t = await startTestApp();
    me = await t.login('TEST Me');
    other = await t.login('TEST Other');
    moderator = await t.login('TEST Moderator', UserRole.HOTEL_MODERATOR);
  });
  afterAll(() => t?.stop());

  beforeEach(async () => {
    await t.db.model(Favourite.name).deleteMany({});
    hotelId = (await t.db.model<Hotel>(Hotel.name).create(hotelData('TEST Hotel') as any))._id.toString();
    const base = { owner: new Types.ObjectId(other.id), countries: ['EG'], startDate: new Date('2027-01-10') };
    const created = await t.db.model<Itinerary>(Itinerary.name).create([
      { ...base, title: 'TEST public', visibility: 'public' },
      { ...base, title: 'TEST private', visibility: 'private' },
    ] as any[]);
    [itineraryId, privateId] = created.map((item) => item._id.toString());
  });

  it('saves hotels and public itineraries and lists them newest first, without private data', async () => {
    await save('hotel', hotelId).expect(201);
    await save('itinerary', itineraryId).expect(201);
    const { items, total } = await list();
    expect(total).toBe(2);
    expect(items.map((f: any) => f.type)).toEqual(['itinerary', 'hotel']);
    expect(items[0].item).toEqual({
      _id: itineraryId,
      title: 'TEST public',
      countries: ['EG'],
      startDate: '2027-01-10T00:00:00.000Z',
      dayCount: 0,
      author: { _id: other.id, name: 'TEST Other' },
    });
    expect((await list({ type: 'hotel' })).items).toHaveLength(1);
    const ids = await http().get(`${URL}/ids`).set('Cookie', me.cookie).expect(200);
    expect(ids.body).toEqual({ hotel: [hotelId], itinerary: [itineraryId] });
  });

  it('never stores duplicates, even with simultaneous requests', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => save('hotel', hotelId)));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(await t.db.model(Favourite.name).countDocuments()).toBe(1);
  });

  it("removes only my own favourite, and removing twice is harmless", async () => {
    await save('hotel', hotelId).expect(201);
    await save('hotel', hotelId, other.cookie).expect(201);
    await unsave('hotel', hotelId).expect(200);
    await unsave('hotel', hotelId).expect(200);
    expect((await list()).total).toBe(0);
    expect((await list({}, other.cookie)).total).toBe(1);
  });

  it('rejects guests, moderators, private or unknown items and invalid input', async () => {
    await http().get(URL).expect(401);
    await http().post(URL).send({ type: 'hotel', id: hotelId }).expect(401);
    await save('hotel', hotelId, moderator.cookie).expect(403);
    await save('itinerary', privateId).expect(404);
    await save('itinerary', hotelId).expect(404);
    await save('hotel', new Types.ObjectId().toString()).expect(404);
    await save('flight', hotelId).expect(400);
    await save('hotel', 'nope').expect(400);
    await unsave('flight', hotelId).expect(400);
  });

  it('hides items that become unavailable and brings them back later', async () => {
    await save('hotel', hotelId).expect(201);
    await save('itinerary', itineraryId).expect(201);
    const itineraries = t.db.model<Itinerary>(Itinerary.name);
    await itineraries.updateOne({ _id: itineraryId }, { $set: { visibility: 'private' } as any });
    await t.db.model(Hotel.name).updateOne({ _id: hotelId }, { $set: { isActive: false } });
    expect(await list()).toMatchObject({ items: [], total: 0 });
    await itineraries.updateOne({ _id: itineraryId }, { $set: { visibility: 'public' } as any });
    expect((await list()).total).toBe(1);
  });

  it('pages by 10 and counts only available items', async () => {
    const hotels = await t.db
      .model<Hotel>(Hotel.name)
      .create(Array.from({ length: 12 }, (_, i) => hotelData(`TEST ${i}`)) as any[]);
    for (const hotel of hotels) await save('hotel', hotel._id.toString()).expect(201);
    await t.db.model(Hotel.name).updateOne({ _id: hotels[11]._id }, { $set: { isActive: false } });
    const first = await list({ type: 'hotel' });
    expect(first).toMatchObject({ total: 11, totalPages: 2 });
    expect(first.items).toHaveLength(10);
    expect((await list({ type: 'hotel', page: 2 })).items).toHaveLength(1);
  });
});
