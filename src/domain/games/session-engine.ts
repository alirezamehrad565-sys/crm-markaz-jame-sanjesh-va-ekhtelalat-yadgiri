/* موتور جلسه درمانی — ترکیب‌گر RehaCom‌گونه (موج «اتصال بازی‌ها به موتور»)
 *
 * منابع طراحی:
 *  · docs/games/rehacom-order-research.md §۳-۳ — ساختار سه‌فازی جلسه: گرم‌کردن (۲-۴ دقیقه) →
 *    بلوک اصلی (۱-۲ فعالیت هدف) → خاتمه‌کننده (۲-۴ دقیقه با حس موفقیت).
 *  · docs/games/rehacom-order-research.md §۳-۱ — سلسله‌مراتب توجه Sohlberg & Mateer:
 *    پایدار → انتخابی → متناوب → تقسیم‌شده به‌عنوان ترتیب درون‌بلوکِ خانواده توجه.
 *  · docs/games/PIVOT-REHACOM-CAPTAINSLOG.md §۲ — «ترکیب جلسه» با همان خط لوله
 *    prescription→mission/attempts و لینک‌های جلسه؛ صفر اسکیما تازه، صفر نمره‌دهی تازه.
 *  · توصیه‌گر v19.1 (recommender.ts) — همان منطق امتیاز (هدف پرونده، ضعف اجرایی با روند
 *    خودِ کودک، تازگی، تناسب سنی، شواهد) تک‌منبعی بازمصرف می‌شود؛ این موتور «ترکیب» را
 *    روی همان امتیاز می‌سازد و دو قاعده تازه می‌افزاید: چرخش ماژول نسبت به جلسه پیش
 *    و پیوستگی پله ثبت‌شده R8-BL برای تمرین‌های نسخه‌دار (kind).
 *
 * قرارداد خالص‌بودن: هیچ I/O؛ ورودی داده آماده، خروجی پیش‌نویس قابل‌توضیح. تشخیص نهایی
 * همیشه با درمانگر است — موتور فقط پیش‌نویس می‌چیند و دلیل هر نشاندن را فارسی می‌گوید.
 */

import {
  BAND_RECIPE,
  GROUP_TITLES_FA,
  RECOMMENDER_DISCLAIMER_FA,
  RECO_CATALOG,
  factsOf,
  focusTitlesOf,
  rankScored,
  reasonOf,
  runContextOf,
  scoreCatalog,
  type Scored
} from './recommender';
import { SLUG_GROUP, type ProgressRow } from './progress';
import type { GameKind } from './registry';

export const SESSION_ENGINE_VERSION = '1.0.0';

/** بودجه پیش‌فرض نشست به دقیقه — جلسه کوتاه کودک سند پژوهش §۳-۳. */
export const SESSION_ENGINE_BUDGET_MINUTES = 15;

/** نماینده مدت تمرین نسخه‌دار (kind) در ترکیب نشست — دوز درون‌بسته خودش مدیریت می‌شود. */
export const KIND_MINUTES = 5;

/** گروه هر kind معتبر — آینه KIND_ROLES در rehacom.js؛ gonogo بازنشسته مایگریشن ۰۱۶۳ نهاده نمی‌شود. */
export const KIND_GROUP: Partial<Record<GameKind, string>> = {
  scan: 'attention',
  stroop: 'attention',
  flanker: 'attention',
  nback: 'memory',
  corsi: 'memory',
  span: 'memory',
  simon: 'memory',
  numline: 'numeric',
  numcompare: 'numeric',
  mathfacts: 'numeric'
};

/** سلسله‌مراتب توجه درون‌بلوک — ۱ پایدار … ۵ تقسیم‌شده (سند پژوهش §۳-۱). */
const ATTENTION_ORDER: Record<string, number> = {
  'vigilance-fa': 1,
  'sd-gonogo-fa': 2,
  scan: 2,
  'sd-binding-fa': 2,
  'sd-flanker-fa': 2,
  'sd-radar-fa': 2,
  stroop: 3,
  'sd-msit-fa': 3,
  flanker: 3,
  'sd-pilot-fa': 4,
  'sd-switch-fa': 4,
  'sd-dualTask-fa': 5
};

