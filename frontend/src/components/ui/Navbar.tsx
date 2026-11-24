'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plane, ChevronDown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/lib/api/auth';
import { Button } from './Button';
import { useToast } from './Toast';

export function Navbar() {
  const state = useAuth();
  const router = useRouter();
  const { show } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const user = state.status === 'authenticated' ? state.user : null;

  const logout = async () => {
    try {
      await authApi.logout();
      show('success', 'Logged out.');
      router.push('/login');
    } catch {
      show('error', 'Logout failed.');
    } finally {
      setMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Plane className="h-5 w-5 text-primary-500" />
          <span className="text-lg font-semibold text-text">Travel Booking</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <Link href="/flights/search" className="text-sm text-text-muted hover:text-text">Flights</Link>
          <Link href="/hotels/search" className="text-sm text-text-muted hover:text-text">Hotels</Link>
          <Link href="/itineraries/public" className="text-sm text-text-muted hover:text-text">Itineraries</Link>
          <Link href="/blog" className="text-sm text-text-muted hover:text-text">Blog</Link>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded px-2 py-1.5 text-sm text-text hover:bg-primary-50"
              >
                <span className="font-medium">{user.email.split('@')[0]}</span>
                <ChevronDown className="h-4 w-4 text-text-muted" />
              </button>
              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-20 mt-1 w-52 rounded-md border border-border-subtle bg-surface p-1 shadow-elevated">
                    <MenuItem href="/profile" onNav={() => setMenuOpen(false)}>
                      Profile
                    </MenuItem>
                    <MenuItem href="/notifications" onNav={() => setMenuOpen(false)}>
                      Notifications
                    </MenuItem>
                    <MenuItem href="/bookings/flights" onNav={() => setMenuOpen(false)}>
                      Flight bookings
                    </MenuItem>
                    <MenuItem href="/bookings/hotels" onNav={() => setMenuOpen(false)}>
                      Hotel bookings
                    </MenuItem>
                    <MenuItem href="/itineraries" onNav={() => setMenuOpen(false)}>
                      My itineraries
                    </MenuItem>
                    <div className="my-1 h-px bg-border-subtle" />
                    <button
                      onClick={logout}
                      className="w-full rounded px-3 py-2 text-left text-sm text-danger hover:bg-danger/10"
                    >
                      Log out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">Log in</Button>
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

function MenuItem({
  href,
  children,
  onNav,
}: {
  href: string;
  children: React.ReactNode;
  onNav: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNav}
      className="block rounded px-3 py-2 text-sm text-text hover:bg-primary-50"
    >
      {children}
    </Link>
  );
}