'use client';

import Link from 'next/link';
import { Plane, Hotel, Map, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';

export default function HomePage() {
  const state = useAuth();
  
  const greeting =
    state.status === 'authenticated' && state.user.email
      ? `Welcome back, ${state.user.email.split('@')[0]}!`
      : null;

  return (
    <main className="min-h-screen">
      <section className="container-page py-20 text-center">
        {greeting && (
          <p className="mb-3 text-sm font-medium text-primary-600">
            {greeting}
          </p>
        )}
        <h1 className="mx-auto max-w-2xl text-4xl font-semibold tracking-tight text-text md:text-5xl">
          Plan, book, and share your next trip
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-text-muted">
          Flights, hotels, itineraries, and a travel community — all in one
          soft-blue place.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/flights/search">
            <Button size="lg">Find flights</Button>
          </Link>
          <Link href="/hotels/search">
            <Button variant="secondary" size="lg">
              Find hotels
            </Button>
          </Link>
        </div>
      </section>

      <section className="container-page grid gap-4 pb-20 md:grid-cols-4">
        <Card>
          <Plane className="mb-3 h-6 w-6 text-primary-500" />
          <h3 className="mb-1 text-base font-semibold text-text">Flights</h3>
          <p className="text-sm text-text-muted">
            Search one-way or round-trip and book in seconds.
          </p>
        </Card>
        <Card>
          <Hotel className="mb-3 h-6 w-6 text-primary-500" />
          <h3 className="mb-1 text-base font-semibold text-text">Hotels</h3>
          <p className="text-sm text-text-muted">
            Real availability, multi-room bookings, and reviews.
          </p>
        </Card>
        <Card>
          <Map className="mb-3 h-6 w-6 text-primary-500" />
          <h3 className="mb-1 text-base font-semibold text-text">
            Itineraries
          </h3>
          <p className="text-sm text-text-muted">
            Day-by-day plans with live budget conversion.
          </p>
        </Card>
        <Card>
          <BookOpen className="mb-3 h-6 w-6 text-primary-500" />
          <h3 className="mb-1 text-base font-semibold text-text">Community</h3>
          <p className="text-sm text-text-muted">
            Share stories, tips, and public itineraries.
          </p>
        </Card>
      </section>
    </main>
  );
}