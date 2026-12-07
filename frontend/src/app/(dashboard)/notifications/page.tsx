'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { ApiError } from '@/lib/api/client';
import {
  notificationsApi,
  type Notification,
} from '@/lib/api/notifications';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const { show } = useToast();

  const loadNotifications = useCallback(async (requestedPage: number) => {
    setLoading(true);
    setError('');
    try {
      const result = await notificationsApi.list(requestedPage);
      setNotifications(result.notifications);
      setTotalPages(result.pagination.totalPages);
      setPage(requestedPage);
    } catch (loadError) {
      setError(
        loadError instanceof ApiError
          ? loadError.message
          : 'Could not load notifications. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const startLoading = async () => {
      await Promise.resolve();
      if (active) void loadNotifications(1);
    };
    void startLoading();
    return () => { active = false; };
  }, [loadNotifications]);

  const markAsRead = async (notification: Notification) => {
    setUpdatingId(notification._id);
    try {
      await notificationsApi.markAsRead(notification._id);
      setNotifications((current) =>
        current.map((item) =>
          item._id === notification._id ? { ...item, isRead: true } : item,
        ),
      );
      show('success', 'Notification marked as read.');
    } catch (updateError) {
      show(
        'error',
        updateError instanceof ApiError
          ? updateError.message
          : 'Could not update this notification.',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-3">
        <Bell className="h-6 w-6 text-primary-500" aria-hidden="true" />
        <h1 className="text-2xl font-semibold text-text">Notifications</h1>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading notifications">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-24 animate-pulse rounded-lg bg-surface-muted" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-danger/30 bg-surface p-6 text-center" role="alert">
          <p className="mb-4 text-sm text-danger">{error}</p>
          <Button variant="secondary" onClick={() => void loadNotifications(page)}>
            Try again
          </Button>
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-surface px-6 py-12 text-center">
          <Bell className="mx-auto mb-3 h-8 w-8 text-text-subtle" aria-hidden="true" />
          <p className="font-medium text-text">You’re all caught up</p>
          <p className="mt-1 text-sm text-text-muted">New booking and account updates will appear here.</p>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {notifications.map((notification) => (
              <li
                key={notification._id}
                className={`rounded-lg border bg-surface p-4 ${notification.isRead ? 'border-border-subtle' : 'border-primary-300'}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium text-text">{notification.type}</p>
                    <p className="mt-1 text-sm text-text-muted">{notification.message}</p>
                    <time className="mt-2 block text-xs text-text-subtle" dateTime={notification.createdAt}>
                      {new Date(notification.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {!notification.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={updatingId === notification._id}
                      onClick={() => void markAsRead(notification)}
                      aria-label={`Mark ${notification.type} as read`}
                    >
                      <Check className="mr-1 h-4 w-4" aria-hidden="true" />
                      Mark read
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <Button variant="secondary" disabled={page <= 1} onClick={() => void loadNotifications(page - 1)}>
                Previous
              </Button>
              <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => void loadNotifications(page + 1)}>
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
