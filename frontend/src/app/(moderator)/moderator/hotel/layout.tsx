'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

// The shared moderator layout lets both moderator roles in. The hotel pages are
// for Hotel Moderators only, so an Airline Moderator is sent to their own dashboard.
export default function HotelModeratorLayout({ children }: { children: React.ReactNode }) {
  const state = useAuth();
  const router = useRouter();
  const allowed = state.status === 'authenticated' && state.user.role === 'Hotel Moderator';

  useEffect(() => {
    if (state.status === 'authenticated' && state.user.role !== 'Hotel Moderator') {
      router.replace('/moderator/airline');
    }
  }, [state, router]);

  if (!allowed) return <p className="text-text-muted">Checking access…</p>;
  return <>{children}</>;
}
