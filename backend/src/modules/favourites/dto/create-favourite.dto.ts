import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId } from 'class-validator';
import { FavouriteType } from '../schemas/favourite.schema';

export class CreateFavouriteDto {
  @ApiProperty({ enum: FavouriteType })
  @IsEnum(FavouriteType)
  type: FavouriteType;

  @ApiProperty({ example: '665f1c2a9b1e8a0012345678', description: 'The hotel or public itinerary to save' })
  @IsMongoId()
  id: string;
}
