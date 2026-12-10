'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Ban, KeyRound, RefreshCw, UserCheck } from 'lucide-react';
import { generateTemporaryPassword, TemporaryPasswordBox } from '@/components/admin/TemporaryPassword';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';
import { validatePassword } from '@/lib/validation';
import type { AccountStatus, AdminAccountDetail } from '@/types/admin';

const statusTone: Record<AccountStatus, 'success' | 'danger' | 'neutral'> = {
  Active: 'success',
  Suspended: 'danger',
  Deactivated: 'neutral',
};

// Which pop-up is open (only one at a time)
type Dialog = 'suspend' | 'reactivate' | 'reset' | null;

// One account: details, suspend/reactivate (ACC-15, ACC-16) and password reset (ACC-07a)
export default function AdminAccountDetailPage() {
  // The [id] part of the URL, e.g. /admin/accounts/6af1... → "6af1..."
  const { id } = useParams<{ id: string }>();
  const { show } = useToast();

  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    account?: AdminAccountDetail;
    error?: string;
  } | null>(null);
  const key = `${id}|${refresh}`;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getAccount(id)
      .then((account) => {
        if (!cancelled) setResult({ key, account });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load this account.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, id]);

  const loading = result?.key !== key;
  const account = result?.account;

  // Pop-up state
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  // After a reset: the temporary password to show once
  const [shownPassword, setShownPassword] = useState<string | null>(null);

  const openDialog = (which: Dialog) => {
    setReason('');
    setNewPassword(which === 'reset' ? generateTemporaryPassword() : '');
    setPasswordError(undefined);
    setDialog(which);
  };
  const closeDialog = () => setDialog(null);

  // Runs an action, shows a toast, closes the pop-up and reloads the account.
  // reloadOnError: the shown status may be out of date (e.g. another admin already changed
  // it), so a failure also closes the pop-up and reloads, to show the real status (ACC-15, ACC-16)
  const run = async (action: () => Promise<{ message: string }>, reloadOnError = false) => {
    setBusy(true);
    try {
      const res = await action();
      show('success', res.message);
      setDialog(null);
      setRefresh((n) => n + 1);
      return true;
    } catch (err) {
      show('error', err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      if (reloadOnError) {
        setDialog(null);
        setRefresh((n) => n + 1);
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  // ACC-15, ACC-16: only called from the Confirm button of the pop-up (GEN-03)
  const suspend = () => run(() => adminApi.suspendAccount(id, reason.trim()), true);
  const reactivate = () => run(() => adminApi.reactivateAccount(id, reason.trim()), true);

  // ACC-07a
  const resetPassword = async () => {
    const err = validatePassword(newPassword);
    setPasswordError(err ?? undefined);
    if (err) return;
    const password = newPassword;
    if (await run(() => adminApi.resetPassword(id, password))) setShownPassword(password);
  };

  if (loading && !account) {
    return (
      <Card className="space-y-3">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
      </Card>
    );
  }

  if (!account) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card className="text-sm text-danger">{result?.error ?? 'Account not found.'}</Card>
      </div>
    );
  }

  const isAdmin = account.role === 'Admin';
  const isDeactivated = account.status === 'Deactivated';
  // Admins and closed accounts cannot be changed from here (the backend refuses too)
  const canManage = !isAdmin && !isDeactivated;

  return (
    <div className="space-y-6">
      <BackLink />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text">{account.name}</h1>
          <p className="text-sm text-text-muted">{account.email}</p>
        </div>
        <Badge tone={statusTone[account.status]} className="text-sm">
          {account.status}
        </Badge>
      </div>

      {/* Details */}
      <Card className={loading ? 'opacity-60' : undefined}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Role" value={account.role} />
          <Detail label="Joined" value={formatDate(account.createdAt)} />
          {account.provider && (
            <Detail
              label={`Manages (${account.provider.type})`}
              value={account.provider.name}
            />
          )}
          {account.phone && <Detail label="Phone" value={account.phone} />}
          {account.preferredCurrency && (
            <Detail label="Preferred currency" value={account.preferredCurrency} />
          )}
          {account.mustChangePassword && (
            <Detail label="Password" value="Temporary — must be changed at next login" />
          )}
        </dl>
      </Card>

      {/* Actions */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-text">Actions</h2>
        {!canManage ? (
          <p className="text-sm text-text-muted">
            {isAdmin
              ? 'Admin accounts cannot be suspended or have their password reset here.'
              : 'This account was deactivated by its owner and can no longer be changed.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {account.status === 'Suspended' ? (
              <Button onClick={() => openDialog('reactivate')}>
                <UserCheck className="h-4 w-4" />
                Reactivate account
              </Button>
            ) : (
              <Button variant="danger" onClick={() => openDialog('suspend')}>
                <Ban className="h-4 w-4" />
                Suspend account
              </Button>
            )}
            <Button variant="secondary" onClick={() => openDialog('reset')}>
              <KeyRound className="h-4 w-4" />
              Reset password
            </Button>
          </div>
        )}
      </Card>

      {/* GEN-03: suspending is destructive, so it needs a confirmation */}
      <Modal
        open={dialog === 'suspend'}
        title={`Suspend ${account.name}?`}
        description="They will be logged out and cannot log in until an admin reactivates them. Their bookings stay valid."
        confirmLabel="Suspend"
        danger
        loading={busy}
        onConfirm={suspend}
        onCancel={closeDialog}
      >
        <Input
          label="Reason (optional)"
          name="reason"
          placeholder="Shown in the audit log and the user's notification"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
        />
      </Modal>

      <Modal
        open={dialog === 'reactivate'}
        title={`Reactivate ${account.name}?`}
        description="They will be able to log in again."
        confirmLabel="Reactivate"
        loading={busy}
        onConfirm={reactivate}
        onCancel={closeDialog}
      >
        <Input
          label="Note (optional)"
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
        />
      </Modal>

      <Modal
        open={dialog === 'reset'}
        title={`Reset ${account.name}'s password?`}
        description="Their current password stops working. They must choose a new one at next login."
        confirmLabel="Reset password"
        danger
        loading={busy}
        onConfirm={resetPassword}
        onCancel={closeDialog}
      >
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              label="Temporary password"
              name="temporaryPassword"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={passwordError}
              hint="At least 8 characters, with a letter and a number."
              autoComplete="off"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            className="mb-6"
            onClick={() => setNewPassword(generateTemporaryPassword())}
          >
            <RefreshCw className="h-4 w-4" />
            Generate
          </Button>
        </div>
      </Modal>

      {/* ACC-07a: the new temporary password, shown once */}
      <Modal
        open={shownPassword !== null}
        title="Password reset"
        description={`Give this temporary password to ${account.email}.`}
        confirmLabel="Done"
        cancelLabel="Close"
        onConfirm={() => setShownPassword(null)}
        onCancel={() => setShownPassword(null)}
      >
        {shownPassword && <TemporaryPasswordBox password={shownPassword} />}
      </Modal>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/accounts"
      className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline"
    >
      <ArrowLeft className="h-4 w-4" />
      All accounts
    </Link>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-text">{value}</dd>
    </div>
  );
}