const ROTATION_REASON_FA = 'چرخش ماژول — در جلسه پیش تکرار نشود';
const STAGE_REASON_FA = 'پیوستگی پله — ادامه از پله ثبت‌شده';
const FALLBACK_NOTE_FA = 'بر پایه باند سنی';

const STAGE_ID_RE = /^s[1-6]$/;
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function faNum(input: number | string): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

function ageFits(ages: { min: number; max: number } | null, ageYears: number | null): boolean {
  if (!ages || ageYears === null || !Number.isFinite(ageYears)) return true;
  return ageYears >= ages.min && ageYears <= ages.max;
}

/** شناسه kind از شناسه بسته — «flanker1» → «flanker»؛ اعتبار با KIND_GROUP سنجیده می‌شود. */
export function kindOfPackageId(packageId: string): GameKind | null {
  const kind = packageId.replace(/\d+$/, '');
  return kind !== '' && KIND_GROUP[kind as GameKind] ? (kind as GameKind) : null;
}

function minutesOfRef(ref: string, type: 'arcade' | 'kind'): number {
  if (type === 'kind') return KIND_MINUTES;
  return RECO_CATALOG.find((e) => e.ref === ref)?.minutes ?? 3;
}

export interface EngineRecipeItem {
  slot: 'warmup' | 'main' | 'closing';
  order: number;
  type: 'arcade' | 'kind';
  ref: string;
  stage_id: string | null;
  minutes: number;
  reason_fa: string;
}

export interface SessionEngineDraft {
  items: EngineRecipeItem[];
  total_minutes: number;
  fallback_used: boolean;
  inputs: {
    focus_keys: string[];
    runs_count: number;
    distinct_games: number;
    last_queue_count: number;
    stage_hint_count: number;
  };
  version: string;
  disclaimer_fa: string;
}

export interface SessionEngineInput {
  ageYears: number | null;
  band: string | null;
  focusKeys: string[];
  arcadeRows: ProgressRow[];
  prescriptions: Array<{ ref: string; status: string }>;
  /** اسلاگ/کیندهای جلسه پیشِ همین کودک — چرخش ماژول این‌ها را کنار می‌گذارد. */
  lastQueueRefs?: string[];
  /** kind → پله ثبت‌شده بعدی (R8-BL proposal) برای پیوستگی پله. */
  kindStageHints?: Record<string, string>;
  budgetMinutes?: number;
}

interface Candidate extends Scored {
  type: 'arcade' | 'kind';
  minutes: number;
  stageHint: string | null;
}

function itemOf(slot: EngineRecipeItem['slot'], order: number, c: Candidate, reason: string): EngineRecipeItem {
  return {
    slot,
    order,
    type: c.type,
    ref: c.ref,
    stage_id: c.type === 'kind' && c.stageHint && STAGE_ID_RE.test(c.stageHint) ? c.stageHint : null,
    minutes: c.minutes,
    reason_fa: reason
  };
}

/** حالت بی‌داده: دستور باندی PATHWAY_SUGGEST با پیوستگی پله — عین رفتار توصیه‌گر، نسخه‌دار. */
function fallbackDraft(input: SessionEngineInput, hints: Record<string, string>): SessionEngineDraft {
  const rows = Array.isArray(input.arcadeRows) ? input.arcadeRows : [];
  const focusKeys = (Array.isArray(input.focusKeys) ? input.focusKeys : []).filter((k) => typeof k === 'string' && k !== '');
  const recipe = (BAND_RECIPE[input.band ?? 'all'] ?? BAND_RECIPE.all).map((r) => ({
    slot: r.slot,
    type: r.type === 'kind' ? ('kind' as const) : ('arcade' as const),
    ref: r.ref,
    stage_id: r.type === 'kind' && hints[r.ref] && STAGE_ID_RE.test(hints[r.ref]) ? hints[r.ref] : null
  }));
  const items: EngineRecipeItem[] = recipe.map((r, i) => ({
    ...r,
    order: i,
    minutes: minutesOfRef(r.ref, r.type),
    reason_fa:
      r.type === 'kind' && r.stage_id
        ? `${FALLBACK_NOTE_FA} · ${STAGE_REASON_FA}`
        : FALLBACK_NOTE_FA
  }));
  return {
    items,
    total_minutes: items.reduce((a, it) => a + it.minutes, 0),
    fallback_used: true,
    inputs: {
      focus_keys: focusKeys,
      runs_count: rows.length,
      distinct_games: new Set(rows.map((r) => r.game_slug)).size,
      last_queue_count: (input.lastQueueRefs ?? []).length,
      stage_hint_count: Object.keys(hints).length
    },
    version: SESSION_ENGINE_VERSION,
    disclaimer_fa: RECOMMENDER_DISCLAIMER_FA
  };
}

