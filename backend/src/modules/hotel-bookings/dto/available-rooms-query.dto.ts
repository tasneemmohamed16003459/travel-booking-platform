import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class AvailableRoomsQueryDto extends PaginationQueryDto {
  @ApiProperty({ example: '2026-12-10' })
  @IsDateOnly()
  checkIn: string;

  @ApiProperty({ example: '2026-12-15' })
  @IsDateOnly()
  checkOut: string;

  @ApiPropertyOptional({ example: 2, minimum: 1, description: 'Shows whether the available rooms can sleep this many' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guests?: number;
}
