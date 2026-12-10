import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model } from 'mongoose';
import { providedFields } from '../../common/utils/provided-fields.util';
import { Post, PostDocument } from '../blog/schemas/post.schema';
import { BookingDirectory } from '../booking-directory/booking-directory';
import { ItineraryVisibility } from '../itineraries/itinerary.constants';
import { Itinerary, ItineraryDocument } from '../itineraries/schemas/itinerary.schema';
import { Country, CountryDocument } from '../reference/schemas/country.schema';
import { DeactivateAccountDto } from './dto/deactivate-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User, UserDocument, UserRole } from './schemas/user.schema';

// Fields never sent back to the client
const PRIVATE_FIELDS = '-password -failedLoginAttempts -lockUntil';

// ACC-12: what a deactivated user's comments and reviews show as the author
export const DELETED_USER_NAME = 'Deleted user';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Country.name) private countryModel: Model<CountryDocument>,
    @InjectModel(Post.name) private postModel: Model<PostDocument>,
    @InjectModel(Itinerary.name) private itineraryModel: Model<ItineraryDocument>,
    private readonly bookingDirectory: BookingDirectory,
  ) {}

  async findOneByEmail(email: string) {
    return this.userModel.findOne({ email }).exec();
  }

  // ACC-09: the logged-in user's own profile, so the profile page can show the saved values
  async getProfile(userId: string) {
    const user = await this.userModel.findById(userId).select(PRIVATE_FIELDS).lean().exec();
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // ACC-09: edit name, phone and preferred currency; saved only if every field is valid
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (dto.preferredCurrency) {
      // GEN-12: currencies come from the seeded countries
      const known = await this.countryModel.exists({ currency: dto.preferredCurrency });
      if (!known) {
        throw new BadRequestException(`preferredCurrency ${dto.preferredCurrency} is not a supported currency`);
      }
    }

    // ACC-09: phone null means the user cleared it, so it is removed rather than left unchanged
    const update = dto.phone === null
      ? { $set: providedFields(dto), $unset: { phone: 1 as const } }
      : { $set: providedFields(dto) };
    const user = await this.userModel
      .findByIdAndUpdate(userId, update, { new: true, runValidators: true })
      .select(PRIVATE_FIELDS)
      .lean()
      .exec();
    if (!user) throw new NotFoundException('User not found');

    return { message: 'Profile updated successfully', user };
  }

  // ACC-12: a registered user deactivates their own account after confirming with their password.
  // Blocked while they have upcoming Confirmed bookings. Afterwards their posts and public
  // itineraries are hidden, and their comments and reviews show "Deleted user" as the author.
  async deactivate(userId: string, dto: DeactivateAccountDto) {
    const user = await this.userModel.findById(userId);
    if (!user || !user.password) throw new NotFoundException('User not found');
    if (user.role !== UserRole.USER) {
      throw new ForbiddenException('Only registered users can deactivate their own account');
    }
    if (!(await bcrypt.compare(dto.password, user.password))) {
      throw new BadRequestException('Incorrect password');
    }

    const upcoming = await this.bookingDirectory.countUpcomingConfirmed(user._id);
    if (upcoming > 0) {
      throw new ConflictException(
        `You have ${upcoming} upcoming confirmed booking(s). Cancel them, or wait until they are completed, before deactivating your account.`,
      );
    }

    // Soft delete: the record stays so existing bookings, payments and audit logs keep their owner.
    // The name is replaced, so every comment and review that shows the author's name
    // (through populate) shows "Deleted user" without changing the blog or review code.
    user.isDeactivated = true;
    user.deactivatedAt = new Date();
    user.name = DELETED_USER_NAME;
    await user.save();

    const [posts, itineraries] = await Promise.all([
      this.postModel.updateMany({ author: user._id }, { $set: { isHidden: true } }),
      this.itineraryModel.updateMany(
        { owner: user._id, visibility: ItineraryVisibility.PUBLIC },
        { $set: { isHidden: true } },
      ),
    ]);

    return {
      message: 'Your account has been deactivated',
      hiddenPosts: posts.modifiedCount,
      hiddenItineraries: itineraries.modifiedCount,
    };
  }
}