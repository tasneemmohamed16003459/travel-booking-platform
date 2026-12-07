import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  HotelBooking,
  HotelBookingDocument,
  HotelBookingStatus,
} from '../hotel/schemas/hotel-booking.schema';
import { HotelService } from '../hotel/hotel.service';
import { Review, ReviewDocument } from '../hotel/schemas/review.schema';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewReplyDto } from './dto/review-reply.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { HotelBookingsService } from './hotel-bookings.service';

// HTL-23: guests rate and review their own Completed hotel stays.
// The hotel's average rating is not stored: HotelService works it out from the reviews
// every time a hotel is shown or searched, so creating, editing or deleting a review
// updates it straight away.
@Injectable()
export class HotelReviewsService {
  constructor(
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
    @InjectModel(HotelBooking.name) private bookingModel: Model<HotelBookingDocument>,
    private readonly bookingsService: HotelBookingsService,
    private readonly hotelService: HotelService,
  ) {}

  // One review per Completed reservation, however many rooms it had
  async create(bookingId: Types.ObjectId, userId: string, dto: CreateReviewDto) {
    // A stay whose check-out date has just passed becomes Completed now, not at the next sweep
    await this.bookingsService.completeFinishedStays();

    const booking = await this.bookingModel.findById(bookingId).lean().exec();
    // 404 rather than 403, so users cannot find out which booking ids exist
    if (!booking || !booking.userId.equals(userId)) throw new NotFoundException('Booking not found');

    if (booking.status !== HotelBookingStatus.COMPLETED) {
      const hint =
        booking.status === HotelBookingStatus.CONFIRMED
          ? ' It becomes Completed once its check-out date has passed.'
          : '';
      throw new ConflictException(
        `Only Completed stays can be reviewed. This booking is ${booking.status}.${hint}`,
      );
    }

    const existing = await this.reviewModel.exists({ bookingId });
    if (existing) {
      throw new ConflictException(
        `This booking already has a review. Edit it with PATCH /api/reviews/${existing._id.toString()}`,
      );
    }

    // The unique index on bookingId still rejects a second review sent at the same moment;
    // MongooseExceptionFilter turns that into a 409
    const review = await this.reviewModel.create({
      hotelId: booking.hotelId,
      bookingId,
      userId: new Types.ObjectId(userId),
      rating: dto.rating,
      ...(dto.comment?.trim() ? { comment: dto.comment } : {}),
    });
    return review.toObject();
  }

  // Only the author can edit. A review hidden by an admin (GEN-10) stays hidden.
  async update(reviewId: Types.ObjectId, userId: string, dto: UpdateReviewDto) {
    if (dto.rating === undefined && dto.comment === undefined) {
      throw new BadRequestException('Send a new rating, a new comment or both');
    }

    const review = await this.getOwnReview(reviewId, userId);
    if (dto.rating !== undefined) review.rating = dto.rating;
    if (dto.comment !== undefined) review.comment = dto.comment.trim() ? dto.comment : undefined;
    await review.save();
    return review.toObject();
  }

  async remove(reviewId: Types.ObjectId, userId: string) {
    const review = await this.getOwnReview(reviewId, userId);
    await review.deleteOne();
    return { message: 'Review deleted', reviewId };
  }

  // HTL-26: one reply per review. "No reply yet" is part of the update itself, so two replies
  // sent at the same moment cannot both be saved.
  async createReply(reviewId: Types.ObjectId, userId: string, dto: ReviewReplyDto) {
    await this.assertCanReply(reviewId, userId);
    const review = await this.saveReply(
      { _id: reviewId, reply: { $exists: false } },
      { reply: { comment: dto.comment, createdAt: new Date() } },
    );
    if (!review) throw new ConflictException('This review already has a reply. Edit it instead.');
    return { reviewId, reply: review.reply };
  }

  // HTL-26: whoever moderates the hotel now can edit its reply
  async updateReply(reviewId: Types.ObjectId, userId: string, dto: ReviewReplyDto) {
    await this.assertCanReply(reviewId, userId);
    const review = await this.saveReply(
      { _id: reviewId, reply: { $exists: true } },
      { 'reply.comment': dto.comment, 'reply.editedAt': new Date() },
    );
    if (!review) throw new NotFoundException('This review has no reply to edit');
    return { reviewId, reply: review.reply };
  }

  private async assertCanReply(reviewId: Types.ObjectId, userId: string) {
    // GEN-10: a review hidden by an admin is visible only to its author and admins
    const review = await this.reviewModel
      .findOne({ _id: reviewId, isHidden: { $ne: true } })
      .lean()
      .exec();
    if (!review) throw new NotFoundException('Review not found');
    // 403 unless this moderator is assigned to the reviewed hotel
    await this.hotelService.getManagedHotel(review.hotelId, userId);
  }

  private saveReply(filter: Record<string, unknown>, changes: Record<string, unknown>) {
    return this.reviewModel
      .findOneAndUpdate(
        filter,
        { $set: changes },
        // timestamps off: a reply must not make the guest's review look edited
        { returnDocument: 'after', runValidators: true, timestamps: false },
      )
      .lean()
      .exec();
  }

  private async getOwnReview(reviewId: Types.ObjectId, userId: string) {
    const review = await this.reviewModel.findById(reviewId);
    if (!review || !review.userId.equals(userId)) throw new NotFoundException('Review not found');
    return review;
  }
}
