import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

// page and limit apply to the reviews list
export class HotelDetailsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: '2026-12-10', description: 'Send with checkOut to list available rooms' })
  @IsOptional()
  @IsDateOnly()
  checkIn?: string;

  @ApiPropertyOptional({ example: '2026-12-15', description: 'Send with checkIn to list available rooms' })
  @IsOptional()
  @IsDateOnly()
  checkOut?: string;
}
