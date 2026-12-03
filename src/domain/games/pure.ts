import type { ItemView, MissionConfig, MissionItem, PackageBody, SessionValidity } from './types';
import { GAME_KINDS } from './registry';
import { PROTOCOL_VERSION, isProtocolVersionSupported } from './protocol';
import { faDigits } from '@core/shared';


export const TONE_RULES_BASE = ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'] as const;

export const DEFAULT_RT_FLOOR_MS: Record<MissionItem['type'], number> = {
  touch_report: GAME_KINDS.gonogo.rt_floor_ms,
  numline: GAME_KINDS.numline.rt_floor_ms,
  choice: 200,
  scan: GAME_KINDS.scan.rt_floor_ms,
  stroop: GAME_KINDS.stroop.rt_floor_ms,
  flanker: GAME_KINDS.flanker.rt_floor_ms,
  nback: GAME_KINDS.nback.rt_floor_ms,
  corsi: GAME_KINDS.corsi.rt_floor_ms,
  span: GAME_KINDS.span.rt_floor_ms,
  simon: GAME_KINDS.simon.rt_floor_ms,
  schulte: GAME_KINDS.schulte.rt_floor_ms
};

export const IDLE_PARTIAL_MS = 5 * 60 * 1000;

export const MIN_COMPLETION_RATIO = 0.6;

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


export interface ScoredAttempt {
  itemId: string;
  phase: 'train' | 'probe';
  correct: boolean;
  rtMs: number | null;
  rtValid: boolean;
  numlineErrorPct?: number;
  commission?: boolean;
  omission?: boolean;
  isGo?: boolean;
  premature?: boolean;
  scanFalse?: number;
  scanMissed?: number;
  scanDistractors?: number;
  scanSpies?: number;
  timedOut?: boolean;
  congruent?: boolean;
  match?: boolean;
  nbackFa?: boolean;
  nbackMissed?: boolean;
  spanLen?: number;
  schulteAcc?: number;
  schulteErrors?: number;
  schulteAllTouched?: boolean;
}

function rtFloorFor(item: MissionItem, mission: MissionConfig): number {
  return typeof mission.rt_floor_ms === 'number' ? mission.rt_floor_ms : DEFAULT_RT_FLOOR_MS[item.type] ?? 0;
}

function numlineErrorPct(chosen: number, target: number, range: [number, number]): number {
  const span = Math.abs(range[1] - range[0]);
  if (span <= 0) return 0;
  return (Math.abs(chosen - target) / span) * 100;
}

