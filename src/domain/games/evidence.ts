import type { SessionSummary } from './scoring';
import { GAME_KINDS, type GameKind } from './registry';

/* موج ۱.۲۷.۱۵۴ (G4): نسخه قواعد به ۱.۱.۰ — خستگی دوشرطی شد (سند متخصص D7):
 *  شرط ۱) افت دقت بلوک آخر نسبت به بلوک نخست،  شرط ۲) کشیدگی RT بلوک آخر نسبت به بلوک نخست.
 *  آستانه‌ها «پیش‌فرض متخصص با تلورانس آموزشی»اند — بازبینی پس از پایلوت D8 با نسخه تازه. */
export const EVIDENCE_RULES_VERSION = '1.1.0';

export type EvidenceFlag = 'ok' | 'watch' | 'poor' | null;

export interface EvidenceSignal {
  id: string;
  title_fa: string;
  value: number | null;
  unit: 'percent' | 'ms' | 'ratio' | 'pp';
  flag: EvidenceFlag;
  note_fa: string | null;
}

export interface EvidenceDossier {
  rules_version: string;
  kind: GameKind;
  signals: EvidenceSignal[];
  flags: {
    fatigue: boolean;
    instability: boolean;
    impulsivity: boolean;
    disengagement: boolean;
  };
  recommendation: { action: 'promote' | 'hold' | 'review'; reason_fa: string };
}

export const GAME_EVIDENCE_LANE_NOTE_FA = 'مشاهدهٔ عملکرد جلسه — خارج از لاین تشخیص';

export interface GameEvidenceKindEntry {
  kind: GameKind;
  session_id: string;
  started_at: string | null;
  ended_at: string | null;
  validity: 'valid' | 'partial' | 'invalid';
  dossier: EvidenceDossier;
}

export interface GameEvidencePanel {
  child_id: string;
  generated_at: string;
  lane: 'B';
  diagnostic_allowed: false;
  note_fa: string;
  kinds: GameEvidenceKindEntry[];
}

const CV_OK = 0.35;
const CV_WATCH = 0.5;
const DRIFT_OK_PP = 5;
const DRIFT_WATCH_PP = 20;
const PREMATURE_OK_PCT = 10;
const PREMATURE_WATCH_PCT = 25;
const TIMEOUT_OK_PCT = 10;
const TIMEOUT_WATCH_PCT = 25;
const COVERAGE_OK = 0.9;
const COVERAGE_WATCH = 0.7;
const MIN_BLOCKS_FOR_DRIFT = 3;
/* کشیدگی RT با دو بلوک هم معنا دارد — جلسه ADHD دو بلوکی نباید از سنجش خستگی جا بماند. */
const MIN_BLOCKS_FOR_RT_DRIFT = 2;
const RT_DRIFT_OK_PP = 10;
const RT_DRIFT_POOR_PP = 25;

function flagOf(value: number | null, okMax: number, watchMax: number, lowerIsBetter = true): EvidenceFlag {
  if (value === null || !Number.isFinite(value)) return null;
  if (lowerIsBetter) return value <= okMax ? 'ok' : value <= watchMax ? 'watch' : 'poor';
  return value >= okMax ? 'ok' : value >= watchMax ? 'watch' : 'poor';
}

function accuracyDriftPpOf(summary: SessionSummary): number | null {
  const blocks = (summary.blocks ?? []).filter((b) => b.total > 0);
  if (blocks.length < MIN_BLOCKS_FOR_DRIFT) return null;
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  return Math.round((last.correct_pct - first.correct_pct) * 100) / 100;
}

/* کشیدگی RT: درصد افزایش میانه زمان واکنش بلوک آخر نسبت به بلوک نخست؛
 * مثبت = کندشدن پایان جلسه. فقط بلوک‌های دارای میانه RT معتبر ملاک‌اند. */
function rtDriftPpOf(summary: SessionSummary): number | null {
  const blocks = (summary.blocks ?? []).filter((b) => b.total > 0 && b.median_rt !== null);
  if (blocks.length < MIN_BLOCKS_FOR_RT_DRIFT) return null;
  const first = blocks[0].median_rt as number;
  const last = blocks[blocks.length - 1].median_rt as number;
  if (first <= 0) return null;
  return Math.round(((last - first) / first) * 10000) / 100;
}

function windowMissPctOf(summary: SessionSummary, kind: GameKind): number | null {
  if (!GAME_KINDS[kind].timed_choice) return null;
  const total = summary.totals?.total ?? 0;
  const omission = summary.totals?.omission ?? 0;
  if (total <= 0) return null;
  return Math.round((omission / total) * 10000) / 100;
}

