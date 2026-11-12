import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsISO31661Alpha2, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { ITINERARY_MAX_DAYS } from '../itinerary.constants';

// ITN-21: query of GET /api/itineraries/public/search
export class SearchPublicItinerariesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'paris', description: 'Matches the title, a country name/code or a city name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ example: 'FR', description: 'Only itineraries that include this country' })
  @IsOptional()
  @IsISO31661Alpha2()
  country?: string;

  @ApiPropertyOptional({ example: 'paris', description: 'Only itineraries that visit this city_id' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 2, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ITINERARY_MAX_DAYS)
  minDays?: number;

  @ApiPropertyOptional({ example: 10, maximum: ITINERARY_MAX_DAYS })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ITINERARY_MAX_DAYS)
  maxDays?: number;
}
