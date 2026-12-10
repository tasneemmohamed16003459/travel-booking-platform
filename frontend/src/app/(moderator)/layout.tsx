'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Footer } from '@/components/ui/Footer';
import { Navbar } from '@/components/ui/Navbar';
import { Sidebar } from '@/components/ui/Sidebar';
import { useAuth } from '@/hooks/useAuth';

export default function ModeratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === 'guest') {
      router.replace('/login');
    } else if (
      state.status === 'authenticated' &&
      state.user.role !== 'Airline Moderator' &&
      state.user.role !== 'Hotel Moderator'
    ) {
      router.replace('/');
    }
  }, [state, router]);

  if (
    state.status !== 'authenticated' ||
    (state.user.role !== 'Airline Moderator' &&
      state.user.role !== 'Hotel Moderator')
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center text-text-muted">
        Checking access…
      </div>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container-page flex flex-col gap-6 py-8 lg:flex-row">
        <Sidebar role={state.user.role} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <Footer />
    </>
  );
}
