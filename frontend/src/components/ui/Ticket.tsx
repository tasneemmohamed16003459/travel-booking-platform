import { Plane } from 'lucide-react';
import { cn } from '@/lib/utils';

// A card shaped like a boarding pass: the trip on the left, and a tear-off stub with the
// price and actions. The stub moves below the trip when the card itself is narrow (container
// query), e.g. on phones or next to the sidebar on tablets.
export function Ticket({
  children,
  stub,
  className,
}: {
  children: React.ReactNode;
  stub: React.ReactNode;
  className?: string;
}) {
  const notch = 'absolute h-5 w-5 rounded-full border border-border-subtle bg-[var(--background)]';
  return (
    <div className="@container">
      <article
        className={cn(
          'flex flex-col overflow-hidden rounded-md border border-border-subtle bg-surface shadow-card @2xl:flex-row',
          className,
        )}
      >
        <div className="min-w-0 flex-1 space-y-4 p-5">{children}</div>
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-border p-5 @2xl:w-56 @2xl:flex-col @2xl:flex-nowrap @2xl:items-stretch @2xl:justify-center @2xl:border-l-2 @2xl:border-t-0">
          <span aria-hidden className={cn(notch, '-left-2.5 -top-[11px] @2xl:-left-[11px] @2xl:-top-2.5')} />
          <span aria-hidden className={cn(notch, '-right-2.5 -top-[11px] @2xl:-bottom-2.5 @2xl:-left-[11px] @2xl:right-auto @2xl:top-auto')} />
          {stub}
        </div>
      </article>
    </div>
  );
}

// CAI ----plane---- FRA, with the local time and date at each airport underneath.
// When the card is narrow the airline moves above the codes, so nothing is squeezed.
export function RouteLine({
  from,
  to,
  departs,
  arrives,
  label,
}: {
  from: string;
  to: string;
  departs: string[]; // [date, time]
  arrives: string[];
  label: string;
}) {
  return (
    <div className="grid grid-cols-[auto_1fr_auto] gap-x-4">
      <span className="font-display text-3xl font-bold text-text">{from}</span>
      <span className="flex items-center gap-2 text-primary-500">
        <span className="sr-only">to</span>
        <span aria-hidden className="h-0 flex-1 border-t-2 border-dotted border-primary-300" />
        <Plane className="h-5 w-5 rotate-45" aria-hidden />
        <span aria-hidden className="h-0 flex-1 border-t-2 border-dotted border-primary-300" />
      </span>
      <span className="text-right font-display text-3xl font-bold text-text">{to}</span>
      <LocalTime value={departs} />
      <span className="order-first col-span-3 text-sm text-text-muted @md:order-none @md:col-span-1 @md:text-center">
        {label}
      </span>
      <LocalTime value={arrives} className="col-start-3 text-right" />
    </div>
  );
}

function LocalTime({ value: [date, time], className }: { value: string[]; className?: string }) {
  return (
    <span className={cn('whitespace-nowrap text-sm text-text-muted', className)}>
      <span className="block text-base font-semibold text-text">{time}</span>
      {date}
    </span>
  );
}
