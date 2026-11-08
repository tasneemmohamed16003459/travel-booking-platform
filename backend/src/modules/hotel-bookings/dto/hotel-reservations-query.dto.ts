import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { HotelBookingQueryDto } from './hotel-booking-query.dto';

export class HotelReservationsQueryDto extends HotelBookingQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Only stays that are still running on or after this date' })
  @IsOptional()
  @IsDateOnly()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Only stays that start before this date' })
  @IsOptional()
  @IsDateOnly()
  to?: string;
}
