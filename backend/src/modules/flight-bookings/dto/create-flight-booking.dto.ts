import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { CabinClass } from '../../flights/schemas/cabin-inventory.schema';
import { PassengerType } from '../../flights/schemas/flight-booking.schema';

export class SelectedFlightDto {
  @ApiProperty() @IsMongoId() flightId: string;
  @ApiProperty({ enum: CabinClass }) @IsEnum(CabinClass) cabinClass: CabinClass;
}

export class FlightPassengerDto {
  @ApiProperty({ example: 'Alex Smith' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/, { message: 'name must not be blank' })
  @MaxLength(120)
  name: string;

  @ApiProperty({ enum: PassengerType })
  @IsEnum(PassengerType)
  type: PassengerType;
  @ApiProperty({
    example: '1998-04-15',
    description:
      'Type is checked at outbound departure in the origin airport local date',
  })
  @IsDateOnly()
  dateOfBirth: string;

  @ApiProperty({ example: 'A12345678' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/, { message: 'passportNumber must not be blank' })
  @MaxLength(60)
  passportNumber: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  extraBags = 0;

  @ApiPropertyOptional({
    type: [Number],
    example: [20],
    description:
      'One positive kg weight per extra bag; applies to every selected segment',
  })
  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  @Min(0.01, { each: true })
  extraBagWeights: number[] = [];
}

export class CreateFlightBookingDto {
  @ApiProperty({
    type: [SelectedFlightDto],
    description:
      'One outbound, or outbound followed by its reverse-route return',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => SelectedFlightDto)
  segments: SelectedFlightDto[];

  @ApiProperty({ type: [FlightPassengerDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FlightPassengerDto)
  passengers: FlightPassengerDto[];
}
