import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CancellationTierDto {
  @ApiProperty({ example: 7, minimum: 0 })
  @IsInt()
  @Min(0)
  daysBeforeCheckIn: number;

  @ApiProperty({ example: 100, minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  refundPercentage: number;
}

export class UpdatePoliciesDto {
  @ApiPropertyOptional({ example: '14:00', description: 'HTL-09: 24-hour HH:mm' })
  @IsOptional()
  @Matches(TIME_24H_REGEX, { message: 'checkInTime must be in HH:mm format' })
  checkInTime?: string;

  @ApiPropertyOptional({ example: '12:00', description: 'HTL-09: 24-hour HH:mm' })
  @IsOptional()
  @Matches(TIME_24H_REGEX, { message: 'checkOutTime must be in HH:mm format' })
  checkOutTime?: string;

  @ApiPropertyOptional({ type: [CancellationTierDto], description: 'HTL-10: replaces all existing tiers' })
  @IsOptional()
  @IsArray()
  @ArrayUnique((tier: CancellationTierDto) => tier?.daysBeforeCheckIn, {
    message: 'Each cancellation tier must have a unique daysBeforeCheckIn',
  })
  @ValidateNested({ each: true })
  @Type(() => CancellationTierDto)
  cancellationPolicy?: CancellationTierDto[];
}
