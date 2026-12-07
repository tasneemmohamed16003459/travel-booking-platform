import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { HotelBookingStatus } from '../hotel/schemas/hotel-booking.schema';
import { HotelReviewsService } from './hotel-reviews.service';

const lean = (value: unknown) => ({ lean: () => ({ exec: () => Promise.resolve(value) }) });

describe('HotelReviewsService (HTL-23)', () => {
  const userId = new Types.ObjectId().toString();
  const bookingId = new Types.ObjectId();
  const hotelId = new Types.ObjectId();

  function setup(booking: Record<string, unknown> | null, existingReview: unknown = null) {
    const reviewModel = {
      exists: jest.fn().mockResolvedValue(existingReview),
      create: jest.fn().mockImplementation((doc) => Promise.resolve({ toObject: () => doc })),
      findById: jest.fn(),
    };
    const bookingModel = { findById: jest.fn().mockReturnValue(lean(booking)) };
    const bookingsService = { completeFinishedStays: jest.fn().mockResolvedValue(0) };
    const service = new HotelReviewsService(
      reviewModel as never,
      bookingModel as never,
      bookingsService as never,
      {} as never, // HotelService: only used by replies (test/bonus)
    );
    return { service, reviewModel, bookingsService };
  }

  const completed = () => ({
    _id: bookingId,
    hotelId,
    userId: new Types.ObjectId(userId),
    status: HotelBookingStatus.COMPLETED,
  });

  it('creates a review for my Completed booking after completing finished stays', async () => {
    const { service, reviewModel, bookingsService } = setup(completed());
    const review = await service.create(bookingId, userId, { rating: 4, comment: 'Nice' });

    expect(bookingsService.completeFinishedStays).toHaveBeenCalled();
    expect(reviewModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ hotelId, bookingId, rating: 4, comment: 'Nice' }),
    );
    expect(review).toMatchObject({ rating: 4 });
  });

  it.each([
    HotelBookingStatus.PENDING_PAYMENT,
    HotelBookingStatus.CONFIRMED,
    HotelBookingStatus.CANCELLED,
    HotelBookingStatus.EXPIRED,
  ])('refuses a %s booking', async (status) => {
    const { service, reviewModel } = setup({ ...completed(), status });
    await expect(service.create(bookingId, userId, { rating: 5 })).rejects.toBeInstanceOf(ConflictException);
    expect(reviewModel.create).not.toHaveBeenCalled();
  });

  it("returns 404 for someone else's booking", async () => {
    const { service } = setup({ ...completed(), userId: new Types.ObjectId() });
    await expect(service.create(bookingId, userId, { rating: 5 })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows only one review per booking', async () => {
    const { service, reviewModel } = setup(completed(), { _id: new Types.ObjectId() });
    await expect(service.create(bookingId, userId, { rating: 5 })).rejects.toBeInstanceOf(ConflictException);
    expect(reviewModel.create).not.toHaveBeenCalled();
  });

  it('edits only my own review and requires at least one field', async () => {
    const mine = { userId: new Types.ObjectId(userId), rating: 3, comment: 'Ok', save: jest.fn(), toObject() { return this; } };
    const { service, reviewModel } = setup(null);
    reviewModel.findById.mockResolvedValue(mine);

    await expect(service.update(new Types.ObjectId(), userId, {})).rejects.toBeInstanceOf(BadRequestException);
    await service.update(new Types.ObjectId(), userId, { rating: 5, comment: '' });
    expect(mine).toMatchObject({ rating: 5, comment: undefined });
    expect(mine.save).toHaveBeenCalled();

    reviewModel.findById.mockResolvedValue({ ...mine, userId: new Types.ObjectId() });
    await expect(service.update(new Types.ObjectId(), userId, { rating: 1 })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(new Types.ObjectId(), userId)).rejects.toBeInstanceOf(NotFoundException);
  });
});
