import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { providedFields } from '../../common/utils/provided-fields.util';
import { Country, CountryDocument } from '../reference/schemas/country.schema';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User, UserDocument } from './schemas/user.schema';

// Fields never sent back to the client
const PRIVATE_FIELDS = '-password -failedLoginAttempts -lockUntil';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Country.name) private countryModel: Model<CountryDocument>,
  ) {}

  async findOneByEmail(email: string) {
    return this.userModel.findOne({ email }).exec();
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

    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: providedFields(dto) }, { new: true, runValidators: true })
      .select(PRIVATE_FIELDS)
      .lean()
      .exec();
    if (!user) throw new NotFoundException('User not found');

    return { message: 'Profile updated successfully', user };
  }
}