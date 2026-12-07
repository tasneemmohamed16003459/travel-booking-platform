'use client';

export default function BlogError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-lg border border-danger/30 bg-surface p-8 text-center" role="alert">
      <h1 className="text-xl font-semibold text-text">The blog could not load</h1>
      <p className="my-3 text-sm text-text-muted">Please try again in a moment.</p>
      <button onClick={reset} className="rounded bg-primary-600 px-4 py-2 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">Try again</button>
    </div>
  );
}
