// موج ۱.۲۷.۱۶۷ — حملهٔ جاسوس‌ها به‌مثابهٔ محصول نهایی (دستور کارفرما): «تعداد کارت‌ها تو صفحه زیاد بشه؛ تو دست d2 ردیف‌های بالا پایین داریم؛ یه‌کم مراحل پیشرفته‌تر بشن».
// پنجرهٔ مرحله‌ای موج‌های اسکن از سقف تجمعی به نردبان بازه‌ای «کف..سقف خانه» تبدیل شد — با بالا رفتن مرحله‌ها، موج‌های سبک کنار می‌روند و فقط موج‌های متراکم‌تر می‌مانند
// (هم‌سنگ دست d2 که ردیف‌های بالایی و پایینی‌اش پر از کارت است). نردبان برای بانک متراکم‌تر آینده هم آماده است: s۳ تا ۲۴ و s۴ تا ۳۰ خانه (ستون‌های ۵–۶).
// سقف پنجرهٔ زمانی هر مرحله متناسب با تراکم سخاوتمندانه بالا رفت (۲۲/۱۹/۱۷/۱۵/۱۳ → ۲۴/۲۶/۲۸/۳۰/۳۰ هزارم‌ثانیه) — موتور min(authored, سقف) می‌گیرد و
// سقف ۳۰هزارم‌ثانیه‌ای موتور کلاینت محفوظ است؛ هیچ موج authored بانک کنونی دیگر قیچی نمی‌شود (سقف کهنهٔ ۱۳هزارم‌ثانیهٔ s۵ حذف شد).
import { GAME_KINDS, GAME_KIND_IDS, gameKindOf, type AccuracyStageRule, type GameKind } from './registry';
import { nbackMasteryGateOf } from './scoring';
import type { AgeBandId } from './protocol';

export { GAME_KIND_IDS, gameKindOf } from './registry';
export type { GameKind } from './registry';

export const STAGE_RULES_VERSION = '1.9.2';

export const STAGE_TOTAL = 6;

export const STAGE_OVERRIDE_KEYS = [
  'response_window_go_ms',
  'response_window_nogo_ms',
  'response_window_ms',
  'isi_min_ms',
  'isi_max_ms',
  'fixation_ms'
] as const;

export type StageOverrideKey = (typeof STAGE_OVERRIDE_KEYS)[number];

export interface StageDef {
  id: string;
  index: number;
  title_fa: string;
  goal_fa: string;
  difficulty: number;
  overrides: Partial<Record<StageOverrideKey, number>>;
}

export interface StageThresholds {
  pass: { go_pct: number; nogo_pct: number };
  star2: { go_pct: number; nogo_pct: number };
  star3: { go_pct: number; nogo_pct: number };
}

const GONOGO_RULE = GAME_KINDS.gonogo.stage_rule;

export const STAGE_THRESHOLDS: StageThresholds = {
  pass: { go_pct: GONOGO_RULE.pass.go_pct.value, nogo_pct: GONOGO_RULE.pass.nogo_pct.value },
  star2: { go_pct: GONOGO_RULE.star2.go_pct.value, nogo_pct: GONOGO_RULE.star2.nogo_pct.value },
  star3: { go_pct: GONOGO_RULE.star3.go_pct.value, nogo_pct: GONOGO_RULE.star3.nogo_pct.value }
};

function stageListOf(kind: GameKind, band: AgeBandId) {
  return GAME_KINDS[kind].stageList(band);
}

export function stageByIndex(band: AgeBandId, index: number, kind: GameKind = 'gonogo'): StageDef | null {
  const list = stageListOf(kind, band);
  return list.find((s) => s.index === index) ?? null;
}

export function stageById(band: AgeBandId, id: string | null | undefined, kind: GameKind = 'gonogo'): StageDef | null {
  if (!id || typeof id !== 'string') return null;
  const list = stageListOf(kind, band);
  return list.find((s) => s.id === id) ?? null;
}

