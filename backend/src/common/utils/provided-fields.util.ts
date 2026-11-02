// DTO fields the client left out exist as undefined on the instance, and passing those to
// document.set() would erase the stored values. Use this for every partial update.
export function providedFields<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto).filter(([, value]) => value !== undefined && value !== null),
  ) as Partial<T>;
}
