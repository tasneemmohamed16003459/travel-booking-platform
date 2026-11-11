import { BadRequestException, Controller, Get, Query, UseFilters, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiForbiddenResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { RolesGuard } from '../../common/guards/roles.guard';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { BookingDirectory } from '../booking-directory/booking-directory';
import { UserRole } from '../users/schemas/user.schema';
import { BookingQueryDto } from './dto/booking-query.dto';

// ACC-17: same protection as the rest of /api/admin: logged in (401) AND role Admin (403)
@ApiTags('Admin')
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Logged in but not an admin' })
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
@UseFilters(MongooseExceptionFilter)
@Controller('api/admin')
export class AdminBookingsController {
  constructor(private readonly bookingDirectory: BookingDirectory) {}

  // Read-only: the admin can look at every booking but changes nothing here
  @Get('bookings')
  @ApiOperation({ summary: 'Read-only list of all flight and hotel bookings, filter by type, status and dates (ACC-17)' })
  async listBookings(@Query() query: BookingQueryDto) {
    const from = query.from ? new Date(query.from) : undefined;
    let to: Date | undefined;
    if (query.to) {
      // Include the whole "to" day
      to = new Date(query.to);
      to.setUTCHours(23, 59, 59, 999);
    }
    if (from && to && from > to) throw new BadRequestException('from must be before to');

    const { items, total } = await this.bookingDirectory.list(
      query.type,
      { status: query.status, from, to },
      skipFor(query),
      query.limit,
    );

    return {
      ...toPaginated(items, total, query),
      // Booking types that are connected so far (flights appear once their module registers)
      availableTypes: this.bookingDirectory.availableTypes(),
    };
  }
}