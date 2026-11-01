import { ApiProperty } from '@nestjs/swagger';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

// page and limit apply to the rooms list
export class RoomStatusQueryDto extends PaginationQueryDto {
  @ApiProperty({ example: '2026-12-01' })
  @IsDateOnly()
  startDate: string;

  @ApiProperty({ example: '2026-12-08', description: 'Not included in the result' })
  @IsDateOnly()
  endDate: string;
}
