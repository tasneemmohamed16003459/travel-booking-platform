import { Types } from 'mongoose';
import {
  buildRoomCalendar,
  isRangeCovered,
  isRoomBookable,
  nightsBetween,
  rangesOverlap,
  refundPercentageFor,
  Reservation,
  RoomDayStatus,
  RoomRules,
} from './hotel-availability.util';

const d = (date: string) => new Date(date);
const range = (startDate: string, endDate: string) => ({
  startDate: d(startDate),
  endDate: d(endDate),
});

describe('hotel availability rules', () => {
  const roomId = new Types.ObjectId();
  const room: RoomRules = {
    _id: roomId,
    isActive: true,
    availability: [range('2026-12-01', '2026-12-31')],
    blockedDates: [],
  };
  const reservationFor = (checkIn: string, checkOut: string, id = roomId): Reservation => ({
    reference: 'HB-1',
    checkIn: d(checkIn),
    checkOut: d(checkOut),
    rooms: [{ roomId: id }],
  });

  describe('rangesOverlap', () => {
    it('detects an overlap', () => {
      expect(rangesOverlap(d('2026-12-10'), d('2026-12-15'), d('2026-12-14'), d('2026-12-20'))).toBe(true);
    });

    it('lets one range start on the day another ends', () => {
      expect(rangesOverlap(d('2026-12-10'), d('2026-12-15'), d('2026-12-15'), d('2026-12-20'))).toBe(false);
    });
  });

  describe('isRangeCovered', () => {
    it('accepts a stay inside one range', () => {
      expect(isRangeCovered([range('2026-12-01', '2026-12-31')], d('2026-12-10'), d('2026-12-15'))).toBe(true);
    });

    it('accepts a stay across touching ranges', () => {
      const ranges = [range('2026-12-15', '2026-12-20'), range('2026-12-10', '2026-12-15')];
      expect(isRangeCovered(ranges, d('2026-12-12'), d('2026-12-18'))).toBe(true);
    });

    it('rejects a stay across a gap', () => {
      const ranges = [range('2026-12-10', '2026-12-14'), range('2026-12-15', '2026-12-20')];
      expect(isRangeCovered(ranges, d('2026-12-12'), d('2026-12-18'))).toBe(false);
    });

    it('rejects a stay running past the last range', () => {
      expect(isRangeCovered([range('2026-12-10', '2026-12-15')], d('2026-12-12'), d('2026-12-16'))).toBe(false);
    });

    it('rejects a room with no ranges', () => {
      expect(isRangeCovered([], d('2026-12-12'), d('2026-12-16'))).toBe(false);
    });
  });

  describe('isRoomBookable', () => {
    const stay = [d('2026-12-10'), d('2026-12-15')] as const;

    it('accepts a free room', () => {
      expect(isRoomBookable(room, ...stay, [])).toBe(true);
    });

    it('rejects a deactivated room', () => {
      expect(isRoomBookable({ ...room, isActive: false }, ...stay, [])).toBe(false);
    });

    it('rejects a blocked overlap', () => {
      const blocked = { ...room, blockedDates: [range('2026-12-14', '2026-12-16')] };
      expect(isRoomBookable(blocked, ...stay, [])).toBe(false);
    });

    it('rejects an overlapping reservation', () => {
      expect(isRoomBookable(room, ...stay, [reservationFor('2026-12-14', '2026-12-16')])).toBe(false);
    });

    it('accepts a reservation that checks out on check-in day', () => {
      expect(isRoomBookable(room, ...stay, [reservationFor('2026-12-08', '2026-12-10')])).toBe(true);
    });

    it('ignores a reservation for another room', () => {
      const other = reservationFor('2026-12-10', '2026-12-15', new Types.ObjectId());
      expect(isRoomBookable(room, ...stay, [other])).toBe(true);
    });
  });

  describe('buildRoomCalendar (HTL-08)', () => {
    it('reports each night and the reservation reference', () => {
      const blocked = { ...room, blockedDates: [range('2026-12-12', '2026-12-13')] };
      const days = buildRoomCalendar(blocked, d('2026-12-10'), d('2026-12-14'), [
        reservationFor('2026-12-13', '2026-12-20'),
      ]);

      expect(days).toEqual([
        { date: '2026-12-10', status: RoomDayStatus.AVAILABLE },
        { date: '2026-12-11', status: RoomDayStatus.AVAILABLE },
        { date: '2026-12-12', status: RoomDayStatus.BLOCKED },
        { date: '2026-12-13', status: RoomDayStatus.BOOKED, reservationReference: 'HB-1' },
      ]);
    });

    it('does not mark the check-out night as booked', () => {
      const days = buildRoomCalendar(room, d('2026-12-14'), d('2026-12-15'), [
        reservationFor('2026-12-10', '2026-12-14'),
      ]);
      expect(days[0].status).toBe(RoomDayStatus.AVAILABLE);
    });

    it('shows nights outside the bookable ranges as blocked', () => {
      const days = buildRoomCalendar(room, d('2026-11-30'), d('2026-12-01'), []);
      expect(days[0].status).toBe(RoomDayStatus.BLOCKED);
    });

    it('keeps a reservation visible on a deactivated room', () => {
      const days = buildRoomCalendar({ ...room, isActive: false }, d('2026-12-10'), d('2026-12-11'), [
        reservationFor('2026-12-10', '2026-12-11'),
      ]);
      expect(days[0].status).toBe(RoomDayStatus.BOOKED);
    });
  });

  describe('nightsBetween', () => {
    it('counts nights', () => {
      expect(nightsBetween(d('2026-12-10'), d('2026-12-15'))).toBe(5);
    });
  });

  describe('refundPercentageFor (HTL-10, FLT-09)', () => {
    const tiers = [
      { daysBeforeCheckIn: 2, refundPercentage: 50 },
      { daysBeforeCheckIn: 7, refundPercentage: 100 },
      { daysBeforeCheckIn: 0, refundPercentage: 10 },
    ];

    it('uses the highest threshold not exceeding the days remaining', () => {
      expect(refundPercentageFor(tiers, 10)).toBe(100);
      expect(refundPercentageFor(tiers, 7)).toBe(100);
      expect(refundPercentageFor(tiers, 6)).toBe(50);
      expect(refundPercentageFor(tiers, 1)).toBe(10);
    });

    it('refunds 0% when no tier applies', () => {
      expect(refundPercentageFor([{ daysBeforeCheckIn: 3, refundPercentage: 80 }], 2)).toBe(0);
      expect(refundPercentageFor([], 30)).toBe(0);
    });
  });
});
