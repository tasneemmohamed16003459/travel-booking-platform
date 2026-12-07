'use client';

import Link from 'next/link';
import { Plane, Hotel, Map, BookOpen, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { Footer } from '@/components/ui/Footer';
import { HeroScene } from '@/components/ui/HeroScene';
import { Navbar } from '@/components/ui/Navbar';
import { cn } from '@/lib/utils';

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
      href: '/itineraries/public', 
    },
    {
      title: 'My Bookings',
      description: 'Manage your upcoming flights, hotel stays, and itineraries.',
      icon: Users,
      href: '/bookings/flights',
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
    <main>
      <section className="on-dark relative isolate overflow-hidden bg-primary-900">
        <HeroScene className="absolute inset-x-0 bottom-0 -z-10 h-3/5 w-full lg:h-full" />
        <div className="container-page flex min-h-[34rem] flex-col justify-start pb-56 pt-16 md:min-h-[38rem] md:pt-24">
          {greeting && <p className="mb-3 text-base font-medium text-accent-400">{greeting}</p>}

          <h1 className="max-w-2xl text-4xl font-bold leading-[1.05] text-white sm:text-5xl md:text-6xl">
            Plan, book, and share your next trip
          </h1>

          <p className="mt-5 max-w-md text-lg text-primary-100">
            Flights, hotels, itineraries, and a travel community, all in one place.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/flights/search">
              <Button size="lg" className="bg-accent-400 text-primary-900 hover:bg-accent-100 active:bg-accent-100">
                <Plane className="h-5 w-5" aria-hidden /> Find flights
              </Button>
            </Link>

            <Link href="/hotels/search">
              <Button size="lg" variant="secondary" className="border-transparent">
                <Hotel className="h-5 w-5" aria-hidden /> Find hotels
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Flights and Hotels are the main jobs, so they get the wide cards */}
      <section className="container-page relative -mt-16 grid gap-4 pb-20 md:grid-cols-6">
        {features.map((feature, index) => {
          const Icon = feature.icon;

          return (
            <Link
              key={feature.title}
              href={feature.href}
              className={cn('block rounded-md', index < 2 ? 'md:col-span-3' : 'md:col-span-2')}
            >
              <Card
                className={cn(
                  'flex h-full items-start gap-4 p-6 shadow-elevated transition-colors hover:border-primary-500',
                  index >= 2 && 'md:flex-col lg:flex-row',
                )}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <div>
                  <h2 className="mb-1 text-xl font-bold text-text">{feature.title}</h2>
                  <p className="text-sm text-text-muted">{feature.description}</p>
                </div>
              </Card>
            </Link>
          );
        })}
      </section>
    </main>
    <Footer />
    </>
  );
}
