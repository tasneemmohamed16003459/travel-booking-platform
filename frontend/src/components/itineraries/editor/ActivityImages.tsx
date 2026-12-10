'use client';

import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { imageUrl, itinerariesApi } from '@/lib/api/itineraries';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGES } from '@/lib/itineraryFormat';
import type { Activity } from '@/types/itineraries';
import { useEditor } from './EditorContext';

// ITN-12 (GEN-08): JPG/PNG, max 5 MB each, max 5 per activity. These checks only save the
// user a wasted upload; the backend checks the real file content and the limits again.
function checkFiles(files: File[], existing: number): string[] {
  const problems: string[] = [];
  for (const f of files) {
    if (!IMAGE_TYPES.includes(f.type)) problems.push(`${f.name} is not a JPG or PNG image.`);
    else if (f.size > MAX_IMAGE_BYTES) problems.push(`${f.name} is larger than 5 MB.`);
  }
  if (existing + files.length > MAX_IMAGES) {
    problems.push(`An activity can have at most ${MAX_IMAGES} images (this one has ${existing}).`);
  }
  return problems;
}

export function ActivityImages({ activity }: { activity: Activity }) {
  const { apply } = useEditor();
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null); // image _id awaiting confirmation
  const [busy, setBusy] = useState(false);
  const full = activity.images.length >= MAX_IMAGES;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // allow picking the same file again after fixing it
    if (!files.length) return;
    const found = checkFiles(files, activity.images.length);
    setProblems(found);
    if (found.length) return;
    setUploading(true);
    await apply(
      () => itinerariesApi.uploadImages(activity._id, files),
      files.length === 1 ? 'Image uploaded.' : `${files.length} images uploaded.`,
    );
    setUploading(false);
  }

  async function confirmRemove() {
    if (!removing) return;
    setBusy(true);
    await apply(() => itinerariesApi.removeImage(activity._id, removing), 'Image removed.');
    setBusy(false);
    setRemoving(null);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {activity.images.map((img) => (
          <div key={img._id} className="group relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(img.url)} alt={img.originalName ?? activity.name} className="h-20 w-28 rounded object-cover" />
            <button
              type="button"
              onClick={() => setRemoving(img._id)}
              className="absolute right-1 top-1 rounded-full bg-surface/90 p-1 text-danger shadow-card hover:bg-surface"
              aria-label={`Remove image ${img.originalName ?? ''}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {!full && (
          <>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png"
              multiple
              hidden
              onChange={onPick}
            />
            <Button type="button" size="sm" variant="secondary" loading={uploading} onClick={() => input.current?.click()}>
              <ImagePlus className="h-4 w-4" /> Add images
            </Button>
          </>
        )}
        <span className="text-xs text-text-subtle">{activity.images.length}/{MAX_IMAGES} · JPG or PNG, max 5 MB</span>
      </div>
      {problems.length > 0 && (
        <ul className="space-y-0.5 text-xs text-danger" role="alert">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
      <Modal
        open={!!removing}
        danger
        title="Remove this image?"
        description="The image file will be deleted. This cannot be undone."
        confirmLabel="Remove image"
        loading={busy}
        onConfirm={confirmRemove}
        onCancel={() => !busy && setRemoving(null)}
      />
    </div>
  );
}
