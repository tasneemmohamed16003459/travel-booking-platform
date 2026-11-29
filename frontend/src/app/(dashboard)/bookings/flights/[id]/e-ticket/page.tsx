'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { saveBlob } from '@/lib/api/download';
import { flightBookingsApi } from '@/lib/api/flight-bookings';

export default function ETicketPage() {
  const { id } = useParams<{ id: string }>();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let objectUrl = '';
    flightBookingsApi
      .eTicket(id)
      .then((b) => {
        objectUrl = URL.createObjectURL(b);
        setBlob(b);
        setUrl(objectUrl);
      })
      .catch((e: Error) => setError(e.message));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">E-ticket</h1>
        <div className="flex gap-2">
          <Link href={`/bookings/flights/${id}`}><Button variant="secondary">Back to booking</Button></Link>
          <Button disabled={!blob} onClick={() => blob && saveBlob(blob, `e-ticket-${id}.pdf`)}>Download PDF</Button>
        </div>
      </div>
      {error && <p className="text-danger">{error}</p>}
      {!error && !url && <p className="text-text-muted">Preparing your e-ticket…</p>}
      {url && <iframe src={url} title="E-ticket" className="h-[80vh] w-full rounded border border-border bg-surface" />}
    </div>
  );
}