import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

// Placeholder for the admin overview: used by loading.tsx while the route loads,
// and by the page itself while its numbers are fetched
export function AdminOverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading the admin overview" className="w-full space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-20" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="space-y-3">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-full" />
          </Card>
        ))}
      </div>
      <Card className="space-y-3">
        <Skeleton className="h-5 w-40" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8" />
        ))}
      </Card>
    </div>
  );
}
