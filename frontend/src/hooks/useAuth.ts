'use client';

import { useEffect, useState } from 'react';
import { authApi } from '@/lib/api/auth';
import type { CurrentUser } from '@/types/auth';

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'authenticated'; user: CurrentUser }
  | { status: 'guest'; user: null };

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    status: 'loading',
    user: null,
  });

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((user) => {
        if (cancelled) return;
        setState(
          user
            ? { status: 'authenticated', user }
            : { status: 'guest', user: null },
        );
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'guest', user: null });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}