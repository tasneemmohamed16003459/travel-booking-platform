import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Heart,
  MessageCircle,
  Tag,
} from 'lucide-react';
import { Suspense } from 'react';
import { api, ApiError } from '@/lib/api/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

interface BlogPost {
  _id: string;
  title: string;
  excerpt?: string;
  body?: string;
  author: {
    _id?: string;
    name: string;
  };
  tags: string[];
  images: {
    url: string;
  }[];
  createdAt: string;
  likesCount: number;
  commentsCount: number;
  interactionScore: number;
}

interface PaginatedPosts {
  items: BlogPost[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface TagPageProps {
  params: Promise<{
    tag: string;
  }>;
  searchParams: Promise<{
    page?: string;
  }>;
}

async function BlogTagContent({
  params,
  searchParams,
}: TagPageProps) {
  const { tag } = await params;
  const queryParams = await searchParams;

  const page = Math.max(1, Number(queryParams.page) || 1);

  let result: PaginatedPosts | null = null;
  let hasError = false;

  try {
    result = await api.get<PaginatedPosts>(
      `/api/tags/${encodeURIComponent(tag)}/posts`,
      {
        query: {
          page,
          limit: 10,
        },
      },
    );
  } catch (error) {
    console.error('Failed to fetch posts by tag:', error);

    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    hasError = true;
  }

  const posts = result?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-10">

      {/* Back to Blog */}
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 transition hover:text-primary-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Blog
      </Link>

      {/* Tag Header */}
      <section className="on-dark rounded-2xl bg-primary-900 px-6 py-12 text-center text-white md:px-12">

        <div className="mx-auto max-w-3xl">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-white/15">
            <Tag className="h-8 w-8" />
          </div>

          <Badge className="mb-4 bg-white/15 text-white">
            Travel Blog Category
          </Badge>

          <h1 className="mb-4 text-3xl font-bold md:text-5xl">
            {tag}
          </h1>

          <p className="text-sm leading-7 text-white/80">
            Explore travel stories, experiences, and guides
            related to {tag}.
          </p>

          <p className="mt-4 text-sm text-white/70">
            {result?.total ?? 0} published stories
          </p>

        </div>

      </section>

      {/* Posts Section */}
      <section className="space-y-6">

        <div>
          <h2 className="text-2xl font-bold text-text">
            Stories about {tag}
          </h2>

          <p className="mt-2 text-sm text-text-muted">
            Discover posts published under this topic.
          </p>
        </div>

        {hasError ? (

          <EmptyState
            icon={BookOpen}
            title="Unable to load posts"
            description="Please check your connection and try again."
          />

        ) : posts.length === 0 ? (

          <EmptyState
            icon={BookOpen}
            title="No posts found"
            description="There are currently no published posts under this tag."
          />

        ) : (

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

            {posts.map((post) => (

              <Card
                key={post._id}
                className="h-full overflow-hidden p-0 transition duration-200 hover:-translate-y-1 hover:shadow-elevated"
              >

                {/* Post Image */}
                <Link
                  href={`/blog/${post._id}`}
                  className="block"
                  aria-label={post.title}
                >
                  <div className="h-52 overflow-hidden bg-primary-100">

                    {post.images?.[0]?.url ? (

                      <img
                        src={post.images[0].url}
                        alt={post.title}
                        className="h-full w-full object-cover transition duration-300 hover:scale-105"
                      />

                    ) : (

                      <div className="flex h-full items-center justify-center">
                        <BookOpen className="h-12 w-12 text-primary-400" />
                      </div>

                    )}

                  </div>
                </Link>

                <div className="flex flex-col p-5">

                  {/* Tags */}
                  <div className="mb-3 flex flex-wrap gap-2">

                    {post.tags?.slice(0, 3).map((postTag) => (

                      <Badge
                        key={postTag}
                        tone="primary"
                      >
                        {postTag}
                      </Badge>

                    ))}

                  </div>

                  {/* Title */}
                  <Link
                    href={`/blog/${post._id}`}
                    className="mb-2 text-lg font-semibold text-text transition hover:text-primary-700"
                  >
                    {post.title}
                  </Link>

                  {/* Description */}
                  <p className="mb-4 line-clamp-3 text-sm leading-6 text-text-muted">
                    {post.excerpt || post.body || 'Read this travel story to discover more.'}
                  </p>

                  {/* Author */}
                  <div className="mb-4 border-t border-border-subtle pt-4">

                    {post.author?._id ? (

                      <Link
                        href={`/blog/authors/${post.author._id}`}
                        className="text-sm font-medium text-text hover:text-primary-700"
                      >
                        {post.author.name || 'Anonymous'}
                      </Link>

                    ) : (

                      <p className="text-sm font-medium text-text">
                        {post.author?.name || 'Anonymous'}
                      </p>

                    )}

                    <div className="mt-2 flex items-center gap-2 text-xs text-text-muted">

                      <CalendarDays className="h-3.5 w-3.5" />

                      {new Date(post.createdAt).toLocaleDateString(
                        'en-US',
                        {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        },
                      )}

                    </div>

                  </div>

                  {/* Engagement */}
                  <div className="mt-auto flex items-center gap-5 text-xs text-text-muted">

                    <span className="flex items-center gap-1">
                      <Heart className="h-4 w-4" />
                      {post.likesCount ?? 0}
                    </span>

                    <span className="flex items-center gap-1">
                      <MessageCircle className="h-4 w-4" />
                      {post.commentsCount ?? 0}
                    </span>

                  </div>

                </div>

              </Card>

            ))}

          </div>

        )}

        {/* Pagination */}
        {result && result.totalPages > 1 && (

          <div className="flex justify-center gap-4 text-sm">

            {result.page > 1 && (
              <Link
                href={`/blog/tags/${encodeURIComponent(tag)}?page=${result.page - 1}`}
                className="rounded-lg bg-primary-700 px-5 py-2 font-medium text-white hover:bg-primary-900"
              >
                Previous
              </Link>
            )}

            {result.page < result.totalPages && (
              <Link
                href={`/blog/tags/${encodeURIComponent(tag)}?page=${result.page + 1}`}
                className="rounded-lg bg-primary-700 px-5 py-2 font-medium text-white hover:bg-primary-900"
              >
                Next
              </Link>
            )}

          </div>

        )}

      </section>

    </div>
  );
}
export default function BlogTagPage(props: TagPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl py-20 text-center">
          Loading travel stories...
        </div>
      }
    >
      <BlogTagContent {...props} />
    </Suspense>
  );
}