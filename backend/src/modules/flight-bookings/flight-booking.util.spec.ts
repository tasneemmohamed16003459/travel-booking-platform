import {
  localDayUtcRange,
  partyFare,
  flightRefundPercentage,
  validatePassengerAge,
} from './flight-booking.util';
import { PassengerType } from '../flights/schemas/flight-booking.schema';

describe('Flight calendar, passenger and policy rules', () => {
  it('handles Cairo DST skipping midnight and London 23/25-hour local dates', () => {
    const cairo = localDayUtcRange('2027-04-30', 'Africa/Cairo');
    expect(cairo.start.toISOString()).toBe('2027-04-29T22:00:00.000Z');
    expect(cairo.end.toISOString()).toBe('2027-04-30T21:00:00.000Z');
    const spring = localDayUtcRange('2027-03-28', 'Europe/London');
    const autumn = localDayUtcRange('2027-10-31', 'Europe/London');
    expect(+spring.end - +spring.start).toBe(23 * 3_600_000);
    expect(+autumn.end - +autumn.start).toBe(25 * 3_600_000);
  });

  it('keeps adult/child fares equal and rounds infant fares in minor currency units', () => {
    expect(partyFare(99.99, 1, 1, 1)).toEqual({
      adultPrice: 99.99,
      childPrice: 99.99,
      infantPrice: 10,
      totalPrice: 209.98,
    });
  });

  it('validates the second and twelfth birthdays at outbound airport-local departure', () => {
    const departure = new Date('2030-01-01T23:30:00Z'); // Jan 2 in Cairo
    expect(() =>
      validatePassengerAge(
        '2018-01-02',
        PassengerType.ADULT,
        departure,
        'Africa/Cairo',
      ),
    ).not.toThrow();
    expect(() =>
      validatePassengerAge(
        '2018-01-03',
        PassengerType.CHILD,
        departure,
        'Africa/Cairo',
      ),
    ).not.toThrow();
    expect(() =>
      validatePassengerAge(
        '2028-01-02',
        PassengerType.CHILD,
        departure,
        'Africa/Cairo',
      ),
    ).not.toThrow();
    expect(() =>
      validatePassengerAge(
        '2028-01-03',
        PassengerType.INFANT,
        departure,
        'Africa/Cairo',
      ),
    ).not.toThrow();
    expect(() =>
      validatePassengerAge(
        '2030-01-03',
        PassengerType.INFANT,
        departure,
        'Africa/Cairo',
      ),
    ).toThrow();
  });

  it('uses the highest qualifying tier, inclusively, or zero when no tier qualifies', () => {
    const policy = {
      nonRefundable: false,
      tiers: [
        { daysBeforeDeparture: 0, refundPercent: 10 },
        { daysBeforeDeparture: 7, refundPercent: 80 },
        { daysBeforeDeparture: 30, refundPercent: 100 },
      ],
    };
    const now = new Date('2030-01-01T00:00:00Z');
    expect(
      flightRefundPercentage(policy, new Date(+now + 7 * 86_400_000), now),
    ).toBe(80);
    expect(
      flightRefundPercentage(policy, new Date(+now + 7 * 86_400_000 - 1), now),
    ).toBe(10);
    expect(
      flightRefundPercentage(
        { ...policy, tiers: policy.tiers.slice(1) },
        new Date(+now + 1),
        now,
      ),
    ).toBe(0);
    expect(
      flightRefundPercentage(
        { ...policy, nonRefundable: true },
        new Date(+now + 40 * 86_400_000),
        now,
      ),
    ).toBe(0);
  });
});