export function applyStageOverrides(
  params: Record<string, number>,
  stage: StageDef | null
): Record<string, number> {
  const out = { ...params };
  if (!stage) return out;
  for (const key of STAGE_OVERRIDE_KEYS) {
    const v = stage.overrides[key];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[key] = v;
  }
  return out;
}


export interface StageOutcome {
  passed: boolean;
  stars: 0 | 1 | 2 | 3;
  thresholds: StageThresholds;
}

function pctOk(v: number | null | undefined, min: number): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v >= min;
}

export function stageOutcomeOf(
  correctGoPct: number | null | undefined,
  correctNogoPct: number | null | undefined
): StageOutcome {
  const t = STAGE_THRESHOLDS;
  if (!pctOk(correctGoPct, t.pass.go_pct) || !pctOk(correctNogoPct, t.pass.nogo_pct)) {
    return { passed: false, stars: 0, thresholds: t };
  }
  const three = pctOk(correctGoPct, t.star3.go_pct) && pctOk(correctNogoPct, t.star3.nogo_pct);
  const two = pctOk(correctGoPct, t.star2.go_pct) && pctOk(correctNogoPct, t.star2.nogo_pct);
  return { passed: true, stars: three ? 3 : two ? 2 : 1, thresholds: t };
}


function accuracyThresholdsOf(rule: AccuracyStageRule): { pass: number; star2: number; star3: number } {
  return { pass: rule.pass.value, star2: rule.star2.value, star3: rule.star3.value };
}

export const NUMLINE_STAGE_THRESHOLDS = accuracyThresholdsOf(GAME_KINDS.numline.stage_rule);

function accuracyOutcomeOf(rule: AccuracyStageRule, accuracy: number | null | undefined): StageOutcome {
  if (!pctOk(accuracy, rule.pass.value)) return { passed: false, stars: 0, thresholds: STAGE_THRESHOLDS };
  const stars: 1 | 2 | 3 = pctOk(accuracy, rule.star3.value) ? 3 : pctOk(accuracy, rule.star2.value) ? 2 : 1;
  return { passed: true, stars, thresholds: STAGE_THRESHOLDS };
}

export function stageOutcomeNumline(accuracy: number | null | undefined): StageOutcome {
  return accuracyOutcomeOf(GAME_KINDS.numline.stage_rule, accuracy);
}

export function stageOutcomeFor(
  kind: GameKind,
  summary: {
    pct: { correct_go: number | null; correct_nogo: number | null; accuracy: number | null };
    nback?: { match_pct: number | null } | null;
  }
): StageOutcome {
  const rule = GAME_KINDS[kind].stage_rule;
  if (rule.shape === 'go_nogo') {
    return stageOutcomeOf(summary.pct.correct_go, summary.pct.correct_nogo);
  }
  if (kind === 'nback') {
    const hit = summary.nback && typeof summary.nback.match_pct === 'number' ? summary.nback.match_pct : null;
    if (!nbackMasteryGateOf(summary.pct.accuracy, rule.pass.value, hit)) {
      return { passed: false, stars: 0, thresholds: STAGE_THRESHOLDS };
    }
    const acc = summary.pct.accuracy;
    const stars: 1 | 2 | 3 = pctOk(acc, rule.star3.value) ? 3 : pctOk(acc, rule.star2.value) ? 2 : 1;
    return { passed: true, stars, thresholds: STAGE_THRESHOLDS };
  }
  return accuracyOutcomeOf(rule, summary.pct.accuracy);
}

export const NUMLINE_STAGE_MAX: Record<string, number | null> = GAME_KINDS.numline.levers.bank_caps!;

export function numlineItemInStage(
  item: { range?: [number, number] | undefined },
  stageId: string | null | undefined
): boolean {
  return GAME_KINDS.numline.itemInStage(item, stageId);
}


export const SCAN_STAGE_THRESHOLDS = accuracyThresholdsOf(GAME_KINDS.scan.stage_rule);

export function stageOutcomeScan(accuracy: number | null | undefined): StageOutcome {
  return accuracyOutcomeOf(GAME_KINDS.scan.stage_rule, accuracy);
}

