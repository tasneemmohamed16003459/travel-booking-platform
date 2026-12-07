'use client';

import Link from 'next/link';
import { Plane, Hotel, Map, BookOpen, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { Navbar } from '@/components/ui/Navbar';

export default function HomePage() {
  const state = useAuth();

  const greeting =
    state.status === 'authenticated' && state.user.email
      ? `Welcome back, ${state.user.email.split('@')[0]}!`
      : null;

  const features = [
    {
      title: 'Flights',
      description: 'Search one-way or round-trip and book in seconds.',
      icon: Plane,
      href: '/flights/search',
    },
    {
      title: 'Hotels',
      description: 'Real availability, multi-room bookings, and reviews.',
      icon: Hotel,
      href: '/hotels/search',
    },
    {
      title: 'Itineraries',
      description: 'Day-by-day plans with live budget conversion.',
      icon: Map,
      href: '/itineraries',
    },
    {
      title: 'Community',
      description: 'Discover public itineraries shared by travelers.',
      icon: Users,
      href: '/itineraries/public',
    },
    {
      title: 'Blog',
      description:
        'Explore travel stories, share experiences, and discover travel guides.',
      icon: BookOpen,
      href: '/blog',
    },
  ];

  return (
    <>
    <Navbar />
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

      <section className="container-page grid gap-4 pb-20 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {features.map((feature) => {
          const Icon = feature.icon;

          return (
            <Link
              key={feature.title}
              href={feature.href}
              className="block h-full"
            >
              <Card className="h-full cursor-pointer transition duration-200 hover:-translate-y-1 hover:shadow-elevated">
                <Icon className="mb-3 h-6 w-6 text-primary-500" />

                <h3 className="mb-1 text-base font-semibold text-text">
                  {feature.title}
                </h3>

                <p className="text-sm text-text-muted">
                  {feature.description}
                </p>
              </Card>
            </Link>
          );
        })}
      </section>
    </main>
    </>
  );
}
