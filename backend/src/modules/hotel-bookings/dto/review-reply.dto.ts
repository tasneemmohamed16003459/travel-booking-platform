import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { REVIEW_REPLY_MAX_LENGTH } from '../../hotel/schemas/review.schema';

// HTL-26: used to post a reply and to edit it
export class ReviewReplyDto {
  @ApiProperty({
    example: 'Thank you for staying with us. We hope to welcome you again.',
    maxLength: REVIEW_REPLY_MAX_LENGTH,
  })
  // Trimmed first, so a reply of only spaces is rejected as empty
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(REVIEW_REPLY_MAX_LENGTH)
  comment: string;
}
