import { DAY_MS } from './itinerary.constants';

// ITN-05 / ITN-07 / ITN-08: day numbers and dates are NEVER stored. They are calculated
// here every time an itinerary is returned, from the day's position and the start date.
// That is why deleting or moving a day can never leave them out of sync.

export function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function dayDate(startDate: Date, index: number): Date {
  return new Date(new Date(startDate).getTime() + index * DAY_MS);
}

export interface CityGroup {
  group: number; // 1-based, used by ITN-25 to pick a group
  cityId: string;
  cityName?: string;
  fromDay: number;
  toDay: number;
  dayCount: number;
  startDate: string;
  endDate: string;
  dayIds: string[];
}

// ITN-09: consecutive days in the same city form one group
export function buildCityGroups(
  days: { _id: any; cityId: string }[],
  startDate: Date,
  cityNames: Map<string, string> = new Map(),
): CityGroup[] {
  const groups: CityGroup[] = [];
  days.forEach((day, index) => {
    const last = groups[groups.length - 1];
    const date = toDateOnly(dayDate(startDate, index));
    if (last && last.cityId === day.cityId) {
      last.toDay = index + 1;
      last.dayCount += 1;
      last.endDate = date;
      last.dayIds.push(String(day._id));
      return;
    }
    groups.push({
      group: groups.length + 1,
      cityId: day.cityId,
      cityName: cityNames.get(day.cityId),
      fromDay: index + 1,
      toDay: index + 1,
      dayCount: 1,
      startDate: date,
      endDate: date,
      dayIds: [String(day._id)],
    });
  });
  return groups;
}

// Turns a stored itinerary (a mongoose document or a lean object) into what the API returns:
// the stored data plus dayNumber/date on every day, endDate, dayCount and cityGroups.
export function toItineraryView(itinerary: any, cityNames: Map<string, string> = new Map()) {
  const plain = typeof itinerary.toObject === 'function' ? itinerary.toObject() : itinerary;
  const days = plain.days ?? [];
  const startDate = new Date(plain.startDate);

  return {
    ...plain,
    startDate: toDateOnly(startDate),
    endDate: days.length ? toDateOnly(dayDate(startDate, days.length - 1)) : null,
    dayCount: days.length,
    days: days.map((day: any, index: number) => ({
      ...day,
      dayNumber: index + 1,
      date: toDateOnly(dayDate(startDate, index)),
      cityName: cityNames.get(day.cityId),
    })),
    cityGroups: buildCityGroups(days, startDate, cityNames),
  };
}
