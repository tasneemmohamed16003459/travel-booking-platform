import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

// Shown by loading.tsx while a booking page loads its data on the server
export function BookingSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="mx-auto max-w-5xl space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-6 w-64" />
      <Skeleton className="h-8 w-1/2" />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {Array.from({ length: rows }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <SkeletonCard />
      </div>
    </div>
  );
}
