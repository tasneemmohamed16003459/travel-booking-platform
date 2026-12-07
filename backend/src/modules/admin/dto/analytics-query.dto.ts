import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';

// BON-01: whole UTC days, both included. Leave both empty for all time.
export class AnalyticsQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Bookings confirmed on or after this date' })
  @IsOptional()
  @IsDateOnly()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Bookings confirmed on or before this date' })
  @IsOptional()
  @IsDateOnly()
  to?: string;
}
