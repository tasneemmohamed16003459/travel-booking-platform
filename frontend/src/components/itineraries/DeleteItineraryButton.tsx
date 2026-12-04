'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { itinerariesApi } from '@/lib/api/itineraries';
import { errorText } from '@/lib/errors';
import { expirePublicItinerary } from '@/lib/itineraryActions';

// ITN-01: delete only after an explicit confirmation (the backend also requires confirmed: true)
export function DeleteItineraryButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await itinerariesApi.remove(id);
      await expirePublicItinerary(id).catch(() => undefined); // drop a cached public page
      toast.show('success', 'Itinerary deleted.');
      router.push('/itineraries');
      router.refresh(); // the server-rendered list must not show the deleted itinerary
    } catch (e) {
      toast.show('error', errorText(e));
      setBusy(false);
      setOpen(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="danger" onClick={() => setOpen(true)}>
        <Trash2 className="h-4 w-4" /> Delete
      </Button>
      <Modal
        open={open}
        danger
        title="Delete this itinerary?"
        description={`“${title}” and all its days, activities, images and budget entries will be permanently deleted. Copies other people cloned are not affected. This cannot be undone.`}
        confirmLabel="Delete itinerary"
        loading={busy}
        onConfirm={confirm}
        onCancel={() => !busy && setOpen(false)}
      />
    </>
  );
}
