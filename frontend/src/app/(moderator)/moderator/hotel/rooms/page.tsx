'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BedDouble, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { ConflictList } from '@/components/moderator-hotel/ConflictList';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import { money } from '@/lib/hotelFormat';
import { useKeyedLoad, useMyHotel } from '@/lib/moderator-hotel';
import type { MyRoom, Paginated, RoomConflicts } from '@/types/moderator-hotel';

type Action = 'deactivate' | 'delete';

// HTL-03 list, HTL-06 deactivate / reactivate / delete with a warning before each one
export default function HotelRoomsPage() {
  const { show } = useToast();
  const { hotel, loading: hotelLoading, error: hotelError } = useMyHotel();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0); // bumped after every change to reload
  const load = () => setVersion((v) => v + 1);
  const { data, loading, error } = useKeyedLoad<Paginated<MyRoom>>(
    hotel ? `${hotel._id}:${page}:${version}` : null,
    () => moderatorHotelApi.listRooms(hotel!._id, page),
  );

  const [target, setTarget] = useState<{ room: MyRoom; action: Action } | null>(null);
  const [conflicts, setConflicts] = useState<RoomConflicts | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);

  // Opens the dialog and asks the backend what would stop this action
  const open = async (room: MyRoom, action: Action) => {
    if (!hotel) return;
    setTarget({ room, action });
    setConflicts(null);
    setChecking(true);
    try {
      setConflicts(await moderatorHotelApi.roomConflicts(hotel._id, room._id));
    } catch (e) {
      show('error', errorText(e));
      setTarget(null);
    } finally {
      setChecking(false);
    }
  };

  const reactivate = async (room: MyRoom) => {
    if (!hotel) return;
    try {
      await moderatorHotelApi.setRoomActive(hotel._id, room._id, true);
      show('success', `Room ${room.roomNumber} is active again.`);
      load();
    } catch (e) {
      show('error', errorText(e));
    }
  };

  const blocked =
    !conflicts ||
    (target?.action === 'deactivate' && conflicts.reservations.length > 0) ||
    (target?.action === 'delete' && !conflicts.canDelete);

  const confirm = async () => {
    if (!hotel || !target || blocked) return;
    setBusy(true);
    try {
      if (target.action === 'delete') {
        await moderatorHotelApi.deleteRoom(hotel._id, target.room._id);
        show('success', `Room ${target.room.roomNumber} deleted.`);
        if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      } else {
        await moderatorHotelApi.setRoomActive(hotel._id, target.room._id, false);
        show('success', `Room ${target.room.roomNumber} deactivated. It no longer appears in search.`);
      }
      setTarget(null);
      load();
    } catch (e) {
      show('error', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const failed = hotelError || error;

  let dialogText = '';
  if (target?.action === 'deactivate') {
    dialogText = 'A deactivated room is hidden from search and cannot be booked. You can reactivate it at any time.';
  } else if (target) {
    dialogText = 'The room and its dates are removed for good. This cannot be undone.';
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text">Rooms</h1>
          <p className="text-sm text-text-muted">Prices are per night. Open dates on the Availability page.</p>
        </div>
        <Link href="/moderator/hotel/rooms/new">
          <Button>
            <Plus className="h-4 w-4" /> New room
          </Button>
        </Link>
      </div>

      {failed ? (
        <Card className="text-sm text-danger">{failed}</Card>
      ) : (hotelLoading || loading) && !data ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </Card>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={BedDouble}
          title="No rooms yet"
          description="Add your first room, then open the dates guests can book it."
          action={
            <Link href="/moderator/hotel/rooms/new">
              <Button>Add a room</Button>
            </Link>
          }
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Room</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Beds</th>
                  <th className="px-4 py-3 font-medium">Max guests</th>
                  <th className="px-4 py-3 font-medium">Price / night</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((room) => (
                  <tr key={room._id} className="border-b border-border-subtle last:border-0">
                    <td className="px-4 py-3 font-medium text-text">{room.roomNumber}</td>
                    <td className="px-4 py-3 text-text-muted">{room.type}</td>
                    <td className="px-4 py-3 text-text-muted">{room.beds}</td>
                    <td className="px-4 py-3 text-text-muted">{room.maxOccupancy}</td>
                    <td className="px-4 py-3 text-text-muted">{money(room.pricePerNight)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={room.isActive ? 'success' : 'neutral'}>
                        {room.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      {room.isActive && room.availability.length === 0 && (
                        <Badge tone="warning" className="ml-2">
                          No dates open
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link href={`/moderator/hotel/rooms/${room._id}/edit`}>
                          <Button variant="secondary" size="sm">Edit</Button>
                        </Link>
                        <Link href={`/moderator/hotel/availability?room=${room._id}`}>
                          <Button variant="secondary" size="sm">Dates</Button>
                        </Link>
                        {room.isActive ? (
                          <Button variant="secondary" size="sm" onClick={() => open(room, 'deactivate')}>
                            Deactivate
                          </Button>
                        ) : (
                          <Button variant="secondary" size="sm" onClick={() => reactivate(room)}>
                            Reactivate
                          </Button>
                        )}
                        <Button variant="danger" size="sm" onClick={() => open(room, 'delete')}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} room{data.total === 1 ? '' : 's'}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}

      <Modal
        open={target !== null}
        title={
          target?.action === 'delete'
            ? `Delete room ${target.room.roomNumber}?`
            : `Deactivate room ${target?.room.roomNumber}?`
        }
        description={dialogText}
        confirmLabel={target?.action === 'delete' ? 'Delete room' : 'Deactivate room'}
        cancelLabel="Keep room"
        danger
        loading={busy}
        confirmDisabled={checking || blocked}
        onConfirm={confirm}
        onCancel={() => setTarget(null)}
      >
        {checking && <p className="text-sm text-text-muted">Checking reservations…</p>}
        {conflicts && target?.action === 'deactivate' && (
          <ConflictList
            title="This room has upcoming reservations, so it cannot be deactivated yet:"
            reservations={conflicts.reservations}
          />
        )}
        {conflicts && target?.action === 'delete' && !conflicts.canDelete && (
          <div className="space-y-3">
            <p className="rounded border border-accent-400 bg-accent-100 p-3 text-sm text-accent-700" role="alert">
              This room has been reserved before, so it cannot be deleted (its booking history must be kept).
              {target.room.isActive ? ' Deactivate it instead to stop new bookings.' : ' It is already inactive.'}
            </p>
            <ConflictList title="Upcoming reservations:" reservations={conflicts.reservations} />
          </div>
        )}
        {conflicts && !blocked && (
          <p className="text-sm text-text-muted">No upcoming reservations would be affected.</p>
        )}
      </Modal>
    </div>
  );
}
