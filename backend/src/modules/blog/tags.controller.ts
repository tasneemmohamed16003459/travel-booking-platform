import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BlogService } from './blog.service';
import { BrowsePostsDto } from './dto/browse-posts.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@ApiTags('Blog')
@Controller('api/tags')
export class TagsController {
  constructor(private readonly blogService: BlogService) {}

  // BLG-08: View published posts belonging to a specific tag
  @Get(':tag/posts')
  @ApiOperation({ summary: 'Browse published posts by tag' })
  async getPostsByTag(
    @Param('tag') tag: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.blogService.browsePosts({
      ...query,
      tag,
    });
  }
}