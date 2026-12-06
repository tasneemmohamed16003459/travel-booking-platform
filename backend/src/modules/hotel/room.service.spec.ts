import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { RoomService } from './room.service';

const chain = (value: unknown) => {
  const q: Record<string, unknown> = {};
  for (const m of ['sort', 'skip', 'limit', 'lean']) q[m] = () => q;
  q.exec = () => Promise.resolve(value);
  return q;
};

describe('RoomService moderator dashboard (HTL-03, HTL-06)', () => {
  const userId = new Types.ObjectId().toString();
  const hotelId = new Types.ObjectId();
  const roomId = new Types.ObjectId();

  function setup(opts: { room?: unknown; reservations?: unknown[]; everReserved?: boolean; forbidden?: boolean } = {}) {
    const roomModel = {
      find: jest.fn().mockReturnValue(chain([{ _id: roomId, roomNumber: '101' }])),
      countDocuments: jest.fn().mockResolvedValue(1),
      findOne: jest.fn().mockResolvedValue(opts.room === undefined ? { _id: roomId, hotelId } : opts.room),
    };
    const bookingModel = {
      exists: jest.fn().mockResolvedValue(opts.everReserved ? { _id: new Types.ObjectId() } : null),
    };
    const hotelService = {
      getManagedHotel: opts.forbidden
        ? jest.fn().mockRejectedValue(new ForbiddenException())
        : jest.fn().mockResolvedValue({ _id: hotelId }),
    };
    const availabilityService = {
      findReservations: jest.fn().mockResolvedValue(opts.reservations ?? []),
    };
    const service = new RoomService(
      roomModel as never,
      bookingModel as never,
      hotelService as never,
      availabilityService as never,
    );
    return { service, roomModel, availabilityService };
  }

  it('lists the rooms of my hotel, paginated', async () => {
    const { service, roomModel } = setup();
    const res = await service.list(hotelId, { page: 1, limit: 10 }, userId);

    expect(roomModel.find).toHaveBeenCalledWith({ hotelId });
    expect(res).toMatchObject({ total: 1, page: 1, totalPages: 1 });
    expect(res.items).toHaveLength(1);
  });

  it("refuses to list the rooms of someone else's hotel", async () => {
    const { service } = setup({ forbidden: true });
    await expect(service.list(hotelId, { page: 1, limit: 10 }, userId)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns overlapping reservations for a range, earliest first', async () => {
    const later = { reference: 'HB-2', checkIn: new Date('2026-12-22'), checkOut: new Date('2026-12-24') };
    const earlier = { reference: 'HB-1', checkIn: new Date('2026-12-20'), checkOut: new Date('2026-12-21') };
    const { service, availabilityService } = setup({ reservations: [later, earlier], everReserved: true });

    const res = await service.getConflicts(
      hotelId,
      roomId,
      { startDate: '2026-12-19', endDate: '2026-12-25' },
      userId,
    );

    expect(availabilityService.findReservations).toHaveBeenCalledWith(
      [roomId],
      new Date('2026-12-19'),
      new Date('2026-12-25'),
    );
    expect(res.reservations.map((r) => r.reference)).toEqual(['HB-1', 'HB-2']);
    expect(res.canDelete).toBe(false);
  });

  it('allows deletion only when the room was never reserved', async () => {
    const { service } = setup();
    const res = await service.getConflicts(hotelId, roomId, {}, userId);
    expect(res).toEqual({ reservations: [], canDelete: true });
  });

  it('rejects half a range or a range that ends before it starts', async () => {
    const { service } = setup();
    await expect(service.getConflicts(hotelId, roomId, { startDate: '2026-12-01' }, userId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.getConflicts(hotelId, roomId, { startDate: '2026-12-05', endDate: '2026-12-01' }, userId),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns 404 for a room of another hotel', async () => {
    const { service } = setup({ room: null });
    await expect(service.getConflicts(hotelId, roomId, {}, userId)).rejects.toBeInstanceOf(NotFoundException);
  });
});
