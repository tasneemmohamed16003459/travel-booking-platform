'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { saveBlob } from '@/lib/api/download';
import { itinerariesApi } from '@/lib/api/itineraries';
import { errorText } from '@/lib/errors';

// ITN-28: works for the owner and, on a public itinerary, for guests. The backend decides
// what goes in the file: attached bookings are included only for the owner.
export function DownloadPdfButton({ id, title }: { id: string; title: string }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function download() {
    setLoading(true);
    try {
      // Characters that are not allowed in file names
      const name = title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'itinerary';
      saveBlob(await itinerariesApi.pdf(id), `${name}.pdf`);
    } catch (e) {
      toast.show('error', errorText(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button size="sm" variant="secondary" onClick={download} loading={loading}>
      <Download className="h-4 w-4" /> Download PDF
    </Button>
  );
}
