'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plane, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { errorText } from '@/lib/errors';
import type { MyFlight, Page } from '@/types/moderator-airline';

const tone = (status: string) =>
  status === 'scheduled' ? 'success' : status === 'cancelled' ? 'danger' : 'neutral';

const when = (s?: string) => (s ? `${s.slice(0, 10)} ${s.slice(11, 16)}` : '—');

export default function AirlineFlightsPage() {
  const { show } = useToast();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<MyFlight> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [target, setTarget] = useState<MyFlight | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await moderatorAirlineApi.listFlights(page));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const startLoading = async () => {
      await Promise.resolve();
      void load();
    };
    void startLoading();
  }, [load]);

  // FLT-06: only called from the dialog's Confirm button
  const confirmCancel = async () => {
    if (!target) return;
    if (reason.trim().length < 3) {
      show('error', 'Please give a reason for the cancellation.');
      return;
    }
    setBusy(true);
    try {
      await moderatorAirlineApi.cancelFlight(target._id, reason.trim());
      show('success', `Flight ${target.flightNumber} cancelled. Bookings are being refunded.`);
      setTarget(null);
      setReason('');
      load();
    } catch (e) {
      show('error', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text">Flights</h1>
          <p className="text-sm text-text-muted">
            Times are shown in each airport&apos;s local time.
          </p>
        </div>
        <Link href="/moderator/airline/flights/new">
          <Button>
            <Plus className="h-4 w-4" />
            New flight
          </Button>
        </Link>
      </div>

      {error ? (
        <Card className="text-sm text-danger">{error}</Card>
      ) : loading && !data ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </Card>
      ) : data && data.data.length === 0 ? (
        <EmptyState
          icon={Plane}
          title="No flights yet"
          description="Create your first flight, then add its cabins."
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Flight</th>
                  <th className="px-4 py-3 font-medium">Route</th>
                  <th className="px-4 py-3 font-medium">Departs</th>
                  <th className="px-4 py-3 font-medium">Arrives</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.data.map((f) => (
                  <tr key={f._id} className="border-b border-border-subtle last:border-0">
                    <td className="px-4 py-3 font-medium text-text">{f.flightNumber}</td>
                    <td className="px-4 py-3 text-text-muted">
                      {f.originIata} → {f.destinationIata}
                    </td>
                    <td className="px-4 py-3 text-text-muted">{when(f.departureLocal)}</td>
                    <td className="px-4 py-3 text-text-muted">{when(f.arrivalLocal)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={tone(f.status)}>{f.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {f.status === 'scheduled' && (
                          <Link href={`/moderator/airline/flights/${f._id}/edit`}>
                            <Button variant="secondary" size="sm">Edit</Button>
                          </Link>
                        )}
                        <Link href={`/moderator/airline/flights/${f._id}/cabins`}>
                          <Button variant="secondary" size="sm">Cabins</Button>
                        </Link>
                        <Link href={`/moderator/airline/flights/${f._id}/bookings`}>
                          <Button variant="secondary" size="sm">Bookings</Button>
                        </Link>
                        {f.status === 'scheduled' && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setReason('');
                              setTarget(f);
                            }}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} flight{data.total === 1 ? '' : 's'}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}

      <Modal
        open={target !== null}
        title={`Cancel flight ${target?.flightNumber}?`}
        description="All bookings on this flight will be cancelled and fully refunded, and the passengers will be notified. This cannot be undone."
        confirmLabel="Cancel flight"
        cancelLabel="Keep flight"
        danger
        loading={busy}
        onConfirm={confirmCancel}
        onCancel={() => setTarget(null)}
      >
        <Input
          label="Reason"
          name="reason"
          placeholder="Shown to the passengers"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
        />
      </Modal>
    </div>
  );
}
