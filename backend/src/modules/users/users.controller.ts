import { Body, Controller, Patch, Req, UseFilters, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBadRequestResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@UseGuards(AuthGuard('jwt'))
@UseFilters(MongooseExceptionFilter)
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // The user can only ever edit their own profile: the id comes from the login cookie, not the URL
  @Patch('me')
  @ApiOperation({ summary: 'Edit my name, phone and preferred currency (ACC-09)' })
  @ApiBadRequestResponse({ description: 'A field failed validation; nothing was saved' })
  updateMe(@Req() req: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }
}