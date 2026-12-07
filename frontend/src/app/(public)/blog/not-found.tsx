import Link from 'next/link';

export default function BlogNotFound() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="text-2xl font-semibold text-text">Story not found</h1>
      <p className="my-3 text-sm text-text-muted">This story may have been removed or is no longer available.</p>
      <Link href="/blog" className="text-sm font-medium text-primary-700 underline underline-offset-4">Browse the blog</Link>
    </div>
  );
}
