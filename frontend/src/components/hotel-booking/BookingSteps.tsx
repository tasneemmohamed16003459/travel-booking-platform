import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = ['Rooms', 'Guests', 'Review', 'Payment', 'Confirmed'] as const;
export type HotelStep = (typeof STEPS)[number];

// Where the guest is in the hotel booking flow. Plain markup, so it renders on the server.
export function BookingSteps({ current }: { current: HotelStep }) {
  const at = STEPS.indexOf(current);
  return (
    <ol className="flex items-center gap-1 overflow-x-auto pb-1 text-xs sm:gap-2 sm:text-sm" aria-label="Booking steps">
      {STEPS.map((s, i) => (
        <li key={s} className="flex shrink-0 items-center gap-1 sm:gap-2" aria-current={i === at ? 'step' : undefined}>
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full border text-xs font-medium',
              i < at && 'border-success bg-success text-text-inverse',
              i === at && 'border-primary-600 bg-primary-600 text-text-inverse',
              i > at && 'border-border text-text-subtle',
            )}
          >
            {i < at ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span className={cn(i === at ? 'font-medium text-text' : 'text-text-muted', i !== at && 'hidden sm:inline')}>
            {s}
          </span>
          {i < STEPS.length - 1 && <span className="mx-1 h-px w-4 bg-border sm:w-8" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}
