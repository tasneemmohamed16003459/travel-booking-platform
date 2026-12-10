'use client';

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="container-page flex min-h-64 flex-col items-center justify-center text-center" role="alert"><h2 className="text-xl font-semibold text-text">This page could not load</h2><p className="my-3 text-sm text-text-muted">Please try again.</p><button onClick={reset} className="rounded bg-primary-600 px-4 py-2 text-sm font-medium text-white">Try again</button></div>;
}
