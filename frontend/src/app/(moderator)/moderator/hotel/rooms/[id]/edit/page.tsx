'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { RoomForm, type RoomFormValues } from '@/components/moderator-hotel/RoomForm';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import { describeRange, fetchAllRooms, useMyHotel } from '@/lib/moderator-hotel';
import type { MyRoom } from '@/types/moderator-hotel';

// HTL-05: change beds, occupancy and price of one room
export default function EditRoomPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { show } = useToast();
  const { hotel, loading: hotelLoading, error: hotelError } = useMyHotel();
  const [room, setRoom] = useState<MyRoom | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hotel) return;
    // There is no single-room GET (see RoomController), so the room is found in the list
    fetchAllRooms(hotel._id)
      .then((rooms) => setRoom(rooms.find((r) => r._id === id) ?? null))
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [hotel, id]);

  const save = async ({ beds, maxOccupancy, pricePerNight }: RoomFormValues) => {
    if (!hotel || !room) return;
    setBusy(true);
    try {
      await moderatorHotelApi.updateRoom(hotel._id, room._id, { beds, maxOccupancy, pricePerNight });
      show('success', `Room ${room.roomNumber} saved.`);
      router.push('/moderator/hotel/rooms');
    } catch (err) {
      show('error', errorText(err));
      setBusy(false);
    }
  };

  const failed = hotelError || error;
  if (hotelLoading || (loading && !failed)) return <PageSkeleton label="Loading" />;
  if (failed) return <Card className="text-sm text-danger">{failed}</Card>;

  return (
    <div className="max-w-2xl">
      <Link
        href="/moderator/hotel/rooms"
        className="mb-3 inline-flex items-center gap-1 text-sm text-primary-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to rooms
      </Link>
      {!room ? (
        <Card className="text-sm text-text-muted">This room was not found in your hotel.</Card>
      ) : (
        <>
          <div className="mb-5 flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-text">Edit room {room.roomNumber}</h1>
            <Badge tone={room.isActive ? 'success' : 'neutral'}>{room.isActive ? 'Active' : 'Inactive'}</Badge>
          </div>
          <Card className="mb-6">
            <RoomForm mode="edit" initial={room} busy={busy} submitLabel="Save room" onSubmit={save} />
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-text">Dates</h2>
              <Link href={`/moderator/hotel/availability?room=${room._id}`}>
                <Button variant="secondary" size="sm">
                  <CalendarDays className="h-4 w-4" /> Manage on calendar
                </Button>
              </Link>
            </div>
            <h3 className="text-sm font-medium text-text">Bookable</h3>
            {room.availability.length === 0 ? (
              <p className="mb-3 text-sm text-text-muted">No bookable dates yet. Guests cannot book this room.</p>
            ) : (
              <ul className="mb-3 list-inside list-disc text-sm text-text-muted">
                {room.availability.map((r, i) => (
                  <li key={i}>{describeRange(r)}</li>
                ))}
              </ul>
            )}
            <h3 className="text-sm font-medium text-text">Blocked</h3>
            {room.blockedDates.length === 0 ? (
              <p className="text-sm text-text-muted">Nothing blocked.</p>
            ) : (
              <ul className="list-inside list-disc text-sm text-text-muted">
                {room.blockedDates.map((r, i) => (
                  <li key={i}>{describeRange(r)}</li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
