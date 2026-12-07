'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, UserPlus, Users } from 'lucide-react';
import { CreateModeratorModal } from '@/components/admin/CreateModeratorModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { adminApi } from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';
import type { AccountStatus, AdminAccount, Paginated } from '@/types/admin';
import type { UserRole } from '@/types/auth';

const ROLES: UserRole[] = ['Registered User', 'Hotel Moderator', 'Airline Moderator', 'Admin'];
const STATUSES: AccountStatus[] = ['Active', 'Suspended', 'Deactivated'];

// Colour of the status badge
const statusTone: Record<AccountStatus, 'success' | 'danger' | 'neutral'> = {
  Active: 'success',
  Suspended: 'danger',
  Deactivated: 'neutral',
};

// ACC-14: paginated list of all accounts, search by name or email, filter by role and status
export default function AdminAccountsPage() {
  // What the admin has typed in the search box (sent only when they press Search)
  const [searchInput, setSearchInput] = useState('');
  // The filters actually used for the request
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [status, setStatus] = useState<AccountStatus | ''>('');
  const [page, setPage] = useState(1);
    // Bumped after a change (e.g. a new moderator) to fetch the list again
  const [refresh, setRefresh] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  // The last answer from the backend, labelled with the filters it was for
  const [result, setResult] = useState<{
    key: string;
    data?: Paginated<AdminAccount>;
    error?: string;
  } | null>(null);

  // One label for the current filters; when it changes, the list must be fetched again
  const key = `${page}|${search}|${role}|${status}|${refresh}`;
  useEffect(() => {
    // If the filters change before this answer arrives, the old answer is ignored
    let cancelled = false;
    adminApi
      .listAccounts({ page, search, role, status })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load accounts.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
    }, [key, page, search, role, status, refresh]);

  // Still waiting for the answer to the current filters?
  const loading = result?.key !== key;
  // Keep showing the previous page while the next one loads (dimmed), instead of flashing
  const data = result?.data ?? null;
  const error = !loading ? result?.error : undefined;

  // A new search or filter always starts again from page 1
  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-text">Accounts</h1>
          <p className="text-sm text-text-muted">
                       Every user, moderator and admin on the platform.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Create moderator
        </Button>
      </div>

      <CreateModeratorModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => setRefresh((n) => n + 1)}
      />

      {/* Filters */}
      <Card>
        <form onSubmit={onSearch} className="grid gap-4 sm:grid-cols-2 sm:items-end xl:grid-cols-[2fr_1fr_1fr_auto]">
          <Input
            label="Search"
            name="search"
            placeholder="Name or email"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Select
            label="Role"
            name="role"
            value={role}
            onChange={(e) => {
              setPage(1);
              setRole(e.target.value as UserRole | '');
            }}
          >
            <option value="">All roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
          <Select
            label="Status"
            name="status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value as AccountStatus | '');
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Button type="submit">
            <Search className="h-4 w-4" />
            Search
          </Button>
        </form>
      </Card>

      {/* Results */}
      {error ? (
        <Card className="text-sm text-danger">{error}</Card>
      ) : loading && !data ? (
        <Card className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </Card>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No accounts found"
          description="Try a different search or clear the filters."
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((account) => (
                  <tr key={account._id} className="border-b border-border-subtle last:border-0">
                    <td className="px-4 py-3 font-medium text-text">{account.name}</td>
                    <td className="wrap-anywhere px-4 py-3 text-text-muted">{account.email}</td>
                    <td className="px-4 py-3 text-text-muted">{account.role}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone[account.status]}>{account.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-text-muted">{formatDate(account.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/accounts/${account._id}`}
                        className="text-primary-600 hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} account{data.total === 1 ? '' : 's'}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}
    </div>
  );
}