function kindCandidatesOf(
  activeKinds: Array<{ kind: GameKind; ts: number | null }>,
  ctx: ReturnType<typeof runContextOf>,
  hints: Record<string, string>
): Candidate[] {
  const out: Candidate[] = [];
  for (let i = 0; i < activeKinds.length; i++) {
    const { kind } = activeKinds[i];
    const group = KIND_GROUP[kind] ?? 'general';
    let score = 2; // تجویز فعال — ماژول‌های برنامه درمانی حاکم‌اند
    const focusTitle = ctx.focusTitlesByGroup.get(group) ?? null;
    if (focusTitle) score += 2;
    if (ctx.weakGroups.has(group)) score += 3;
    if (ctx.neverTrainedGroups.has(group)) score += 2;
    const stageHint = hints[kind] ?? null;
    if (stageHint) score += 1; // پیوستگی پله — ارزش تکرار روی همان نردبان
    out.push({
      ref: kind,
      group,
      score,
      lastTs: activeKinds[i].ts,
      order: i,
      focusTitle,
      weaknessRuns: ctx.weakGroups.get(group) ?? null,
      ownTrend: ctx.ownTrendWeakGroups.has(group),
      recency: false,
      prescription: true,
      type: 'kind',
      minutes: KIND_MINUTES,
      stageHint
    });
  }
  return out;
}

function arcadeCandidatesOf(ctx: ReturnType<typeof runContextOf>, ageYears: number | null, exclude: Set<string>): Candidate[] {
  const scored = scoreCatalog(ctx, ageYears).filter((c) => !exclude.has(c.ref));
  return rankScored(scored).map((c) => ({
    ...c,
    type: 'arcade' as const,
    minutes: minutesOfRef(c.ref, 'arcade'),
    stageHint: null
  }));
}

/** رتبه ترکیبی: امتیاز نزولی؛ هم‌امتیاز: هدف پرونده مقدم (اصل RehaCom — برنامه بر باند عمومی)؛
 *  هم‌گروه توجه با سلسله‌مراتب (پایدار→…→تقسیم‌شده)؛ بعد تازگی؛ بعد kind پیش از arcade؛ بعد ترتیب کاتالوگ.
 *  قرارداد تازگی عین rankScored توصیه‌گر است: هرگز-اجرا = کهنه‌ترین = اولِ صف (NEGATIVE_INFINITY)؛
 *  قفل جهت در آزمون‌های session-engine و recommender. */
function mergeCandidates(kinds: Candidate[], arcades: Candidate[]): Candidate[] {
  const all = [...kinds, ...arcades];
  return all.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (Boolean(a.focusTitle) !== Boolean(b.focusTitle)) return a.focusTitle ? -1 : 1;
    const ao = ATTENTION_ORDER[a.ref];
    const bo = ATTENTION_ORDER[b.ref];
    if (ao !== undefined && bo !== undefined && ao !== bo) return ao - bo;
    if (ao !== undefined && bo === undefined && a.group === b.group) return -1;
    if (bo !== undefined && ao === undefined && a.group === b.group) return 1;
    const aTs = a.lastTs ?? Number.NEGATIVE_INFINITY;
    const bTs = b.lastTs ?? Number.NEGATIVE_INFINITY;
    if (aTs !== bTs) return aTs - bTs;
    if (a.type !== b.type) return a.type === 'kind' ? -1 : 1;
    return a.order - b.order;
  });
}

