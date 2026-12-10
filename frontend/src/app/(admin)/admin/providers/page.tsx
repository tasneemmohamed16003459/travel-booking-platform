'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Hotel, Plane, Power, PowerOff, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import type { AdminProvider, Paginated, ProviderPathType } from '@/types/admin';

type StatusFilter = 'active' | 'inactive' | '';

// ACC-15: hotels and airlines, including deactivated ones, with deactivate/reactivate
export default function AdminProvidersPage() {
  const { show } = useToast();

  const [type, setType] = useState<ProviderPathType>('hotel');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);

  const [result, setResult] = useState<{
    key: string;
    data?: Paginated<AdminProvider>;
    error?: string;
  } | null>(null);
  const key = `${type}|${page}|${search}|${status}|${refresh}`;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listProviders({ type, page, search, status })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load providers.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, type, page, search, status]);

  const loading = result?.key !== key;
  const data = result?.data ?? null;
  const error = !loading ? result?.error : undefined;

  // The provider whose deactivate/reactivate pop-up is open
  const [target, setTarget] = useState<AdminProvider | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const openConfirm = (provider: AdminProvider) => {
    setReason('');
    setTarget(provider);
  };

  // Only called from the Confirm button of the pop-up (GEN-03)
  const confirmChange = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const res = target.isActive
        ? await adminApi.deactivateProvider(target.type, target._id, reason.trim())
        : await adminApi.reactivateProvider(target.type, target._id, reason.trim());
      show('success', res.message);
      setTarget(null);
      setRefresh((n) => n + 1);
    } catch (err) {
      show('error', err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      // ACC-16: the row may be out of date (e.g. another admin already changed it), so close
      // the pop-up and reload the list to show the provider's real status
      setTarget(null);
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  // Switching between hotels and airlines starts a fresh list
  const switchType = (next: ProviderPathType) => {
    setType(next);
    setPage(1);
    setSearch('');
    setSearchInput('');
    setStatus('');
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const noun = type === 'hotel' ? 'hotel' : 'airline';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Providers</h1>
        <p className="text-sm text-text-muted">
          Deactivated providers are hidden from search. Their confirmed bookings stay valid.
        </p>
      </div>

      {/* Hotels / Airlines tabs */}
      <div className="flex gap-2" role="tablist">
        {(['hotel', 'airline'] as const).map((t) => {
          const Icon = t === 'hotel' ? Hotel : Plane;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={type === t}
              onClick={() => switchType(t)}
              className={cn(
                'inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-medium transition-colors',
                type === t
                  ? 'bg-primary-100 text-primary-800'
                  : 'text-text-muted hover:bg-primary-50 hover:text-text',
              )}
            >
              <Icon className="h-4 w-4" />
              {t === 'hotel' ? 'Hotels' : 'Airlines'}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Card>
        <form onSubmit={onSearch} className="grid gap-4 md:grid-cols-[2fr_1fr_auto] md:items-end">
          <Input
            label="Search"
            name="search"
            placeholder={`${noun === 'hotel' ? 'Hotel' : 'Airline'} name`}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Select
            label="Status"
            name="status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value as StatusFilter);
            }}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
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
          icon={Building2}
          title={`No ${noun}s found`}
          description="Try a different search or status."
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Moderator</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((provider) => (
                  <tr key={provider._id} className="border-b border-border-subtle last:border-0">
                    <td className="px-4 py-3 font-medium text-text">
                      {provider.name}
                      {provider.code && (
                        <span className="ml-2 text-xs text-text-muted">{provider.code}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-muted">{provider.location || '—'}</td>
                    <td className="px-4 py-3">
                      {provider.moderator ? (
                        <Link
                          href={`/admin/accounts/${provider.moderator._id}`}
                          className="text-primary-600 hover:underline"
                        >
                          {provider.moderator.name}
                        </Link>
                      ) : (
                        <span className="text-text-subtle">No moderator</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={provider.isActive ? 'success' : 'neutral'}>
                        {provider.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {provider.isActive ? (
                        <Button variant="secondary" size="sm" onClick={() => openConfirm(provider)}>
                          <PowerOff className="h-4 w-4" />
                          Deactivate
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => openConfirm(provider)}>
                          <Power className="h-4 w-4" />
                          Reactivate
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} {noun}
            {data.total === 1 ? '' : 's'}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}

      {/* GEN-03: confirmation before deactivating or reactivating */}
      <Modal
        open={target !== null}
        title={target?.isActive ? `Deactivate ${target?.name}?` : `Reactivate ${target?.name}?`}
        description={
          target?.isActive
            ? 'It will be hidden from search and no new bookings can be made. Existing confirmed bookings stay valid. Its moderator gets an in-app notice.'
            : 'It will appear in search again. Its moderator gets an in-app notice.'
        }
        confirmLabel={target?.isActive ? 'Deactivate' : 'Reactivate'}
        danger={target?.isActive}
        loading={busy}
        onConfirm={confirmChange}
        onCancel={() => setTarget(null)}
      >
        <Input
          label="Reason (optional)"
          name="reason"
          placeholder="Shown in the audit log and the moderator's notification"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
        />
      </Modal>
    </div>
  );
}