export function scoreAttempt(item: MissionItem, mission: MissionConfig, response: unknown, rtMs: number | null): ScoredAttempt {
  const floor = rtFloorFor(item, mission);
  let rt = typeof rtMs === 'number' && Number.isFinite(rtMs) && rtMs >= 0 ? Math.round(rtMs) : null;
  const res = (response ?? {}) as Record<string, unknown>;

  let correct = false;
  let errorPct: number | undefined;
  let commission = false;
  let omission = false;
  let isGo: boolean | undefined;
  let scanFalse: number | undefined;
  let scanMissed: number | undefined;
  let scanDistractors: number | undefined;
  let scanSpies: number | undefined;
  let timedOut: boolean | undefined;
  let congruent: boolean | undefined;
  let nbackMatch: boolean | undefined;
  let nbackFa: boolean | undefined;
  let nbackMissed: boolean | undefined;
  let spanLenValue: number | undefined;
  let schulteAccValue: number | undefined;
  let schulteErrorsValue: number | undefined;
  let schulteAllTouchedValue: boolean | undefined;

  if (item.type === 'choice') {
    correct = typeof res.option === 'number' && res.option === item.correct;
  } else if (item.type === 'numline') {
    const chosen = typeof res.chosen === 'number' ? res.chosen : null;
    if (chosen !== null && typeof item.correct === 'number' && item.range) {
      const tol = typeof item.tolerance === 'number' && Number.isFinite(item.tolerance) && item.tolerance >= 0
        ? item.tolerance
        : 0.5;
      correct = Math.abs(chosen - item.correct) <= tol;
      errorPct = numlineErrorPct(chosen, item.correct, item.range);
    }
  } else if (item.type === 'stroop' || item.type === 'flanker' || item.type === 'nback') {
    const opt = typeof res.option === 'number' && Number.isInteger(res.option) ? res.option : null;
    correct = opt !== null && opt === item.correct;
    omission = opt === null;
    timedOut = opt === null;
    if (item.type === 'nback') {
      const match = item.stim?.match === true;
      nbackMatch = match;
      nbackFa = !match && opt === 0;
      nbackMissed = match && opt === 1;
    } else {
      congruent = item.stim?.congruent === true || item.stim?.cond === 'congruent';
    }
  } else if (item.type === 'simon') {
    const key = Array.isArray(item.correct) ? item.correct.filter((n) => Number.isInteger(n) && n >= 0) : [];
    const rawSeq = Array.isArray(res.order) ? res.order.filter((n) => Number.isInteger(n) && n >= 0) : [];
    correct = key.length > 0 && key.length === rawSeq.length && rawSeq.every((v, i) => v === key[i]);
    omission = rawSeq.length === 0;
    if (correct) spanLenValue = key.length;
  } else if (item.type === 'corsi' || item.type === 'span') {
    const key = Array.isArray(item.correct) ? item.correct.filter((n) => Number.isInteger(n)) : [];
    const rawSeq = item.type === 'corsi'
      ? (Array.isArray(res.order) ? res.order : [])
      : (Array.isArray(res.digits) ? res.digits : []);
    const seen = new Set<string>();
    const seq: number[] = [];
    for (const v of rawSeq.filter((n) => Number.isInteger(n) && n >= 0)) {
      const k = String(v);
      if (!seen.has(k)) { seen.add(k); seq.push(v); }
    }
    correct = key.length > 0 && key.length === seq.length && seq.every((v, i) => v === key[i]);
    omission = seq.length === 0;
    if (correct) spanLenValue = key.length;
  } else if (item.type === 'touch_report') {
    const touched = res.touched === true;
    const want = item.correct_touch === true;
    correct = touched === want;
    commission = !want && touched;
    omission = want && !touched;
    isGo = want;
  } else if (item.type === 'scan') {
    const key = Array.isArray(item.correct) ? item.correct.filter((n) => Number.isInteger(n) && n >= 0) : [];
    const rawHits = Array.isArray(res.hits) ? res.hits : [];
    const hits = [...new Set(rawHits.filter((n) => Number.isInteger(n) && n >= 0))];
    const keySet = new Set(key);
    const hitSet = new Set(hits);
    correct = key.length === hits.length && hits.every((h) => keySet.has(h));
    const falseHits = hits.filter((h) => !keySet.has(h)).length;
    const missed = key.filter((k) => !hitSet.has(k)).length;
    const tiles = tilesCountOf(item);
    scanFalse = falseHits;
    scanMissed = missed;
    scanDistractors = Math.max(0, tiles - key.length);
    scanSpies = key.length;
  } else if (item.type === 'schulte') {
    const usedMs = typeof res.used_ms === 'number' && Number.isFinite(res.used_ms) && res.used_ms >= 0
      ? Math.round(res.used_ms)
      : null;
    if (usedMs !== null) rt = usedMs;
    const key = Array.isArray(item.correct) ? item.correct.filter((n) => Number.isInteger(n) && n >= 0) : [];
    const rawSeq = Array.isArray(res.order) ? res.order.filter((n) => Number.isInteger(n) && n >= 0) : [];
    const timedOutV = res.timed_out === true;
    const matched = key.reduce((a, k, i) => a + (rawSeq[i] === k ? 1 : 0), 0);
    schulteAccValue = key.length > 0 ? matched / key.length : 0;
    const errRaw = typeof res.error_count === 'number' && Number.isFinite(res.error_count) && res.error_count >= 0
      ? Math.round(res.error_count)
      : 0;
    schulteErrorsValue = errRaw;
    commission = errRaw > 0;
    schulteAllTouchedValue = rawSeq.length === key.length && !timedOutV;
    correct = key.length > 0 && schulteAllTouchedValue && matched === key.length;
    omission = rawSeq.length === 0;
    timedOut = timedOutV;
  }

  const rtValid = rt === null ? true : rt >= floor;

  return {
    itemId: item.id,
    phase: item.phase,
    correct,
    rtMs: rt,
    rtValid,
    ...(errorPct !== undefined ? { numlineErrorPct: errorPct } : {}),
    commission,
    omission,
    ...(isGo !== undefined ? { isGo } : {}),
    ...(scanFalse !== undefined ? { scanFalse, scanMissed: scanMissed, scanDistractors: scanDistractors, scanSpies: scanSpies } : {}),
    ...(timedOut !== undefined ? { timedOut } : {}),
    ...(congruent !== undefined ? { congruent } : {}),
    ...(nbackMatch !== undefined ? { match: nbackMatch, nbackFa: nbackFa === true, nbackMissed: nbackMissed === true } : {}),
    ...(spanLenValue !== undefined ? { spanLen: spanLenValue } : {}),
    ...(schulteAccValue !== undefined ? { schulteAcc: schulteAccValue, schulteErrors: schulteErrorsValue, schulteAllTouched: schulteAllTouchedValue } : {})
  };
}

