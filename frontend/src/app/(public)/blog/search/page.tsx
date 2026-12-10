import Link from 'next/link';
import {
  Search,
  BookOpen,
  CalendarDays,
  Heart,
  MessageCircle,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

import { api } from '@/lib/api/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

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

interface SearchPageProps {
  searchParams: Promise<{
    keyword?: string;
    page?: string;
  }>;
}

export default async function BlogSearchPage({
  searchParams,
}: SearchPageProps) {
  const params = await searchParams;

  const keyword = params.keyword?.trim() || '';
  const page = Math.max(1, Number(params.page) || 1);

  let result: PaginatedPosts | null = null;
  let hasError = false;

  if (keyword) {
    try {
      result = await api.get<PaginatedPosts>('/api/posts', {
        query: {
          keyword,
          page,
          limit: 10,
        },
      });
    } catch (error) {
      console.error('Failed to search blog posts:', error);
      hasError = true;
    }
  }

  const posts = result?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-10">

      {/* Back to Blog */}
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Blog
      </Link>

      {/* Search Header */}
      <section className="on-dark rounded-2xl bg-primary-900 px-6 py-12 text-center text-white md:px-12">

        <div className="mx-auto max-w-3xl">

          <Search className="mx-auto mb-5 h-12 w-12" />

          <h1 className="mb-4 text-3xl font-bold md:text-5xl">
            Search Travel Stories
          </h1>

          <p className="text-sm leading-7 text-white/80">
            Discover travel experiences, destinations, guides,
            and stories from our community.
          </p>

        </div>

      </section>

      {/* Search Form */}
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
              placeholder="Search titles, tags, authors..."
              className="h-12 w-full rounded-md border border-border-strong bg-white pl-12 pr-4 text-sm outline-none focus:border-primary-500"
              required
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

      {/* Search Results */}
      <section className="space-y-6">

        {keyword && (
          <div>

            <h2 className="text-2xl font-bold text-text">
              Search Results
            </h2>

            <p className="mt-2 text-sm text-text-muted">
              {result?.total ?? 0} results for &quot;{keyword}&quot;
            </p>

          </div>
        )}

        {!keyword ? (

          <EmptyState
            icon={Search}
            title="Start searching"
            description="Enter a keyword to discover travel stories."
          />

        ) : hasError ? (

          <EmptyState
            icon={BookOpen}
            title="Unable to perform search"
            description="Please check your connection and try again."
          />

        ) : posts.length === 0 ? (

          <EmptyState
            icon={BookOpen}
            title="No results found"
            description="Try searching with different keywords."
          />

        ) : (

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

            {posts.map((post) => (

              <Link
                key={post._id}
                href={`/blog/${post._id}`}
                className="group block"
              >

                <Card className="h-full overflow-hidden p-0 transition duration-200 hover:-translate-y-1 hover:shadow-elevated">

                  {/* Post Image */}
                  <div className="h-52 overflow-hidden bg-primary-100">

                    {post.images?.[0]?.url ? (

                      <img
  src={getImageUrl(post.images[0].url)}
  alt={post.title}
  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
/>

                    ) : (

                      <div className="flex h-full items-center justify-center">
                        <BookOpen className="h-12 w-12 text-primary-400" />
                      </div>

                    )}

                  </div>

                  <div className="flex flex-col p-5">

                    {/* Tags */}
                    <div className="mb-3 flex flex-wrap gap-2">

                      {post.tags?.slice(0, 3).map((tag) => (

                        <Badge key={tag} tone="primary">
                          {tag}
                        </Badge>

                      ))}

                    </div>

                    {/* Title */}
                    <h3 className="mb-2 line-clamp-2 text-lg font-semibold text-text transition group-hover:text-primary-700">
                      {post.title}
                    </h3>

                    {/* Description */}
                    <p className="mb-4 line-clamp-3 text-sm leading-6 text-text-muted">
                      {post.excerpt || post.body || 'Read this travel story to discover more.'}
                    </p>

                    {/* Author */}
<div className="mb-4 border-t border-border-subtle pt-4">

  <p className="text-sm font-medium text-text">
    {post.author?.name || 'Anonymous'}
  </p>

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

              </Link>

            ))}

          </div>

        )}

        {/* Pagination */}
        {result && result.totalPages > 1 && (

          <div className="flex items-center justify-center gap-6 pt-4">

            {page > 1 && (

              <Link
                href={`/blog/search?keyword=${encodeURIComponent(keyword)}&page=${page - 1}`}
                className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-text hover:bg-surface-subtle"
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </Link>

            )}

            <span className="text-sm text-text-muted">
              Page {result.page} of {result.totalPages}
            </span>

            {page < result.totalPages && (

              <Link
                href={`/blog/search?keyword=${encodeURIComponent(keyword)}&page=${page + 1}`}
                className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-text hover:bg-surface-subtle"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </Link>

            )}

          </div>

        )}

      </section>

    </div>
  );
}
