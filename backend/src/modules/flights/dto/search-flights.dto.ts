import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { CabinClass } from '../schemas/cabin-inventory.schema';

export enum FlightTripType {
  ONE_WAY = 'one_way',
  ROUND_TRIP = 'round_trip',
}
export enum FlightSortBy {
  PRICE = 'price',
  DURATION = 'duration',
  DEPARTURE_TIME = 'departureTime',
}
export enum FlightSortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class SearchFlightsDto extends PaginationQueryDto {
  @ApiProperty({ example: 'CAI' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{3}$/)
  originIata: string;

  @ApiProperty({ example: 'DXB' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{3}$/)
  destinationIata: string;

  @ApiProperty({
    example: '2026-12-20',
    description: 'Local calendar date at the departure airport',
  })
  @IsDateOnly()
  departureDate: string;

  @ApiPropertyOptional({
    enum: FlightTripType,
    default: FlightTripType.ONE_WAY,
  })
  @IsOptional()
  @IsEnum(FlightTripType)
  tripType = FlightTripType.ONE_WAY;

  @ApiPropertyOptional({ example: '2026-12-27' })
  @IsOptional()
  @IsDateOnly()
  returnDate?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  adults = 1;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  children = 0;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  infants = 0;

  @ApiPropertyOptional({ enum: CabinClass })
  @IsOptional()
  @IsEnum(CabinClass)
  cabinClass?: CabinClass;

  @ApiPropertyOptional({
    minimum: 0,
    description:
      'Inclusive total party fare per segment, excluding optional extra bags',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({
    minimum: 0,
    description:
      'Inclusive total party fare per segment, excluding optional extra bags',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({
    enum: FlightSortBy,
    default: FlightSortBy.DEPARTURE_TIME,
  })
  @IsOptional()
  @IsEnum(FlightSortBy)
  sortBy = FlightSortBy.DEPARTURE_TIME;

  @ApiPropertyOptional({ enum: FlightSortOrder, default: FlightSortOrder.ASC })
  @IsOptional()
  @IsEnum(FlightSortOrder)
  sortOrder = FlightSortOrder.ASC;
}
