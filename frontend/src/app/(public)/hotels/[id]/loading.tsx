import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';

export default function HotelDetailsLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-6" aria-busy="true">
      <Skeleton className="h-4 w-32" />
      <div className="rounded-md border border-border-subtle bg-surface p-5 shadow-card">
        <Skeleton className="mb-4 h-56 w-full" />
        <Skeleton className="mb-2 h-6 w-1/2" />
        <Skeleton className="mb-2 h-4 w-1/3" />
        <Skeleton className="h-4 w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <SkeletonCard />
    </div>
  );
}
