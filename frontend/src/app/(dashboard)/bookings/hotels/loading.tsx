import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

// Suspense fallback while the bookings list loads on the server
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your bookings">
      <Skeleton className="h-8 w-56" />
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-24" />)}
      </div>
      {[0, 1, 2].map((i) => <SkeletonCard key={i} />)}
    </div>
  );
}
