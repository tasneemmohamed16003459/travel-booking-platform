'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Plane, ChevronDown, Bell, Menu, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/lib/api/auth';
import { notificationsApi } from '@/lib/api/notifications';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types/auth';
import { Button } from './Button';
import { useToast } from './Toast';

const LINKS = [
  ['/flights/search', 'Flights'],
  ['/hotels/search', 'Hotels'],
  ['/itineraries/public', 'Itineraries'],
  ['/blog', 'Blog'],
];

// GEN-16: account links per role. Bookings, itineraries and favourites belong to travellers
// only (the backend answers 403 to anyone else), so admins and moderators get their
// dashboard instead. Profile and Notifications are in the dropdown for everyone.
function roleLinks(role: UserRole): [string, string][] {
  switch (role) {
    case 'Admin':
      return [['/admin', 'Admin dashboard']];
    case 'Hotel Moderator':
      return [['/moderator/hotel', 'Hotel dashboard'], ['/blog/my-posts', 'My blog posts']];
    case 'Airline Moderator':
      return [['/moderator/airline', 'Airline dashboard'], ['/blog/my-posts', 'My blog posts']];
    default:
      return [
        ['/blog/my-posts', 'My blog posts'],
        ['/bookings/flights', 'Flight bookings'],
        ['/bookings/hotels', 'Hotel bookings'],
        ['/itineraries', 'My itineraries'],
        ['/favourites', 'My favourites'],
      ];
  }
}

export function Navbar() {
  const state = useAuth();
  const router = useRouter();
  const { show } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const mobileNavButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuButtonRef = useRef<HTMLButtonElement>(null);
  const user = state.status === 'authenticated' ? state.user : null;

  useEffect(() => {
    if (!user) return;

    let active = true;
    const refreshUnreadCount = () => {
      notificationsApi
        .unreadCount()
        .then(({ unreadCount: count }) => {
          if (active) setUnreadCount(count);
        })
        .catch(() => undefined);
    };

    refreshUnreadCount();
    const intervalId = window.setInterval(refreshUnreadCount, 30_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [user]);

  useEffect(() => {
    if (!mobileNavOpen && !menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      setMobileNavOpen(false);
      setMenuOpen(false);
      if (mobileNavOpen) mobileNavButtonRef.current?.focus();
      else if (menuOpen) accountMenuButtonRef.current?.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, mobileNavOpen]);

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
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-500 text-white">
            <Plane className="h-5 w-5" aria-hidden />
          </span>
          <span className="sr-only whitespace-nowrap font-display text-lg font-bold text-text min-[440px]:not-sr-only">
            Travel Booking
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {/* The current path is only known per request, so prerendered pages start without it */}
          <Suspense fallback={<DesktopLinks />}>
            <ActiveDesktopLinks />
          </Suspense>
        </nav>

        <div className="flex items-center gap-2">
          <button
            ref={mobileNavButtonRef}
            type="button"
            className="rounded p-2 text-text-muted hover:bg-primary-50 md:hidden"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-primary-navigation"
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          {user ? (
            <>
            <Link
              href="/notifications"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              className="relative rounded p-2 text-text-muted hover:bg-primary-50 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-semibold leading-4 text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
            <div className="relative">
              <button
                ref={accountMenuButtonRef}
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded px-2 py-1.5 text-sm text-text hover:bg-primary-50"
              >
                <span className="max-w-28 truncate font-medium sm:max-w-48">{user.email.split('@')[0]}</span>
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
                    {roleLinks(user.role).map(([href, label]) => (
                      <MenuItem key={href} href={href} onNav={() => setMenuOpen(false)}>
                        {label}
                      </MenuItem>
                    ))}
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
            </>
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
      {mobileNavOpen && (
        <nav id="mobile-primary-navigation" className="border-t border-border-subtle bg-surface px-4 py-3 md:hidden" aria-label="Mobile navigation">
          <div className="container-page grid gap-1">
            {[
              ...LINKS,
              ...(user ? [['/notifications', 'Notifications'], ...roleLinks(user.role)] : []),
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileNavOpen(false)}
                className="rounded px-3 py-2 text-sm text-text hover:bg-primary-50"
              >
                {label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

function ActiveDesktopLinks() {
  return <DesktopLinks pathname={usePathname()} />;
}

function DesktopLinks({ pathname = '' }: { pathname?: string }) {
  return LINKS.map(([href, label]) => {
    const active = pathname.startsWith(href.replace('/search', ''));
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'rounded-full px-4 py-2 text-sm font-medium transition-colors',
          active ? 'bg-primary-100 text-primary-800' : 'text-text-muted hover:bg-primary-50 hover:text-text',
        )}
      >
        {label}
      </Link>
    );
  });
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
