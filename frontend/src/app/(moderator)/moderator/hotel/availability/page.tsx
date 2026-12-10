'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BedDouble } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { PageSkeleton, Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  AvailabilityCalendar,
  CalendarLegend,
  NIGHT_STYLES,
  nightKind,
} from '@/components/moderator-hotel/AvailabilityCalendar';
import { ConflictList } from '@/components/moderator-hotel/ConflictList';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import {
  addDays,
  describeRange,
  fetchAllRooms,
  firstOfMonth,
  mergeRanges,
  monthOf,
  normalizeRange,
  rangesOverlap,
  shiftMonth,
  subtractRange,
  todayUtc,
  touchingRanges,
  useKeyedLoad,
  useMyHotel,
} from '@/lib/moderator-hotel';
import { cn } from '@/lib/utils';
import type { DateRange, MyHotel, MyRoom, Paginated, RoomCalendar, RoomConflicts } from '@/types/moderator-hotel';

const PAGE_SIZE = 10;

// useSearchParams needs a Suspense boundary in the App Router
export default function AvailabilityPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading" />}>
      <AvailabilityContent />
    </Suspense>
  );
}

function AvailabilityContent() {
  const { hotel, loading, error } = useMyHotel();
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);
  const [roomsError, setRoomsError] = useState('');

  useEffect(() => {
    if (!hotel) return;
    fetchAllRooms(hotel._id)
      .then(setRooms)
      .catch((e) => setRoomsError(errorText(e)));
  }, [hotel]);

  const failed = error || roomsError;
  if (failed) return <Card className="text-sm text-danger">{failed}</Card>;
  if (loading || !hotel || !rooms) {
    return (
      <Card className="space-y-3">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-64" />
      </Card>
    );
  }
  if (rooms.length === 0) {
    return (
      <EmptyState
        icon={BedDouble}
        title="No rooms yet"
        description="Add a room first, then open the dates guests can book it."
        action={
          <Link href="/moderator/hotel/rooms/new">
            <Button>Add a room</Button>
          </Link>
        }
      />
    );
  }
  return <AvailabilityManager hotel={hotel} rooms={rooms} setRooms={setRooms} />;
}

type RangeAction = 'open' | 'close' | 'block' | 'unblock';