// موج ۱.۲۷.۱۶۷ — نردبان بازه‌ای تراکم موج اسکن: [کف خانه‌ها، سقف خانه‌ها] هر مرحله؛ null = همهٔ موج‌ها (دست کامل d2 در s۵).
// جدول سقفِ بانک در registry برای بانک‌های کهنه می‌ماند؛ مسیر اجرا از همین نردبان می‌گذرد تا تولیدکننده و اعتبارسنج هم‌نسخه بمانند.
export const SCAN_STAGE_TILE_RANGE: Record<string, [number, number] | null> = {
  s1: [6, 12],
  s2: [9, 15],
  s3: [12, 24],
  s4: [15, 30],
  s5: null
};

export const SCAN_STAGE_MAX_TILES: Record<string, number | null> = Object.fromEntries(
  Object.entries(SCAN_STAGE_TILE_RANGE).map(([k, r]) => [k, r === null ? null : r[1]])
);

export function scanItemInStage(
  item: { phase?: string; stim?: Record<string, unknown> | null | undefined },
  stageId: string | null | undefined
): boolean {
  if (item.phase === 'probe') return true;
  const s = (item.stim ?? {}) as Record<string, unknown>;
  const cols = typeof s.cols === 'number' && Number.isInteger(s.cols) && s.cols > 0 ? s.cols : 0;
  const rows = typeof s.rows === 'number' && Number.isInteger(s.rows) && s.rows > 0 ? s.rows : 0;
  const tiles = cols * rows;
  if (!(tiles > 0)) return false;
  const range = typeof stageId === 'string' ? SCAN_STAGE_TILE_RANGE[stageId] : undefined;
  if (range === undefined) return true;
  if (range === null) return true;
  return tiles >= range[0] && tiles <= range[1];
}


export const STROOP_STAGE_BANDS: Record<string, string[] | null> = GAME_KINDS.stroop.levers.bank_bands!;

export function stroopItemInStage(
  item: { stim?: Record<string, unknown> | null | undefined },
  stageId: string | null | undefined
): boolean {
  return GAME_KINDS.stroop.itemInStage(item, stageId);
}

export const FLANKER_STAGE_MAX_DECOYS: Record<string, number | null> = GAME_KINDS.flanker.levers.bank_caps!;

export const FLANKER_STAGE_BANDS: Record<string, string[] | null> = GAME_KINDS.flanker.levers.bank_bands!;

export function flankerItemInStage(
  item: { stim?: Record<string, unknown> | null | undefined },
  stageId: string | null | undefined
): boolean {
  return GAME_KINDS.flanker.itemInStage(item, stageId);
}

export function itemInStageFor(
  kind: GameKind,
  item: { range?: [number, number] | undefined; phase?: string; stim?: Record<string, unknown> | null | undefined },
  stageId: string | null | undefined
): boolean {
  // موج ۱.۲۷.۱۶۷ — مسیر اسکن از نردبان بازه‌ای همان‌نسخه می‌گذرد؛ دیگر نوع‌بازی‌ها عین مسیر registry.
  if (kind === 'scan') return scanItemInStage(item, stageId);
  return GAME_KINDS[kind].itemInStage(item, stageId);
}


// موج ۱.۲۷.۱۶۷ — سقف پنجرهٔ موج هر مرحله متناسب با تراکم نردبان بالا رفت؛ سقف ۳۰هزارم‌ثانیه‌ای موتور کلاینت محفوظ است.
export const SCAN_STAGE_WAVE_MS: Record<string, number | null> = {
  s1: 24000,
  s2: 26000,
  s3: 28000,
  s4: 30000,
  s5: 30000
};

export function scanStageWaveMs(
  itemWaveMs: number | null | undefined,
  stageId: string | null | undefined
): number | null {
  if (typeof stageId !== 'string' || !(stageId in SCAN_STAGE_WAVE_MS)) return null;
  const cap = SCAN_STAGE_WAVE_MS[stageId];
  if (typeof cap !== 'number' || cap <= 0) return null;
  if (typeof itemWaveMs !== 'number' || !Number.isFinite(itemWaveMs) || itemWaveMs <= 0) return cap;
  return Math.min(itemWaveMs, cap);
}


