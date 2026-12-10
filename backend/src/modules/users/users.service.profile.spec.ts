import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';

// ACC-09: what updateProfile writes to MongoDB for the phone field
describe('UsersService.updateProfile phone (ACC-09)', () => {
  let update: jest.Mock;
  let service: UsersService;

  beforeEach(() => {
    const query = { select: () => query, lean: () => query, exec: async () => ({ _id: 'u1' }) };
    update = jest.fn(() => query);
    const userModel = { findByIdAndUpdate: update };
    const countryModel = { exists: jest.fn(async () => ({ _id: 'c1' })) };
    service = new UsersService(userModel as never, countryModel as never, {} as never, {} as never, {} as never);
  });

  it('removes the stored phone when the phone is null (sent empty)', async () => {
    await service.updateProfile('u1', { phone: null, preferredCurrency: 'EGP' } as never);
    expect(update).toHaveBeenCalledWith(
      'u1',
      { $set: { preferredCurrency: 'EGP' }, $unset: { phone: 1 } },
      expect.anything(),
    );
  });

  it('sets the phone when one is given', async () => {
    await service.updateProfile('u1', { phone: '+201001234567' } as never);
    expect(update).toHaveBeenCalledWith('u1', { $set: { phone: '+201001234567' } }, expect.anything());
  });

  it('does not touch the phone when it is not sent', async () => {
    await service.updateProfile('u1', { name: 'Mohamed' } as never);
    expect(update).toHaveBeenCalledWith('u1', { $set: { name: 'Mohamed' } }, expect.anything());
  });
});

// ACC-09: the profile page loads the saved values, so saving never overwrites them with defaults
describe('UsersService.getProfile (ACC-09)', () => {
  function serviceReturning(user: unknown) {
    const select = jest.fn();
    const query = { select: (fields: string) => (select(fields), query), lean: () => query, exec: async () => user };
    const userModel = { findById: jest.fn(() => query) };
    const service = new UsersService(userModel as never, {} as never, {} as never, {} as never, {} as never);
    return { service, select, userModel };
  }

  it('returns the editable fields of the logged-in user, without secrets', async () => {
    const saved = { _id: 'u1', name: 'A', email: 'a@example.com', phone: '+201001234567', preferredCurrency: 'EGP' };
    const { service, select, userModel } = serviceReturning(saved);
    await expect(service.getProfile('u1')).resolves.toEqual(saved);
    expect(userModel.findById).toHaveBeenCalledWith('u1');
    expect(select).toHaveBeenCalledWith('-password -failedLoginAttempts -lockUntil');
  });

  it('throws NotFound when the user no longer exists', async () => {
    const { service } = serviceReturning(null);
    await expect(service.getProfile('u1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
