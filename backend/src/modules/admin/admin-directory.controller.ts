import { Controller, Get, Param, Query, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Types } from 'mongoose';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AdminDirectoryService } from './admin-directory.service';
import { ProviderQueryDto } from './dto/provider-query.dto';

// Same protection as the rest of /api/admin: logged in (401) AND role Admin (403)
@ApiTags('Admin')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Logged in but not an admin' })
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
@UseFilters(MongooseExceptionFilter)
@Controller('api/admin')
export class AdminDirectoryController {
  constructor(private readonly directory: AdminDirectoryService) {}

  @Get('accounts/:id')
  @ApiOperation({ summary: 'One account with its status and, for moderators, their provider (ACC-14)' })
  @ApiParam({ name: 'id', type: String, description: 'The _id of the account' })
  @ApiNotFoundResponse({ description: 'Account not found' })
  getAccount(@Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    return this.directory.getAccount(id);
  }

  @Get('providers')
  @ApiOperation({ summary: 'Hotels or airlines, including deactivated ones, with their moderator (ACC-15)' })
  listProviders(@Query() query: ProviderQueryDto) {
    return this.directory.listProviders(query);
  }
}