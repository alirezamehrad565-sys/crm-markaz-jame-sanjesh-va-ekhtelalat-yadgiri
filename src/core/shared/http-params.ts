import { DEFAULT_PAGE_SIZE } from './constants';

export function pageParams(query: Record<string, string | undefined>): { page: number; pageSize: number } {
  return {
    page: Number.parseInt(query.page ?? '1', 10) || 1,
    pageSize: Number.parseInt(query.page_size ?? String(DEFAULT_PAGE_SIZE), 10) || DEFAULT_PAGE_SIZE
  };
}
