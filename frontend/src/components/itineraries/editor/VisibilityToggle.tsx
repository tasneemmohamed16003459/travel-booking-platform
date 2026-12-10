'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Globe2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { itinerariesApi } from '@/lib/api/itineraries';
import { useEditor } from './EditorContext';

// ITN-20: private by default. Making it public asks first, because anyone (even without an
// account) can then view and clone it; making it private again is immediate. The backend
// enforces it (the public endpoints only return public itineraries); the cached public page
// is expired by EditorContext.apply.
export function VisibilityToggle() {
  const { itinerary, apply } = useEditor();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const isPublic = itinerary.visibility === 'public';

  async function setVisibility(visibility: 'public' | 'private') {
    setBusy(true);
    await apply(
      () => itinerariesApi.update(itinerary._id, { visibility }),
      visibility === 'public' ? 'Itinerary is now public.' : 'Itinerary is now private.',
    );
    setBusy(false);
    setConfirming(false);
  }

  return (
    <>
      {isPublic ? (
        <>
          <Link href={`/itineraries/public/${itinerary._id}`} target="_blank">
            <Button size="sm" variant="ghost"><ExternalLink className="h-4 w-4" /> Public page</Button>
          </Link>
          <Button size="sm" variant="secondary" loading={busy} onClick={() => setVisibility('private')}>
            <Lock className="h-4 w-4" /> Make private
          </Button>
        </>
      ) : (
        <Button size="sm" variant="secondary" onClick={() => setConfirming(true)}>
          <Globe2 className="h-4 w-4" /> Make public
        </Button>
      )}
      <Modal
        open={confirming}
        title="Make this itinerary public?"
        description="Anyone, even without an account, will be able to find it in the public itineraries, view it with its budget, and clone it. Your name is shown as the author. You can make it private again at any time; copies already cloned stay with the people who cloned them."
        confirmLabel="Make public"
        loading={busy}
        onConfirm={() => setVisibility('public')}
        onCancel={() => !busy && setConfirming(false)}
      />
    </>
  );
}
