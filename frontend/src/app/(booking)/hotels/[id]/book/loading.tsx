import { BookingSkeleton } from '@/components/hotel-booking/BookingSkeleton';

// Suspense fallback while this step reads the session cookie and loads data on the server
export default function Loading() {
  return <BookingSkeleton />;
}
