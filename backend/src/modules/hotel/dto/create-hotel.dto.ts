import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
} from 'class-validator';

export class CreateHotelDto {
  @ApiProperty({ example: 'Nile View Hotel' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: '12 Corniche El Nil' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: 'cairo', description: 'city_id from the seeded reference data' })
  @IsString()
  @IsNotEmpty()
  cityId: string;

  @ApiProperty({ example: 'EG', description: 'code from the seeded reference data' })
  @IsString()
  @IsNotEmpty()
  countryCode: string;

  @ApiProperty({ example: 'A riverside hotel in central Cairo' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ type: [String], maxItems: 5, description: 'URLs of uploaded images (GEN-08)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsUrl({ require_tld: false }, { each: true })
  photos?: string[];

  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  starClass: number;

  @ApiPropertyOptional({ type: [String], example: ['Pool', 'Wi-Fi'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @ApiPropertyOptional({ description: 'User id of the hotel moderator to assign' })
  @IsOptional()
  @IsMongoId()
  moderatorId?: string;
}
