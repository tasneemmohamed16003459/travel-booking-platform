import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class BrowsePostsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter published posts by tag' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  tag?: string;

  @ApiPropertyOptional({ description: 'Search published posts by title' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Search published posts by author name' })
  @IsOptional()
  @IsString()
  author?: string;

    @ApiPropertyOptional({
    description: 'Search published posts by keyword in title, tags, or author name',
  })
  @IsOptional()
  @IsString()
  keyword?: string;
}