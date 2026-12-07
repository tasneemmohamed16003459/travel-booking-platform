import { Types } from 'mongoose';
import request from 'supertest';
import { Hotel } from '../../src/modules/hotel/schemas/hotel.schema';
import { Review } from '../../src/modules/hotel/schemas/review.schema';
import { UserRole } from '../../src/modules/users/schemas/user.schema';
import { startTestApp, TestApp } from './test-app';

describe('Hotel moderator replies to reviews (HTL-26)', () => {
  let t: TestApp;
  let moderator: { id: string; cookie: string };
  let otherModerator: { id: string; cookie: string };
  let guest: { id: string; cookie: string };
  let hotelId: string;
  let reviewId: string;

  const http = () => request(t.app.getHttpServer());
  const reviews = () => t.db.model<Review>(Review.name);
  const post = (comment: unknown, cookie = moderator.cookie) =>
    http().post(`/api/reviews/${reviewId}/reply`).set('Cookie', cookie).send({ comment });
  const edit = (comment: unknown, cookie = moderator.cookie) =>
    http().patch(`/api/reviews/${reviewId}/reply`).set('Cookie', cookie).send({ comment });
  const publicReview = async () =>
    (await http().get(`/api/hotels/${hotelId}`).expect(200)).body.reviews.items.find((r: any) => r._id === reviewId);

  beforeAll(async () => {
    t = await startTestApp();
    moderator = await t.login('TEST Moderator', UserRole.HOTEL_MODERATOR);
    otherModerator = await t.login('TEST Other moderator', UserRole.HOTEL_MODERATOR);
    guest = await t.login('TEST Guest');
    const hotel = (name: string, moderatorId: string) => ({
      name,
      address: 'TEST street',
      cityId: 'cairo',
      countryCode: 'EG',
      description: 'TEST hotel',
      starClass: 4,
      moderatorId: new Types.ObjectId(moderatorId),
    });
    const [mine] = await t.db
      .model<Hotel>(Hotel.name)
      .create([hotel('TEST Nile', moderator.id), hotel('TEST Other', otherModerator.id)] as any[]);
    hotelId = mine._id.toString();
  });
  afterAll(() => t?.stop());

  beforeEach(async () => {
    const review = await reviews().create({
      hotelId: new Types.ObjectId(hotelId),
      bookingId: new Types.ObjectId(),
      userId: new Types.ObjectId(guest.id),
      rating: 4,
      comment: 'TEST review',
    });
    reviewId = review._id.toString();
  });

  it('shows the reply publicly, without changing the review itself', async () => {
    const before = await publicReview();
    await post('  Thank you!  ').expect(201);
    const after = await publicReview();
    expect(after.reply).toEqual({ comment: 'Thank you!', createdAt: expect.any(String) });
    expect({ ...after, reply: undefined }).toEqual({ ...before, reply: undefined });
  });

  it('allows one reply per review, even when two are sent at the same moment', async () => {
    const statuses = (await Promise.all([post('First'), post('Second')])).map((r) => r.status);
    expect(statuses.sort((a, b) => a - b)).toEqual([201, 409]);
    await post('Third').expect(409);
  });

  it('lets the moderator edit the reply, but only once there is one', async () => {
    await edit('Too early').expect(404);
    await post('Thnak you').expect(201);
    const { body } = await edit('Thank you').expect(200);
    expect(body.reply).toMatchObject({ comment: 'Thank you', editedAt: expect.any(String) });
  });

  it("rejects guests, travelers and another hotel's moderator", async () => {
    await http().post(`/api/reviews/${reviewId}/reply`).send({ comment: 'Hi' }).expect(401);
    await post('Hi', guest.cookie).expect(403);
    await post('Hi', otherModerator.cookie).expect(403);
    await post('Ours').expect(201);
    await edit('Hijacked', otherModerator.cookie).expect(403);
    expect((await publicReview()).reply.comment).toBe('Ours');
  });

  it('rejects empty, blank, too long and non-text replies', async () => {
    for (const bad of [undefined, '', '   ', 'x'.repeat(1001), 5]) await post(bad).expect(400);
    await post('x'.repeat(1000)).expect(201);
  });

  it('does not allow replies to a review hidden by an admin', async () => {
    await reviews().updateOne({ _id: reviewId }, { $set: { isHidden: true } });
    await post('Hi').expect(404);
  });

  it('keeps the reply when the guest edits the review', async () => {
    await post('Thanks').expect(201);
    await http().patch(`/api/reviews/${reviewId}`).set('Cookie', guest.cookie).send({ rating: 5 }).expect(200);
    expect(await publicReview()).toMatchObject({ rating: 5, reply: { comment: 'Thanks' } });
  });
});
