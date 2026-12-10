'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './useAuth';

/**
 * If the user was authenticated but the cookie expires (30-min idle, ACC-06),
 * the next /auth/me returns null and useAuth transitions to 'guest'.
 * We detect that transition and force a redirect to /login with a toast.
 */
export function useSessionExpiry() {
  const state = useAuth();
  const router = useRouter();

  useEffect(() => {
    // If we're on a protected page and state becomes 'guest', the layout
    // already redirects. This hook only handles the pre-expiry transition
    // for logged-in users where we want a friendlier message.
    if (state.status === 'guest' && typeof window !== 'undefined') {
      const path = window.location.pathname;
      const isProtected =
        path.startsWith('/profile') ||
        path.startsWith('/bookings') ||
        path.startsWith('/itineraries') ||
        path.startsWith('/notifications') ||
        path.startsWith('/admin') ||
        path.startsWith('/moderator');

      if (isProtected && !path.startsWith('/login')) {
        const url = new URL('/login', window.location.origin);
        url.searchParams.set('next', path);
        url.searchParams.set('expired', '1');
        router.replace(url.pathname + url.search);
      }
    }
  }, [state.status, router]);
}