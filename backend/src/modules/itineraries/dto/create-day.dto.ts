import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// ITN-05: body of POST /api/itineraries/:id/days
// No dayNumber and no date here — both are calculated from the day's position
// and the itinerary's startDate. The 60-day limit is enforced by the schema + service.
export class CreateDayDto {
  @ApiProperty({ example: 'paris', description: 'city_id from the seeded cities list' })
  @IsString()
  @IsNotEmpty()
  cityId: string;

  @ApiPropertyOptional({ example: 'Arrive early, check in, walk along the Seine' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
