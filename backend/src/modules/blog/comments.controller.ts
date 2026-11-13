import {
  Controller,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { BlogService } from './blog.service';
import { UpdateCommentDto } from './dto/update-comment.dto';

@ApiTags('Blog')
@Controller('api/comments')
export class CommentsController {
  constructor(private readonly blogService: BlogService) {}

  // BLG-07: Edit my own comment
  @Patch(':id')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Edit my own comment' })
  async updateComment(
    @Param('id') id: string,
    @Body() dto: UpdateCommentDto,
    @Req() req: any,
  ) {
    return this.blogService.updateComment(
      id,
      req.user.userId,
      dto,
    );
  }

  // BLG-07: Delete my own comment
  @Delete(':id')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Delete my own comment' })
  async deleteComment(
    @Param('id') id: string,
    @Req() req: any,
  ) {
    return this.blogService.deleteComment(
      id,
      req.user.userId,
    );
  }
}