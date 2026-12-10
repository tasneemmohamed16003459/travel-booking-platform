'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Flag } from 'lucide-react';

import { api, ApiError } from '@/lib/api/client';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';

interface ReportButtonProps {
  contentType: 'Post' | 'Comment';
  contentId: string;
}

export default function ReportButton({
  contentType,
  contentId,
}: ReportButtonProps) {
  const router = useRouter();
  const auth = useAuth();
  const { show } = useToast();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleReport() {
    if (auth.status !== 'authenticated') {
      router.push(`/login?returnUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      show('error', 'Please provide a reason for reporting.');
      return;
    }

    setLoading(true);

    try {
      await api.post('/api/reports', {
        contentType,
        contentId,
        reason: trimmedReason,
      });

      show('success', 'Report submitted successfully.');
      setOpen(false);
      setReason('');
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        show('error', 'You have already reported this content.');
      } else {
        show(
          'error',
          error instanceof Error
            ? error.message
            : 'Unable to submit report.',
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md p-2 text-text-muted transition hover:bg-danger/10 hover:text-danger"
        aria-label="Report content"
      >
        <Flag className="h-4 w-4" />
        <span className="text-xs">Report</span>
      </button>

      <Modal
        open={open}
        title={`Report ${contentType}`}
        description="Please explain why you are reporting this content."
        confirmLabel="Submit Report"
        loading={loading}
        onCancel={() => {
          setOpen(false);
          setReason('');
        }}
        onConfirm={handleReport}
      >
        <div className="space-y-2">
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Enter your reason..."
            maxLength={500}
            rows={4}
            className="w-full resize-none rounded-md border border-border-strong bg-white p-3 text-sm outline-none focus:border-primary-500"
          />

          <p className="text-right text-xs text-text-muted">
            {reason.length}/500 characters
          </p>
        </div>
      </Modal>
    </>
  );
}
