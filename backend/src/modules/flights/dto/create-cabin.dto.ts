import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { CabinClass } from '../schemas/cabin-inventory.schema';

export class CreateCabinDto {
  @ApiProperty({ enum: CabinClass })
  @IsEnum(CabinClass)
  cabinClass: CabinClass;

  @ApiProperty({ example: 150 })
  @IsInt() @Min(1) @Max(1000)
  totalSeats: number;

  @ApiProperty({ example: 200 })
  @IsNumber() @Min(0)
  adultPrice: number;

  @ApiPropertyOptional({ example: 150 })
  @IsOptional() @IsNumber() @Min(0)
  childPrice?: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional() @IsNumber() @Min(0)
  infantPrice?: number;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional() @IsString() @Length(3, 3)
  currency?: string;
}