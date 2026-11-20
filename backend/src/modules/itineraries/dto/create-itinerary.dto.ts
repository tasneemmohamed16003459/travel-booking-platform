import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { ITINERARY_TITLE_MAX } from '../itinerary.constants';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';

// ITN-01: body of POST /api/itineraries
// The owner is NOT in the body — it comes from the logged-in user (JWT cookie).
// Never trust the client to say who owns something.
export class CreateItineraryDto {
  @ApiProperty({ example: 'Summer in Paris & Cairo', maxLength: ITINERARY_TITLE_MAX })
  @IsString()
  @IsNotEmpty()
  @MaxLength(ITINERARY_TITLE_MAX)
  title: string;

  @ApiProperty({ example: ['FR', 'EG'], description: 'Country codes from the seeded countries list' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsISO31661Alpha2({ each: true }) // format check only; "is it in OUR seeded list?" is checked in the service (Phase 2)
  countries: string[];

  @ApiProperty({ example: '2026-12-20', description: 'Date of Day 1 (YYYY-MM-DD)' })
  @IsDateOnly() // team decorator: YYYY-MM-DD only, so the date never shifts with timezones
  startDate: string;
}
