import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { PLATFORM_CURRENCY } from '../../../common/constants/platform-currency';
import { CabinClass } from '../schemas/cabin-inventory.schema';

export class CreateCabinDto {
  @ApiProperty({ enum: CabinClass })
  @IsEnum(CabinClass)
  cabinClass: CabinClass;

  @ApiProperty({ example: 150 })
  @IsInt()
  @Min(1)
  @Max(1000)
  totalSeats: number;

  @ApiProperty({ example: 200, description: `Adult price in ${PLATFORM_CURRENCY}` })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  adultPrice: number;

  @ApiPropertyOptional({ example: 150, description: `Child price in ${PLATFORM_CURRENCY}` })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  childPrice?: number;

  @ApiPropertyOptional({ example: 20, description: `Infant price in ${PLATFORM_CURRENCY}` })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  infantPrice?: number;
}