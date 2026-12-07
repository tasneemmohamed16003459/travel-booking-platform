import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Post, PostDocument, PostStatus } from './schemas/post.schema';
import { Comment, CommentDocument } from './schemas/comment.schema';
import { BrowsePostsDto } from './dto/browse-posts.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import {
  skipFor,
  toPaginated,
} from '../../common/utils/pagination.util';
import { CreateCommentDto } from './dto/create-comment.dto';
import { BadRequestException } from '@nestjs/common';
import { unlink, readFile } from 'fs/promises';
import { join, basename } from 'path';
import { CreatePostDto } from './dto/create-post.dto';
import { User, UserDocument } from '../users/schemas/user.schema';
import {
  Itinerary,
  ItineraryDocument,
} from '../itineraries/schemas/itinerary.schema';
import { ItineraryVisibility } from '../itineraries/itinerary.constants';
import { AttachItineraryDto } from './dto/attach-itinerary.dto';

@Injectable()
export class BlogService {
  constructor(
  @InjectModel(Post.name)
  private postModel: Model<PostDocument>,

  @InjectModel(Comment.name)
  private commentModel: Model<CommentDocument>,

  @InjectModel(User.name)
  private userModel: Model<UserDocument>,

  @InjectModel(Itinerary.name)
  private itineraryModel: Model<ItineraryDocument>,
) {}

// BLG-12: View a public author profile
async getAuthorProfile(authorId: string) {
  if (!Types.ObjectId.isValid(authorId)) {
    throw new NotFoundException('Author not found');
  }

  const author = await this.userModel
    .findById(authorId)
    .select('name createdAt')
    .lean()
    .exec();

  if (!author) {
    throw new NotFoundException('Author not found');
  }

  const [publishedPosts, publicItineraries] = await Promise.all([
    this.postModel
  .find({
    author: author._id,
    status: PostStatus.PUBLISHED,
  })
  .select('title body tags images createdAt') // ADD THIS LINE
  .sort({ createdAt: -1 })
  .lean()
  .exec(),

    this.itineraryModel
  .find({
    owner: author._id,
    visibility: ItineraryVisibility.PUBLIC,
    isHidden: false,
  })
  .select('title countries startDate createdAt updatedAt')
  .sort({ updatedAt: -1 })
  .lean()
  .exec(),
  ]);

  return {
    name: author.name,
    joinedAt: author.createdAt,
    publishedPosts,
    publicItineraries,
  };
}

  // BLG-01: Create a blog post
async createPost(userId: string, dto: CreatePostDto) {
  const post = new this.postModel({
    author: new Types.ObjectId(userId),
    title: dto.title,
    body: dto.body,
    tags: dto.tags ?? [],
    status: dto.status ?? PostStatus.DRAFT,
  });

  return post.save();
}

  // BLG-02: Browse published posts
  async browsePosts(query: BrowsePostsDto) {
  const filter: any = {
  status: PostStatus.PUBLISHED,
  isHidden: { $ne: true },
};

  if (query.tag) {
    filter.tags = query.tag;
  }

  if (query.title) {
    filter.title = { $regex: query.title, $options: 'i' };
  }

  if (query.author) {
    const authors = await this.postModel.db
      .model('User')
      .find({
        name: { $regex: query.author, $options: 'i' },
      })
      .select('_id')
      .lean();

    filter.author = {
      $in: authors.map((author) => author._id),
    };
  }

    // BLG-09: Search by keyword in title, tags, or author name
  if (query.keyword) {
    const authors = await this.userModel
      .find({
        name: { $regex: query.keyword, $options: 'i' },
      })
      .select('_id')
      .lean()
      .exec();

    filter.$or = [
      { title: { $regex: query.keyword, $options: 'i' } },
      { tags: { $regex: query.keyword, $options: 'i' } },
      { author: { $in: authors.map((author) => author._id) } },
    ];
  }

  const posts = await this.postModel.aggregate([
    { $match: filter },
    {
      $lookup: {
        from: 'comments',
        localField: '_id',
        foreignField: 'post',
        as: 'comments',
      },
    },
    {
      $addFields: {
        likesCount: { $size: '$likes' },
        commentsCount: { $size: '$comments' },
      },
    },
    {
      $addFields: {
        interactionScore: {
          $add: ['$likesCount', '$commentsCount'],
        },
      },
    },
    {
  $addFields: {
    excerpt: {
      $substrCP: ['$body', 0, 160],
    },
  },
},
    {
      $sort: {
        interactionScore: -1,
        createdAt: -1,
      },
    },
    { $skip: skipFor(query) },
    { $limit: query.limit },
    {
  $lookup: {
    from: 'users',
    let: { authorId: '$author' },
    pipeline: [
      {
        $match: {
          $expr: { $eq: ['$_id', '$$authorId'] },
        },
      },
      {
        $project: {
          name: 1,
        },
      },
    ],
    as: 'author',
  },
},
    {
      $unwind: '$author',
    },
    {
      $project: {
  body: 0,
  'author.password': 0,
  'author.email': 0,
  comments: 0,
},
    },
  ]);

  const total = await this.postModel.countDocuments(filter);

  return toPaginated(posts, total, query);
}

