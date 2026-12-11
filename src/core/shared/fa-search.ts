import { SEARCH_QUERY_MAX_LENGTH } from './constants';

export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function faNormalize(value: string): string {
  return toLatinDigits(String(value ?? ''))
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\u06C0/g, 'ه')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeFaQuery(raw: string | undefined | null): string {
  return faNormalize(String(raw ?? ''))
    .replace(/[%_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SEARCH_QUERY_MAX_LENGTH);
}

export function likePattern(value: string): string {
  return `%${value}%`;
}

export function faHaystackExpr(sqlColumn: string): string {
  const rules: Array<[string, string]> = [
    ...Array.from('\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0653\u0654\u0655\u0656\u0657\u0658\u0659\u065A\u065B\u065C\u065D\u065E\u065F\u0670', (ch) => [ch, ''] as [string, string]),
    ['ي', 'ی'],
    ['ى', 'ی'],
    ['ك', 'ک'],
    ['أ', 'ا'],
    ['إ', 'ا'],
    ['آ', 'ا'],
    ['ة', 'ه'],
    ['\u06C0', 'ه'],
    ['\u200c', ''],
    ...Array.from('۰۱۲۳۴۵۶۷۸۹', (ch, i) => [ch, String(i)] as [string, string]),
    ...Array.from('٠١٢٣٤٥٦٧٨٩', (ch, i) => [ch, String(i)] as [string, string])
  ];
  return rules.reduce((expr, [from, to]) => `REPLACE(${expr}, '${from}', '${to}')`, sqlColumn);
}
