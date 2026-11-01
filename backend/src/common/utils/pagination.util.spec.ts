import { paginateArray, skipFor, toPaginated } from './pagination.util';

describe('pagination (GEN-05)', () => {
  const rows = Array.from({ length: 25 }, (_, i) => i + 1);

  it('returns 10 rows on the first page of a longer list', () => {
    expect(paginateArray(rows, { page: 1, limit: 10 })).toEqual({
      items: rows.slice(0, 10),
      total: 25,
      page: 1,
      limit: 10,
      totalPages: 3,
    });
  });

  it('returns the remaining rows on the last page', () => {
    expect(paginateArray(rows, { page: 3, limit: 10 }).items).toEqual([21, 22, 23, 24, 25]);
  });

  it('returns no rows past the last page', () => {
    expect(paginateArray(rows, { page: 4, limit: 10 }).items).toEqual([]);
  });

  it('calculates the skip for a database query', () => {
    expect(skipFor({ page: 3, limit: 10 })).toBe(20);
  });

  it('reports zero pages for an empty list', () => {
    expect(toPaginated([], 0, { page: 1, limit: 10 }).totalPages).toBe(0);
  });
});
