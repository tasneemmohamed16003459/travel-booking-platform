// FLT-03: turns the local wall-clock time at an airport into the UTC instant we store.
// Input looks like "2026-12-20T08:00" (no offset). Returns Invalid Date if the format is wrong.

function offsetMinutes(date: Date, timeZone: string): number {
  const minute = Math.floor(date.getTime() / 60000) * 60000;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(minute));

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);

  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return (asUtc - minute) / 60000;
}

export function localToUtc(local: string, timeZone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return new Date(NaN);

  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute);

  // First guess, then a second pass so times near a daylight-saving change come out right
  const firstGuess = naive - offsetMinutes(new Date(naive), timeZone) * 60000;
  const secondGuess = naive - offsetMinutes(new Date(firstGuess), timeZone) * 60000;
  return new Date(secondGuess);
}