import { IsMongoId } from 'class-validator';

export class AttachItineraryDto {
  @IsMongoId()
  itineraryId: string;
}