  // BLG-03: View the logged-in user's posts
async getMyPosts(userId: string, query: PaginationQueryDto) {
  const filter = {
    author: new Types.ObjectId(userId),
  };

  const [posts, total] = await Promise.all([
    this.postModel
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skipFor(query))
      .limit(query.limit)
      .lean()
      .exec(),

    this.postModel.countDocuments(filter),
  ]);

  const postIds = posts.map((post) => post._id);

  const commentCounts = await this.commentModel.aggregate([
    { $match: { post: { $in: postIds } } },
    {
      $group: {
        _id: '$post',
        count: { $sum: 1 },
      },
    },
  ]);

  return toPaginated(
    posts.map((post) => ({
      ...post,
      likesCount: post.likes?.length ?? 0,
      commentsCount:
        commentCounts.find(
          (item) => item._id.toString() === post._id.toString(),
        )?.count ?? 0,
    })),
    total,
    query,
  );
}

// BLG-04: Edit my own post
async updatePost(
  id: string,
  userId: string,
  dto: Partial<Post>,
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Post not found');
  }

  const post = await this.postModel.findById(id).exec();

  if (!post) {
    throw new NotFoundException('Post not found');
  }

  if (post.author.toString() !== userId) {
    throw new ForbiddenException(
      'You can only edit your own posts',
    );
  }

  Object.assign(post, dto);

  return post.save();
}

// BLG-13: Attach an itinerary to a post
async attachItinerary(
  postId: string,
  userId: string,
  dto: AttachItineraryDto,
) {
  if (
    !Types.ObjectId.isValid(postId) ||
    (dto.itineraryId !== null && !Types.ObjectId.isValid(dto.itineraryId))
  ) {
    throw new BadRequestException('Invalid post ID or itinerary ID.');
  }

  const post = await this.postModel.findById(postId);

  if (!post) {
    throw new NotFoundException('Post not found.');
  }

  if (post.author.toString() !== userId.toString()) {
    throw new ForbiddenException(
      'You can only attach an itinerary to your own posts.',
    );
  }

  // null removes the attached itinerary
  if (dto.itineraryId === null) {
    post.itinerary = null;
    return post.save();
  }

  const itinerary = await this.itineraryModel.findById(dto.itineraryId);

  if (!itinerary) {
    throw new NotFoundException('Itinerary not found.');
  }

  if (itinerary.owner.toString() !== userId.toString()) {
    throw new ForbiddenException(
      'You can only attach your own itineraries.',
    );
  }

  if (
    itinerary.visibility !== ItineraryVisibility.PUBLIC ||
    itinerary.isHidden
  ) {
    throw new ForbiddenException(
      'Only public itineraries can be attached to a post.',
    );
  }

  post.itinerary = itinerary._id;

  await post.save();

  return post.populate('itinerary', 'title countries startDate');
}

  // BLG-02: View a single published post
  // GEN-10: View a published post
async getPostById(
  id: string,
  userId?: string,
  userRole?: string,
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Post not found');
  }

  const post = await this.postModel
    .findOne({
      _id: id,
      status: PostStatus.PUBLISHED,
    })
    .exec();

  if (!post) {
    throw new NotFoundException('Post not found');
  }

  // GEN-10: Hidden posts are visible only to their author and admins
  if (
    post.isHidden === true &&
    post.author.toString() !== userId &&
    userRole !== 'Admin'
  ) {
    throw new NotFoundException('Post not found');
  }

  await post.populate('author', 'name');

  // BLG-13: becomes null if the attached itinerary was deleted, made private or hidden
  await post.populate({
    path: 'itinerary',
    select: 'title countries startDate',
    match: {
      visibility: ItineraryVisibility.PUBLIC,
      isHidden: { $ne: true },
    },
  });

  const comments = await this.commentModel
    .find({ post: post._id })
    .populate('author', 'name')
    .sort({ createdAt: 1 })
    .lean()
    .exec();

  return {
    ...post.toObject(),
    likesCount: post.likes?.length ?? 0,
    comments,
  };
}

  // BLG-04: Delete my own post
async deletePost(id: string, userId: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Post not found');
  }

  const post = await this.postModel.findById(id).exec();

  if (!post) {
    throw new NotFoundException('Post not found');
  }

  if (post.author.toString() !== userId) {
    throw new ForbiddenException(
      'You can only delete your own posts',
    );
  }

  await this.postModel.findByIdAndDelete(id).exec();

  return {
    message: 'Post deleted successfully',
  };
}

