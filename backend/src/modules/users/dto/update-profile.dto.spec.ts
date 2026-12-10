import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateProfileDto } from './update-profile.dto';

// ACC-09: the profile form always sends phone, and sends '' when the user has no phone number
async function check(body: Record<string, unknown>) {
  const dto = plainToInstance(UpdateProfileDto, body);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  return { dto, errors };
}

describe('UpdateProfileDto phone (ACC-09)', () => {
  it('accepts an empty phone and turns it into null (no phone number)', async () => {
    const { dto, errors } = await check({ phone: '', preferredCurrency: 'egp' });
    expect(errors).toHaveLength(0);
    expect(dto.phone).toBeNull();
    expect(dto.preferredCurrency).toBe('EGP');
  });

  it('treats a phone of only spaces or hyphens as empty', async () => {
    const { dto, errors } = await check({ phone: ' - ' });
    expect(errors).toHaveLength(0);
    expect(dto.phone).toBeNull();
  });

  it('keeps a valid phone, without spaces and hyphens', async () => {
    const { dto, errors } = await check({ phone: '+20 100-123-4567' });
    expect(errors).toHaveLength(0);
    expect(dto.phone).toBe('+201001234567');
  });

  it('still rejects a phone that is too short or has letters', async () => {
    for (const phone of ['12345', '+20abc12345']) {
      const { errors } = await check({ phone });
      expect(errors.map((e) => e.property)).toEqual(['phone']);
    }
  });

  it('leaves phone undefined when the field is not sent', async () => {
    const { dto, errors } = await check({ name: 'Mohamed' });
    expect(errors).toHaveLength(0);
    expect(dto.phone).toBeUndefined();
  });
});
