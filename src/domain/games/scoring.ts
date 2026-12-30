import { commissionCountOf, commissionPctOf, correctGoPctOf, correctNogoPctOf, meanNumlineErrorOf, medianRtOf, nbackFaPctOf, nbackMatchPctOf, nbackMissPctOf, nbackNonmatchPctOf, omissionCountOf, omissionPctOf, accuracyOf, scanFaPctOf, scanMissPctOf, type ScoredAttempt } from './pure';

export interface AttemptEvidence {
  presented_at_ms?: number | null;
  frame_drops?: number | null;
  max_frame_delta_ms?: number | null;
  touch_count?: number | null;
  premature_count?: number | null;
  multiple_count?: number | null;
  out_of_surface_count?: number | null;
  window_ms?: number | null;
}

export interface BlockPerformance {
  block: number;
  total: number;
  correct: number;
  correct_pct: number;
  commission: number;
  omission: number;
  median_rt: number | null;
}

export interface SessionSummary {
  totals: {
    total: number;
    go: number;
    nogo: number;
    correct_go: number;
    correct_nogo: number;
    commission: number;
    omission: number;
  };
  pct: {
    accuracy: number | null;
    correct_go: number | null;
    correct_nogo: number | null;
    commission: number | null;
    omission: number | null;
  };
  rt: {
    median: number | null;
    mean: number | null;
    sd: number | null;
    cv: number | null;
    min: number | null;
    max: number | null;
    count: number;
  };
  blocks: BlockPerformance[];
  behavior: {
    premature_total: number;
    multiple_total: number;
    out_of_surface_total: number;
    frame_drops_total: number;
    max_frame_delta_ms: number | null;
    evidence_coverage: number | null;
  };
  dprime: number | null;
  numline: { mean_error_pct: number | null };
  scan: {
    waves: number;
    correct_waves: number;
    correct_waves_pct: number | null;
    fa_pct: number | null;
    miss_pct: number | null;
    median_first_tap_ms: number | null;
  } | null;
  nback: {
    trials: number;
    matches: number;
    correct_matches: number;
    match_pct: number | null;
    nonmatch_pct: number | null;
    false_alarm_pct: number | null;
    miss_pct: number | null;
    median_rt_match_ms: number | null;
  } | null;
  zero_denominator: string[];
}

const CV_MIN_RT_COUNT = 5;

export const NBACK_HIT_GATE_MIN_PCT = 50;

const PROBIT_LOW = 0.02425;
const PROBIT_A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
const PROBIT_B = [-54.47609898112103, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
const PROBIT_C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
const PROBIT_D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];

function probitOf(p: number): number {
  let q: number;
  if (p < PROBIT_LOW) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((PROBIT_C[0] * q + PROBIT_C[1]) * q + PROBIT_C[2]) * q + PROBIT_C[3]) * q + PROBIT_C[4]) * q + PROBIT_C[5]) /
      ((((PROBIT_D[0] * q + PROBIT_D[1]) * q + PROBIT_D[2]) * q + PROBIT_D[3]) * q + 1);
  }
  if (p > 1 - PROBIT_LOW) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((PROBIT_C[0] * q + PROBIT_C[1]) * q + PROBIT_C[2]) * q + PROBIT_C[3]) * q + PROBIT_C[4]) * q + PROBIT_C[5]) /
      ((((PROBIT_D[0] * q + PROBIT_D[1]) * q + PROBIT_D[2]) * q + PROBIT_D[3]) * q + 1);
  }
  q = p - 0.5;
  const r = q * q;
  return (((((PROBIT_A[0] * r + PROBIT_A[1]) * r + PROBIT_A[2]) * r + PROBIT_A[3]) * r + PROBIT_A[4]) * r + PROBIT_A[5]) * q /
    (((((PROBIT_B[0] * r + PROBIT_B[1]) * r + PROBIT_B[2]) * r + PROBIT_B[3]) * r + PROBIT_B[4]) * r + 1);
}