// BLG-06: Like a post
async likePost(id: string, userId: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Post not found');
  }

  const userObjectId = new Types.ObjectId(userId);

  const post = await this.postModel.findOneAndUpdate(
    {
      _id: id,
      status: PostStatus.PUBLISHED,
      likes: { $ne: userObjectId },
    },
    {
      $addToSet: {
        likes: userObjectId,
      },
    },
    { new: true },
  ).exec();

  if (!post) {
    const existingPost = await this.postModel.exists({
      _id: id,
      status: PostStatus.PUBLISHED,
    });

    if (!existingPost) {
      throw new NotFoundException('Post not found');
    }

    throw new ConflictException('You have already liked this post');
  }

  return {
    message: 'Post liked successfully',
    likesCount: post.likes.length,
  };
}

// BLG-06: Unlike a post
async unlikePost(id: string, userId: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Post not found');
  }

  const post = await this.postModel.findOneAndUpdate(
    {
      _id: id,
      status: PostStatus.PUBLISHED,
    },
    {
      $pull: {
        likes: new Types.ObjectId(userId),
      },
    },
    { new: true },
  ).exec();

  if (!post) {
    throw new NotFoundException('Post not found');
  }

  return {
    message: 'Post unliked successfully',
    likesCount: post.likes.length,
  };
}

async updateComment(
  id: string,
  userId: string,
  dto: UpdateCommentDto,
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Comment not found');
  }

  const comment = await this.commentModel.findById(id).exec();

  if (!comment) {
    throw new NotFoundException('Comment not found');
  }

  if (comment.author.toString() !== userId) {
    throw new ForbiddenException(
      'You can only edit your own comments',
    );
  }

  if (dto.body !== undefined) {
    comment.body = dto.body;
  }

  return comment.save();
}

async deleteComment(id: string, userId: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Comment not found');
  }

  const comment = await this.commentModel.findById(id).exec();

  if (!comment) {
    throw new NotFoundException('Comment not found');
  }

  if (comment.author.toString() !== userId) {
    throw new ForbiddenException(
      'You can only delete your own comments',
    );
  }

  await this.commentModel.findByIdAndDelete(id).exec();

  return { message: 'Comment deleted successfully' };
}

// Create a comment on a published post
async createComment(
  id: string,
  userId: string,
  dto: CreateCommentDto,
) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException('Post not found');
  }

  const post = await this.postModel.findOne({
    _id: id,
    status: PostStatus.PUBLISHED,
  });

  if (!post) {
    throw new NotFoundException('Post not found');
  }

  const comment = new this.commentModel({
    post: new Types.ObjectId(id),
    author: new Types.ObjectId(userId),
    body: dto.body,
  });

  return comment.save();
}

async addPostImage(
  postId: string,
  userId: string,
  file: Express.Multer.File,
) {
  try {
    const fileBuffer = await readFile(file.path);

const isJpeg =
  fileBuffer[0] === 0xff &&
  fileBuffer[1] === 0xd8 &&
  fileBuffer[2] === 0xff;

const isPng =
  fileBuffer[0] === 0x89 &&
  fileBuffer[1] === 0x50 &&
  fileBuffer[2] === 0x4e &&
  fileBuffer[3] === 0x47 &&
  fileBuffer[4] === 0x0d &&
  fileBuffer[5] === 0x0a &&
  fileBuffer[6] === 0x1a &&
  fileBuffer[7] === 0x0a;

if (!isJpeg && !isPng) {
  throw new BadRequestException(
    'The uploaded file must be a genuine JPG or PNG image.',
  );
}
    if (!Types.ObjectId.isValid(postId)) {
      throw new BadRequestException('Invalid post ID.');
    }

    const post = await this.postModel.findById(postId);

    if (!post) {
      throw new NotFoundException('Post not found.');
    }

    if (post.author.toString() !== userId.toString()) {
      throw new ForbiddenException(
        'You can only upload images to your own posts.',
      );
    }

    if (post.images.length >= 5) {
      throw new BadRequestException(
        'A post can have a maximum of 5 images.',
      );
    }

    post.images.push({
      url: `/uploads/posts/${file.filename}`,
    });

    await post.save();

    return {
      message: 'Image uploaded successfully.',
      image: post.images[post.images.length - 1],
    };
  } catch (error) {
    if (file?.path) {
      await unlink(file.path).catch(() => undefined);
    }

    throw error;
  }
}

async removePostImage(
  postId: string,
  imageId: string,
  userId: string,
) {
  if (
    !Types.ObjectId.isValid(postId) ||
    !Types.ObjectId.isValid(imageId)
  ) {
    throw new BadRequestException('Invalid post ID or image ID.');
  }

  const post = await this.postModel.findById(postId);

  if (!post) {
    throw new NotFoundException('Post not found.');
  }

  if (post.author.toString() !== userId.toString()) {
    throw new ForbiddenException(
      'You can only remove images from your own posts.',
    );
  }

  const images = post.images as any;
  const image = images.id(imageId);

  if (!image) {
    throw new NotFoundException('Image not found.');
  }

  const imageUrl = image.url;

  images.pull({ _id: imageId });

  await post.save();

  const filename = basename(imageUrl);
  const filePath = join(process.cwd(), 'uploads', 'posts', filename);

  await unlink(filePath).catch(() => undefined);

  return {
    message: 'Image removed successfully.',
  };
}
}