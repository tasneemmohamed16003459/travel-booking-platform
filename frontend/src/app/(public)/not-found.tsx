import Link from 'next/link';

export default function PublicNotFound() {
  return <div className="container-page py-16 text-center"><h1 className="text-2xl font-semibold text-text">Page not found</h1><p className="my-3 text-sm text-text-muted">The page you requested is unavailable.</p><Link href="/" className="text-sm font-medium text-primary-700 underline">Return home</Link></div>;
}
