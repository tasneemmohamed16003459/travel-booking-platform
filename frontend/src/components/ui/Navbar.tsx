'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { Button } from './Button';
import { Plane } from 'lucide-react';

export function Navbar() {
  const state = useAuth();
  const user = state.status === 'authenticated' ? state.user : null;

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Plane className="h-5 w-5 text-primary-500" />
          <span className="text-lg font-semibold text-text">Travelio</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <Link
            href="/flights/search"
            className="text-sm text-text-muted hover:text-text"
          >
            Flights
          </Link>
          <Link
            href="/hotels/search"
            className="text-sm text-text-muted hover:text-text"
          >
            Hotels
          </Link>
          <Link
            href="/itineraries/public"
            className="text-sm text-text-muted hover:text-text"
          >
            Itineraries
          </Link>
          <Link
            href="/blog"
            className="text-sm text-text-muted hover:text-text"
          >
            Blog
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/profile">
                <Button variant="ghost" size="sm">
                  {user.name.split(' ')[0]}
                </Button>
              </Link>
              <Link href="/notifications">
                <Button variant="secondary" size="sm">
                  Notifications
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Sign up</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}