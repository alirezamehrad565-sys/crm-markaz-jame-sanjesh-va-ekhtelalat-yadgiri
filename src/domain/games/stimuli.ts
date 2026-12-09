// موج ۱.۲۷.۱۶۷ — حملهٔ جاسوس‌ها به‌مثابهٔ محصول نهایی (دستور کارفرما): «تعداد کارت‌ها تو صفحه زیاد بشه؛ تو دست d2 ردیف‌های بالا پایین داریم؛ یه‌کم مراحل پیشرفته‌تر بشن».
// نردبان تراکم موج اسکن (بازهٔ خانه‌های هر مرحله) در src/domain/games/stages.ts — SCAN_STAGE_TILE_RANGE — تک‌منبع شد:
// s۱ برهٔ ۶..۱۲ خانه · s۲ برهٔ ۹..۱۵ · s۳ برهٔ ۱۲..۲۴ · s۴ برهٔ ۱۵..۳۰ (ستون‌های ۵–۶) · s۵ دست کامل d2.
// بانک فعلی swarm1@1.1.0 سقف ۱۵ خانه دارد (تولیدکننده: scripts/make-scan-seed-sql.mjs + مایگریشن ۰۱۵۸) — متراکم‌سازی بانک تا ۲۴/۳۰ خانه
// کار موج بعدی است و اعتبارسنج همین امروز پذیرای آن است؛ قرارداد سنجه‌ها (scan_fa/scan_miss و خطوط نتیجه) عیناً حفظ شده است.
// نمای محرک، بازخورد بازی‌محور و لینت متن بسته‌ها — از pure.ts جدا شد تا بازهٔ ۶۰۰LOC پایدار بماند.
// قرارداد: هر چیزی که «نمایش به کودک» یا «واژهٔ ممنوع» را می‌سازد اینجاست؛ منطق امتیازدهی در pure.ts می‌ماند.
import type { ItemView, MissionConfig, MissionItem, PackageBody } from './types';
import { faDigits } from '@core/shared';

export const FORBIDDEN_TEXT_PATTERNS: readonly string[] = [
  'درمان شد', 'درمان می‌شود', 'قطعاً بهتر می‌شود', 'تضمین',
  'ADHD داری', 'بیش‌فعال شده‌ای', 'اوتیسم داری',
  'شکست', 'اشتباه کردی', 'باید بیشتر تلاش کنی',
  'بهتر از دیگران', 'رتبهٔ', 'رتبه در', 'امتیاز برتر',
  'تنبل', 'کم‌هوش', 'ضعیف است',
  'سریع‌تر', 'تایمر', 'زمان تمام'
];

export const HOMOPHONE_SETS: readonly string[][] = [
  ['س', 'ص', 'ث'],
  ['ت', 'ط'],
  ['ح', 'ه'],
  ['ز', 'ذ', 'ض', 'ظ'],
  ['غ', 'ق']
];

const FA_COLOR_KEYS: Record<string, string> = {
  yellow: 'زرد', blue: 'آبی', red: 'قرمز', green: 'سبز', orange: 'نارنجی', purple: 'بنفش',
  زرد: 'زرد', آبی: 'آبی', قرمز: 'قرمز', سبز: 'سبز', نارنجی: 'نارنجی', بنفش: 'بنفش'
};

const FA_SHAPE_KEYS: Record<string, string> = {
  star: 'ستاره', circle: 'دایره', square: 'مربع', fish: 'ماهی', crab: 'خرچنگ', boat: 'قایق',
  balloon: 'بادکنک', heart: 'قلب', flower: 'گل', cat: 'گربه',
  butterfly: 'پروانه', cloud: 'ابر', rocket: 'موشک', ufo: 'بشقاب‌پرنده',
  ستاره: 'ستاره', دایره: 'دایره', مربع: 'مربع', ماهی: 'ماهی'
};

function faKeyOf(map: Record<string, string>, raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim() === '') return '';
  const v = raw.trim();
  if (map[v]) return map[v];
  return /[\u0600-\u06FF]/.test(v) ? v : '';
}

export function stimLabelOf(stim: Record<string, unknown> | null | undefined): string {
  if (!stim) return 'هدف';
  const shape = faKeyOf(FA_SHAPE_KEYS, stim.shape);
  const color = faKeyOf(FA_COLOR_KEYS, stim.color);
  const label = [shape, color].filter(Boolean).join(' ').trim();
  return label || 'هدف';
}

export function answerDisplayOf(item: MissionItem): string | null {
  if (item.type === 'choice') {
    return typeof item.correct === 'number' ? (optionLabelAt(item.options, item.correct) ?? null) : null;
  }
  if (item.type === 'numline') return typeof item.correct === 'number' ? String(item.correct) : null;
  if (item.type === 'stroop') {
    if (typeof item.correct !== 'number') return null;
    const key = optionLabelAt(item.options, item.correct);
    return key ? (faKeyOf(FA_COLOR_KEYS, key) || String(key)) : null;
  }
  if (item.type === 'flanker') {
    return item.correct === 0 ? 'چپ' : item.correct === 1 ? 'راست' : null;
  }
  if (item.type === 'nback') {
    return item.correct === 0 ? 'همان است' : item.correct === 1 ? 'فرق دارد' : null;
  }
  if (item.type === 'corsi' || item.type === 'span' || item.type === 'simon') {
    return Array.isArray(item.correct) ? item.correct.filter((n) => Number.isInteger(n) && n >= 0).join(',') : null;
  }
  return null;
}

