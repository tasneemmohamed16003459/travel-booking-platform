'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plane } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { validateEmail } from '@/lib/validation';
import type { CurrentUser } from '@/types/auth';

function homeForRole(role: CurrentUser['role']): string {
  switch (role) {
    case 'Admin':
      return '/admin';
    case 'Airline Moderator':
      return '/moderator/airline';
    case 'Hotel Moderator':
      return '/moderator/hotel';
    default:
      return '/';
  }
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextParam = params.get('next');
  const { show } = useToast();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // ACC-06: session expired → one-time toast on load
  useEffect(() => {
    if (params.get('expired') === '1') {
      show('error', 'Your session expired. Please log in again.');
    }
    // run once per mount — do not re-toast on every param change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const emailErr = validateEmail(form.email);
    if (emailErr) next.email = emailErr;
    if (!form.password) next.password = 'Password is required.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await authApi.login(form.email, form.password);
      // ACC-10: return to the action the user was trying to perform
      const me = await authApi.me();
      const fallback = me ? homeForRole(me.role) : '/';
      router.push(nextParam || fallback);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401)
          show('error', 'Invalid email or password.'); // ACC-04 generic
        else if (err.status === 403)
          show('error', 'Your account is suspended.'); // ACC-16
        else show('error', err.message);
      } else {
        show('error', 'Something went wrong. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <div className="mb-6 flex flex-col items-center gap-2">
        <Plane className="h-7 w-7 text-primary-500" />
        <h1 className="text-xl font-semibold text-text">Welcome back</h1>
        <p className="text-sm text-text-muted">Log in to continue</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          error={errors.email}
          autoComplete="email"
          required
        />
        <Input
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={(e) =>
            setForm((f) => ({ ...f, password: e.target.value }))
          }
          error={errors.password}
          autoComplete="current-password"
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Log in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-text-muted">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="font-medium text-primary-600 underline">
          Sign up
        </Link>
      </p>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <div className="py-12 text-center text-sm text-text-muted">
            Loading…
          </div>
        </Card>
      }
    >
      <LoginForm />
    </Suspense>
  );
}