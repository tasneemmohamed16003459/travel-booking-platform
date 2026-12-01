import { Clock, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { HotelCancellationTier } from '@/types/hotels';

interface Policies {
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: HotelCancellationTier[];
  otherCancellations?: string;
}

// PAY-02: the hotel's check-in/out times and cancellation tiers, as accepted for this booking
export function PolicyList({ policies, title = 'Hotel policies' }: { policies: Policies; title?: string }) {
  const tiers = [...policies.cancellationPolicy].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn);
  return (
    <Card className="space-y-4">
      <h2 className="font-semibold text-text">{title}</h2>
      <div className="space-y-1 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <Clock className="h-4 w-4" /> Check-in and check-out
        </p>
        <p className="text-text-muted">
          Check-in from {policies.checkInTime} · Check-out by {policies.checkOutTime}
        </p>
      </div>
      <div className="space-y-1 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <ShieldCheck className="h-4 w-4" /> Cancellation and refunds
        </p>
        {tiers.length === 0 ? (
          <p className="text-text-muted">This hotel gives no refund for cancellations.</p>
        ) : (
          <ul className="list-disc space-y-0.5 pl-5 text-text-muted">
            {tiers.map((t) => (
              <li key={t.daysBeforeCheckIn}>
                Cancel {t.daysBeforeCheckIn} or more days before check-in: <strong>{t.refundPercentage}% refund</strong>
              </li>
            ))}
            <li>{policies.otherCancellations ?? 'Cancellations not covered by a tier above are not refunded'}.</li>
          </ul>
        )}
        <p className="text-xs text-text-subtle">
          The refund is a percentage of the full total. Partial cancellation of single rooms is not possible.
        </p>
      </div>
    </Card>
  );
}
