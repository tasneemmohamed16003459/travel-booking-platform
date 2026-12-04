import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

// Suspense boundary for the Dynamic SSR list (required with cacheComponents for request-time data)
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your itineraries">
      <Skeleton className="h-8 w-56" />
      {[0, 1, 2].map((i) => <SkeletonCard key={i} />)}
    </div>
  );
}
