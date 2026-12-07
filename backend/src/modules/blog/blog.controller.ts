import {
  Controller,
  Get,
  Query,
  Param,
  Patch,
  Body,
  Delete,
  Post,
  Req,
  UseGuards,
  ExecutionContext,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { BlogService } from './blog.service';
import { BrowsePostsDto } from './dto/browse-posts.dto';
import { AuthGuard } from '@nestjs/passport';
import { UpdatePostDto } from './dto/update-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiBody } from '@nestjs/swagger';
import { blogUploadConfig } from './blog-upload.config';
import { CreatePostDto } from './dto/create-post.dto';
import { AttachItineraryDto } from './dto/attach-itinerary.dto';
import { ConfirmDeletionDto } from '../../common/dto/confirm-deletion.dto';

class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(
    err: any,
    user: any,
    info: any,
    context: ExecutionContext,
    status?: any,
  ) {
    const request = context.switchToHttp().getRequest();

    // Allow visitors who have no login cookie
    if (!request.cookies?.access_token) {
      return null;
    }

    // Validate the token normally if a cookie exists
    return super.handleRequest(err, user, info, context, status);
  }
}

@ApiTags('Blog')
@Controller('api/posts')
export class BlogController {
  constructor(private readonly blogService: BlogService) {}

  // BLG-01: Create a blog post
@Post()
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'Create a new blog post' })
async createPost(
  @Body() dto: CreatePostDto,
  @Req() req: any,
) {
  return this.blogService.createPost(req.user.userId, dto);
}

  // BLG-02: Browse published posts
  @Get()
  @ApiOperation({ summary: 'Browse published blog posts' })
  async browsePosts(@Query() query: BrowsePostsDto) {
    return this.blogService.browsePosts(query);
  }

  // BLG-03: View my own posts
@Get('mine')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'View my own blog posts, including drafts' })
async getMyPosts(
  @Req() req: any,
  @Query() query: PaginationQueryDto,
) {
  return this.blogService.getMyPosts(req.user.userId, query);
}

  // BLG-02: View a single published post
  // GEN-10: View a published post
@Get(':id')
@UseGuards(OptionalJwtAuthGuard)
@ApiOperation({ summary: 'View a published blog post' })
async getPostById(
  @Param('id') id: string,
  @Req() req: any,
) {
  return this.blogService.getPostById(
    id,
    req.user?.userId,
    req.user?.role,
  );
}

  // BLG-04: Edit my own post
@Patch(':id')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'Edit my own blog post' })
async updatePost(
  @Param('id') id: string,
  @Body() dto: UpdatePostDto,
  @Req() req: any,
) {
  return this.blogService.updatePost(id, req.user.userId, dto);
}

// BLG-13: Attach an itinerary to a post
@Patch(':id/itinerary')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'Attach one of my public itineraries to my blog post, or null to remove it (BLG-13)' })
async attachItinerary(
  @Param('id') id: string,
  @Body() dto: AttachItineraryDto,
  @Req() req: any,
) {
  return this.blogService.attachItinerary(
    id,
    req.user.userId,
    dto,
  );
}

// BLG-04: Delete my own post
@Delete(':id')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({
  summary: 'Delete my own blog post',
  description:
    'Requires confirmed: true in the body to prevent accidental deletion. The frontend will trigger this via a confirmation dialog.',
})
async deletePost(
  @Param('id') id: string,
  @Body() dto: ConfirmDeletionDto,
  @Req() req: any,
) {
  return this.blogService.deletePost(id, req.user.userId);
}

// BLG-06: Like a post
@Post(':id/like')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'Like a blog post' })
async likePost(
  @Param('id') id: string,
  @Req() req: any,
) {
  return this.blogService.likePost(id, req.user.userId);
}

// BLG-06: Unlike a post
@Delete(':id/like')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'Unlike a blog post' })
async unlikePost(
  @Param('id') id: string,
  @Req() req: any,
) {
  return this.blogService.unlikePost(id, req.user.userId);
}

// Create a comment on a published post
@Post(':id/comments')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({ summary: 'Add a comment to a blog post' })
async createComment(
  @Param('id') id: string,
  @Body() dto: CreateCommentDto,
  @Req() req: any,
) {
  return this.blogService.createComment(
    id,
    req.user.userId,
    dto,
  );
}

@Post(':id/images')
@UseGuards(AuthGuard('jwt'))
@UseInterceptors(FileInterceptor('file', blogUploadConfig as any))
@ApiOperation({ summary: 'Upload an image to a blog post' })
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    properties: {
      file: {
        type: 'string',
        format: 'binary',
      },
    },
    required: ['file'],
  },
})
async uploadPostImage(
  @Param('id') id: string,
  @UploadedFile() file: Express.Multer.File,
  @Req() req: any,
) {
  if (!file) {
    throw new BadRequestException(
      'Please upload a valid JPG or PNG image (maximum 5 MB).',
    );
  }

  return this.blogService.addPostImage(id, req.user.userId, file);
}

@Delete(':id/images/:imageId')
@UseGuards(AuthGuard('jwt'))
@ApiOperation({
  summary: 'Remove an image from a blog post',
  description: 'Requires confirmed: true in the request body to confirm image removal.',
})
async removePostImage(
  @Param('id') id: string,
  @Param('imageId') imageId: string,
  @Body() dto: ConfirmDeletionDto,
  @Req() req: any,
) {
  if (!dto?.confirmed) {
    throw new BadRequestException(
      'Please confirm image deletion.',
    );
  }

  return this.blogService.removePostImage(
    id,
    imageId,
    req.user.userId,
  );
}
}