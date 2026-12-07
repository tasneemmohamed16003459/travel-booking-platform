export default function BlogLoading() {
  return (
    <div className="space-y-8" aria-label="Loading blog">
      <div className="h-64 animate-pulse rounded-2xl bg-primary-100" />
      <div className="mx-auto h-12 max-w-2xl animate-pulse rounded bg-surface-muted" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => <div key={item} className="h-72 animate-pulse rounded-xl bg-surface-muted" />)}
      </div>
    </div>
  );
}
