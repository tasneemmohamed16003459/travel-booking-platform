import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AirlinesService } from './airlines.service';
import { AssignAirlineModeratorDto } from './dto/assign-moderator.dto';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { BaggagePolicyDto, CancellationPolicyDto } from './dto/policies.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';

@ApiTags('Airlines')
@UseFilters(MongooseExceptionFilter)
@Controller('api/airlines')
export class AirlinesController {
  constructor(private readonly airlinesService: AirlinesService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an airline profile, admin only (FLT-01)' })
  create(@Body() dto: CreateAirlineDto) {
    return this.airlinesService.create(dto);
  }

  // Must stay above @Get(':id'), otherwise "mine" is read as an id.
  @Get('mine')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiOperation({ summary: "The logged-in moderator's own airline (FLT-01)" })
  findMine(@Req() req: any) {
    return this.airlinesService.findMine(req.user.userId);
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Airline details (FLT-01)' })
  findOne(@Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    return this.airlinesService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: "Edit the moderator's own airline profile (FLT-01)" })
  update(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: UpdateAirlineDto,
    @Req() req: any,
  ) {
    return this.airlinesService.update(id, dto, req.user.userId);
  }

  @Patch(':id/moderator')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Assign a moderator to an airline, admin only (FLT-01)' })
  assignModerator(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: AssignAirlineModeratorDto,
  ) {
    return this.airlinesService.assignModerator(id, dto);
  }

  @Put(':id/baggage-policy')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({
    summary:
      'Replaces the entire baggage policy, all fields required: carry-on, checked and extra baggage rules (FLT-04, FLT-08)',
  })
  updateBaggagePolicy(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: BaggagePolicyDto,
    @Req() req: any,
  ) {
    return this.airlinesService.updateBaggagePolicy(id, dto, req.user.userId);
  }

  @Put(':id/cancellation-policy')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.AIRLINE_MODERATOR)
  @ApiParam({ name: 'id', type: String })
  @ApiOperation({ summary: 'Set cancellation tiers in days before departure (FLT-09)' })
  updateCancellationPolicy(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() dto: CancellationPolicyDto,
    @Req() req: any,
  ) {
    return this.airlinesService.updateCancellationPolicy(id, dto, req.user.userId);
  }
}