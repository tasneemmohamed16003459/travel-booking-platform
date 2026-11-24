import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes safely. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a money amount. */
export function formatMoney(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

/** Format a date for display. */
export function formatDate(
  date: string | Date,
  opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', opts).format(d);
}

/** Format a datetime in a specific IANA timezone (GEN-06). */
export function formatDateTimeInTz(
  date: string | Date,
  timeZone: string,
  opts: Intl.DateTimeFormatOptions = {
    dateStyle: 'medium',
    timeStyle: 'short',
  },
) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', { ...opts, timeZone }).format(d);
}

/** ISO date string (YYYY-MM-DD) from a Date. */
export function toISODate(date: Date) {
  return date.toISOString().slice(0, 10);
}