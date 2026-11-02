import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { ItineraryVisibility } from '../itinerary.constants';
import { CreateItineraryDto } from './create-itinerary.dto';

// ITN-01 edit (+ ITN-20 visibility): body of PATCH /api/itineraries/:id
// PartialType = every field from CreateItineraryDto, same validation, but optional.
// Import it from @nestjs/swagger (not @nestjs/mapped-types) so Swagger still shows the fields.
export class UpdateItineraryDto extends PartialType(CreateItineraryDto) {
  @ApiPropertyOptional({ enum: ItineraryVisibility, example: ItineraryVisibility.PUBLIC })
  @IsOptional()
  @IsEnum(ItineraryVisibility)
  visibility?: ItineraryVisibility;
}