export interface StageHistoryRow {
  stage_id: string | null;
  validity: string | null;
  correct_go_pct: number | null;
  correct_nogo_pct: number | null;
  accuracy?: number | null;
  numline_error_pct?: number | null;
  nback_match_pct?: number | null;
}

export interface StageProgress {
  unlocked_index: number;
  best: Record<string, { stars: number; passed: boolean }>;
  stars_total: number;
}

export function stageProgressOfKind(kind: GameKind, history: StageHistoryRow[]): StageProgress {
  const best: Record<string, { stars: number; passed: boolean }> = {};
  let unlocked = 1;
  for (const row of history) {
    if (!row || row.validity !== 'valid' || !row.stage_id) continue;
    const stage = stageById('7-12', row.stage_id) ?? stageById('4-6', row.stage_id);
    if (!stage) continue;
    const outcome = stageOutcomeFor(kind, {
      pct: {
        correct_go: row.correct_go_pct,
        correct_nogo: row.correct_nogo_pct,
        accuracy: row.accuracy ?? null
      },
      nback: { match_pct: row.nback_match_pct ?? null }
    });
    if (outcome.stars === 0) continue;
    const prev = best[stage.id];
    if (!prev || outcome.stars > prev.stars) {
      best[stage.id] = { stars: outcome.stars, passed: prev?.passed || outcome.passed };
    } else if (outcome.passed) {
      best[stage.id] = { ...prev, passed: true };
    }
    if (outcome.passed) {
      const next = stageByIndex('7-12', stage.index + 1, kind) ?? stageByIndex('4-6', stage.index + 1, kind);
      if (next && next.index > unlocked) unlocked = next.index;
    }
  }
  const starsTotal = Object.values(best).reduce((sum, b) => sum + b.stars, 0);
  return { unlocked_index: unlocked, best, stars_total: starsTotal };
}

export function stageProgressOf(history: StageHistoryRow[]): StageProgress {
  return stageProgressOfKind('gonogo', history);
}

export function currentStageOf(progress: StageProgress, band: AgeBandId, kind: GameKind = 'gonogo'): StageDef | null {
  return stageByIndex(band, cappedStageIndexOf(kind, band, progress.unlocked_index), kind);
}

export function bandCapOf(kind: GameKind, band: AgeBandId): number | null {
  const caps = GAME_KINDS[kind].levers.band_caps;
  const cap = caps ? caps[band] : null;
  return typeof cap === 'number' && Number.isInteger(cap) && cap >= 1 && cap <= STAGE_TOTAL ? cap : null;
}

export function cappedStageIndexOf(kind: GameKind, band: AgeBandId, unlockedIndex: number): number {
  const cap = bandCapOf(kind, band);
  if (cap === null || !Number.isFinite(unlockedIndex)) return unlockedIndex;
  return Math.min(Math.max(Math.round(unlockedIndex), 1), cap);
}

/* موج ۱.۲۷.۱۷۸ — زنجیرهٔ سه‌نشستی R8-BL (D1 مرحلهٔ اول سند بازبینی دور ۸):
   پله‌یابی در training با «سقف مردود=۲» و کاهش خودکار، و «پلهٔ ثابتِ رکورد» برای سنجش در assessment.
   رکورد پله‌یابی از تاریخچهٔ جلسات مرحله‌دار مشتق می‌شود — بدون تغییر اسکیما.
   proposal_index: پلهٔ تمرین بعدی — مرزیِ پیشرفت، و اگر دو مردودِ پیاپیِ معتبر روی همان پله دیده شود یک پله پایین‌تر (کف ۱).
   fixed_index: پلهٔ ثابتِ رکورد — پلهٔ آخرین پاسِ معتبر؛ ارزیابی روی همین پله سنجیده می‌شود، نه روی مرزیِ آزموده‌نشده.
   fail_streak: شمار مردودهای پیاپیِ معتبرِ جدیدترین جلسات روی پلهٔ آخرین بازی (هر پاس یا جلسهٔ پلهٔ دیگر زنجیره را می‌شکند).
   downgraded: فعال‌شدن سقف مردود در همین نوبت — کاهش خودکار رخ داده است. */
