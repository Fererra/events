import type { PaginatedResponse } from './types';

/** Backend MAX_LIMIT for paginated lists. */
export const MAX_PAGE_LIMIT = 100;

/** Builds "?a=1&b=x" from defined values only. */
export function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}

/** Loads every page of a paginated endpoint (used by admin views that need full lists). */
export async function fetchAllPages<T>(
  load: (page: number, limit: number) => Promise<PaginatedResponse<T>>,
): Promise<T[]> {
  const first = await load(1, MAX_PAGE_LIMIT);
  const items = [...first.items];
  for (let page = 2; page <= first.totalPages; page++) {
    items.push(...(await load(page, MAX_PAGE_LIMIT)).items);
  }
  return items;
}
