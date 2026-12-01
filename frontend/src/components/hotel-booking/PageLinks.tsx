import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const btn =
  'inline-flex h-9 items-center justify-center rounded border border-border bg-surface px-3 text-primary-700 hover:bg-primary-50';

/**
 * GEN-05 pagination as plain links, so a server-rendered list needs no client JavaScript.
 * Looks like the shared Pagination component.
 */
export function PageLinks({ page, totalPages, href }: { page: number; totalPages: number; href: (p: number) => string }) {
  if (totalPages <= 1) return null;
  const off = 'pointer-events-none opacity-60';
  return (
    <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
      <Link href={href(page - 1)} className={cn(btn, page <= 1 && off)} aria-label="Previous page" aria-disabled={page <= 1}>
        <ChevronLeft className="h-4 w-4" />
      </Link>
      <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
      <Link href={href(page + 1)} className={cn(btn, page >= totalPages && off)} aria-label="Next page" aria-disabled={page >= totalPages}>
        <ChevronRight className="h-4 w-4" />
      </Link>
    </nav>
  );
}
