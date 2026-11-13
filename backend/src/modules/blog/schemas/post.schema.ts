import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PostDocument = Post & Document;

export enum PostStatus {
  DRAFT = 'Draft',
  PUBLISHED = 'Published',
}

@Schema()
export class PostImage {
  @Prop({ required: true })
  url: string;
}

export const PostImageSchema = SchemaFactory.createForClass(PostImage);

@Schema({ timestamps: true })
export class Post {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  author: Types.ObjectId;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  body: string;

    @Prop({
    type: [String],
    default: [],
    validate: {
      validator: (tags: string[]) =>
        tags.length <= 5 && tags.every((tag) => tag.length <= 30),
      message: 'A post can have at most 5 tags, each with a maximum of 30 characters.',
    },
  })
  tags: string[];

  @Prop({ type: Types.ObjectId, ref: 'Itinerary', default: null })
  itinerary?: Types.ObjectId | null;

  @Prop({
  type: [PostImageSchema],
  default: [],
  validate: {
    validator: (images: PostImage[]) => images.length <= 5,
    message: 'A post can have at most 5 images.',
  },
})
images: PostImage[];

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  likes: Types.ObjectId[];

  @Prop({ enum: PostStatus, default: PostStatus.DRAFT })
  status: PostStatus;

  
  // GEN-10: hidden by an admin = visible only to the author and admins
  @Prop({ default: false })
  isHidden: boolean;
}

export const PostSchema = SchemaFactory.createForClass(Post);