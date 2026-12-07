import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton h-4 w-full', className)} />;
}

export function SkeletonCard() {
  return (
    <div className="rounded-md border border-border-subtle bg-surface p-5 shadow-card">
      <Skeleton className="mb-3 h-5 w-1/3" />
      <Skeleton className="mb-2 h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

// Placeholder for a whole page or form while its data loads
export function PageSkeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="w-full space-y-4">
      <Skeleton className="h-8 w-1/3" />
      <SkeletonCard />
      <SkeletonCard />
    </div>
  );
}
