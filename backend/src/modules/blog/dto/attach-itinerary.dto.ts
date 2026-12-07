import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, ValidateIf } from 'class-validator';

export class AttachItineraryDto {
  @ApiProperty({
    type: String,
    nullable: true,
    example: '665f1c2ab7e4a1d2c3b4a5f6',
    description: 'One of my public itineraries, or null to remove the attached one',
  })
  // Only an explicit null skips the check: a missing itineraryId is still a 400
  @ValidateIf((_dto, value) => value !== null)
  @IsMongoId()
  itineraryId: string | null;
}
