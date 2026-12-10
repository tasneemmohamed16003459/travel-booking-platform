import { Body, Controller, Delete, Get, Patch, Req, Res, UseFilters, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { DeactivateAccountDto } from './dto/deactivate-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@UseGuards(AuthGuard('jwt'))
@UseFilters(MongooseExceptionFilter)
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // The id comes from the login cookie, not the URL, so users only ever see their own profile
  @Get('me')
  @ApiOperation({ summary: 'My profile: name, email, phone and preferred currency (ACC-09)' })
  getMe(@Req() req: any) {
    return this.usersService.getProfile(req.user.userId);
  }

  // The user can only ever edit their own profile: the id comes from the login cookie, not the URL
  @Patch('me')
  @ApiOperation({ summary: 'Edit my name, phone and preferred currency (ACC-09)' })
  @ApiBadRequestResponse({ description: 'A field failed validation; nothing was saved' })
  updateMe(@Req() req: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }

  @Delete('me')
  @ApiOperation({
  summary: 'Deactivate my account after confirming with my password (ACC-12)',
  description: 'Requires both your current password and confirmed: true in the request body.',
})
  @ApiBadRequestResponse({ description: 'Incorrect password' })
  @ApiForbiddenResponse({ description: 'Only registered users can deactivate their own account' })
  @ApiConflictResponse({ description: 'The user still has upcoming confirmed bookings' })
  async deactivateMe(
    @Req() req: any,
    @Body() dto: DeactivateAccountDto,
    @Res({ passthrough: true }) res: any,
  ) {
    const result = await this.usersService.deactivate(req.user.userId, dto);
    // The account can no longer be used, so the session ends too
    res.clearCookie('access_token');
    return result;
  }
}