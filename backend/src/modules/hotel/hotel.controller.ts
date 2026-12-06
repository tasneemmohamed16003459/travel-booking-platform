import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AssignModeratorDto } from './dto/assign-moderator.dto';
import { CreateHotelDto } from './dto/create-hotel.dto';
import { HotelDetailsQueryDto } from './dto/hotel-details-query.dto';
import { SearchHotelsDto } from './dto/search-hotels.dto';
import { UpdateHotelDto } from './dto/update-hotel.dto';
import { UpdatePoliciesDto } from './dto/update-policies.dto';
import { HotelService } from './hotel.service';

@ApiTags('Hotels')
@UseFilters(MongooseExceptionFilter)
@Controller('api/hotels')
export class HotelController {
  constructor(private readonly hotelService: HotelService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a hotel profile, admin only (HTL-01)' })
  create(@Body() dto: CreateHotelDto) {
    return this.hotelService.create(dto);
  }

  // Declared before :id so that "search" is not read as a hotel id
  @Get('search')
  @ApiOperation({
    summary: 'Search hotels by city, dates and guests, then filter and sort (HTL-11, HTL-12, GEN-05)',
  })
  search(@Query() query: SearchHotelsDto) {
    return this.hotelService.search(query);
  }

  // Must stay above @Get(':id'), otherwise "mine" is read as a hotel id
  @Get('mine')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.HOTEL_MODERATOR)
  @ApiOperation({ summary: "The logged-in moderator's own hotel (HTL-01)" })
  findMine(@Req() req: any) {
    return this.hotelService.findMine(req.user.userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Hotel details, with reviews and, when dates are sent, available rooms (HTL-02, GEN-05)',
  })
  getDetails(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: HotelDetailsQueryDto) {
    return this.hotelService.getDetails(id, query);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.HOTEL_MODERATOR)
  @ApiOperation({ summary: "Edit the moderator's own hotel profile (HTL-01)" })
  update(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdateHotelDto, @Req() req: any) {
    return this.hotelService.update(id, dto, req.user.userId);
  }

  @Patch(':id/moderator')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a moderator to a hotel, admin only (HTL-01)' })
  assignModerator(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: AssignModeratorDto) {
    return this.hotelService.assignModerator(id, dto);
  }

  @Put(':id/policies')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.HOTEL_MODERATOR)
  @ApiOperation({ summary: 'Set check-in/check-out times and cancellation tiers (HTL-09, HTL-10)' })
  updatePolicies(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: UpdatePoliciesDto, @Req() req: any) {
    return this.hotelService.updatePolicies(id, dto, req.user.userId);
  }
}
