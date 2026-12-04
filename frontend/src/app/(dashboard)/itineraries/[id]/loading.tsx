import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

// Suspense boundary for the Dynamic SSR itinerary pages (detail and editor)
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading itinerary">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-8 w-72" />
      {[0, 1, 2].map((i) => <SkeletonCard key={i} />)}
    </div>
  );
}
