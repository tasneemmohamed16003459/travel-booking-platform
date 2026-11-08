import { BadRequestException } from '@nestjs/common';
import { nightsBetween, startOfTodayUtc } from '../hotel/hotel-availability.util';
import { MAX_STAY_NIGHTS } from './hotel-bookings.constants';

export const DAY_MS = 24 * 60 * 60 * 1000;

// Same rules as HotelService.parseStay: dates are UTC midnights, and checkOut is not a night
export function parseStay(checkIn: string, checkOut: string) {
  const start = new Date(checkIn);
  const end = new Date(checkOut);

  if (end <= start) throw new BadRequestException('checkOut must be after checkIn');
  if (start < startOfTodayUtc()) throw new BadRequestException('checkIn cannot be in the past');

  const nights = nightsBetween(start, end);
  if (nights > MAX_STAY_NIGHTS) {
    throw new BadRequestException(`A stay cannot be longer than ${MAX_STAY_NIGHTS} nights`);
  }
  return { start, end, nights };
}

// Every night of the stay, as UTC midnights: checkIn up to, but not including, checkOut
export function nightsOf(start: Date, end: Date): Date[] {
  const nights: Date[] = [];
  for (let time = start.getTime(); time < end.getTime(); time += DAY_MS) nights.push(new Date(time));
  return nights;
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}
