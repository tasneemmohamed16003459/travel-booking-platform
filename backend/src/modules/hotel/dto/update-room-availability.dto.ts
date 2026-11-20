import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, ValidateNested } from 'class-validator';
import { DateRangeDto } from './date-range.dto';

export class UpdateRoomAvailabilityDto {
  @ApiPropertyOptional({ type: [DateRangeDto], description: 'HTL-05: replaces all bookable ranges' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DateRangeDto)
  availability?: DateRangeDto[];

  @ApiPropertyOptional({ type: [DateRangeDto], description: 'HTL-06: replaces all blocked ranges' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DateRangeDto)
  blockedDates?: DateRangeDto[];
}
