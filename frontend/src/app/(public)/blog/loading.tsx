export default function BlogLoading() {
  return (
    <div className="space-y-8" aria-label="Loading blog">
      <div className="h-64 skeleton rounded-2xl" />
      <div className="mx-auto h-12 max-w-2xl skeleton rounded" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => <div key={item} className="h-72 skeleton rounded-xl" />)}
      </div>
    </div>
  );
}
