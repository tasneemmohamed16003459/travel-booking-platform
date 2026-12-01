'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlarmClock, TimerOff } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useCountdown } from '@/hooks/useCountdown';
import { forgetHold, mmss } from '@/lib/hotelBookingFormat';
import { cn } from '@/lib/utils';

interface HoldGuardProps {
  holdExpiresAt: string;
  /** Where to send the guest when the hold runs out (room selection, with the same stay). */
  restartHref: string;
  children: React.ReactNode;
}

/**
 * HTL-18: the 10-minute room hold. Shows the time left, warns in the last 2 minutes and,
 * when time is up, hides the page (so nobody pays for released rooms) and sends the
 * guest back to room selection with a clear message. Same look as the flight flow.
 */
export function HoldGuard({ holdExpiresAt, restartHref, children }: HoldGuardProps) {
  const router = useRouter();
  const left = useCountdown(holdExpiresAt);
  const expired = left === 0;
  const urgent = left !== null && left <= 120;

  useEffect(() => {
    if (!expired) return;
    forgetHold();
    const t = setTimeout(() => router.replace(restartHref), 4000);
    return () => clearTimeout(t);
  }, [expired, restartHref, router]);

  if (expired) {
    return (
      <Card className="space-y-2 border-danger" role="alert">
        <p className="flex items-center gap-2 font-medium text-danger">
          <TimerOff className="h-5 w-5" /> Your 10-minute hold has expired and the rooms were released.
        </p>
        <p className="text-sm text-text-muted">You have not been charged. Taking you back to choose your rooms again…</p>
        <Link className="text-sm font-medium text-primary-700 underline" href={restartHref}>
          Choose rooms again now
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 rounded border p-4',
          urgent ? 'border-danger bg-danger/10' : 'border-border bg-surface-muted',
        )}
        role={urgent ? 'alert' : 'status'}
      >
        <p className="flex items-center gap-2 text-sm">
          <AlarmClock className={cn('h-5 w-5', urgent ? 'text-danger' : 'text-primary-600')} />
          Your rooms are held for you. Time left to pay:
        </p>
        <strong className={cn('text-xl tabular-nums', urgent && 'text-danger')} aria-live="off">
          {left === null ? '--:--' : mmss(left)}
        </strong>
        {urgent && (
          <p className="w-full text-sm font-medium text-danger">
            Less than 2 minutes left. Complete your payment now or the rooms will be released.
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
