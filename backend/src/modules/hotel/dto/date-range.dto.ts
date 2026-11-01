import { ApiProperty } from '@nestjs/swagger';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';

// Covers startDate up to, but not including, endDate
export class DateRangeDto {
  @ApiProperty({ example: '2026-12-01' })
  @IsDateOnly()
  startDate: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateOnly()
  endDate: string;
}
