import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PLATFORM_CURRENCY } from '../../../common/constants/platform-currency';

export class BaggagePolicyDto {
  @ApiProperty({ example: 1 }) @IsNumber() @Min(0) carryOnPieces: number;
  @ApiProperty({ example: 7 }) @IsNumber() @Min(0) carryOnMaxKg: number;
  @ApiProperty({ example: 1 }) @IsNumber() @Min(0) freeCheckedPieces: number;
  @ApiProperty({ example: 23 }) @IsNumber() @Min(0) freeCheckedMaxKg: number;
  @ApiProperty({ example: 50, description: `Fee per extra bag, in ${PLATFORM_CURRENCY}` })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) extraBagFee: number;
  @ApiProperty({ example: 2, description: 'Maximum number of extra bags a passenger can add' })
  @IsInt() @Min(0) maxExtraBags: number;
  @ApiProperty({ example: 10, description: `Fee per kg over the limit, in ${PLATFORM_CURRENCY}` })
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) overweightFeePerKg: number;
}

export class CancellationTierDto {
  @ApiProperty({ example: 2, description: 'Cancelling at least this many days before departure' })
  @IsInt() @Min(0) daysBeforeDeparture: number;
  @ApiProperty({ example: 80, description: 'Percent of the price refunded' })
  @IsNumber() @Min(0) @Max(100) refundPercent: number;
}

export class CancellationPolicyDto {
  @ApiProperty({ type: [CancellationTierDto] })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CancellationTierDto)
  tiers: CancellationTierDto[];

  @ApiProperty({ example: false })
  @IsBoolean()
  nonRefundable: boolean;
}