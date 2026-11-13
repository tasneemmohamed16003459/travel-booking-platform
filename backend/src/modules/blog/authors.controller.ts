import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BlogService } from './blog.service';

@ApiTags('Blog')
@Controller('api/authors')
export class AuthorsController {
  constructor(private readonly blogService: BlogService) {}

  // BLG-12: View a public author profile
  @Get(':id')
  @ApiOperation({ summary: 'View a public author profile' })
  async getAuthorProfile(@Param('id') id: string) {
    return this.blogService.getAuthorProfile(id);
  }
}