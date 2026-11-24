'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** If provided, only these roles are allowed. */
  allow?: UserRole[];
  /** Where to send wrong-role users. Defaults to home. */
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  allow,
  redirectTo = '/',
}: ProtectedRouteProps) {
  const state = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status === 'guest') {
      const url = new URL('/login', window.location.origin);
      url.searchParams.set('next', pathname);
      router.replace(url.pathname + url.search);
      return;
    }
    if (
      state.status === 'authenticated' &&
      allow &&
      !allow.includes(state.user.role)
    ) {
      router.replace(redirectTo);
    }
  }, [state, allow, redirectTo, pathname, router]);

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-text-muted">
        Checking access…
      </div>
    );
  }

  if (state.status === 'guest') return null;

  if (allow && !allow.includes(state.user.role)) return null;

  return <>{children}</>;
}