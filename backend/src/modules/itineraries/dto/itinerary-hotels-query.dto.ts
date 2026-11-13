import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { HotelSortBy, SortOrder } from '../../hotel/dto/search-hotels.dto';

// ITN-25: query of GET /api/itineraries/:id/hotels
// The city and dates come from the chosen city group; the user only enters the rest.
export class ItineraryHotelsQueryDto extends PaginationQueryDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'Which city group (1 = first), as listed in cityGroups' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  group: number;

  @ApiProperty({ example: 2, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guests: number;

  @ApiProperty({ example: 1, minimum: 1, description: 'Number of rooms needed' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rooms: number;

  @ApiPropertyOptional({ description: 'HTL-12: minimum price per night' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ description: 'HTL-12: maximum price per night' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({ enum: HotelSortBy, default: HotelSortBy.PRICE })
  @IsOptional()
  @IsEnum(HotelSortBy)
  sortBy: HotelSortBy = HotelSortBy.PRICE;

  @ApiPropertyOptional({ enum: SortOrder, default: SortOrder.ASC })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder: SortOrder = SortOrder.ASC;
}
