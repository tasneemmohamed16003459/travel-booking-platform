'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { errorText } from '@/lib/errors';

interface FlightBookingRow {
  _id: string;
  bookingReference?: string;
  reference?: string;
  cabinClass?: string;
  passengers?: unknown[];
  createdAt?: string;
  status: string;
}

interface CabinSummary {
  _id?: string;
  cabinClass: string;
  totalSeats: number;
  availableSeats: number;
}

interface FlightBookingsResult {
  data: FlightBookingRow[];
  page: number;
  totalPages: number;
  cabins: CabinSummary[];
}

// FLT-29: bookings of one flight + passenger list as CSV
export default function FlightBookingsPage() {
  const { id } = useParams<{ id: string }>();
  const { show } = useToast();
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<FlightBookingsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRes(await moderatorAirlineApi.listBookings(id, page, 10));
      setError('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [id, page]);

  useEffect(() => {
    const startLoading = async () => {
      await Promise.resolve();
      void load();
    };
    void startLoading();
  }, [load]);

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const { blob, filename } = await moderatorAirlineApi.downloadPassengersCsv(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      show('error', errorText(e));
    } finally {
      setDownloading(false);
    }
  };

  const bookings = res?.data ?? [];
  const cabins = res?.cabins ?? [];

  return (
    <div>
      <Link
        href="/moderator/airline/flights"
        className="mb-4 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> Back to flights
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text">Bookings</h1>
          <p className="text-text-muted">All bookings on this flight.</p>
        </div>
        <Button onClick={downloadCsv} disabled={downloading}>
          <Download className="mr-2 h-4 w-4" />
          {downloading ? 'Preparing...' : 'Download passengers (CSV)'}
        </Button>
      </div>

      {cabins.length > 0 && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          {cabins.map((c) => (
            <Card key={c._id ?? c.cabinClass}>
              <p className="font-semibold capitalize text-text">{String(c.cabinClass).replace('_', ' ')}</p>
              <p className="text-sm text-text-muted">
                {c.availableSeats} of {c.totalSeats} seats free
              </p>
            </Card>
          ))}
        </div>
      )}

      {loading ? (
        <PageSkeleton label="Loading" />
      ) : error ? (
        <p className="text-danger">{error}</p>
      ) : bookings.length === 0 ? (
        <EmptyState title="No bookings yet" description="Bookings for this flight will show up here." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="table-fit w-full text-left text-sm">
            <thead className="border-b border-border-subtle text-text-muted">
              <tr>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Cabin</th>
                <th className="px-4 py-3">Passengers</th>
                <th className="px-4 py-3">Booked on</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b._id} className="border-b border-border-subtle last:border-0">
                  <td className="px-4 py-3 font-medium text-text">
                    {b.bookingReference ?? b.reference ?? String(b._id).slice(-8).toUpperCase()}
                  </td>
                  <td className="px-4 py-3 capitalize">{String(b.cabinClass ?? '-').replace('_', ' ')}</td>
                  <td className="px-4 py-3">{Array.isArray(b.passengers) ? b.passengers.length : '-'}</td>
                  <td className="px-4 py-3">
                    {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={b.status === 'cancelled' ? 'danger' : b.status === 'completed' ? 'neutral' : 'success'}>
                      {b.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {res && <Pagination page={res.page} totalPages={res.totalPages} onChange={setPage} />}
    </div>
  );
}
