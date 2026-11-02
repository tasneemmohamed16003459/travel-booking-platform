import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsISO4217CurrencyCode,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
} from 'class-validator';
import { TransportMode } from '../itinerary.constants';

// ITN-16: body of POST /api/itineraries/:id/transport-costs
export class CreateTransportCostDto {
  @ApiProperty({ enum: TransportMode, example: TransportMode.TRAIN })
  @IsEnum(TransportMode)
  mode: TransportMode;

  @ApiProperty({ example: 'paris' })
  @IsString()
  @IsNotEmpty()
  fromCityId: string;

  @ApiProperty({ example: 'frankfurt' })
  @IsString()
  @IsNotEmpty()
  toCityId: string;

  @ApiProperty({ example: 120, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount: number;

  @ApiProperty({ example: 'EUR' })
  @IsISO4217CurrencyCode()
  currency: string;

  @ApiProperty({ example: '665f1c2a9b1e8a0012345678', description: '_id of a day in this itinerary' })
  @IsMongoId()
  dayId: string;
}
