import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO4217CurrencyCode,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { TIME_HH_MM_REGEX } from '../itinerary.constants';

// ITN-10: body of POST /api/itineraries/:id/days/:dayId/activities
export class CreateActivityDto {
  @ApiProperty({ example: 'Louvre Museum' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'See the Mona Lisa, then the Egyptian wing' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  @ApiPropertyOptional({ example: '10:30', description: '24h time HH:mm' })
  @IsOptional()
  @Matches(TIME_HH_MM_REGEX, { message: 'time must be in HH:mm (24h) format' })
  time?: string;

  @ApiPropertyOptional({ example: 22, minimum: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  cost?: number;

  // Only required WHEN a cost is given: an amount without a currency is meaningless.
  @ApiPropertyOptional({ example: 'EUR', description: 'Required if cost is set' })
  @ValidateIf((o: CreateActivityDto) => o.cost !== undefined && o.cost !== null)
  @IsISO4217CurrencyCode()
  currency?: string;
}
