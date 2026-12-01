import { api } from './api.js';

export async function fetchAllStudents() {
  const out = [];
  let page = 1;
  for (;;) {
    const res = await api.get(`/api/students?active=true&page_size=100&page=${page}`);
    out.push(...res.data);
    const totalPages = res.meta?.totalPages ?? 1;
    if (page >= totalPages) break;
    page += 1;
  }
  return out;
}
