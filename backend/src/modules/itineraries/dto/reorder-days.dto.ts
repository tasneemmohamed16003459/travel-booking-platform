import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsMongoId, Max, Min } from 'class-validator';
import { ITINERARY_MAX_DAYS } from '../itinerary.constants';

// ITN-08: body of PATCH /api/itineraries/:id/days/reorder
export class ReorderDaysDto {
  @ApiProperty({ example: '665f1c2a9b1e8a0012345678', description: '_id of the day to move' })
  @IsMongoId()
  dayId: string;

  @ApiProperty({ example: 1, minimum: 1, description: 'New 1-based position (1 = first day)' })
  @IsInt()
  @Min(1)
  @Max(ITINERARY_MAX_DAYS)
  newPosition: number;
}
