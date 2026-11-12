import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { CabinClass } from '../../flights/schemas/cabin-inventory.schema';

export enum TripType {
  ONE_WAY = 'one_way',
  ROUND_TRIP = 'round_trip',
}

// ITN-26: query of GET /api/itineraries/:id/flights
// The destination is every airport in the city of Day 1; dates default from the itinerary.
export class ItineraryFlightsQueryDto extends PaginationQueryDto {
  @ApiProperty({ example: 'CAI', description: 'IATA code of the origin airport' })
  @IsString()
  @Length(3, 3)
  origin: string;

  @ApiPropertyOptional({ enum: TripType, default: TripType.ROUND_TRIP })
  @IsOptional()
  @IsEnum(TripType)
  tripType: TripType = TripType.ROUND_TRIP;

  @ApiPropertyOptional({ example: '2026-12-20', description: "Defaults to the itinerary's start date" })
  @IsOptional()
  @IsDateOnly()
  outboundDate?: string;

  @ApiPropertyOptional({ example: '2026-12-27', description: "Defaults to the last day's date" })
  @IsOptional()
  @IsDateOnly()
  returnDate?: string;

  @ApiPropertyOptional({ example: 1, default: 1, minimum: 1, description: 'Passengers that need a seat' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9)
  passengers: number = 1;

  @ApiPropertyOptional({ enum: CabinClass })
  @IsOptional()
  @IsEnum(CabinClass)
  cabinClass?: CabinClass;
}
