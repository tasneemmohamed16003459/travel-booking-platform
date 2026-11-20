import { toLocalTime } from './timezone.util';

describe('toLocalTime (GEN-06)', () => {
  it('converts UTC to the airport time with its offset', () => {
    expect(toLocalTime(new Date('2026-12-10T13:30:00.000Z'), 'Africa/Cairo')).toBe(
      '2026-12-10T15:30:00+02:00',
    );
  });

  it('applies daylight saving for the date of the flight', () => {
    expect(toLocalTime(new Date('2026-01-15T17:00:00.000Z'), 'America/New_York')).toBe(
      '2026-01-15T12:00:00-05:00',
    );
    expect(toLocalTime(new Date('2026-07-15T16:00:00.000Z'), 'America/New_York')).toBe(
      '2026-07-15T12:00:00-04:00',
    );
  });

  it('prints a zero offset explicitly', () => {
    expect(toLocalTime(new Date('2026-01-15T09:00:00.000Z'), 'Europe/London')).toBe(
      '2026-01-15T09:00:00+00:00',
    );
  });

  it('moves to the next local day when the zone crosses midnight', () => {
    expect(toLocalTime(new Date('2026-12-10T20:00:00.000Z'), 'Asia/Tokyo')).toBe(
      '2026-12-11T05:00:00+09:00',
    );
  });

  it('prints midnight as 00, not 24', () => {
    expect(toLocalTime(new Date('2026-12-10T00:00:00.000Z'), 'Europe/London')).toBe(
      '2026-12-10T00:00:00+00:00',
    );
  });
});
