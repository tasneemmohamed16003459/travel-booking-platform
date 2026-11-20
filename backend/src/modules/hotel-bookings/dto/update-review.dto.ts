import { PartialType } from '@nestjs/swagger';
import { CreateReviewDto } from './create-review.dto';

// HTL-23: send the rating, the comment or both. An empty comment removes the text.
export class UpdateReviewDto extends PartialType(CreateReviewDto) {}
