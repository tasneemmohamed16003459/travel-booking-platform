// GEN-06: turns a stored UTC instant into the wall-clock time at an airport, keeping the offset,
// e.g. 2026-12-10T13:30:00.000Z in Africa/Cairo becomes 2026-12-10T15:30:00+02:00
export function toLocalTime(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'longOffset',
  }).formatToParts(date);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value;

  // longOffset prints "GMT+02:00", or just "GMT" when the offset is zero
  const offset = part('timeZoneName')?.replace('GMT', '') || '+00:00';

  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}${offset}`;
}
