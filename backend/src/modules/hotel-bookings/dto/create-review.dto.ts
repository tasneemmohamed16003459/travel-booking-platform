import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

// HTL-23: the longest review text a guest may write
export const REVIEW_COMMENT_MAX_LENGTH = 1000;

export class CreateReviewDto {
  @ApiProperty({ example: 5, minimum: 1, maximum: 5, description: 'HTL-23: whole number from 1 to 5' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional({
    example: 'Clean rooms and friendly staff.',
    maxLength: REVIEW_COMMENT_MAX_LENGTH,
    description: 'HTL-23: optional review text',
  })
  @IsOptional()
  @IsString()
  @MaxLength(REVIEW_COMMENT_MAX_LENGTH)
  comment?: string;
}
