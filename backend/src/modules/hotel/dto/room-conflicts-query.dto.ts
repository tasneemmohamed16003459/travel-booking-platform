import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';

// Without dates, every current reservation (not checked out yet) is returned
export class RoomConflictsQueryDto {
  @ApiPropertyOptional({ example: '2026-12-20', description: 'Send with endDate to check one range' })
  @IsOptional()
  @IsDateOnly()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-24', description: 'Not included in the range' })
  @IsOptional()
  @IsDateOnly()
  endDate?: string;
}
