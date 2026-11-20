import { Types } from 'mongoose';

const DAY_MS = 24 * 60 * 60 * 1000;

export enum RoomDayStatus {
  AVAILABLE = 'Available',
  BOOKED = 'Booked',
  BLOCKED = 'Blocked',
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface RoomRules {
  _id: Types.ObjectId;
  isActive: boolean;
  availability: DateRange[];
  blockedDates: DateRange[];
}

export interface Reservation {
  reference: string;
  checkIn: Date;
  checkOut: Date;
  rooms: { roomId: Types.ObjectId }[];
}

export function startOfTodayUtc(): Date {
  return new Date(new Date().toISOString().slice(0, 10));
}

export function nightsBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

// Ranges include their start and exclude their end, so a range may start on the day another ends
export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

// HTL-04: touching ranges count as continuous, so a stay can span two of them
export function isRangeCovered(ranges: DateRange[], start: Date, end: Date): boolean {
  const sorted = [...ranges].sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  let coveredUntil = start;
  for (const range of sorted) {
    if (range.startDate > coveredUntil) return false;
    if (range.endDate > coveredUntil) coveredUntil = range.endDate;
    if (coveredUntil >= end) return true;
  }
  return false;
}

export function reservationHoldsRoom(reservation: Reservation, roomId: Types.ObjectId): boolean {
  return reservation.rooms.some((room) => room.roomId.equals(roomId));
}

// HTL-11: a room is bookable when active, inside its ranges, not blocked and not reserved
export function isRoomBookable(
  room: RoomRules,
  start: Date,
  end: Date,
  reservations: Reservation[],
): boolean {
  return (
    room.isActive &&
    isRangeCovered(room.availability, start, end) &&
    !room.blockedDates.some((b) => rangesOverlap(b.startDate, b.endDate, start, end)) &&
    !reservations.some(
      (r) =>
        reservationHoldsRoom(r, room._id) && rangesOverlap(r.checkIn, r.checkOut, start, end),
    )
  );
}

// HTL-08: one entry per night. A night that cannot be sold shows as Blocked, whether the
// moderator blocked it, the room is deactivated, or it falls outside the bookable ranges.
export function buildRoomCalendar(
  room: RoomRules,
  start: Date,
  end: Date,
  reservations: Reservation[],
) {
  const days: { date: string; status: RoomDayStatus; reservationReference?: string }[] = [];

  for (let time = start.getTime(); time < end.getTime(); time += DAY_MS) {
    const night = new Date(time);
    const morning = new Date(time + DAY_MS);
    const date = night.toISOString().slice(0, 10);

    const reservation = reservations.find(
      (r) =>
        reservationHoldsRoom(r, room._id) && rangesOverlap(r.checkIn, r.checkOut, night, morning),
    );

    if (reservation) {
      days.push({ date, status: RoomDayStatus.BOOKED, reservationReference: reservation.reference });
    } else if (isRoomBookable(room, night, morning, [])) {
      days.push({ date, status: RoomDayStatus.AVAILABLE });
    } else {
      days.push({ date, status: RoomDayStatus.BLOCKED });
    }
  }

  return days;
}

// HTL-10 / FLT-09: the tier with the highest threshold not exceeding the days remaining; otherwise 0%
export function refundPercentageFor(
  tiers: { daysBeforeCheckIn: number; refundPercentage: number }[],
  daysRemaining: number,
): number {
  const applicable = tiers.filter((tier) => tier.daysBeforeCheckIn <= daysRemaining);
  if (applicable.length === 0) return 0;
  return applicable.reduce((best, tier) =>
    tier.daysBeforeCheckIn > best.daysBeforeCheckIn ? tier : best,
  ).refundPercentage;
}
