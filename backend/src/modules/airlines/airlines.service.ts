import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserRole } from '../users/schemas/user.schema';
import { AssignAirlineModeratorDto } from './dto/assign-moderator.dto';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { BaggagePolicyDto, CancellationPolicyDto } from './dto/policies.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';
import { Airline, AirlineDocument } from './schemas/airline.schema';

@Injectable()
export class AirlinesService {
  constructor(
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  // FLT-01: an admin creates the airline profile
  create(dto: CreateAirlineDto) {
    return this.airlineModel.create(dto);
  }

  // Public details, without the moderator's user id
  async findOne(id: Types.ObjectId) {
    const airline = await this.airlineModel.findById(id).select('-moderatorId').lean();
    if (!airline) throw new NotFoundException('Airline not found');
    return airline;
  }

  // The logged-in moderator's own airline. A moderator the admin has not
  // assigned to an airline yet gets a clear 404 instead of an empty page.
  async findMine(userId: string) {
    const airline = await this.airlineModel
      .findOne({ moderatorId: new Types.ObjectId(userId) })
      .lean();
    if (!airline) {
      throw new NotFoundException('You are not assigned to an airline yet');
    }
    return airline;
  }

  // The airline must exist and belong to the logged-in moderator
  async getOwnedAirline(id: Types.ObjectId, userId: string): Promise<AirlineDocument> {
    const airline = await this.airlineModel.findById(id);
    if (!airline) throw new NotFoundException('Airline not found');
    if (!airline.moderatorId || airline.moderatorId.toString() !== userId) {
      throw new ForbiddenException('You can only manage your own airline');
    }
    return airline;
  }

  // FLT-01: a moderator edits only their own airline. Fields that were not sent are left alone.
  async update(id: Types.ObjectId, dto: UpdateAirlineDto, userId: string) {
    const airline = await this.getOwnedAirline(id, userId);
    Object.assign(
      airline,
      Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined)),
    );
    return airline.save();
  }

  // FLT-01: an admin assigns the moderator. The unique index on moderatorId
  // rejects a moderator who already manages another airline.
  async assignModerator(id: Types.ObjectId, dto: AssignAirlineModeratorDto) {
    const airline = await this.airlineModel.findById(id);
    if (!airline) throw new NotFoundException('Airline not found');

    const user = await this.userModel.findById(dto.moderatorId).select('role').lean();
    if (!user) throw new NotFoundException('User not found');
    if (user.role !== UserRole.AIRLINE_MODERATOR) {
      throw new BadRequestException('That user is not an Airline Moderator');
    }

    airline.moderatorId = new Types.ObjectId(dto.moderatorId);
    return airline.save();
  }

  // FLT-04, FLT-08: replaces the whole baggage policy. Fees are in the single platform currency (PAY-04).
  async updateBaggagePolicy(id: Types.ObjectId, dto: BaggagePolicyDto, userId: string) {
    const airline = await this.getOwnedAirline(id, userId);
    airline.baggagePolicy = { ...dto };
    await airline.save();
    return airline.baggagePolicy;
  }

  // FLT-09: replaces the cancellation tiers, largest "days before departure" first
  async updateCancellationPolicy(id: Types.ObjectId, dto: CancellationPolicyDto, userId: string) {
    const airline = await this.getOwnedAirline(id, userId);

    const days = dto.tiers.map((tier) => tier.daysBeforeDeparture);
    if (new Set(days).size !== days.length) {
      throw new BadRequestException('Each cancellation tier must have a unique daysBeforeDeparture');
    }

    airline.cancellationPolicy = {
      nonRefundable: dto.nonRefundable,
      tiers: [...dto.tiers].sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture),
    };
    await airline.save();
    return airline.cancellationPolicy;
  }
}