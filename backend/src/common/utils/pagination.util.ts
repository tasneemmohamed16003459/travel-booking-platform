import { PaginationQueryDto } from '../dto/pagination-query.dto';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function skipFor({ page, limit }: PaginationQueryDto): number {
  return (page - 1) * limit;
}

// GEN-05: wraps one page that was already fetched from the database
export function toPaginated<T>(
  items: T[],
  total: number,
  { page, limit }: PaginationQueryDto,
): Paginated<T> {
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

// GEN-05: for lists that can only be filtered or sorted in memory
export function paginateArray<T>(all: T[], query: PaginationQueryDto): Paginated<T> {
  const start = skipFor(query);
  return toPaginated(all.slice(start, start + query.limit), all.length, query);
}
