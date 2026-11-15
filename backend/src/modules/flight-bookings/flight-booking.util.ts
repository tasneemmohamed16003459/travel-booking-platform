import { BadRequestException } from '@nestjs/common';
import { toLocalTime } from '../../common/utils/timezone.util';
import { CancellationPolicy } from '../airlines/schemas/airline.schema';
import { fromMinorUnits, toMinorUnits } from '../payments/payments.constants';
import { PassengerType } from '../flights/schemas/flight-booking.schema';

export const FLIGHT_HOLD_MS = 10 * 60_000;

export function partyFare(
  adultPrice: number,
  adults: number,
  children: number,
  infants: number,
) {
  const fare = toMinorUnits(adultPrice);
  const infantFare = Math.round(fare * 0.1);
  return {
    adultPrice: fromMinorUnits(fare),
    childPrice: fromMinorUnits(fare),
    infantPrice: fromMinorUnits(infantFare),
    totalPrice: fromMinorUnits(
      fare * (adults + children) + infantFare * infants,
    ),
  };
}

export function validateParty(
  adults: number,
  children: number,
  infants: number,
) {
  if (
    ![adults, children, infants].every(Number.isSafeInteger) ||
    adults < 1 ||
    children < 0 ||
    infants < 0
  ) {
    throw new BadRequestException(
      'At least one adult and whole non-negative passenger counts are required',
    );
  }
  if (infants > adults)
    throw new BadRequestException('Infants cannot outnumber adults');
}

export function validatePassengerAge(
  birth: string,
  type: PassengerType,
  departure: Date,
  timezone: string,
) {
  const date = toLocalTime(departure, timezone).slice(0, 10);
  if (birth > date)
    throw new BadRequestException('Passenger dateOfBirth is after departure');
  const age =
    Number(date.slice(0, 4)) -
    Number(birth.slice(0, 4)) -
    (date.slice(5) < birth.slice(5) ? 1 : 0);
  const expected =
    age >= 12
      ? PassengerType.ADULT
      : age >= 2
        ? PassengerType.CHILD
        : PassengerType.INFANT;
  if (type !== expected)
    throw new BadRequestException(
      `Passenger type must be ${expected} for dateOfBirth ${birth} at outbound departure`,
    );
}

export function flightRefundPercentage(
  policy: CancellationPolicy,
  departure: Date,
  now = new Date(),
) {
  if (policy.nonRefundable) return 0;
  const days = Math.floor((departure.getTime() - now.getTime()) / 86_400_000);
  return (
    [...policy.tiers]
      .sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture)
      .find((tier) => tier.daysBeforeDeparture <= days)?.refundPercent ?? 0
  );
}

// Date boundaries respect 23/25-hour days and DST changes that skip local midnight.
export function localDayUtcRange(date: string, timezone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const boundary = (target: string) => {
    const utc = Date.parse(`${target}T00:00:00Z`);
    let low = utc - 48 * 3_600_000;
    let high = utc + 48 * 3_600_000;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (formatter.format(new Date(middle)) < target) low = middle + 1;
      else high = middle;
    }
    return new Date(low);
  };
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    start: boundary(date),
    end: boundary(next.toISOString().slice(0, 10)),
  };
}