function optionLabelAt(options: MissionItem['options'], i: number): string | null {
  if (!Array.isArray(options) || i < 0 || i >= options.length) return null;
  const o = options[i] as unknown;
  if (typeof o === 'string') return o;
  if (o && typeof o === 'object' && typeof (o as { label?: unknown }).label === 'string') {
    return (o as { label: string }).label;
  }
  return null;
}

export const NUMLINE_FB_EXACT = 'دقیقاً همان‌جا! آفرین.';
export const NUMLINE_FB_NEAR = 'خیلی نزدیک بود! گرفتی.';

export function numlineFeedbackOf(item: MissionItem, correct: boolean, response: unknown): string | null {
  if (item.type !== 'numline' || !correct) return null;
  const chosen = (response ?? {}) === Object(response)
    ? (response as Record<string, unknown>).chosen
    : null;
  if (typeof chosen === 'number' && typeof item.correct === 'number' && chosen === item.correct) {
    return NUMLINE_FB_EXACT;
  }
  return NUMLINE_FB_NEAR;
}

export const SCAN_FB_ALL = 'همهٔ جاسوس‌ها را گرفتی! چشم‌هایت تیز بود.';

export function scanMissedCsv(item: MissionItem, response: unknown): string | null {
  if (item.type !== 'scan' || !Array.isArray(item.correct)) return null;
  const rawHits = (response ?? {}) === Object(response)
    ? (response as Record<string, unknown>).hits
    : null;
  const hits = new Set(Array.isArray(rawHits) ? rawHits.filter((n) => Number.isInteger(n) && n >= 0) : []);
  const missed = item.correct.filter((k) => !hits.has(k));
  return missed.length > 0 ? missed.join(',') : null;
}

export function lintTexts(obj: unknown, path = 'parent_copy'): string[] {
  const violations: string[] = [];
  const walk = (v: unknown, p: string): void => {
    if (typeof v === 'string') {
      for (const w of FORBIDDEN_TEXT_PATTERNS) {
        if (v.includes(w)) violations.push(`${p}: واژهٔ ممنوع «${w}»`);
      }
    } else if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${p}[${i}]`));
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, `${p}.${k}`);
    }
  };
  walk(obj, path);
  return violations;
}

export function lintSentence(text: string): string[] {
  return FORBIDDEN_TEXT_PATTERNS.filter((w) => text.includes(w));
}

export function collectLetters(item: MissionItem): string[] {
  const out: string[] = [];
  const push = (v: unknown): void => {
    if (typeof v === 'string') out.push(...Array.from(v));
    else if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const x of Object.values(v as Record<string, unknown>)) push(x);
    } else if (Array.isArray(v)) for (const x of v) push(x);
  };
  push(item.prompt);
  push(item.stim);
  for (const o of item.options ?? []) push(o.label);
  return out.filter((ch) => /[\u0600-\u06FF]/.test(ch));
}

export function containsHomophonePair(letters: string[]): boolean {
  const set = new Set(letters);
  return HOMOPHONE_SETS.some((pair) => {
    const present = pair.filter((ch) => set.has(ch));
    return present.length >= 2;
  });
}

const ANSWER_KEYS = new Set(['correct', 'correct_touch', 'answer', 'answer_display', 'match', 'rot_start']);

export function stripAnswerKeys<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => stripAnswerKeys(v)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (ANSWER_KEYS.has(k) || k.toLowerCase().includes('correct')) continue;
      out[k] = stripAnswerKeys(v);
    }
    return out as T;
  }
  return value;
}

export function toItemView(item: MissionItem): ItemView {
  const stripped = stripAnswerKeys(item as unknown as Record<string, unknown>);
  return {
    id: item.id,
    phase: item.phase,
    type: item.type,
    ...(typeof stripped.prompt === 'string' ? { prompt: stripped.prompt } : {}),
    ...(Array.isArray(stripped.options) ? { options: stripped.options as { label: string }[] } : {}),
    ...(Array.isArray(item.range) ? { range: item.range } : {}),
    ...(stripped.stim !== undefined ? { stim: stripped.stim as Record<string, unknown> } : {}),
    ...(item.media ? { media: item.media } : {})
  };
}

export function previewMissionOf(body: PackageBody): MissionConfig | null {
  const ms = Array.isArray(body.missions) ? body.missions : [];
  return ms.find((m) => (m.items ?? []).some((it) => it.type === 'touch_report')) ?? ms[0] ?? null;
}

export function previewItemAt(
  mission: MissionConfig,
  seq: { trials: ReadonlyArray<{ kind: 'go' | 'nogo' }> } | null,
  position: number
): { item: MissionItem | null; progress: { done: number; total: number } } {
  const items = mission.items ?? [];
  const total = items.length;
  if (!Number.isInteger(position) || position < 0 || position >= total) {
    return { item: null, progress: { done: Math.max(0, position), total } };
  }
  if (seq && seq.trials.length > 0) {
    const idx = Math.min(position, seq.trials.length - 1);
    const kind = seq.trials[idx].kind;
    const touch = items.filter((it) => it.type === 'touch_report');
    let k = 0;
    for (let j = 0; j < idx; j++) if (seq.trials[j].kind === kind) k++;
    const candidates = touch.filter((it) => (it.correct_touch === true) === (kind === 'go'));
    const item = candidates[k] ?? touch[k] ?? items[position];
    return { item: item ?? null, progress: { done: position, total } };
  }
  return { item: items[position] ?? null, progress: { done: position, total } };
}
