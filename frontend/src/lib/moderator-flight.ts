import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import type { MyFlight } from '@/types/moderator-airline';

// Finds one of my flights by id by walking through my flights list
export async function findMyFlight(id: string): Promise<MyFlight | null> {
  let page = 1;
  for (;;) {
    const res = await moderatorAirlineApi.listFlights(page, 10);
    const hit = res.data.find((f) => f._id === id);
    if (hit) return hit;
    if (page >= res.totalPages) return null;
    page += 1;
  }
}

// "2026-12-20 08:00" or "2026-12-20T08:00" -> value for a datetime-local input
export function toInputValue(local?: string): string {
  if (!local) return '';
  const v = local.replace(' ', 'T');
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? v.slice(0, 16) : '';
}