function clampOf(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function correctedRateOf(count: number, total: number): number {
  const safeCount = clampOf(count, 0, total);
  return clampOf((safeCount + 0.5) / (total + 1), 0.5 / total, 1 - 0.5 / total);
}

export function dprimeOf(hits: number, signalCount: number, falseAlarms: number, noiseCount: number): number | null {
  if (!Number.isFinite(hits) || !Number.isFinite(falseAlarms)) return null;
  if (signalCount <= 0 || noiseCount <= 0) return null;
  const hitRate = correctedRateOf(hits, signalCount);
  const faRate = correctedRateOf(falseAlarms, noiseCount);
  return Math.round((probitOf(hitRate) - probitOf(faRate)) * 1000) / 1000;
}

export function nbackMasteryGateOf(
  accuracy: number | null | undefined,
  passThreshold: number,
  matchHitPct: number | null | undefined
): boolean {
  const accOk = typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= passThreshold;
  const hitOk = typeof matchHitPct === 'number' && Number.isFinite(matchHitPct) && matchHitPct >= NBACK_HIT_GATE_MIN_PCT;
  return accOk && hitOk;
}

export function summarizeAttempts(
  scored: ScoredAttempt[],
  evidence: AttemptEvidence[] = [],
  blockSize = 24
): SessionSummary {
  const t = Array.isArray(scored) ? scored : [];
  const zeroDenominator: string[] = [];
  // گارد P3-1 (موج ۲): عنصر null/undefined یا غیرشیء در آرایه شواهد نباید TypeError بسازد؛
  // به‌جای کرش، نادیده گرفته می‌شود و در zero_denominator صادقانه پرچم می‌خورد.
  const evRaw: unknown[] = Array.isArray(evidence) ? (evidence as unknown[]) : [];
  const ev = evRaw.filter((e): e is AttemptEvidence => e !== null && e !== undefined && typeof e === 'object');
  if (ev.length !== evRaw.length) {
    zeroDenominator.push(`evidence: ${evRaw.length - ev.length} عنصر تهی/ناسازگار در آرایه شواهد نادیده گرفته شد`);
  }

  const go = t.filter((s) => s.isGo === true);
  const nogo = t.filter((s) => s.isGo === false);
  const correctGo = go.filter((s) => s.correct);
  const correctNogo = nogo.filter((s) => s.correct);
  const commission = commissionCountOf(t);
  const omission = omissionCountOf(t);

  const accuracy = accuracyOf(t);
  const correctGoPct = correctGoPctOf(t);
  const correctNogoPct = correctNogoPctOf(t);
  const commissionPct = commissionPctOf(t);
  const omissionPct = omissionPctOf(t);
  if (go.length === 0) zeroDenominator.push('go=0 — correct_go/omission درصدشان تعریف‌نشده');
  if (nogo.length === 0) zeroDenominator.push('nogo=0 — correct_nogo/commission درصدشان تعریف‌نشده');

  const hits = correctGo.length;
  const falseAlarms = nogo.filter((s) => s.commission).length;
  const dprime = dprimeOf(hits, go.length, falseAlarms, nogo.length);
  if (dprime === null && (go.length === 0 || nogo.length === 0)) zeroDenominator.push('dprime: بدون هر دو ردهٔ گو و نوگو — تعریف‌نشده');

  const rts = t
    .filter((s) => s.correct && s.rtValid && typeof s.rtMs === 'number' && (s.rtMs as number) >= 0)
    .map((s) => s.rtMs as number)
    .sort((a, b) => a - b);
  const median = medianRtOf(t);
  const mean = rts.length > 0 ? Math.round((rts.reduce((a, b) => a + b, 0) / rts.length) * 100) / 100 : null;
  let sd: number | null = null;
  let cv: number | null = null;
  if (rts.length >= 2 && mean !== null) {
    sd = Math.round(Math.sqrt(rts.reduce((a, b) => a + (b - mean!) * (b - mean!), 0) / (rts.length - 1)) * 100) / 100;
    if (rts.length >= CV_MIN_RT_COUNT && mean > 0) cv = Math.round((sd / mean) * 1000) / 1000;
  }

  const size = Math.max(1, Math.floor(blockSize));
  const blockCount = Math.ceil(t.length / size);
  const blocks: BlockPerformance[] = [];
  for (let b = 1; b <= blockCount; b++) {
    const slice = t.slice((b - 1) * size, b * size);
    const correct = slice.filter((s) => s.correct).length;
    blocks.push({
      block: b,
      total: slice.length,
      correct,
      correct_pct: slice.length > 0 ? Math.round((correct / slice.length) * 10000) / 100 : 0,
      commission: slice.filter((s) => s.commission).length,
      omission: slice.filter((s) => s.omission).length,
      median_rt: medianRtOf(slice)
    });
  }

  const frameDrops = ev.map((e) => e.frame_drops ?? 0);
  const maxDelta = ev.map((e) => e.max_frame_delta_ms ?? 0).filter((v) => v > 0);
  const evWithPresentation = ev.filter((e) => typeof e.presented_at_ms === 'number').length;

  return {
    totals: {
      total: t.length,
      go: go.length,
      nogo: nogo.length,
      correct_go: correctGo.length,
      correct_nogo: correctNogo.length,
      commission,
      omission
    },
    pct: {
      accuracy,
      correct_go: correctGoPct,
      correct_nogo: correctNogoPct,
      commission: commissionPct,
      omission: omissionPct
    },
    rt: {
      median,
      mean,
      sd,
      cv,
      min: rts.length > 0 ? rts[0] : null,
      max: rts.length > 0 ? rts[rts.length - 1] : null,
      count: rts.length
    },
    blocks,
    behavior: {
      premature_total: ev.reduce((a, e) => a + (e.premature_count ?? 0), 0),
      multiple_total: ev.reduce((a, e) => a + (e.multiple_count ?? 0), 0),
      out_of_surface_total: ev.reduce((a, e) => a + (e.out_of_surface_count ?? 0), 0),
      frame_drops_total: frameDrops.reduce((a, b) => a + b, 0),
      max_frame_delta_ms: maxDelta.length > 0 ? Math.max(...maxDelta) : null,
      evidence_coverage: ev.length > 0 ? Math.round((evWithPresentation / ev.length) * 100) / 100 : null
    },
    dprime,
    numline: { mean_error_pct: meanNumlineErrorOf(t) },
    scan: scanSummaryOf(t, zeroDenominator),
    nback: nbackSummaryOf(t, zeroDenominator),
    zero_denominator: zeroDenominator
  };
}

function scanSummaryOf(t: ScoredAttempt[], zeroDenominator: string[]): SessionSummary['scan'] {
  const waves = t.filter((s) => typeof s.scanSpies === 'number');
  if (waves.length === 0) return null;
  const correct = waves.filter((s) => s.correct).length;
  const fa = scanFaPctOf(waves);
  const miss = scanMissPctOf(waves);
  if (fa === null) zeroDenominator.push('scan: هم‌نوع=۰ — fa_pct تعریف‌نشده');
  if (miss === null) zeroDenominator.push('scan: جاسوس=۰ — miss_pct تعریف‌نشده');
  const firstTaps = waves
    .filter((s) => s.correct && s.rtValid && typeof s.rtMs === 'number' && (s.rtMs as number) >= 0)
    .map((s) => s.rtMs as number)
    .sort((a, b) => a - b);
  const medianFirstTap = firstTaps.length === 0
    ? null
    : firstTaps.length % 2 === 1
      ? firstTaps[Math.floor(firstTaps.length / 2)]
      : Math.round((firstTaps[firstTaps.length / 2 - 1] + firstTaps[firstTaps.length / 2]) / 2);
  return {
    waves: waves.length,
    correct_waves: correct,
    correct_waves_pct: Math.round((correct / waves.length) * 10000) / 100,
    fa_pct: fa,
    miss_pct: miss,
    median_first_tap_ms: medianFirstTap
  };
}

function nbackSummaryOf(t: ScoredAttempt[], zeroDenominator: string[]): SessionSummary['nback'] {
  const trials = t.filter((s) => typeof s.match === 'boolean');
  if (trials.length === 0) return null;
  const matches = trials.filter((s) => s.match === true);
  const nonmatches = trials.filter((s) => s.match === false);
  const correctMatches = matches.filter((s) => s.correct).length;
  const matchPct = nbackMatchPctOf(trials);
  const nonmatchPct = nbackNonmatchPctOf(trials);
  const faPct = nbackFaPctOf(trials);
  const missPct = nbackMissPctOf(trials);
  if (matchPct === null || missPct === null) zeroDenominator.push('nback: همسان=۰ — match/miss درصدشان تعریف‌نشده');
  if (nonmatchPct === null || faPct === null) zeroDenominator.push('nback: ناهمسان=۰ — nonmatch/fa درصدشان تعریف‌نشده');
  const matchRts = matches
    .filter((s) => s.correct && s.rtValid && typeof s.rtMs === 'number' && (s.rtMs as number) >= 0)
    .map((s) => s.rtMs as number)
    .sort((a, b) => a - b);
  const medianMatch = matchRts.length === 0
    ? null
    : matchRts.length % 2 === 1
      ? matchRts[Math.floor(matchRts.length / 2)]
      : Math.round((matchRts[matchRts.length / 2 - 1] + matchRts[matchRts.length / 2]) / 2);
  return {
    trials: trials.length,
    matches: matches.length,
    correct_matches: correctMatches,
    match_pct: matchPct,
    nonmatch_pct: nonmatchPct,
    false_alarm_pct: faPct,
    miss_pct: missPct,
    median_rt_match_ms: medianMatch
  };
}
