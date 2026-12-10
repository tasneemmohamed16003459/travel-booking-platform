import { ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ProviderType, UserRole } from '../users/schemas/user.schema';
import { AdminService } from './admin.service';

// ACC-13: an admin-created moderator must be linked to their provider, because the hotel and
// flights modules find a moderator's provider through Hotel.moderatorId / Airline.moderatorId
describe('AdminService.createModerator', () => {
  const lean = (value: unknown) => ({ select: () => ({ lean: () => Promise.resolve(value) }) });
  const moderatorId = new Types.ObjectId();
  const providerId = new Types.ObjectId().toString();

  function setup(provider: { moderatorId?: Types.ObjectId } | null, linkedCount = 1) {
    const created = {
      _id: moderatorId,
      role: UserRole.AIRLINE_MODERATOR,
      toObject: () => ({ _id: moderatorId, password: 'hash', name: 'Mod' }),
    };
    const userModel = {
      exists: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(created),
      deleteOne: jest.fn().mockResolvedValue({}),
    };
    const providerModel = () => ({
      findById: jest.fn().mockReturnValue(lean(provider)),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: linkedCount }),
    });
    const hotelModel = providerModel();
    const airlineModel = providerModel();
    const audit = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new AdminService(
      userModel as never, hotelModel as never, airlineModel as never, {} as never, audit as never,
    );
    return { service, userModel, hotelModel, airlineModel, audit };
  }

  const dto = (providerType: ProviderType) => ({
    name: 'Mod', email: 'mod@example.test', temporaryPassword: 'TempPass1', providerType, providerId,
  });

  it('links a new airline moderator to the airline', async () => {
    const { service, airlineModel, hotelModel } = setup({});
    const res = await service.createModerator(dto(ProviderType.AIRLINE), 'admin');

    expect(airlineModel.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ _id: new Types.ObjectId(providerId) }),
      { $set: { moderatorId } },
    );
    expect(hotelModel.updateOne).not.toHaveBeenCalled();
    expect(res.moderator).not.toHaveProperty('password');
  });

  it('still links a new hotel moderator to the hotel', async () => {
    const { service, hotelModel, airlineModel } = setup({});
    await service.createModerator(dto(ProviderType.HOTEL), 'admin');

    expect(hotelModel.updateOne).toHaveBeenCalledWith(expect.anything(), { $set: { moderatorId } });
    expect(airlineModel.updateOne).not.toHaveBeenCalled();
  });

  it('rejects an airline that was already assigned a moderator on the airline itself', async () => {
    const { service, userModel } = setup({ moderatorId: new Types.ObjectId() });

    await expect(service.createModerator(dto(ProviderType.AIRLINE), 'admin')).rejects.toThrow(ConflictException);
    expect(userModel.create).not.toHaveBeenCalled();
  });

  it('removes the new account if another admin linked the airline first', async () => {
    const { service, userModel, audit } = setup({}, 0);

    await expect(service.createModerator(dto(ProviderType.AIRLINE), 'admin')).rejects.toThrow(
      'This airline already has a moderator',
    );
    expect(userModel.deleteOne).toHaveBeenCalledWith({ _id: moderatorId });
    expect(audit.log).not.toHaveBeenCalled();
  });
});