export function tilesCountOf(item: MissionItem): number {
  const s = (item.stim ?? {}) as Record<string, unknown>;
  const cols = typeof s.cols === 'number' && Number.isInteger(s.cols) && s.cols > 0 ? s.cols : 0;
  const rows = typeof s.rows === 'number' && Number.isInteger(s.rows) && s.rows > 0 ? s.rows : 0;
  return cols * rows;
}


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
  if (item.type === 'schulte') {
    if (!Array.isArray(item.correct)) return null;
    const idxs = item.correct.filter((n) => Number.isInteger(n) && n >= 0);
    const stimGrid = item.stim?.grid;
    const grid = Array.isArray(stimGrid) ? stimGrid : [];
    return idxs
      .map((i) => {
        const cell = grid[i] as unknown;
        const num = cell !== null && typeof cell === 'object' && typeof (cell as { n?: unknown }).n === 'number'
          ? (cell as { n: number }).n
          : typeof cell === 'number' && Number.isInteger(cell)
            ? cell
            : i;
        return faDigits(num);
      })
      .join('،');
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


export function accuracyOf(scored: ScoredAttempt[]): number | null {
  if (scored.length === 0) return null;
  return round2((scored.filter((s) => s.correct).length / scored.length) * 100);
}

export function meanNumlineErrorOf(scored: ScoredAttempt[]): number | null {
  const errs = scored.map((s) => s.numlineErrorPct).filter((v): v is number => typeof v === 'number');
  if (errs.length === 0) return null;
  return round2(errs.reduce((a, b) => a + b, 0) / errs.length);
}


export function scanFaPctOf(scored: ScoredAttempt[]): number | null {
  const denom = scored.reduce((a, s) => a + (typeof s.scanDistractors === 'number' ? s.scanDistractors : 0), 0);
  if (denom <= 0) return null;
  const fa = scored.reduce((a, s) => a + (typeof s.scanFalse === 'number' ? s.scanFalse : 0), 0);
  return round2((fa / denom) * 100);
}

export function scanMissPctOf(scored: ScoredAttempt[]): number | null {
  const denom = scored.reduce((a, s) => a + (typeof s.scanSpies === 'number' ? s.scanSpies : 0), 0);
  if (denom <= 0) return null;
  const miss = scored.reduce((a, s) => a + (typeof s.scanMissed === 'number' ? s.scanMissed : 0), 0);
  return round2((miss / denom) * 100);
}


function congruentSubset(scored: ScoredAttempt[], congruent: boolean): ScoredAttempt[] {
  return scored.filter((s) => s.congruent === congruent);
}

export function congruentAccPctOf(scored: ScoredAttempt[]): number | null {
  const sub = congruentSubset(scored, true);
  if (sub.length === 0) return null;
  return accuracyOf(sub);
}

export function incongruentAccPctOf(scored: ScoredAttempt[]): number | null {
  const sub = congruentSubset(scored, false);
  if (sub.length === 0) return null;
  return accuracyOf(sub);
}

export function interferenceMsOf(scored: ScoredAttempt[]): number | null {
  const okRt = (list: ScoredAttempt[]) => list
    .filter((s) => s.correct && s.rtValid && typeof s.rtMs === 'number' && (s.rtMs as number) >= 0)
    .map((s) => s.rtMs as number);
  const cong = okRt(congruentSubset(scored, true));
  const inc = okRt(congruentSubset(scored, false));
  if (cong.length < 2 || inc.length < 2) return null;
  const congMed = medianRtOf(congruentSubset(scored, true));
  const incMed = medianRtOf(congruentSubset(scored, false));
  if (congMed === null || incMed === null) return null;
  return round2(incMed - congMed);
}


function nbackMatchSubset(scored: ScoredAttempt[], match: boolean): ScoredAttempt[] {
  return scored.filter((s) => s.match === match);
}

export function nbackMatchPctOf(scored: ScoredAttempt[]): number | null {
  const sub = nbackMatchSubset(scored, true);
  if (sub.length === 0) return null;
  return accuracyOf(sub);
}

export function nbackNonmatchPctOf(scored: ScoredAttempt[]): number | null {
  const sub = nbackMatchSubset(scored, false);
  if (sub.length === 0) return null;
  return accuracyOf(sub);
}

export function nbackFaPctOf(scored: ScoredAttempt[]): number | null {
  const sub = nbackMatchSubset(scored, false);
  if (sub.length === 0) return null;
  const fa = sub.filter((s) => s.nbackFa === true).length;
  return round2((fa / sub.length) * 100);
}

export function nbackMissPctOf(scored: ScoredAttempt[]): number | null {
  const sub = nbackMatchSubset(scored, true);
  if (sub.length === 0) return null;
  const miss = sub.filter((s) => s.nbackMissed === true).length;
  return round2((miss / sub.length) * 100);
}

export function spanMaxOf(scored: ScoredAttempt[]): number | null {
  const lens = scored
    .filter((s) => s.correct === true && typeof s.spanLen === 'number' && Number.isInteger(s.spanLen) && (s.spanLen as number) > 0)
    .map((s) => s.spanLen as number);
  if (lens.length === 0) return null;
  return Math.max(...lens);
}

export function medianRtOf(scored: ScoredAttempt[]): number | null {
  const rts = scored
    .filter((s) => s.correct && s.rtValid && typeof s.rtMs === 'number')
    .map((s) => s.rtMs as number)
    .sort((a, b) => a - b);
  if (rts.length === 0) return null;
  const mid = Math.floor(rts.length / 2);
  return rts.length % 2 === 1 ? rts[mid] : Math.round((rts[mid - 1] + rts[mid]) / 2);
}

export function commissionCountOf(scored: ScoredAttempt[]): number {
  return scored.filter((s) => s.commission).length;
}

export function omissionCountOf(scored: ScoredAttempt[]): number {
  return scored.filter((s) => s.omission).length;
}


function goNogoDenoms(scored: ScoredAttempt[]): { totalGo: number; totalNogo: number } {
  let totalGo = 0;
  let totalNogo = 0;
  for (const s of scored) {
    if (s.isGo === true) totalGo++;
    else if (s.isGo === false) totalNogo++;
  }
  return { totalGo, totalNogo };
}

export function correctGoPctOf(scored: ScoredAttempt[]): number | null {
  const { totalGo } = goNogoDenoms(scored);
  if (totalGo === 0) return null;
  const ok = scored.filter((s) => s.isGo === true && s.correct).length;
  return round2((ok / totalGo) * 100);
}

export function correctNogoPctOf(scored: ScoredAttempt[]): number | null {
  const { totalNogo } = goNogoDenoms(scored);
  if (totalNogo === 0) return null;
  const ok = scored.filter((s) => s.isGo === false && s.correct).length;
  return round2((ok / totalNogo) * 100);
}

export function commissionPctOf(scored: ScoredAttempt[]): number | null {
  const { totalNogo } = goNogoDenoms(scored);
  if (totalNogo === 0) return null;
  const ce = scored.filter((s) => s.commission).length;
  return round2((ce / totalNogo) * 100);
}

export function omissionPctOf(scored: ScoredAttempt[]): number | null {
  const { totalGo } = goNogoDenoms(scored);
  if (totalGo === 0) return null;
  const oe = scored.filter((s) => s.omission).length;
  return round2((oe / totalGo) * 100);
}

export function computeMetricValue(formula: string, scored: ScoredAttempt[]): number | null {
  switch (formula) {
    case 'accuracy': return accuracyOf(scored);
    case 'numline_error': return meanNumlineErrorOf(scored);
    case 'median_rt': return medianRtOf(scored);
    case 'commission': return commissionCountOf(scored);
    case 'omission': return omissionCountOf(scored);
    case 'correct_go_pct': return correctGoPctOf(scored);
    case 'correct_nogo_pct': return correctNogoPctOf(scored);
    case 'commission_pct': return commissionPctOf(scored);
    case 'omission_pct': return omissionPctOf(scored);
    case 'scan_fa': return scanFaPctOf(scored);
    case 'scan_miss': return scanMissPctOf(scored);
    case 'congruent_acc': return congruentAccPctOf(scored);
    case 'incongruent_acc': return incongruentAccPctOf(scored);
    case 'interference_ms': return interferenceMsOf(scored);
    case 'nback_match': return nbackMatchPctOf(scored);
    case 'nback_nonmatch': return nbackNonmatchPctOf(scored);
    case 'nback_fa': return nbackFaPctOf(scored);
    case 'nback_miss': return nbackMissPctOf(scored);
    case 'span_max': return spanMaxOf(scored);
    default: return null;
  }
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}


export function decideValidity(activityTimes: number[], doneItems: number, totalItems: number): SessionValidity {
  for (let i = 1; i < activityTimes.length; i++) {
    if (activityTimes[i] - activityTimes[i - 1] > IDLE_PARTIAL_MS) return 'partial';
  }
  if (totalItems > 0 && doneItems / totalItems < MIN_COMPLETION_RATIO) return 'partial';
  return 'valid';
}


export function masteryAchieved(validPoints: number[], threshold: number, sessions = 2, higherIsBetter = true): boolean {
  if (threshold === null || threshold === undefined || !Number.isFinite(threshold)) return false;
  if (validPoints.length < sessions) return false;
  const recent = validPoints.slice(-sessions);
  return recent.every((v) => (higherIsBetter ? v >= threshold : v <= threshold));
}


export interface PublishGateContext {
  metricIds: Set<string>;
  goalIds: Set<string>;
}

export interface PublishGateError {
  rule: string;
  message: string;
}

const MISSION_GOAL_ERROR = 'goal';

export function runPublishGates(
  body: PackageBody,
  dose: { days_per_week: number; minutes: number; max_missions_per_day: number; min_weeks: number },
  evidenceLevel: string,
  ctx: PublishGateContext
): PublishGateError[] {
  const errors: PublishGateError[] = [];

  if (!Array.isArray(body.goals) || body.goals.length === 0) {
    errors.push({ rule: MISSION_GOAL_ERROR, message: 'بسته حداقل یک هدف registered لازم دارد' });
  }
  for (const g of body.goals ?? []) {
    if (!ctx.goalIds.has(g)) errors.push({ rule: MISSION_GOAL_ERROR, message: `هدف «${g}» در واژه‌نامه نیست` });
  }

  for (const m of body.missions ?? []) {
    if (!ctx.metricIds.has(m.metric)) {
      errors.push({ rule: 'metric', message: `سنجهٔ «${m.metric}» در مأموریت ${m.id} تعریف نشده است` });
    }
    const th = m.mastery?.threshold !== undefined ? m.mastery.threshold : body.mastery?.threshold;
    if (th === null || th === undefined || !Number.isFinite(Number(th))) {
      errors.push({ rule: 'threshold', message: `آستانهٔ تسلط مأموریت ${m.id} تهی است — بالینی‌ساز باید پیش از انتشار تعیین کند` });
    }
    if (!Array.isArray(m.items) || m.items.length === 0) {
      errors.push({ rule: 'items', message: `مأموریت ${m.id} آیتم ندارد` });
    } else if (!m.items.some((it) => it.phase === 'probe')) {
      errors.push({ rule: 'probe', message: `مأموریت ${m.id} آیتم پروب ندارد — سنجه فقط از پروب ساخته می‌شود` });
    }
  }

  if (!['A', 'B', 'C'].includes(evidenceLevel)) {
    errors.push({ rule: 'evidence', message: 'برچسب شواهد A/B/C لازم است' });
  }
  if (!(dose.days_per_week > 0) || !(dose.minutes > 0) || !(dose.max_missions_per_day > 0) || !(dose.min_weeks > 0)) {
    errors.push({ rule: 'dose', message: 'دوز ناقص است: تناوب، مدت، سقف روزانه و دورهٔ حداقلی لازم است' });
  }

  const tones = new Set(body.tone_rules ?? []);
  for (const t of TONE_RULES_BASE) {
    if (!tones.has(t)) errors.push({ rule: 'tone', message: `قاعدهٔ لحن «${t}» در بسته نیست` });
  }

  for (const v of lintTexts(body.parent_copy ?? {})) {
    errors.push({ rule: 'tone_lint', message: v });
  }

  const mode = body.mode ?? 'training';
  if (mode !== 'training' && mode !== 'assessment') {
    errors.push({ rule: 'mode', message: `حالت «${String(mode)}» شناخته‌شده نیست — training یا assessment` });
  }
  if (mode === 'assessment') {
    const ref = body.protocol;
    if (!ref || typeof ref.id !== 'string' || ref.id.trim() === '') {
      errors.push({ rule: 'protocol', message: 'بستهٔ ارزیابی بدون ارجاع پروتکل — سنجه‌های ارزیابی قابل استناد نیستند' });
    } else if (typeof ref.version !== 'string' || !isProtocolVersionSupported(ref.version)) {
      errors.push({ rule: 'protocol', message: `نسخهٔ پروتکل ارزیابی با پروتکل جاری (${PROTOCOL_VERSION}) هم‌خوان نیست — بازسنجی غیرقابل‌تفسیر می‌شود` });
    }
    for (const m of body.missions ?? []) {
      for (const it of m.items ?? []) {
        if (it.phase !== 'probe') {
          errors.push({ rule: 'assessment_items', message: `آیتم «${it.id}» در مأموریت ${m.id} فاز آموزشی دارد — بستهٔ ارزیابی فقط آیتم پروب می‌پذیرد` });
        }
      }
    }
  }

  if (body.pa_phonemic === true) {
    for (const m of body.missions ?? []) {
      for (const it of m.items ?? []) {
        if (it.type === 'touch_report') continue;
        const letters = collectLetters(it);
        if (letters.length > 0 && containsHomophonePair(letters)) {
          errors.push({ rule: 'homophone', message: `آیتم «${it.id}» در مأموریت ${m.id} جفت هم‌آوا دارد — تمایز شنیداری ممنوع است` });
        }
      }
    }
  }

  return errors;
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

function collectLetters(item: MissionItem): string[] {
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
