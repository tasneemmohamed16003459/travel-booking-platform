'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plane } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import {
  validateEmail,
  validateName,
  validatePassword,
} from '@/lib/validation';

export default function RegisterPage() {
  const router = useRouter();
  const { show } = useToast();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    consent: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const update = <K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const next: Record<string, string> = {};
    const nameErr = validateName(form.name);
    if (nameErr) next.name = nameErr;
    const emailErr = validateEmail(form.email);
    if (emailErr) next.email = emailErr;
    const pwErr = validatePassword(form.password);
    if (pwErr) next.password = pwErr;
    if (!form.consent) next.consent = 'You must accept the terms to continue.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await authApi.register(form);
      show('success', 'Account created. Please log in.');
      router.push('/login');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409)
          setErrors({ email: 'This email is already registered.' });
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
        <h1 className="text-xl font-semibold text-text">Create your account</h1>
        <p className="text-sm text-text-muted">Start planning your next trip</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="Name"
          name="name"
          value={form.name}
          onChange={(e) => update('name', e.target.value)}
          error={errors.name}
          autoComplete="name"
          required
        />
        <Input
          label="Email"
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          error={errors.email}
          autoComplete="email"
          required
        />
        <Input
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={(e) => update('password', e.target.value)}
          error={errors.password}
          hint="At least 8 characters, with 1 letter and 1 number"
          autoComplete="new-password"
          required
        />

        <label className="flex items-start gap-2 text-sm text-text">
          <input
            type="checkbox"
            checked={form.consent}
            onChange={(e) => update('consent', e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border text-primary-500"
          />
          <span>
            I agree to the Terms of Service and Privacy Policy.
          </span>
        </label>
        {errors.consent && (
          <p className="text-xs text-danger">{errors.consent}</p>
        )}

        <Button type="submit" loading={loading} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-primary-600 underline">
          Log in
        </Link>
      </p>
    </Card>
  );
}