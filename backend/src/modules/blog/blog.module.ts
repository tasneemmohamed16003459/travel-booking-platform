import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ItinerariesModule } from '../itineraries/itineraries.module';
import { Post, PostSchema } from './schemas/post.schema';
import { Comment, CommentSchema } from './schemas/comment.schema';
import { UsersModule } from '../users/users.module';
import { BlogController } from './blog.controller';
import { BlogService } from './blog.service';
import { AuthorsController } from './authors.controller';
import { CommentsController } from './comments.controller';
import { TagsController } from './tags.controller';

@Module({
  imports: [
    ItinerariesModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: Post.name, schema: PostSchema },
      { name: Comment.name, schema: CommentSchema },
    ]),
  ],
  controllers: [
  BlogController,
  AuthorsController,
  CommentsController,
  TagsController,
],
  providers: [BlogService],
  exports: [MongooseModule, BlogService],
})
export class BlogModule {}