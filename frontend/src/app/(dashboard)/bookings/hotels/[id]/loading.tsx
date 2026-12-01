import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

// Suspense fallback while the booking loads on the server
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading booking">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <SkeletonCard />
        <div className="space-y-6"><SkeletonCard /><SkeletonCard /></div>
      </div>
    </div>
  );
}
