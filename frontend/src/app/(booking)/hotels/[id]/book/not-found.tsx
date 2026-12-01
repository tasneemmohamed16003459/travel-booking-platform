import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

// The backend answers 404 for bookings that are not yours, so this covers "not found" and "not yours"
export default function BookingNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="We couldn't find this booking"
      description="The link may be wrong, or the booking belongs to another account. Your own bookings are in My hotel bookings."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/bookings/hotels"><Button>My hotel bookings</Button></Link>
          <Link href="/hotels/search"><Button variant="secondary">Search hotels</Button></Link>
        </div>
      }
    />
  );
}
