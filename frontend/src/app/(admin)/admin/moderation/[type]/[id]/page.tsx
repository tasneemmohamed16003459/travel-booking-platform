'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, ShieldAlert, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { contentText } from '@/lib/admin-content';
import { formatDate } from '@/lib/utils';
import type { AdminContentDetail, ContentPathType } from '@/types/admin';

const PATH_TYPES: ContentPathType[] = ['post', 'comment', 'review', 'itinerary'];

type DirectAction = 'hide' | 'unhide' | 'delete';

// What each action does, shown in the confirmation pop-up (GEN-03)
const ACTION_TEXT: Record<
  DirectAction,
  { title: string; description: string; confirm: string; danger: boolean }
> = {
  hide: {
    title: 'Hide this content?',
    description:
      'Only its author and admins will be able to see it. Every open report on it is resolved. You can unhide it later.',
    confirm: 'Hide content',
    danger: true,
  },
  unhide: {
    title: 'Unhide this content?',
    description: 'Everyone will be able to see it again.',
    confirm: 'Unhide content',
    danger: false,
  },
  delete: {
    title: 'Delete this content?',
    description:
      'It is removed permanently and cannot be restored. Deleting a post also deletes its comments. Every open report on it is resolved.',
    confirm: 'Delete permanently',
    danger: true,
  },
};

// GEN-10: "Direct Action" view. One post, comment, review or itinerary, even a hidden one,
// with its reports and buttons to hide, unhide or delete it.
export default function AdminModerationPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const { show } = useToast();
  const validType = PATH_TYPES.includes(type as ContentPathType);

  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: AdminContentDetail;
    error?: string;
  } | null>(null);
  const key = `${type}|${id}|${refresh}`;

  useEffect(() => {
    if (!validType) return;
    let cancelled = false;
    adminApi
      .getContent(type as ContentPathType, id)
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load this content.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, type, id, validType]);

  const loading = validType && result?.key !== key;
  const data = result?.data ?? null;
  const error = !validType ? 'Unknown content type.' : !loading ? result?.error : undefined;

  // The action whose confirmation pop-up is open
  const [pending, setPending] = useState<DirectAction | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const openConfirm = (action: DirectAction) => {
    setReason('');
    setPending(action);
  };

  // Only called from the Confirm button of the pop-up (GEN-03)
  const confirmAction = async () => {
    if (!pending) return;
    const pathType = type as ContentPathType;
    setBusy(true);
    try {
      if (pending === 'delete') {
        const res = await adminApi.deleteContent(pathType, id);
        show('success', res.message);
        // Nothing left to show here, so go back to the reports
        router.push('/admin/reports');
        return;
      }
      const res =
        pending === 'hide'
          ? await adminApi.hideContent(pathType, id, reason.trim())
          : await adminApi.unhideContent(pathType, id, reason.trim());
      show('success', res.message);
      setPending(null);
      setRefresh((n) => n + 1);
    } catch (err) {
      show('error', err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const content = data?.content;
  const hidden = content?.isHidden === true;
  const action = pending ? ACTION_TEXT[pending] : null;
  // The main text: a post's body, a comment's text or a review's comment (the title is shown above it)
  const text = content ? (content.body ?? content.comment) : undefined;
  const openReports = data?.reports.filter((r) => r.status === 'Open').length ?? 0;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/reports"
        className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to reports
      </Link>

      {error ? (
        <EmptyState
          icon={ShieldAlert}
          title="This content can't be shown"
          description={`${error} It may have been deleted already.`}
        />
      ) : loading || !data || !content ? (
        <Card className="space-y-3">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-20" />
        </Card>
      ) : (
        <>
          {/* The content itself */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  <Badge tone="primary">{data.type}</Badge>
                  {hidden ? (
                    <Badge tone="warning">Hidden</Badge>
                  ) : (
                    <Badge tone="success">Visible</Badge>
                  )}
                  {openReports > 0 && (
                    <Badge tone="danger">
                      {openReports} open report{openReports === 1 ? '' : 's'}
                    </Badge>
                  )}
                </div>
                <h1 className="text-2xl font-semibold text-text">
                  {content.title ? String(content.title) : contentText(content)}
                </h1>
                {typeof content.createdAt === 'string' && (
                  <p className="text-sm text-text-muted">
                    Created {formatDate(content.createdAt)}
                  </p>
                )}
              </div>

              {/* Direct actions */}
              <div className="flex flex-wrap gap-2">
                {hidden ? (
                  <Button variant="secondary" onClick={() => openConfirm('unhide')}>
                    <Eye className="h-4 w-4" />
                    Unhide
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => openConfirm('hide')}>
                    <EyeOff className="h-4 w-4" />
                    Hide
                  </Button>
                )}
                <Button variant="danger" onClick={() => openConfirm('delete')}>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              </div>
            </div>

            {typeof content.rating === 'number' && (
              <p className="flex items-center gap-1 text-sm text-text">
                <Star className="h-4 w-4 fill-accent-500 text-accent-500" />
                {content.rating} / 5
              </p>
            )}
            {text && (
              <p className="whitespace-pre-wrap rounded-md bg-surface-muted p-4 text-sm text-text">
                {String(text)}
              </p>
            )}
          </Card>

          {/* Every report made about it */}
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold text-text">Reports ({data.reports.length})</h2>
            {data.reports.length === 0 ? (
              <p className="text-sm text-text-muted">Nobody has reported this content.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {data.reports.map((report) => (
                  <li
                    key={report._id}
                    className="flex flex-wrap items-start justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-sm text-text">{report.reason}</p>
                      <p className="text-xs text-text-muted">
                        {report.reportedBy?.name ?? 'Deleted user'} ·{' '}
                        {formatDate(report.createdAt)}
                      </p>
                      {report.adminNote && (
                        <p className="mt-1 text-xs text-text-muted">Note: {report.adminNote}</p>
                      )}
                    </div>
                    {report.status === 'Open' ? (
                      <Badge tone="danger">Open</Badge>
                    ) : (
                      <Badge tone="neutral">{report.resolution ?? 'Resolved'}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {/* GEN-03: confirmation before hiding, unhiding or deleting */}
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
        {pending !== 'delete' && (
          <Input
            label="Reason (optional)"
            name="reason"
            placeholder="Saved in the audit log"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
          />
        )}
      </Modal>
    </div>
  );
}