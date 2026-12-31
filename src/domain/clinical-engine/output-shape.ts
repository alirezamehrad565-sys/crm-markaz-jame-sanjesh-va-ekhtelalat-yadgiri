export const ACTION_PRIORITY_PATTERNS: readonly string[] = ['خط قرمز', 'ارجاع', 'مالک استثنایی', 'رد یا تأیید'];

export const MISSING_DATA_PATTERNS: readonly string[] = ['هنوز', 'ثبت نشده'];

function rankOf(item: string): number {
  const head = ACTION_PRIORITY_PATTERNS.findIndex((p) => item.includes(p));
  if (head >= 0) return head;
  return MISSING_DATA_PATTERNS.some((p) => item.includes(p)) ? ACTION_PRIORITY_PATTERNS.length + 1 : ACTION_PRIORITY_PATTERNS.length;
}

export function prioritizeFa(items: readonly string[], limit: number): string[] {
  return items
    .map((item, index) => ({ item, index, rank: rankOf(item) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((x) => x.item)
    .slice(0, Math.max(0, limit));
}
