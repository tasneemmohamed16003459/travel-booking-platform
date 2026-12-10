import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  MessageCircle,
  UserRound,
  Tag,
  BookOpen,
} from 'lucide-react';
import CommentsSection from '../components/CommentsSection';
import { api, ApiError } from '@/lib/api/client';
import { AttachedItineraryCard } from '@/components/blog/AttachedItineraryCard';
import type { AttachedItinerary } from '@/lib/api/blog';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import LikeButton from '../components/LikeButton';
import PostImages from '../components/PostImages';
import { connection } from 'next/server';
import { Suspense } from 'react';
import ReportButton from '../components/ReportButton';
import PostOwnerActions from '../components/PostOwnerActions';

interface Author {
  _id: string;
  name: string;
}

interface PostImage {
  _id?: string;
  url: string;
}

interface BlogComment {
  _id: string;
  body: string;
  author: {
    _id: string;
    name: string;
  };
  createdAt: string;
}

interface BlogPost {
  _id: string;
  title: string;
  body: string;
  author: Author;
  tags: string[];
  images: PostImage[];
  itinerary?: AttachedItinerary | null;
  likes: string[];
  likesCount: number;
  comments: BlogComment[];
  createdAt: string;
  updatedAt: string;
}

interface BlogPostPageProps {
  params: Promise<{
    slug: string;
  }>;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

async function BlogPostContent({
  params,
}: BlogPostPageProps) {
  const { slug } = await params;

await connection();

let post: BlogPost;

try {
  post = await api.get<BlogPost>(`/api/posts/${slug}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    throw error;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">

      {/* Back to Blog */}
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 transition hover:text-primary-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Blog
      </Link>

      {/* Article Header */}
      <header className="space-y-5">

        <div className="flex flex-wrap gap-2">
          {post.tags?.map((tag) => (
            <Link
              href={`/blog/tags/${encodeURIComponent(tag)}`}
              key={tag}
            >
              <Badge tone="primary">{tag}</Badge>
            </Link>
          ))}
        </div>

        <div className="flex justify-end">
  <ReportButton
    contentType="Post"
    contentId={post._id}
  />
</div>

<PostOwnerActions
  postId={post._id}
  authorId={post.author._id}
  title={post.title}
  body={post.body}
/>

        <h1 className="text-3xl font-bold leading-tight text-text md:text-5xl">
          {post.title}
        </h1>

        {/* Author and Date */}
        <div className="flex flex-wrap items-center gap-5 border-b border-border-subtle pb-6">

          <Link
            href={`/blog/authors/${post.author?._id}`}
            className="flex items-center gap-2 transition hover:text-primary-700"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100">
              <UserRound className="h-5 w-5 text-primary-700" />
            </div>

            <div>
              <p className="text-sm font-semibold text-text">
                {post.author?.name || 'Anonymous'}
              </p>

              <p className="text-xs text-text-muted">
                Author
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 text-sm text-text-muted">
            <CalendarDays className="h-4 w-4" />
            {formatDate(post.createdAt)}
          </div>

        </div>
      </header>

      {/* Post Images - View and Remove */}
      <PostImages
        postId={post._id}
        authorId={post.author._id}
        title={post.title}
        images={post.images ?? []}
        apiBase={API_BASE}
      />

      {/* Article Content */}
      <Card className="p-6 md:p-10">
        <article className="whitespace-pre-wrap text-base leading-8 text-text">
          {post.body}
        </article>
      </Card>

      {/* Attached itinerary (BLG-13) */}
      {post.itinerary && <AttachedItineraryCard itinerary={post.itinerary} />}

      {/* Like and Comment Information */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-y border-border-subtle py-6">

        <div className="flex items-center gap-5 text-sm text-text-muted">

          <LikeButton
            postId={post._id}
            initialLikes={post.likesCount ?? post.likes?.length ?? 0}
            likes={post.likes ?? []}
          />

          <span className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            {post.comments?.length ?? 0} Comments
          </span>

        </div>

        <div className="flex items-center gap-2 text-xs text-text-muted">
          <BookOpen className="h-4 w-4" />
          Travel Blog
        </div>

      </section>

      {/* Related Tags */}
      {post.tags?.length > 0 && (
        <section className="space-y-3">

          <h2 className="flex items-center gap-2 text-lg font-semibold text-text">
            <Tag className="h-5 w-5" />
            Explore Related Topics
          </h2>

          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <Link
                href={`/blog/tags/${encodeURIComponent(tag)}`}
                key={tag}
              >
                <Badge
                  tone="neutral"
                  className="cursor-pointer hover:bg-primary-100"
                >
                  {tag}
                </Badge>
              </Link>
            ))}
          </div>

        </section>
      )}

      {/* Interactive Comments Section */}
<CommentsSection
  postId={post._id}
  initialComments={post.comments ?? []}
/>

        

    </div>
  );
}

export default function BlogPostPage({
  params,
}: BlogPostPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl p-8 text-center">
          Loading blog post...
        </div>
      }
    >
      <BlogPostContent params={params} />
    </Suspense>
  );
}