export function buildEvidenceDossier(
  kind: GameKind,
  summary: SessionSummary,
  passed: boolean
): EvidenceDossier {
  const signals: EvidenceSignal[] = [];

  const cv = summary.rt?.cv ?? null;
  signals.push({
    id: 'rt_cv',
    title_fa: 'پراکندگی نسبی زمان واکنش',
    value: cv,
    unit: 'ratio',
    flag: flagOf(cv, CV_OK, CV_WATCH),
    note_fa: cv === null ? 'داده کافی برای سنجش پراکندگی نبود (حداقل ۵ زمان واکنش درست لازم است).' : null
  });

  const drift = accuracyDriftPpOf(summary);
  signals.push({
    id: 'accuracy_drift_pp',
    title_fa: 'افت دقت انتهای جلسه نسبت به آغاز',
    value: drift,
    unit: 'pp',
    flag: flagOf(drift, DRIFT_OK_PP, DRIFT_WATCH_PP),
    note_fa: drift === null ? `سنجش افت فقط با ${MIN_BLOCKS_FOR_DRIFT} بلوک یا بیشتر معنا دارد.` : null
  });

  const totalAll = summary.totals?.total ?? 0;
  const prematurePct = totalAll > 0 && (summary.behavior?.premature_total ?? 0) >= 0
    ? Math.round(((summary.behavior?.premature_total ?? 0) / totalAll) * 10000) / 100
    : null;
  const rtDrift = rtDriftPpOf(summary);
  signals.push({
    id: 'rt_drift_pp',
    title_fa: 'کشیدگی زمان واکنش انتهای جلسه نسبت به آغاز',
    value: rtDrift,
    unit: 'percent',
    flag: flagOf(rtDrift, RT_DRIFT_OK_PP, RT_DRIFT_POOR_PP),
    note_fa: rtDrift === null ? `سنجش کشیدگی RT با ${MIN_BLOCKS_FOR_RT_DRIFT} بلوکِ دارای میانه یا بیشتر معنا دارد.` : null
  });

  signals.push({
    id: 'premature_pct',
    title_fa: 'نسبت پاسخ‌های پیش‌ضربه',
    value: prematurePct,
    unit: 'percent',
    flag: flagOf(prematurePct, PREMATURE_OK_PCT, PREMATURE_WATCH_PCT),
    note_fa: prematurePct === null ? 'بدون آیتم لمسی/شواهد پیش‌ضربه، این نشانه تعریف‌نشده است.' : null
  });

  const windowMiss = windowMissPctOf(summary, kind);
  signals.push({
    id: 'window_miss_pct',
    title_fa: 'نسبت پنجره‌های بدون پاسخ',
    value: windowMiss,
    unit: 'percent',
    flag: flagOf(windowMiss, TIMEOUT_OK_PCT, TIMEOUT_WATCH_PCT),
    note_fa: windowMiss === null ? 'این نشانه فقط برای انتخاب زمان‌دار (استروپ/فلانکر/ن‌پشت) تعریف می‌شود.' : null
  });

  const coverage = summary.behavior?.evidence_coverage ?? null;
  const coveragePct = coverage === null ? null : Math.round(coverage * 100);
  signals.push({
    id: 'evidence_coverage_pct',
    title_fa: 'پوشش شواهد نمایش آزمون‌ها',
    value: coveragePct,
    unit: 'percent',
    flag: flagOf(coveragePct, COVERAGE_OK * 100, COVERAGE_WATCH * 100, false),
    note_fa: coveragePct === null ? 'شواهد نمایشی ثبت نشده بود.' : null
  });

  /* خستگی دوشرطی (D7): افت دقت بلوکی یا کشیدگی RT — هر یک به‌تنهایی کافی است. */
  const flags = {
    fatigue:
      (drift !== null && drift <= -DRIFT_WATCH_PP) ||
      (rtDrift !== null && rtDrift >= RT_DRIFT_POOR_PP),
    instability: cv !== null && cv > CV_WATCH,
    impulsivity:
      ((summary.pct?.commission ?? null) !== null && (summary.pct?.commission as number) >= 30) ||
      (prematurePct !== null && prematurePct > PREMATURE_WATCH_PCT),
    disengagement:
      (coverage !== null && coverage < COVERAGE_WATCH) ||
      (windowMiss !== null && windowMiss > TIMEOUT_WATCH_PCT)
  };

  let action: EvidenceDossier['recommendation']['action'] = passed ? 'promote' : 'review';
  let reasonFa = passed
    ? 'ملاک گذار این مرحله کامل شد؛ با شواهد آرام، پله بعد پیشنهاد می‌شود.'
    : 'ملاک گذار هنوز کامل نشده؛ همین مرحله با تنظیم آرام ادامه می‌یابد.';
  if (passed && (flags.fatigue || flags.instability)) {
    action = 'hold';
    reasonFa = 'ملاک گذار روی کاغذ کامل شد اما نشانه‌های افت دقت یا کشیدگی واکنش انتهای جلسه، یا پراکندگی زمان واکنش دیده می‌شود؛ تکرار آرام همین مرحله یا استراحت بلوکی بهتر است.';
  } else if (!passed && flags.disengagement) {
    reasonFa = 'ملاک گذار کامل نشده و پوشش شواهد پایین است؛ جلسه بعد در حالت آرام‌تر و کوتاه‌تر پیشنهاد می‌شود.';
  }

  return {
    rules_version: EVIDENCE_RULES_VERSION,
    kind,
    signals,
    flags,
    recommendation: { action, reason_fa: reasonFa }
  };
}
