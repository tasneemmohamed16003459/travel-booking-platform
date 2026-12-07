import { Controller, Get, Query, UseFilters, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiForbiddenResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';

// BON-01: same protection as the rest of /api/admin: logged in (401) AND role Admin (403)
@ApiTags('Admin')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Logged in but not an admin' })
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
@UseFilters(MongooseExceptionFilter)
@Controller('api/admin')
export class AdminAnalyticsController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  @Get('analytics')
  @ApiOperation({
    summary: 'Bookings and revenue per airline and hotel over a period (BON-01)',
    description:
      'bookings counts Confirmed and Completed bookings. revenue is their price minus refunds, plus the money kept from cancelled bookings. The period applies to the date each booking was confirmed.',
  })
  getAnalytics(@Query() query: AnalyticsQueryDto) {
    return this.analytics.summarize(query);
  }
}
