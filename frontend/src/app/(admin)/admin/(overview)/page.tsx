'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  CircleDollarSign,
  Flag,
  type LucideIcon,
  ScrollText,
  Users,
} from 'lucide-react';
import { AdminOverviewSkeleton } from '@/components/admin/AdminOverviewSkeleton';
import { auditActionTone } from '@/components/admin/auditActionTone';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { adminApi } from '@/lib/api/admin';
import { formatDate, formatMoney } from '@/lib/utils';
import type { AuditLogEntry } from '@/types/admin';

// Each number loads on its own, so one failed request does not hide the others
type Stat<T> = { value: T } | { error: true };

interface Overview {
  accounts: Stat<number>;
  bookings: Stat<number>;
  revenue: Stat<{ amount: number; currency: string }>;
  openReports: Stat<number>;
  recent: Stat<AuditLogEntry[]>;
}

const RECENT_COUNT = 5;

// The part of a response a card needs, or an error if that request failed
function pick<R, T>(result: PromiseSettledResult<R>, select: (response: R) => T): Stat<T> {
  return result.status === 'fulfilled' ? { value: select(result.value) } : { error: true };
}

const QUICK_LINKS: { href: string; title: string; description: string; icon: LucideIcon }[] = [
  { href: '/admin/accounts', title: 'Accounts', description: 'Users and moderators: suspend, reactivate or reset a password.', icon: Users },
  { href: '/admin/bookings', title: 'Bookings', description: 'Every hotel and flight booking on the platform.', icon: CalendarCheck },
  { href: '/admin/reports', title: 'Reports', description: 'Posts, comments, reviews and itineraries users reported.', icon: Flag },
  { href: '/admin/audit-logs', title: 'Audit log', description: 'Every action an admin has taken, newest first.', icon: ScrollText },
];

// The admin home page: platform totals, shortcuts and the latest admin actions
export default function AdminOverviewPage() {
  const [data, setData] = useState<Overview | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      adminApi.listAccounts({}),
      adminApi.listBookings({}),
      // ACC-17's list is paginated (10 a page), so revenue comes from the analytics
      // endpoint, which totals every booking on the server: price minus refunds (BON-01)
      adminApi.getAnalytics({}),
      adminApi.listReports({ status: 'Open' }),
      adminApi.listAuditLogs({}),
    ]).then(([accounts, bookings, analytics, reports, logs]) => {
      if (cancelled) return;
      setData({
        accounts: pick(accounts, (r) => r.total),
        bookings: pick(bookings, (r) => r.total),
        revenue: pick(analytics, (r) => ({ amount: r.totals.revenue, currency: r.currency })),
        openReports: pick(reports, (r) => r.total),
        recent: pick(logs, (r) => r.items.slice(0, RECENT_COUNT)),
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) return <AdminOverviewSkeleton />;

  const stats: { label: string; icon: LucideIcon; stat: Stat<string>; hint: string }[] = [
    { label: 'Accounts', icon: Users, stat: mapStat(data.accounts, String), hint: 'Users, moderators and admins' },
    { label: 'Bookings', icon: CalendarCheck, stat: mapStat(data.bookings, String), hint: 'Hotel and flight, any status' },
    {
      label: 'Revenue',
      icon: CircleDollarSign,
      stat: mapStat(data.revenue, (r) => formatMoney(r.amount, r.currency)),
      hint: 'Confirmed and completed, minus refunds',
    },
    { label: 'Open reports', icon: Flag, stat: mapStat(data.openReports, String), hint: 'Waiting for an admin' },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Overview</h1>
        <p className="text-sm text-text-muted">The platform at a glance.</p>
      </div>

      {/* Quick stats */}
      <section aria-label="Platform totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, icon: Icon, stat, hint }) => (
          <Card key={label} className="space-y-1">
            <p className="flex items-center gap-2 text-sm font-medium text-text-muted">
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </p>
            {'value' in stat ? (
              <p className="text-2xl font-semibold text-text">{stat.value}</p>
            ) : (
              <p className="text-sm text-danger">Could not load</p>
            )}
            <p className="text-xs text-text-subtle">{hint}</p>
          </Card>
        ))}
      </section>

      {/* Quick links */}
      <section aria-label="Shortcuts" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_LINKS.map(({ href, title, description, icon: Icon }) => (
          <Card key={href} className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-semibold text-text">
              <Icon className="h-5 w-5 text-primary-600" aria-hidden />
              {title}
            </h2>
            <p className="flex-1 text-sm text-text-muted">{description}</p>
            <Link href={href} className="self-start" tabIndex={-1}>
              <Button variant="secondary" size="sm" aria-label={`Open ${title}`}>
                Open
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </Card>
        ))}
      </section>

      {/* Recent activity */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-text">Recent admin activity</h2>
          <Link href="/admin/audit-logs" className="text-sm text-primary-700 hover:underline">
            View all
          </Link>
        </div>
        {'error' in data.recent ? (
          <p className="text-sm text-danger">Could not load the recent activity.</p>
        ) : data.recent.value.length === 0 ? (
          <p className="text-sm text-text-muted">No admin actions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Admin</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.value.map((log) => (
                  <tr key={log._id} className="border-b border-border-subtle last:border-0">
                    <td className="px-4 py-3 text-text-muted">
                      {formatDate(log.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-text">{log.admin?.name ?? 'Deleted admin'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={auditActionTone(log.action)}>{log.action}</Badge>
                    </td>
                    <td className="wrap-anywhere px-4 py-3 text-text-muted">{log.details ?? log.targetType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function mapStat<T>(stat: Stat<T>, format: (value: T) => string): Stat<string> {
  return 'value' in stat ? { value: format(stat.value) } : stat;
}