function pickWarmup(ageYears: number | null, exclude: Set<string>, ctx: ReturnType<typeof runContextOf>): Candidate | null {
  const candidates: Array<{ ref: string; group: string; ages: { min: number; max: number } | null }> = [
    { ref: 'alertness-fa', group: 'attention', ages: { min: 4, max: 15 } },
    { ref: 'sd-reaction-fa', group: 'speed', ages: null },
    { ref: 'sd-reflex-fa', group: 'speed', ages: null }
  ];
  const focusTitle = (g: string) => ctx.focusTitlesByGroup.get(g) ?? null;
  for (const c of candidates) {
    if (!ageFits(c.ages, ageYears)) continue;
    if (exclude.has(c.ref)) continue; // چرخش ماژول — همین گزینه در اجراهای تازه/جلسه پیش بوده
    return {
      ref: c.ref,
      group: c.group,
      score: 0,
      lastTs: ctx.slugLastTs.get(c.ref) ?? null,
      order: 0,
      focusTitle: focusTitle(c.group),
      weaknessRuns: ctx.weakGroups.get(c.group) ?? null,
      ownTrend: false,
      recency: false,
      prescription: false,
      type: 'arcade',
      minutes: minutesOfRef(c.ref, 'arcade'),
      stageHint: null
    };
  }
  return null;
}

function warmupReasonOf(c: Candidate): string {
  if (c.focusTitle) return `گرم‌کردن — هدف پرونده: ${c.focusTitle}`;
  return 'گرم‌کردن — آماده‌سازی هوشیاری با فعالیت کوتاه';
}

function closingReasonOf(): string {
  return 'خاتمه‌کننده — حس موفقیت با فعالیت کوتاه دیداری‌حرکتی';
}

/* موج ۱.۲۹.۱ — خاتمهٔ دستور جلسه: پنجرهٔ سنی دنبال‌رو از RECO_CATALOG خوانده می‌شود
 * (نه هاردکد {5,12}) تا کودک ۴ ساله هم خاتمهٔ دنبال‌رو بگیرد — کاتالوگ: {min:4, max:12}. */
export const SESSION_ENGINE_CLOSING_CANDIDATES: ReadonlyArray<{ ref: string; group: string; ages: { min: number; max: number } | null }> = [
  { ref: 'pursuit-rotor-fa', group: 'visualmotor', ages: RECO_CATALOG.find((e) => e.ref === 'pursuit-rotor-fa')?.ages ?? null },
  { ref: 'sd-path-fa', group: 'executive', ages: RECO_CATALOG.find((e) => e.ref === 'sd-path-fa')?.ages ?? null },
  { ref: 'sd-tapSeq-fa', group: 'visualmotor', ages: RECO_CATALOG.find((e) => e.ref === 'sd-tapSeq-fa')?.ages ?? null }
];