function AvailabilityManager({
  hotel,
  rooms,
  setRooms,
}: {
  hotel: MyHotel;
  rooms: MyRoom[];
  setRooms: (rooms: MyRoom[]) => void;
}) {
  const { show } = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const roomId = params.get('room') && rooms.some((r) => r._id === params.get('room')) ? params.get('room')! : rooms[0]._id;
  const roomIndex = rooms.findIndex((r) => r._id === roomId);
  const room = rooms[roomIndex];

  const [month, setMonth] = useState(monthOf(todayUtc()));
  const monthStart = firstOfMonth(month);
  const monthEnd = firstOfMonth(shiftMonth(month, 1));

  // ---- HTL-08: per-night statuses ------------------------------------------
  const [overviewPage, setOverviewPage] = useState(1);
  const [version, setVersion] = useState(0); // bumped after every change to reload

  // GET /availability lists rooms by room number, like the rooms list, so the
  // selected room is on page floor(index / 10) + 1
  const roomPage = Math.floor(roomIndex / PAGE_SIZE) + 1;
  const calendarLoad = useKeyedLoad<Paginated<RoomCalendar>>(
    `${roomPage}:${monthStart}:${version}`,
    () => moderatorHotelApi.roomStatuses(hotel._id, monthStart, monthEnd, roomPage),
  );
  const calendar = calendarLoad.data?.items.find((c) => c.roomId === roomId) ?? null;
  const calLoading = calendarLoad.loading;
  useEffect(() => {
    if (calendarLoad.error) show('error', calendarLoad.error);
  }, [calendarLoad.error, show]);

  const overview = useKeyedLoad<Paginated<RoomCalendar>>(
    `${overviewPage}:${monthStart}:${version}`,
    () => moderatorHotelApi.roomStatuses(hotel._id, monthStart, monthEnd, overviewPage),
  ).data;

  // ---- Selection: first and last night (inclusive) ----------------------------
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const selection = first && last && last >= first ? { first, last } : null;
  const range: DateRange | null = selection
    ? { startDate: selection.first, endDate: addDays(selection.last, 1) }
    : null;

  const clearSelection = () => {
    setFirst('');
    setLast('');
  };

  const selectRoom = (id: string) => {
    clearSelection();
    router.replace(`/moderator/hotel/availability?room=${id}`);
  };

  const onDayClick = (day: string) => {
    if (!first || (first && last && first !== last) || day < first) {
      setFirst(day);
      setLast(day);
    } else {
      setLast(day);
    }
  };

  // ---- HTL-06 overlap warnings for the selected range --------------------------
  // Stale results are hidden while the next check runs, so a warning never belongs to another range
  const conflictsLoad = useKeyedLoad<RoomConflicts>(
    range ? `${roomId}:${range.startDate}:${range.endDate}:${version}` : null,
    () => moderatorHotelApi.roomConflicts(hotel._id, roomId, range!),
  );
  const checking = conflictsLoad.loading;
  const conflicts = checking ? null : conflictsLoad.data;

  const warnings = useMemo(() => {
    if (!first || !last || last < first || !room) return null;
    const r = { startDate: first, endDate: addDays(last, 1) };
    return {
      openMerges: touchingRanges(room.availability, r).length > 0,
      blockedInside: room.blockedDates.some((b) => rangesOverlap(b, r)),
      hasOpenNights: room.availability.some((a) => rangesOverlap(a, r)),
      hasBlockedNights: room.blockedDates.some((b) => rangesOverlap(b, r)),
    };
  }, [first, last, room]);

  const reservations = conflicts?.reservations ?? [];
  const [busy, setBusy] = useState<RangeAction | null>(null);

  const applyRoom = (updated: MyRoom) => {
    setRooms(rooms.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
    setVersion((v) => v + 1);
  };

  const run = async (action: RangeAction, target: DateRange, after?: () => void) => {
    if (!room) return;
    setBusy(action);
    try {
      let updated: MyRoom;
      if (action === 'open') {
        // HTL-04: a separate range is added as is; one that overlaps or touches is merged in,
        // because the backend refuses overlapping ranges
        updated =
          touchingRanges(room.availability, target).length === 0
            ? await moderatorHotelApi.addAvailability(hotel._id, room._id, target)
            : await moderatorHotelApi.replaceRanges(hotel._id, room._id, {
                availability: mergeRanges([...room.availability, target]),
              });
      } else if (action === 'close') {
        updated = await moderatorHotelApi.replaceRanges(hotel._id, room._id, {
          availability: subtractRange(room.availability, target),
        });
      } else if (action === 'block') {
        updated = await moderatorHotelApi.replaceRanges(hotel._id, room._id, {
          blockedDates: mergeRanges([...room.blockedDates, target]),
        });
      } else {
        updated = await moderatorHotelApi.replaceRanges(hotel._id, room._id, {
          blockedDates: subtractRange(room.blockedDates, target),
        });
      }
      applyRoom(updated);
      const verb = { open: 'opened for booking', close: 'closed', block: 'blocked', unblock: 'unblocked' }[action];
      show('success', `${describeRange(target)} ${verb} for room ${room.roomNumber}.`);
      clearSelection();
      after?.();
    } catch (e) {
      show('error', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  // ---- Removing one listed range (with its own conflict check) ------------------
  const [removing, setRemoving] = useState<{ kind: 'close' | 'unblock'; range: DateRange } | null>(null);
  const [removeConflicts, setRemoveConflicts] = useState<RoomConflicts | null>(null);
  const askRemove = async (kind: 'close' | 'unblock', r: DateRange) => {
    const target = normalizeRange(r);
    setRemoving({ kind, range: target });
    setRemoveConflicts(null);
    if (kind === 'close') {
      try {
        setRemoveConflicts(await moderatorHotelApi.roomConflicts(hotel._id, roomId, target));
      } catch (e) {
        show('error', errorText(e));
        setRemoving(null);
      }
    }
  };
  const removeBlocked = removing?.kind === 'close' && (!removeConflicts || removeConflicts.reservations.length > 0);

  if (!room) return null;
  const blockedForBlock = checking || reservations.length > 0;
  const today = todayUtc();
  const pastSelected = !!selection && selection.first < today;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Availability</h1>
        <p className="text-sm text-text-muted">
          Open the nights guests can book, close them again, or block nights you need for maintenance. Each cell is
          one night.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="w-56">
              <Select label="Room" name="room" value={roomId} onChange={(e) => selectRoom(e.target.value)}>
                {rooms.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.roomNumber} · {r.type}
                    {r.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </Select>
            </div>
            <CalendarLegend />
          </div>
          {!room.isActive && (
            <p className="mb-3 rounded bg-surface-subtle p-2 text-sm text-text-muted">
              This room is inactive, so no night can be booked. Reactivate it on the Rooms page.
            </p>
          )}
          <AvailabilityCalendar
            room={room}
            month={month}
            days={calendar?.days ?? []}
            loading={calLoading}
            selection={selection}
            onMonthChange={(m) => setMonth(m)}
            onDayClick={onDayClick}
          />
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-1 text-base font-semibold text-text">Selected nights</h2>
            <p className="mb-3 text-xs text-text-muted">
              Click a first and a last night on the calendar, or type the dates.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="First night"
                name="first"
                type="date"
                min={today}
                value={first}
                onChange={(e) => {
                  setFirst(e.target.value);
                  if (!last || last < e.target.value) setLast(e.target.value);
                }}
              />
              <Input
                label="Last night"
                name="last"
                type="date"
                min={first || today}
                value={last}
                onChange={(e) => setLast(e.target.value)}
              />
            </div>

            {range && (
              <div className="mt-4 space-y-3">
                <p className="text-sm font-medium text-text">{describeRange(range)}</p>
                {pastSelected && (
                  <p className="text-xs text-danger">The selection starts in the past. Pick nights from today on.</p>
                )}
                {checking && <p className="text-xs text-text-muted">Checking reservations…</p>}
                <ConflictList
                  title="Reserved nights in this selection. They cannot be blocked or closed:"
                  reservations={reservations}
                />
                {warnings?.openMerges && !warnings.blockedInside && (
                  <p className="text-xs text-text-muted">
                    Overlaps or touches an open range, so opening will merge them.
                  </p>
                )}
                {warnings?.blockedInside && (
                  <p className="text-xs text-accent-700">
                    Some of these nights are blocked. They stay blocked until you unblock them.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    disabled={pastSelected}
                    loading={busy === 'open'}
                    onClick={() => run('open', range)}
                  >
                    Open
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={pastSelected || blockedForBlock || !warnings?.hasOpenNights}
                    loading={busy === 'close'}
                    onClick={() => run('close', range)}
                    title={!warnings?.hasOpenNights ? 'None of these nights is open' : undefined}
                  >
                    Close
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={pastSelected || blockedForBlock}
                    loading={busy === 'block'}
                    onClick={() => run('block', range)}
                  >
                    Block
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={pastSelected || !warnings?.hasBlockedNights}
                    loading={busy === 'unblock'}
                    onClick={() => run('unblock', range)}
                    title={!warnings?.hasBlockedNights ? 'None of these nights is blocked' : undefined}
                  >
                    Unblock
                  </Button>
                </div>
                <button type="button" onClick={clearSelection} className="text-xs text-primary-700 hover:underline">
                  Clear selection
                </button>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-2 text-base font-semibold text-text">Open ranges</h2>
            {room.availability.length === 0 ? (
              <p className="text-sm text-text-muted">None yet. Guests cannot book this room.</p>
            ) : (
              <ul className="space-y-1.5">
                {mergeRanges(room.availability).map((r) => (
                  <li key={r.startDate} className="flex items-center justify-between gap-2 text-sm text-text">
                    <span>{describeRange(r)}</span>
                    <Button variant="ghost" size="sm" onClick={() => askRemove('close', r)}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <h2 className="mb-2 mt-4 text-base font-semibold text-text">Blocked ranges</h2>
            {room.blockedDates.length === 0 ? (
              <p className="text-sm text-text-muted">Nothing blocked.</p>
            ) : (
              <ul className="space-y-1.5">
                {mergeRanges(room.blockedDates).map((r) => (
                  <li key={r.startDate} className="flex items-center justify-between gap-2 text-sm text-text">
                    <span>{describeRange(r)}</span>
                    <Button variant="ghost" size="sm" onClick={() => askRemove('unblock', r)}>
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <OverviewGrid
        overview={overview}
        month={month}
        rooms={rooms}
        selectedRoomId={roomId}
        onSelect={selectRoom}
        onPage={setOverviewPage}
      />

      <Modal
        open={removing !== null}
        title={removing?.kind === 'close' ? 'Remove this open range?' : 'Unblock these nights?'}
        description={
          removing
            ? removing.kind === 'close'
              ? `${describeRange(removing.range)} will no longer be bookable.`
              : `${describeRange(removing.range)} will go back to normal and can be booked if it is open.`
            : undefined
        }
        confirmLabel={removing?.kind === 'close' ? 'Remove range' : 'Unblock'}
        danger={removing?.kind === 'close'}
        loading={busy !== null}
        confirmDisabled={removeBlocked}
        onConfirm={() => removing && run(removing.kind, removing.range, () => setRemoving(null))}
        onCancel={() => setRemoving(null)}
      >
        {removing?.kind === 'close' && !removeConflicts && (
          <p className="text-sm text-text-muted">Checking reservations…</p>
        )}
        {removeConflicts && (
          <ConflictList
            title="Guests have booked nights in this range, so it cannot be removed. Close only the free nights instead:"
            reservations={removeConflicts.reservations}
          />
        )}
      </Modal>
    </div>
  );
}

// HTL-08: every room (10 per page) for the whole month at a glance
function OverviewGrid({
  overview,
  month,
  rooms,
  selectedRoomId,
  onSelect,
  onPage,
}: {
  overview: Paginated<RoomCalendar> | null;
  month: string;
  rooms: MyRoom[];
  selectedRoomId: string;
  onSelect: (id: string) => void;
  onPage: (page: number) => void;
}) {
  const byId = new Map(rooms.map((r) => [r._id, r]));
  const dates = overview?.items[0]?.days.map((d) => d.date) ?? [];
  const today = todayUtc();

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-text">All rooms this month</h2>
        <span className="text-xs text-text-muted">Click a row to open that room on the calendar</span>
      </div>
      {!overview ? (
        <Skeleton className="h-32" />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="text-xs" aria-label={`Availability of all rooms, ${month}`}>
              <thead>
                <tr>
                  <th className="sticky left-0 bg-surface pr-3 text-left font-medium text-text-muted">Room</th>
                  {dates.map((d) => (
                    <th
                      key={d}
                      className={cn('w-6 min-w-6 text-center font-normal text-text-muted', d === today && 'font-bold text-text')}
                    >
                      {Number(d.slice(8, 10))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {overview.items.map((c) => {
                  const room = byId.get(c.roomId);
                  return (
                    <tr
                      key={c.roomId}
                      onClick={() => onSelect(c.roomId)}
                      className={cn('cursor-pointer hover:bg-primary-50', c.roomId === selectedRoomId && 'bg-primary-50')}
                    >
                      <td className="sticky left-0 whitespace-nowrap bg-inherit py-1 pr-3 font-medium text-text">
                        {c.roomNumber}
                        {!c.isActive && (
                          <Badge className="ml-1" tone="neutral">
                            off
                          </Badge>
                        )}
                      </td>
                      {c.days.map((d) => {
                        const kind = room ? nightKind(room, d.date, d) : d.status === 'Booked' ? 'booked' : d.status === 'Available' ? 'open' : 'closed';
                        return (
                          <td key={d.date} className="p-0.5">
                            <div
                              className={cn('h-5 w-5 rounded-sm border', NIGHT_STYLES[kind].cell, d.date < today && 'opacity-40')}
                              title={`${d.date}: ${NIGHT_STYLES[kind].label}${d.reservationReference ? ` (${d.reservationReference})` : ''}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={overview.page} totalPages={overview.totalPages} onChange={onPage} />
        </>
      )}
    </Card>
  );
}
