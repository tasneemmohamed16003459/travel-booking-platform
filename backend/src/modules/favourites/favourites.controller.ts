import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Post, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiForbiddenResponse, ApiOperation, ApiParam, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { CreateFavouriteDto } from './dto/create-favourite.dto';
import { FavouritesQueryDto } from './dto/favourites-query.dto';
import { FavouritesService } from './favourites.service';
import { FavouriteType } from './schemas/favourite.schema';

// BON-02: the user id always comes from the login cookie, so nobody can read or change
// someone else's favourites
@ApiTags('Favourites')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Only registered users have favourites' })
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.USER)
@UseFilters(MongooseExceptionFilter)
@Controller('api/users/me/favourites')
export class FavouritesController {
  constructor(private readonly favourites: FavouritesService) {}

  @Get()
  @ApiOperation({ summary: 'My saved hotels and public itineraries, newest first (BON-02, GEN-05)' })
  list(@Req() req: any, @Query() query: FavouritesQueryDto) {
    return this.favourites.list(req.user.userId, query);
  }

  @Get('ids')
  @ApiOperation({ summary: 'Ids of everything I saved, to fill in the heart buttons (BON-02)' })
  ids(@Req() req: any) {
    return this.favourites.ids(req.user.userId);
  }

  @Post()
  @ApiOperation({ summary: 'Save a hotel or public itinerary; saving it again changes nothing (BON-02)' })
  add(@Req() req: any, @Body() dto: CreateFavouriteDto) {
    return this.favourites.add(req.user.userId, dto);
  }

  // No confirmation needed: nothing is lost, and the same heart button saves it again
  @Delete(':type/:id')
  @ApiOperation({ summary: 'Remove a hotel or itinerary from my favourites (BON-02)' })
  @ApiParam({ name: 'type', enum: FavouriteType })
  remove(
    @Req() req: any,
    @Param('type', new ParseEnumPipe(FavouriteType)) type: FavouriteType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
  ) {
    return this.favourites.remove(req.user.userId, type, id);
  }
}