export function composeSession(input: SessionEngineInput): SessionEngineDraft {
  const rows = (Array.isArray(input.arcadeRows) ? input.arcadeRows : []).filter((r) => r && typeof r.game_slug === 'string');
  const focusKeys = (Array.isArray(input.focusKeys) ? input.focusKeys : []).filter((k) => typeof k === 'string' && k !== '');
  const ageYears = typeof input.ageYears === 'number' && Number.isFinite(input.ageYears) ? input.ageYears : null;
  const budget = typeof input.budgetMinutes === 'number' && Number.isFinite(input.budgetMinutes) && input.budgetMinutes >= 6
    ? Math.round(input.budgetMinutes)
    : SESSION_ENGINE_BUDGET_MINUTES;
  const hints: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.kindStageHints ?? {})) {
    if (typeof k === 'string' && typeof v === 'string' && STAGE_ID_RE.test(v)) hints[k] = v;
  }
  const lastQueue = new Set((Array.isArray(input.lastQueueRefs) ? input.lastQueueRefs : []).filter((r) => typeof r === 'string' && r !== ''));

  // حالت بی‌داده — همان دستور باندی توصیه‌گر با پیوستگی پله.
  if (rows.length === 0 && focusKeys.length === 0) return fallbackDraft({ ...input, band: input.band }, hints);

  const sortedFacts = [...factsOf(rows)].sort((a, b) => a.ts - b.ts);
  const ctx = runContextOf(sortedFacts, focusTitlesOf(focusKeys));
  // چرخش ماژول: اجرای تازه هر اسلاگ تازگی می‌آورد؛ جلسه پیش کامل کنار گذاشته می‌شود.
  for (const ref of lastQueue) if (!ctx.freshExcluded.has(ref)) ctx.freshExcluded.add(ref);

  const activeKinds: Array<{ kind: GameKind; ts: number | null }> = [];
  for (const p of Array.isArray(input.prescriptions) ? input.prescriptions : []) {
    if (!p || typeof p.ref !== 'string' || p.status !== 'active') continue;
    const kind = kindOfPackageId(p.ref);
    if (kind && !activeKinds.some((k) => k.kind === kind)) {
      const ts = sortedFacts.length > 0 ? sortedFacts[sortedFacts.length - 1].ts : null;
      activeKinds.push({ kind, ts });
    }
  }

  const exclude = new Set<string>();
  const picked: EngineRecipeItem[] = [];
  let usedMinutes = 0;
  const fits = (minutes: number) => usedMinutes + minutes <= budget;

  const warmup = pickWarmup(ageYears, ctx.freshExcluded, ctx);
  if (warmup && fits(warmup.minutes)) {
    picked.push(itemOf('warmup', 0, warmup, warmupReasonOf(warmup)));
    exclude.add(warmup.ref);
    usedMinutes += warmup.minutes;
  }

  const merged = mergeCandidates(
    kindCandidatesOf(activeKinds, ctx, hints),
    arcadeCandidatesOf(ctx, ageYears, ctx.freshExcluded)
  );
  const pickedGroups = new Set<string>();
  for (const c of merged) {
    if (picked.filter((p) => p.slot === 'main').length >= 2) break;
    if (exclude.has(c.ref) || pickedGroups.has(c.group) || !fits(c.minutes)) continue;
    const reason = reasonOf(c);
    picked.push(itemOf('main', picked.length, c, reason + (c.type === 'kind' && c.stageHint ? ` · ${STAGE_REASON_FA}` : '')));
    pickedGroups.add(c.group);
    exclude.add(c.ref);
    usedMinutes += c.minutes;
  }

  for (const c of SESSION_ENGINE_CLOSING_CANDIDATES) {
    if (picked.some((p) => p.slot === 'closing')) break;
    if (!ageFits(c.ages, ageYears)) continue;
    if (exclude.has(c.ref) || ctx.freshExcluded.has(c.ref)) continue;
    const minutes = minutesOfRef(c.ref, 'arcade');
    if (!fits(minutes)) continue;
    const cc: Candidate = {
      ref: c.ref,
      group: c.group,
      score: 0,
      lastTs: ctx.slugLastTs.get(c.ref) ?? null,
      order: 0,
      focusTitle: ctx.focusTitlesByGroup.get(c.group) ?? null,
      weaknessRuns: ctx.weakGroups.get(c.group) ?? null,
      ownTrend: false,
      recency: false,
      prescription: false,
      type: 'arcade',
      minutes,
      stageHint: null
    };
    picked.push(itemOf('closing', picked.length, cc, closingReasonOf()));
    exclude.add(c.ref);
    usedMinutes += minutes;
  }

  const items = picked.map((p, i) => ({ ...p, order: i }));
  return {
    items,
    total_minutes: items.reduce((a, it) => a + it.minutes, 0),
    fallback_used: false,
    inputs: {
      focus_keys: focusKeys,
      runs_count: rows.length,
      distinct_games: new Set(rows.map((r) => r.game_slug)).size,
      last_queue_count: lastQueue.size,
      stage_hint_count: Object.keys(hints).length
    },
    version: SESSION_ENGINE_VERSION,
    disclaimer_fa: RECOMMENDER_DISCLAIMER_FA
  };
}

/** عنوان فارسی گروه برای پنجره «چرا این پیشنهاد؟» — عین GROUP_TITLES_FA. */
export function groupTitleOf(group: string): string {
  return GROUP_TITLES_FA[group] ?? SLUG_GROUP[group] ?? group;
}

export const SESSION_ENGINE_MAX_QUEUE_REFS = 6;

/** پالایش last_queue_refs ورودی endpoint: فقط رشته پس‌از-trim نام‌خالی با سقف ۶۴ نویسه،
 *  مقدار نگه‌داشته‌شده همیشه نسخه trim‌شده است تا چرخش ماژول با شناسه صف در composeSession هم‌خوان شود. */
export function sanitizeLastQueueRefs(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((r): r is string => typeof r === 'string' && r.trim() !== '' && r.trim().length <= 64)
    .map((r) => r.trim())
    .slice(0, SESSION_ENGINE_MAX_QUEUE_REFS);
}
