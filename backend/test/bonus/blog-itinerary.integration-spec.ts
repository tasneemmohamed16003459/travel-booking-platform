import request from 'supertest';
import { Itinerary } from '../../src/modules/itineraries/schemas/itinerary.schema';
import { startTestApp, TestApp } from './test-app';

describe('Attach an itinerary to a blog post (BLG-13)', () => {
  let t: TestApp;
  let author: { id: string; cookie: string };
  let other: { id: string; cookie: string };
  let postId: string;
  let publicId: string;
  let privateId: string;
  let othersId: string;

  const http = () => request(t.app.getHttpServer());
  const attach = (body: object, cookie = author.cookie) =>
    http().patch(`/api/posts/${postId}/itinerary`).set('Cookie', cookie).send(body);
  const shownItinerary = async () => (await http().get(`/api/posts/${postId}`).expect(200)).body.itinerary;
  const itineraries = () => t.db.model<Itinerary>(Itinerary.name);

  beforeAll(async () => {
    t = await startTestApp();
    author = await t.login('TEST Author');
    other = await t.login('TEST Other');
  });
  afterAll(() => t?.stop());

  beforeEach(async () => {
    const base = { countries: ['EG'], startDate: new Date('2027-01-10') };
    const created = await itineraries().create([
      { ...base, owner: author.id, title: 'TEST public', visibility: 'public' },
      { ...base, owner: author.id, title: 'TEST private', visibility: 'private' },
      { ...base, owner: other.id, title: 'TEST not mine', visibility: 'public' },
    ] as any[]);
    [publicId, privateId, othersId] = created.map((item) => item._id.toString());
    const post = await http()
      .post('/api/posts')
      .set('Cookie', author.cookie)
      .send({ title: 'TEST post', body: 'TEST body', status: 'Published' })
      .expect(201);
    postId = post.body._id;
  });

  it('shows the attached itinerary to guests, with only its public summary', async () => {
    await attach({ itineraryId: publicId }).expect(200);
    expect(await shownItinerary()).toEqual({
      _id: publicId,
      title: 'TEST public',
      countries: ['EG'],
      startDate: '2027-01-10T00:00:00.000Z',
    });
  });

  it('removes it with null, but rejects a missing or invalid id', async () => {
    await attach({ itineraryId: publicId }).expect(200);
    await attach({}).expect(400);
    await attach({ itineraryId: 'nope' }).expect(400);
    expect(await shownItinerary()).not.toBeNull();
    await attach({ itineraryId: null }).expect(200);
    expect(await shownItinerary()).toBeNull();
  });

  it('rejects private itineraries, other people\'s itineraries, other people\'s posts and guests', async () => {
    await attach({ itineraryId: privateId }).expect(403);
    await attach({ itineraryId: othersId }).expect(403);
    await attach({ itineraryId: othersId }, other.cookie).expect(403);
    await attach({ itineraryId: null }, other.cookie).expect(403);
    await http().patch(`/api/posts/${postId}/itinerary`).send({ itineraryId: publicId }).expect(401);
  });

  it.each([
    ['made private', { visibility: 'private' }],
    ['hidden by an admin', { isHidden: true }],
  ])('stops showing an itinerary that was %s', async (_label, change) => {
    await attach({ itineraryId: publicId }).expect(200);
    await itineraries().updateOne({ _id: publicId }, { $set: change as any });
    expect(await shownItinerary()).toBeNull();
  });
});
