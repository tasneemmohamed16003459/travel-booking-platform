import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  UserRound,
  BookOpen,
  MapPin,
  Plane,
} from 'lucide-react';

import { api, ApiError } from '@/lib/api/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

interface AuthorPost {
  _id: string;
  title: string;
  body: string;
  tags: string[];
  images: {
    url: string;
  }[];
  createdAt: string;
}

interface PublicItinerary {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
  createdAt: string;
  updatedAt: string;
}

interface AuthorProfile {
  name: string;
  joinedAt: string;
  publishedPosts: AuthorPost[];
  publicItineraries: PublicItinerary[];
}

interface AuthorPageProps {
  params: Promise<{
    id: string;
  }>;
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default async function AuthorPage({
  params,
}: AuthorPageProps) {
  const { id } = await params;

  let author: AuthorProfile;

  try {
    author = await api.get<AuthorProfile>(`/api/authors/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    throw error;
  }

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

      {/* Author Information */}
      <section className="on-dark rounded-2xl bg-primary-900 px-6 py-12 text-white md:px-12">

        <div className="mx-auto max-w-3xl text-center">

          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-white/15">
            <UserRound className="h-10 w-10" />
          </div>

          <Badge className="mb-4 bg-white/15 text-white">
            Travel Community Author
          </Badge>

          <h1 className="mb-4 text-3xl font-bold md:text-4xl">
            {author.name}
          </h1>

          <p className="mb-6 text-sm leading-7 text-white/80">
            Discover travel stories and experiences shared by {author.name}.
          </p>

          <div className="flex flex-wrap justify-center gap-6 text-sm text-white/80">

            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              Joined {formatDate(author.joinedAt)}
            </span>

            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              {author.publishedPosts.length} Published Posts
            </span>

          </div>

        </div>

      </section>

      {/* Published Posts */}
      <section className="space-y-6">

        <div>
          <h2 className="text-2xl font-bold text-text">
            Published Stories
          </h2>

          <p className="mt-2 text-sm text-text-muted">
            Explore all published stories by {author.name}.
          </p>
        </div>

        {author.publishedPosts.length === 0 ? (

          <EmptyState
            icon={BookOpen}
            title="No published stories yet"
            description="This author hasn't published any stories yet."
          />

        ) : (

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

            {author.publishedPosts.map((post) => (

              <Link
                key={post._id}
                href={`/blog/${post._id}`}
                className="group block"
              >

                <Card className="h-full overflow-hidden p-0 transition hover:-translate-y-1 hover:shadow-elevated">

                  {/* Post Image */}
                  <div className="flex h-48 items-center justify-center overflow-hidden bg-primary-100">

                    {post.images?.[0]?.url ? (

                      <img
                        src={post.images[0].url}
                        alt={post.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />

                    ) : (

                      <BookOpen className="h-12 w-12 text-primary-400" />

                    )}

                  </div>

                  <div className="flex h-full flex-col p-5">

                    {/* Tags */}
                    <div className="mb-3 flex flex-wrap gap-2">

                      {post.tags?.slice(0, 3).map((tag) => (

                        <Badge key={tag} tone="primary">
                          {tag}
                        </Badge>

                      ))}

                    </div>

                    {/* Title */}
                    <h3 className="mb-3 text-lg font-semibold text-text transition group-hover:text-primary-700">
                      {post.title}
                    </h3>

                    {/* Description */}
                    <p className="mb-4 line-clamp-3 text-sm leading-6 text-text-muted">
                      {post.body || 'Read this travel story to discover more.'}
                    </p>

                    {/* Date */}
                    <div className="mt-auto flex items-center gap-2 border-t border-border-subtle pt-4 text-xs text-text-muted">

                      <CalendarDays className="h-4 w-4" />

                      {formatDate(post.createdAt)}

                    </div>

                  </div>

                </Card>

              </Link>

            ))}

          </div>

        )}

      </section>

      {/* Public Itineraries */}
      <section className="space-y-6">

        <div>
          <h2 className="text-2xl font-bold text-text">
            Public Itineraries
          </h2>

          <p className="mt-2 text-sm text-text-muted">
            Explore public travel itineraries shared by this author.
          </p>
        </div>

        {author.publicItineraries.length === 0 ? (

          <EmptyState
            icon={Plane}
            title="No public itineraries"
            description="This author hasn't shared any public itineraries yet."
          />

        ) : (

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

            {author.publicItineraries.map((itinerary) => (

              <Card key={itinerary._id} className="p-5">

                <h3 className="mb-3 text-lg font-semibold text-text">
                  {itinerary.title}
                </h3>

                <div className="space-y-2 text-sm text-text-muted">

                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />

                    {itinerary.countries?.join(', ') || 'No countries specified'}
                  </div>

                  {itinerary.startDate && (
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4" />

                      Starts {formatDate(itinerary.startDate)}
                    </div>
                  )}

                </div>

                <div className="mt-4">
                  <Badge tone="success">
                    Public
                  </Badge>
                </div>

              </Card>

            ))}

          </div>

        )}

      </section>

    </div>
  );
}