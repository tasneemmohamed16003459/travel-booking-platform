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
  @Min(0.01)
  adultPrice: number;

  @ApiPropertyOptional({ minimum: 0, description: 'Included checked bags; defaults to airline policy' })
  @IsOptional() @IsInt() @Min(0) freeCheckedPieces?: number;

  @ApiPropertyOptional({ minimum: 0, description: 'Maximum kg per free or extra checked bag; defaults to airline policy' })
  @IsOptional() @IsNumber() @Min(0) freeCheckedMaxKg?: number;

  @ApiPropertyOptional({ deprecated: true, description: 'Bookings always charge the adult fare for children (FLT-12)' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  childPrice?: number;

  @ApiPropertyOptional({ deprecated: true, description: 'Bookings always charge 10% of the adult fare for infants (FLT-12)' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  infantPrice?: number;
}
