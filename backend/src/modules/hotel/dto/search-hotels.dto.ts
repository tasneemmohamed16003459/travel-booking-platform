import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export enum HotelSortBy {
  PRICE = 'price',
  RATING = 'rating',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class SearchHotelsDto extends PaginationQueryDto {
  @ApiProperty({ example: 'cairo', description: 'city_id from the seeded reference data' })
  @IsString()
  @IsNotEmpty()
  cityId: string;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateOnly()
  checkIn: string;

  @ApiProperty({ example: '2026-12-15' })
  @IsDateOnly()
  checkOut: string;

  @ApiProperty({ example: 2, minimum: 1, description: 'Can be split across several rooms of one hotel' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guests: number;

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

  @ApiPropertyOptional({ minimum: 1, maximum: 5, description: 'HTL-12: minimum average rating' })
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
