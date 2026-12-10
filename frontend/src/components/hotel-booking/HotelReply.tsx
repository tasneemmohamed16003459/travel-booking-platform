import type { ReviewReply } from '@/types/hotels';

// HTL-26: the hotel's reply, shown under a review on the hotel page and in the moderator dashboard
export function HotelReply({ reply }: { reply: ReviewReply }) {
  return (
    <div className="mt-3 rounded border-l-4 border-primary-300 bg-surface-muted p-3">
      <p className="text-sm font-medium text-text">
        Reply from the hotel{' '}
        <span className="text-xs font-normal text-text-muted">
          {reply.createdAt.slice(0, 10)}
          {reply.editedAt && ' · edited'}
        </span>
      </p>
      <p className="mt-1 whitespace-pre-line break-words text-sm text-text-muted">{reply.comment}</p>
    </div>
  );
}
