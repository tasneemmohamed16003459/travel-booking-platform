'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/client';
import { itinerariesApi } from '@/lib/api/itineraries';
import { errorText } from '@/lib/errors';

// ITN-21: POST /itineraries/:id/clone with the user's httpOnly cookie. The backend creates an
// independent, private copy with clonedFrom (original id + author name) and returns it;
// we open the copy in the editor.
export function CloneButton({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function clone() {
    setBusy(true);
    try {
      const copy = await itinerariesApi.clone(id);
      toast.show('success', 'Itinerary cloned. It is private until you make it public.');
      router.push(`/itineraries/${copy._id}/edit`);
      router.refresh(); // "My itineraries" must include the new copy
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/itineraries/public/${id}/clone`)}`);
        return;
      }
      toast.show(
        'error',
        e instanceof ApiError && e.status === 404
          ? 'This itinerary is no longer public, so it can’t be cloned.'
          : errorText(e),
      );
    }
  }

  return (
    <Button onClick={clone} loading={busy}>
      <Copy className="h-4 w-4" /> Clone to my itineraries
    </Button>
  );
}