export interface StageFinding {
  proposal_index: number;
  fixed_index: number | null;
  fail_streak: number;
  downgraded: boolean;
}

export function stageFindingOfKind(kind: GameKind, band: AgeBandId, history: StageHistoryRow[]): StageFinding {
  const progress = stageProgressOfKind(kind, history);
  const frontier = cappedStageIndexOf(kind, band, progress.unlocked_index);
  const ordered: Array<{ index: number; passed: boolean }> = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const row = history[i];
    if (!row || row.validity !== 'valid' || !row.stage_id) continue;
    const stage = stageById('7-12', row.stage_id, kind);
    if (!stage) continue;
    const outcome = stageOutcomeFor(kind, {
      pct: {
        correct_go: row.correct_go_pct,
        correct_nogo: row.correct_nogo_pct,
        accuracy: row.accuracy ?? null
      },
      nback: { match_pct: row.nback_match_pct ?? null }
    });
    ordered.push({ index: stage.index, passed: outcome.passed });
  }
  const last = ordered[0] ?? null;
  let failStreak = 0;
  if (last) {
    for (const r of ordered) {
      if (r.index !== last.index || r.passed) break;
      failStreak += 1;
    }
  }
  const downgraded = last !== null && failStreak >= 2 && last.index > 1;
  let proposal = downgraded ? (last as { index: number }).index - 1 : frontier;
  while (proposal > 1 && stageByIndex(band, proposal, kind) === null) proposal -= 1;
  let fixed: number | null = null;
  for (const r of ordered) {
    if (r.passed) { fixed = r.index; break; }
  }
  return { proposal_index: proposal, fixed_index: fixed, fail_streak: failStreak, downgraded };
}

export interface StageChildSessionRow {
  stage_id: string | null;
  validity: string | null;
  summary_json: string | null;
  mission_ref: string;
  package_id: string;
  package_version: string;
}

export function stageGameRefKeyOf(packageId: string, packageVersion: string, missionRef: string): string {
  return `${packageId}|${packageVersion}|${missionRef}`;
}

export function stageHistoryRowOfChildSession(row: { stage_id: string | null; validity: string | null; summary_json: string | null }): StageHistoryRow {
  type StageSummaryJson = { pct?: { correct_go?: number | null; correct_nogo?: number | null; accuracy?: number | null }; numline?: { mean_error_pct?: number | null }; nback?: { match_pct?: number | null } | null };
  let sum: StageSummaryJson | null = null;
  if (row.summary_json) {
    try {
      sum = JSON.parse(row.summary_json) as StageSummaryJson;
    } catch {
      sum = null;
    }
  }
  return {
    stage_id: row.stage_id,
    validity: row.validity,
    correct_go_pct: sum?.pct?.correct_go ?? null,
    correct_nogo_pct: sum?.pct?.correct_nogo ?? null,
    accuracy: sum?.pct?.accuracy ?? null,
    numline_error_pct: sum?.numline?.mean_error_pct ?? null,
    nback_match_pct: sum?.nback?.match_pct ?? null
  };
}

export function stageFindingRowsOfGame(rows: StageChildSessionRow[], gameOfRef: ReadonlyMap<string, string>, kind: GameKind): StageHistoryRow[] {
  return rows
    .filter((r) => gameKindOf(gameOfRef.get(stageGameRefKeyOf(r.package_id, r.package_version, r.mission_ref)) ?? '') === kind)
    .map((r) => stageHistoryRowOfChildSession(r));
}


export interface StageVisualStim {
  shape: string;
  color: string;
  [k: string]: unknown;
}

