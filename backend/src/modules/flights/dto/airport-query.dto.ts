import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class AirportQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'cairo', description: 'Matches airport name or IATA code' })
  @IsOptional() @IsString() @MaxLength(50)
  search?: string;

  @ApiPropertyOptional({ example: 'EG', description: 'Country code' })
  @IsOptional() @IsString() @Length(2, 3)
  countryCode?: string;
}