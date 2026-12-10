'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Skeleton } from '@/components/ui/Skeleton';
import { validateName, validatePassword } from '@/lib/validation';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'EGP', 'AED', 'SAR', 'JPY'];

export default function ProfilePage() {
  const state = useAuth();
  const router = useRouter();
  const { show } = useToast();

  const [isFetchingDetails, setIsFetchingDetails] = useState(true);
  const [profile, setProfile] = useState({
    name: '',
    phone: '',
    preferredCurrency: 'USD',
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [password, setPassword] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  // Fetch full profile details
  useEffect(() => {
    if (state.status !== 'authenticated') return;

    let cancelled = false;
    // isFetchingDetails starts as true, so the skeleton shows until this first load finishes

    // ACC-09: load the saved phone and currency too, so saving the form never resets them
    authApi.getProfile()
      .then((data) => {
        if (cancelled) return;
        setProfile((prev) => ({
          ...prev,
          name: data.name ?? '',
          phone: data.phone ?? '',
          preferredCurrency: data.preferredCurrency ?? prev.preferredCurrency,
        }));
      })
      .catch((err) => {
        if (err.status !== 404) {
          show('error', 'Could not load profile details.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsFetchingDetails(false);
      });

    return () => { cancelled = true; };
  }, [state, show]);

  if (state.status === 'loading' || isFetchingDetails) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (state.status !== 'authenticated') return null;

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const nameErr = validateName(profile.name);
    if (nameErr) next.name = nameErr;
    setProfileErrors(next);
    if (Object.keys(next).length) return;

    setSavingProfile(true);
    try {
      await authApi.updateProfile(profile);
      show('success', 'Profile updated.');
    } catch (err) {
      show('error', err instanceof ApiError ? err.message : 'Update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  const onChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!password.currentPassword)
      next.currentPassword = 'Current password is required.';
    const pwErr = validatePassword(password.newPassword);
    if (pwErr) next.newPassword = pwErr;
    setPasswordErrors(next);
    if (Object.keys(next).length) return;

    setSavingPassword(true);
    try {
      await authApi.changePassword(password);
      setPassword({ currentPassword: '', newPassword: '' });
      show('success', 'Password changed.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setPasswordErrors({ currentPassword: 'Incorrect password.' });
      } else {
        show('error', err instanceof ApiError ? err.message : 'Failed.');
      }
    } finally {
      setSavingPassword(false);
    }
  };

  const onDeactivate = async () => {
    setDeactivating(true);
    try {
      await authApi.deactivateAccount();
      show('success', 'Account deactivated.');
      router.push('/login');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        show(
          'error',
          'You have upcoming confirmed bookings. Cancel them first.',
        );
      } else {
        show('error', err instanceof ApiError ? err.message : 'Failed.');
      }
      setDeactivateOpen(false);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">My profile</h1>
        <p className="text-sm text-text-muted">
          Manage your account settings and preferences.
        </p>
      </div>

      {/* Account info */}
      <Card>
        <h2 className="mb-4 text-base font-semibold text-text">
          Account information
        </h2>
        <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-text-muted">Email</span>
            <p className="text-text">{state.user.email}</p>
          </div>
          <div>
            <span className="text-text-muted">Role</span>
            <p className="text-text">{state.user.role}</p>
          </div>
        </div>
      </Card>

      {/* Edit profile (ACC-09) */}
      <Card>
        <h2 className="mb-4 text-base font-semibold text-text">
          Personal information
        </h2>
        <form onSubmit={onSaveProfile} className="space-y-4" noValidate>
          <Input
            label="Name"
            name="name"
            value={profile.name}
            onChange={(e) =>
              setProfile((p) => ({ ...p, name: e.target.value }))
            }
            error={profileErrors.name}
          />
          <Input
            label="Phone number"
            name="phone"
            type="tel"
            value={profile.phone}
            onChange={(e) =>
              setProfile((p) => ({ ...p, phone: e.target.value }))
            }
          />
          <Select
            label="Preferred currency"
            name="preferredCurrency"
            value={profile.preferredCurrency}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                preferredCurrency: e.target.value,
              }))
            }
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Button type="submit" loading={savingProfile}>
            Save changes
          </Button>
        </form>
      </Card>

      {/* Change password (ACC-08) */}
      <Card>
        <h2 className="mb-4 text-base font-semibold text-text">
          Change password
        </h2>
        <form onSubmit={onChangePassword} className="space-y-4" noValidate>
          <Input
            label="Current password"
            name="currentPassword"
            type="password"
            value={password.currentPassword}
            onChange={(e) =>
              setPassword((p) => ({
                ...p,
                currentPassword: e.target.value,
              }))
            }
            error={passwordErrors.currentPassword}
            autoComplete="current-password"
          />
          <Input
            label="New password"
            name="newPassword"
            type="password"
            value={password.newPassword}
            onChange={(e) =>
              setPassword((p) => ({ ...p, newPassword: e.target.value }))
            }
            error={passwordErrors.newPassword}
            hint="At least 8 characters, with 1 letter and 1 number"
            autoComplete="new-password"
          />
          <Button type="submit" loading={savingPassword}>
            Update password
          </Button>
        </form>
      </Card>

      {/* Deactivate (ACC-12) */}
      <Card className="border-danger/30">
        <h2 className="mb-2 text-base font-semibold text-text">
          Deactivate account
        </h2>
        <p className="mb-4 text-sm text-text-muted">
          Deactivating hides your posts and itineraries and blocks login. Your
          booking history is preserved. You cannot deactivate with upcoming
          confirmed bookings.
        </p>
        <Button
          variant="danger"
          onClick={() => setDeactivateOpen(true)}
        >
          Deactivate my account
        </Button>
      </Card>

      <Modal
        open={deactivateOpen}
        title="Deactivate your account?"
        description="You will be logged out and cannot log in again until reactivated. This cannot be undone from the UI."
        confirmLabel="Yes, deactivate"
        danger
        loading={deactivating}
        onConfirm={onDeactivate}
        onCancel={() => setDeactivateOpen(false)}
      />
    </div>
  );
}