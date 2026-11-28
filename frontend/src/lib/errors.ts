import { ApiError } from '@/lib/api/client';

export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    const m = (e.details as { message?: string | string[] } | null)?.message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string') return m;
    return e.message;
  }
  return 'Something went wrong. Please try again.';
}