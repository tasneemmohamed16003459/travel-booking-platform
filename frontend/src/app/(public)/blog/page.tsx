import Link from 'next/link';
import {
  Search,
  BookOpen,
  CalendarDays,
  Heart,
  MessageCircle,
} from 'lucide-react';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { api } from '@/lib/api/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import BlogPagination from './components/BlogPagination';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  title: 'Travel Blog | Travel Booking',
  description: 'Discover travel experiences, destination guides, and stories from the travel community.',
};

function getImageUrl(url: string) {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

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

interface BlogPageProps {
  searchParams: Promise<{
    page?: string;
    keyword?: string;
  }>;
}

async function BlogListContent({
  searchParams,
}: BlogPageProps) {
  const params = await searchParams;

  const page = Math.max(1, Number(params.page) || 1);
  const keyword = params.keyword?.trim() || '';

  let result: PaginatedPosts | null = null;
  let hasError = false;

  try {
    result = await api.get<PaginatedPosts>('/api/posts', {
      query: {
        page,
        limit: 10,
        keyword: keyword || undefined,
      },
    });
  } catch (error) {
    console.error('Failed to fetch blog posts:', error);
    hasError = true;
  }

  const posts = result?.items ?? [];

  return (
    <div className="space-y-10">

      {/* Blog Header */}
      <section className="on-dark rounded-2xl bg-primary-900 px-6 py-12 text-white md:px-12 md:py-16">
        <div className="mx-auto max-w-3xl text-center">

          <Badge className="mb-5 bg-white/15 text-white">
            Travel Stories & Inspiration
          </Badge>

          <h1 className="mb-5 text-4xl font-bold tracking-tight md:text-5xl">
            Explore the World Through Stories
          </h1>

          <p className="mx-auto max-w-2xl text-sm leading-7 text-white/80 md:text-base">
            Discover travel experiences, hidden destinations, helpful guides,
            and inspiring stories shared by our travel community.
          </p>

<div className="mt-6">
  <Link
    href="/blog/new"
    className="inline-flex items-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-primary-900 transition hover:bg-white/90"
  >
    + Create Post
  </Link>
</div>
<div className="mt-3">
  <Link href="/blog/my-posts" className="text-sm font-medium text-white underline underline-offset-4">
    Manage my posts
  </Link>
</div>

        </div>
      </section>

      {/* Search Section */}
      <section>
        <form
          action="/blog/search"
          method="GET"
          className="mx-auto flex max-w-2xl gap-2"
        >
          <div className="relative flex-1">

            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted" />

            <input
              type="search"
              name="keyword"
              defaultValue={keyword}
              placeholder="Search travel stories, destinations..."
              className="h-12 w-full rounded-md border border-border-strong bg-white pl-12 pr-4 text-sm outline-none focus:border-primary-500"
            />

          </div>

          <button
            type="submit"
            className="rounded-md bg-primary-700 px-6 text-sm font-semibold text-white transition hover:bg-primary-800"
          >
            Search
          </button>

        </form>
      </section>

      {/* Blog Posts */}
      <section>

        <div className="mb-6 flex items-center justify-between">

          <div>
            <h2 className="text-2xl font-bold text-text">
              {keyword ? 'Search Results' : 'Latest Stories'}
            </h2>

            <p className="mt-1 text-sm text-text-muted">
              {result?.total ?? 0} published posts
            </p>
          </div>

        </div>

        {hasError ? (

          <EmptyState
            icon={BookOpen}
            title="Unable to load blog posts"
            description="Please check your connection and try again."
          />

        ) : posts.length === 0 ? (

          <EmptyState
            icon={BookOpen}
            title="No blog posts found"
            description={
              keyword
                ? 'Try searching with different keywords.'
                : 'There are no published posts available yet.'
            }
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
                  className="group/image block"
                  aria-label={post.title}
                >

                  <div className="h-52 overflow-hidden bg-primary-100">

                    {post.images?.[0]?.url ? (

                      <img
  src={getImageUrl(post.images[0].url)}
  alt={post.title}
  className="h-full w-full object-cover transition duration-300 group-hover/image:scale-105"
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

                    {post.tags?.slice(0, 3).map((tag) => (

                      <Link
                        key={tag}
                        href={`/blog/tags/${encodeURIComponent(tag)}`}
                      >
                        <Badge
                          tone="primary"
                          className="cursor-pointer hover:bg-primary-200"
                        >
                          {tag}
                        </Badge>
                      </Link>

                    ))}

                  </div>

                  {/* Title and Description */}
                  <Link
                    href={`/blog/${post._id}`}
                    className="group/post"
                  >

                    <h3 className="mb-2 line-clamp-2 text-lg font-semibold text-text transition group-hover/post:text-primary-700">
                      {post.title}
                    </h3>

                    <p className="mb-4 line-clamp-3 text-sm leading-6 text-text-muted">
                      {post.excerpt || post.body || 'Read this travel story to discover more.'}
                    </p>

                  </Link>

                  {/* Author */}
                  <div className="mb-4 border-t border-border-subtle pt-4">

                    <p className="text-sm font-medium text-text">
                      {post.author?.name || 'Anonymous'}
                    </p>

                    <div className="mt-1 flex items-center gap-2 text-xs text-text-muted">

                      <CalendarDays className="h-3.5 w-3.5" />

                      {new Date(post.createdAt).toLocaleDateString(
                        'en-US',
                        {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          timeZone: 'UTC',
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

          <BlogPagination
            page={result.page}
            totalPages={result.totalPages}
            keyword={keyword}
          />

        )}

      </section>

    </div>
  );
}
export default function BlogListPage({
  searchParams,
}: BlogPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl py-20 text-center text-text-muted">
          Loading travel stories...
        </div>
      }
    >
      <BlogListContent searchParams={searchParams} />
    </Suspense>
  );
}
