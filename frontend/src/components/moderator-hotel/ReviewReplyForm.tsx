'use client';

import { useState } from 'react';
import { HotelReply } from '@/components/hotel-booking/HotelReply';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { HotelReview, ReviewReply } from '@/types/hotels';

const MAX_REPLY = 1000; // same limit as the backend

// HTL-26: write the hotel's one reply to a review, or edit it
export function ReviewReplyForm({ review }: { review: HotelReview }) {
  const { show } = useToast();
  const [reply, setReply] = useState<ReviewReply | undefined>(review.reply);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fieldId = `reply-${review._id}`;
  const tooLong = text.trim().length > MAX_REPLY;

  function open() {
    setText(reply?.comment ?? '');
    setError('');
    setEditing(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const comment = text.trim();
    if (!comment) return setError('Write a reply first.');
    if (tooLong) return setError(`Keep your reply to ${MAX_REPLY} characters or fewer.`);
    setBusy(true);
    setError('');
    try {
      const saved = reply
        ? await moderatorHotelApi.updateReply(review._id, comment)
        : await moderatorHotelApi.createReply(review._id, comment);
      setReply(saved.reply);
      setEditing(false);
      show('success', reply ? 'Reply updated.' : 'Reply posted.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="space-y-3">
        {reply && <HotelReply reply={reply} />}
        <Button variant="secondary" size="sm" onClick={open}>
          {reply ? 'Edit reply' : 'Reply'}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-2" noValidate>
      <label htmlFor={fieldId} className="text-sm font-medium text-text">
        {reply ? 'Edit your reply' : 'Your reply'}
      </label>
      <textarea
        id={fieldId}
        autoFocus
        rows={4}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
        aria-invalid={!!error || tooLong}
        aria-describedby={`${fieldId}-help`}
        className={cn(
          'w-full rounded border border-border-strong bg-surface p-3 text-sm text-text focus:border-primary-500',
          (error || tooLong) && 'border-danger',
        )}
      />
      <p id={`${fieldId}-help`} className="flex justify-between gap-3 text-xs text-text-muted">
        <span>Everyone can see your reply on the hotel page.</span>
        <span className={tooLong ? 'font-medium text-danger' : undefined}>
          {text.trim().length} / {MAX_REPLY}
        </span>
      </p>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={busy}>
          {reply ? 'Save reply' : 'Post reply'}
        </Button>
        <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