export interface StageVisual {
  go: StageVisualStim;
  nogo: StageVisualStim;
}

export const STAGE_VISUALS: Record<string, StageVisual> = {
  s1: { go: { shape: 'fish', color: 'orange' }, nogo: { shape: 'crab', color: 'blue' } },
  s2: { go: { shape: 'flower', color: 'red' }, nogo: { shape: 'butterfly', color: 'purple' } },
  s3: { go: { shape: 'balloon', color: 'yellow' }, nogo: { shape: 'cloud', color: 'blue' } },
  s4: { go: { shape: 'rocket', color: 'orange' }, nogo: { shape: 'ufo', color: 'purple' } },
  s5: { go: { shape: 'star', color: 'yellow' }, nogo: { shape: 'square', color: 'blue' } },
  s6: { go: { shape: 'heart', color: 'green' }, nogo: { shape: 'boat', color: 'green' } }
};

export function stageVisualFor(stageId: string | null | undefined): StageVisual | null {
  if (typeof stageId !== 'string' || stageId === '') return null;
  return STAGE_VISUALS[stageId] ?? null;
}

export function stageStimViewOf(
  stim: Record<string, unknown> | null | undefined,
  correctTouch: boolean,
  stageId: string | null | undefined
): Record<string, unknown> {
  const v = stageVisualFor(stageId);
  const base = (stim ?? {}) as Record<string, unknown>;
  if (!v) return { ...base };
  return { ...base, ...(correctTouch ? v.go : v.nogo) };
}


export const CORSI_STAGE_MAX_SPAN: Record<string, number | null> = GAME_KINDS.corsi.levers.bank_caps!;

export function corsiItemInStage(
  item: { stim?: Record<string, unknown> | null | undefined; phase?: string },
  stageId: string | null | undefined
): boolean {
  return GAME_KINDS.corsi.itemInStage(item, stageId);
}

export const SPAN_STAGE_MAX_DIGITS: Record<string, number | null> = GAME_KINDS.span.levers.bank_caps!;

export function spanItemInStage(
  item: { stim?: Record<string, unknown> | null | undefined; phase?: string },
  stageId: string | null | undefined
): boolean {
  return GAME_KINDS.span.itemInStage(item, stageId);
}

export const SIMON_STAGE_MAX_SPAN: Record<string, number | null> = GAME_KINDS.simon.levers.bank_caps!;

export function simonItemInStage(
  item: { stim?: Record<string, unknown> | null | undefined; phase?: string },
  stageId: string | null | undefined
): boolean {
  return GAME_KINDS.simon.itemInStage(item, stageId);
}


/* موج ۱.۲۷.۱۷۵ — حکم دور ۴ مسابقهٔ نقد و طراحی، مدل A (انتخابگر پله در بسته‌ساز):
   الگوی شناسهٔ پلهٔ پین‌شده در آیتم نشست و کاتالوگ فقط‌خواندنی پله‌ها از منبع یگانهٔ registry —
   نردبان هر دو باند سنی، تغذیه‌کنندهٔ GET /api/games/stages و چیپ‌های انتخاب پلهٔ کلاینت.
   هیچ نردبانی اینجا تعریف نمی‌شود؛ فقط پردهٔ خواندن روی stageList همان registry است. */
export const STAGE_ID_PATTERN = /^s[1-6]$/;

export interface StageCatalogEntry {
  id: string;
  index: number;
  title_fa: string;
  difficulty: number;
}

export function stageCatalogOf(): Record<string, Record<'4-6' | '7-12', StageCatalogEntry[]>> {
  const lite = (s: StageDef): StageCatalogEntry => ({ id: s.id, index: s.index, title_fa: s.title_fa, difficulty: s.difficulty });
  const out: Record<string, Record<'4-6' | '7-12', StageCatalogEntry[]>> = {};
  for (const kind of GAME_KIND_IDS) {
    out[kind] = {
      '4-6': stageListOf(kind, '4-6').map(lite),
      '7-12': stageListOf(kind, '7-12').map(lite)
    };
  }
  return out;
}
