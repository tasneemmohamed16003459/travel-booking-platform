import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { BookingLifecycleStatus } from '../../booking-directory/booking-directory';
import { BookingType } from '../../payments/payments.constants';

// ACC-17: GET /api/admin/bookings filters (GEN-05: paginated)
export class BookingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: BookingType, description: 'Leave empty for both' })
  @IsOptional()
  @IsEnum(BookingType)
  type?: BookingType;

  @ApiPropertyOptional({ enum: BookingLifecycleStatus })
  @IsOptional()
  @IsEnum(BookingLifecycleStatus)
  status?: BookingLifecycleStatus;

  @ApiPropertyOptional({ example: '2026-12-01', description: 'Trip starts on or after this date (check-in / departure)' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Trip starts on or before this date' })
  @IsOptional()
  @IsDateString()
  to?: string;
}