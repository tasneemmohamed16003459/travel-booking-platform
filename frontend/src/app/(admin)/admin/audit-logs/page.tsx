'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Filter } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { ApiError } from '@/lib/api/client';
import { adminApi } from '@/lib/api/admin';
import { formatDate } from '@/lib/utils';
import type { AuditAction, AuditLogEntry, Paginated } from '@/types/admin';

const ACTIONS: AuditAction[] = [
  'Create Moderator',
  'Reset Password',
  'Suspend Account',
  'Reactivate Account',
  'Deactivate Provider',
  'Reactivate Provider',
  'Dismiss Report',
  'Hide Content',
  'Unhide Content',
  'Delete Content',
];

// Red for actions that take something away, green for ones that give it back
function actionTone(action: AuditAction): 'danger' | 'success' | 'primary' | 'neutral' {
  if (['Suspend Account', 'Deactivate Provider', 'Hide Content', 'Delete Content'].includes(action)) {
    return 'danger';
  }
  if (['Reactivate Account', 'Reactivate Provider', 'Unhide Content'].includes(action)) {
    return 'success';
  }
  if (action === 'Create Moderator') return 'primary';
  return 'neutral';
}

// Account targets link to their account page; other targets just show their type and id
const ACCOUNT_TARGETS = ['User', 'Registered User', 'Hotel Moderator', 'Airline Moderator'];

const emptyFilters = { action: '' as AuditAction | '', from: '', to: '' };

// GEN-07: every admin action, newest first, filter by action and date range
export default function AdminAuditLogsPage() {
  // What is in the filter boxes, and what was last applied
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [dateError, setDateError] = useState<string | undefined>();
  const [page, setPage] = useState(1);

  const [result, setResult] = useState<{
    key: string;
    data?: Paginated<AuditLogEntry>;
    error?: string;
  } | null>(null);
  const key = `${page}|${filters.action}|${filters.from}|${filters.to}`;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listAuditLogs({ page, ...filters })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load the audit log.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, page, filters]);

  const loading = result?.key !== key;
  const data = result?.data ?? null;
  const error = !loading ? result?.error : undefined;

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    // GEN-02: catch an impossible range before asking the backend
    if (draft.from && draft.to && draft.from > draft.to) {
      setDateError('"From" must be on or before "To".');
      return;
    }
    setDateError(undefined);
    setPage(1);
    setFilters(draft);
  };

  const clear = () => {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setDateError(undefined);
    setPage(1);
  };

  const hasFilters = !!(filters.action || filters.from || filters.to);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Audit log</h1>
        <p className="text-sm text-text-muted">
          Every admin action: who did it, what they did, and when.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <form onSubmit={apply} className="grid gap-4 sm:grid-cols-2 sm:items-end xl:grid-cols-[2fr_1fr_1fr_auto_auto]">
          <Select
            label="Action"
            name="action"
            value={draft.action}
            onChange={(e) => setDraft((d) => ({ ...d, action: e.target.value as AuditAction | '' }))}
          >
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
          <Input
            label="From"
            name="from"
            type="date"
            value={draft.from}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            error={dateError}
          />
          <Input
            label="To"
            name="to"
            type="date"
            value={draft.to}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
          />
          <Button type="submit">
            <Filter className="h-4 w-4" />
            Apply
          </Button>
          <Button type="button" variant="ghost" onClick={clear} disabled={!hasFilters}>
            Clear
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
          icon={FileText}
          title={hasFilters ? 'No actions match these filters' : 'No admin actions yet'}
          description={
            hasFilters
              ? 'Try another action or a wider date range.'
              : 'Actions such as suspending an account or hiding a post will appear here.'
          }
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Admin</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Target</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((entry) => (
                  <tr key={entry._id} className="border-b border-border-subtle align-top last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-text-muted">
                      {formatDate(entry.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-text">
                      {entry.admin?.name ?? 'Unknown admin'}
                    </td>
                    <td className="px-4 py-3">
                                            <Badge tone={actionTone(entry.action)} className="whitespace-nowrap">
                        {entry.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-text">{entry.targetType}</div>
                      {ACCOUNT_TARGETS.includes(entry.targetType) ? (
                        <Link
                          href={`/admin/accounts/${entry.targetId}`}
                          className="font-mono text-xs text-primary-600 hover:underline"
                        >
                          {entry.targetId}
                        </Link>
                      ) : (
                        <span className="font-mono text-xs text-text-muted">{entry.targetId}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-muted">{entry.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} action{data.total === 1 ? '' : 's'}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}
    </div>
  );
}