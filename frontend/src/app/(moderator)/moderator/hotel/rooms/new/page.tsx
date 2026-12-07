'use client';

import { PageSkeleton } from '@/components/ui/Skeleton';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { RoomForm, type RoomFormValues } from '@/components/moderator-hotel/RoomForm';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import { useMyHotel } from '@/lib/moderator-hotel';

// HTL-03: add a bookable room, optionally with its first bookable range (HTL-04)
export default function NewRoomPage() {
  const router = useRouter();
  const { show } = useToast();
  const { hotel, loading, error } = useMyHotel();
  const [busy, setBusy] = useState(false);

  const create = async ({ openFrom, openUntil, ...room }: RoomFormValues) => {
    if (!hotel) return;
    setBusy(true);
    try {
      const created = await moderatorHotelApi.createRoom(hotel._id, room);
      if (openFrom && openUntil) {
        try {
          await moderatorHotelApi.addAvailability(hotel._id, created._id, {
            startDate: openFrom,
            endDate: openUntil,
          });
        } catch (err) {
          show('error', `Room created, but the dates were not saved: ${errorText(err)}`);
          router.push(`/moderator/hotel/availability?room=${created._id}`);
          return;
        }
      }
      show('success', `Room ${created.roomNumber} added.`);
      router.push('/moderator/hotel/rooms');
    } catch (err) {
      show('error', errorText(err));
      setBusy(false);
    }
  };

  if (loading) return <PageSkeleton label="Loading" />;
  if (error || !hotel) return <Card className="text-sm text-danger">{error || 'Hotel not found'}</Card>;

  return (
    <div className="max-w-2xl">
      <Link
        href="/moderator/hotel/rooms"
        className="mb-3 inline-flex items-center gap-1 text-sm text-primary-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to rooms
      </Link>
      <h1 className="text-2xl font-semibold text-text">New room</h1>
      <p className="mb-5 text-text-muted">Add a room to {hotel.name}.</p>
      <Card>
        <RoomForm mode="create" busy={busy} submitLabel="Create room" onSubmit={create} />
      </Card>
    </div>
  );
}
