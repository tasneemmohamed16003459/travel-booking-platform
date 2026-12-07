'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { EyeOff, Flag, Trash2, X } from 'lucide-react';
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
import { contentText, toPath } from '@/lib/admin-content';
import { formatDate } from '@/lib/utils';
import type {
  AdminReport,
  ContentType,
  Paginated,
  ReportAction,
  ReportResolution,
  ReportStatus,
} from '@/types/admin';

const CONTENT_TYPES: ContentType[] = ['Post', 'Comment', 'Review', 'Itinerary'];

function resolutionTone(resolution?: ReportResolution): 'success' | 'warning' | 'danger' | 'neutral' {
  if (resolution === 'Dismissed') return 'success';
  if (resolution === 'Hidden') return 'warning';
  if (resolution === 'Deleted') return 'danger';
  return 'neutral';
}

// What each action does, shown in the confirmation pop-up (GEN-03)
const ACTION_TEXT: Record<
  ReportAction,
  { title: string; description: string; confirm: string; danger: boolean }
> = {
  dismiss: {
    title: 'Dismiss this report?',
    description: 'The content stays visible. Only this report is closed.',
    confirm: 'Dismiss report',
    danger: false,
  },
  hide: {
    title: 'Hide this content?',
    description:
      'Only its author and admins will be able to see it. Every open report on it is resolved. You can unhide it later.',
    confirm: 'Hide content',
    danger: true,
  },
  delete: {
    title: 'Delete this content?',
    description:
      'It is removed permanently and cannot be restored. Deleting a post also deletes its comments. Every open report on it is resolved.',
    confirm: 'Delete permanently',
    danger: true,
  },
};

// GEN-10: reports made by users, with dismiss / hide / delete
export default function AdminReportsPage() {
  const { show } = useToast();

  const [status, setStatus] = useState<ReportStatus>('Open');
  const [contentType, setContentType] = useState<ContentType | ''>('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);

  const [result, setResult] = useState<{
    key: string;
    data?: Paginated<AdminReport>;
    error?: string;
  } | null>(null);
  const key = `${status}|${contentType}|${page}|${refresh}`;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listReports({ page, status, contentType })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load reports.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, page, status, contentType]);

  const loading = result?.key !== key;
  const data = result?.data ?? null;
  const error = !loading ? result?.error : undefined;

  // The report and action whose confirmation pop-up is open
  const [pending, setPending] = useState<{ report: AdminReport; action: ReportAction } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const openConfirm = (report: AdminReport, action: ReportAction) => {
    setNote('');
    setPending({ report, action });
  };

  // Only called from the Confirm button of the pop-up (GEN-03)
  const confirmAction = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const res = await adminApi.resolveReport(pending.report._id, pending.action, note.trim());
      show('success', res.message);
      setPending(null);
      // If that was the last report on this page, go back one page
      if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      else setRefresh((n) => n + 1);
    } catch (err) {
      show('error', err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const action = pending ? ACTION_TEXT[pending.action] : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Reports</h1>
        <p className="text-sm text-text-muted">
          Content that users reported. Dismiss the report, hide the content, or delete it.
        </p>
      </div>

      {/* Filters: they apply as soon as they change */}
      <Card className="grid gap-4 md:grid-cols-2">
        <Select
          label="Status"
          name="status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ReportStatus);
            setPage(1);
          }}
        >
          <option value="Open">Open</option>
          <option value="Resolved">Resolved</option>
        </Select>
        <Select
          label="Content type"
          name="contentType"
          value={contentType}
          onChange={(e) => {
            setContentType(e.target.value as ContentType | '');
            setPage(1);
          }}
        >
          <option value="">All types</option>
          {CONTENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}s
            </option>
          ))}
        </Select>
      </Card>

      {/* Results */}
      {error ? (
        <Card className="text-sm text-danger">{error}</Card>
      ) : loading && !data ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </Card>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={status === 'Open' ? 'No open reports' : 'No resolved reports'}
          description={
            status === 'Open'
              ? 'Nothing is waiting for review. Reports from users will appear here.'
              : 'Reports you dismiss, hide or delete will appear here.'
          }
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Reported content</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                  <th className="px-4 py-3 font-medium">Reported by</th>
                  <th className="px-4 py-3 font-medium">
                    {status === 'Open' ? 'Actions' : 'Outcome'}
                  </th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((report) => {
                  const content = report.content;
                  const hidden = content?.isHidden === true;
                  return (
                    <tr
                      key={report._id}
                      className="border-b border-border-subtle align-top last:border-0"
                    >
                      {/* What was reported */}
                      <td className="min-w-56 max-w-sm px-4 py-3">
                        <div className="mb-1 flex flex-wrap gap-1">
                          <Badge tone="primary">{report.contentType}</Badge>
                          {hidden && <Badge tone="warning">Hidden</Badge>}
                        </div>
                        {content ? (
                          <Link
                            href={`/admin/moderation/${toPath(report.contentType)}/${report.contentId}`}
                            className="line-clamp-2 text-text hover:text-primary-600 hover:underline"
                          >
                            {contentText(content)}
                          </Link>
                        ) : (
                          <span className="italic text-text-muted">
                            This content no longer exists
                          </span>
                        )}
                      </td>

                      <td className="min-w-40 px-4 py-3 text-text">{report.reason}</td>

                      <td className="px-4 py-3">
                        <div className="text-text">{report.reportedBy?.name ?? 'Deleted user'}</div>
                        <div className="whitespace-nowrap text-xs text-text-muted">
                          {formatDate(report.createdAt)}
                        </div>
                      </td>

                      {/* Open: buttons. Resolved: what happened. */}
                      <td className="px-4 py-3">
                        {report.status === 'Open' ? (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openConfirm(report, 'dismiss')}
                            >
                              <X className="h-4 w-4" />
                              Dismiss
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openConfirm(report, 'hide')}
                              disabled={!content || hidden}
                              title={hidden ? 'Already hidden' : undefined}
                            >
                              <EyeOff className="h-4 w-4" />
                              Hide
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => openConfirm(report, 'delete')}
                              disabled={!content}
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                          </div>
                        ) : (
                          <div>
                            <Badge tone={resolutionTone(report.resolution)}>
                              {report.resolution ?? 'Resolved'}
                            </Badge>
                            {report.resolvedAt && (
                              <div className="mt-1 whitespace-nowrap text-xs text-text-muted">
                                {formatDate(report.resolvedAt)}
                              </div>
                            )}
                            {report.adminNote && (
                              <div className="mt-1 text-xs text-text-muted">
                                Note: {report.adminNote}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} {status.toLowerCase()} report{data.total === 1 ? '' : 's'}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}

      {/* GEN-03: confirmation before dismissing, hiding or deleting */}
      <Modal
        open={pending !== null}
        title={action?.title ?? ''}
        description={action?.description}
        confirmLabel={action?.confirm}
        danger={action?.danger}
        loading={busy}
        onConfirm={confirmAction}
        onCancel={() => setPending(null)}
      >
        {pending?.report.content && (
          <p className="mb-3 rounded-md bg-surface-muted p-3 text-sm text-text">
            <span className="font-medium">{pending.report.contentType}:</span>{' '}
            {contentText(pending.report.content)}
          </p>
        )}
        <Input
          label="Note (optional)"
          name="note"
          placeholder="Saved with the report and in the audit log"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
        />
      </Modal>
    </div>
  );
}