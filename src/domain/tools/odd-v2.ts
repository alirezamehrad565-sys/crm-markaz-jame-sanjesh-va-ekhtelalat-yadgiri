import type { DbClient } from '@core/db';
import { toNumber } from './probe-v2';
import type {
  ToolAnalyzerContext,
  ToolAnalysisOutput,
  ToolBand,
  ToolChip,
  ToolFlag,
  ToolPayload,
  ToolSubscaleScore
} from './types';

export const ODD_V2_KEY = 'ce-odd-criteria-v2';
const SNAP_PARENT_KEY = 'ce-snap-iv-p-v1';
const SNAP_ODD_ITEM_KEYS = ['s19', 's20', 's21', 's22', 's23', 's24', 's25', 's26'] as const;
const CRITERION_KEYS = ['oB1', 'oC1', 'oD1'] as const;
const SNAP_ODD_PASS_SCORE = 2;
const ODD_ITEM_TOTAL = 8;
const ODD_DANGER_MIN = 4;
const ODD_WARN_MIN = 2;
const WINDOW_DAYS = 60;
const DAY_MS = 86_400_000;

const SCOPE_FA = 'فرم کوتاه فقط مکمل است؛ ملاک‌های کامل ODD با چک‌لیست v1 بررسی می‌شود';
const VALIDITY_FA = 'فرم کوتاه وقتی معتبر است که همان نفر SNAP را در ۶۰ روز اخیر پر کرده باشد';
const LIMITATION_FA = 'این فرم جایگزین چک‌لیست کامل نافرمانی نیست و برش تشخیصی رسمی ندارد.';
const MERGE_FLAG_FA = 'شمارش نشانه‌های A از SNAP همان پرکننده انجام شد — آیتم مشترک یک‌بار شمرده می‌شود';
const COUNT_LABEL_FA = 'تعداد نشانه‌های A از SNAP';
const NO_ANSWER_FA = 'هیچ‌یک از سه پرسش تکمیلی پاسخ داده نشده است — تحلیل فرم کوتاه انجام نشد.';
const NO_INFORMANT_FA = 'هویت پرکنندهٔ فرم ثبت نشده است — تطبیق با SNAP امکان‌پذیر نیست.';
const NO_SNAP_FA = 'SNAP-IV والد از همین پرکننده در ۶۰ روز اخیر پیدا نشد.';
const STALE_SNAP_FA = 'نزدیک‌ترین SNAP همین پرکننده قدیمی‌تر از ۶۰ روز است — فرم کوتاه قابل تحلیل نیست.';
const PARTIAL_FA = 'برخی پرسش‌های تکمیلی بی‌پاسخ مانده است — فرم کوتاه کامل نیست.';

const BAND_DANGER_FA = 'الگوی مقابله‌گری بالای حد انتظار (بر پایه SNAP)';
const BAND_WARN_FA = 'چند نشانه مقابله‌گری — نیازمند بررسی';
const BAND_OK_FA = 'نشانه مقابله‌گری قابل توجه گزارش نشده';

const IMPACT_MAX_FA = 'میزان اختلال کارکرد بالا گزارش شده است — بررسی عملکرد در خانه و مدرسه ادامه یابد.';
const DURATION_MAX_FA = 'الگوی رفتاری دست‌کم ۶ ماه ادامه دارد — شرط طول دورهٔ ملاک‌ها برقرار است.';
const DIFFERENTIATE_MAX_FA = 'نشانه‌ها با بی‌قراری و کم‌توجهی به‌تنهایی توضیح‌پذیر گزارش نشده — پشتوانهٔ ارزیابی تفکیکی.';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function faNum(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

interface ScaleFieldDef {
  readonly key: string;
  readonly scaleMax: number;
  readonly scaleLabels: readonly string[];
}

function rawOf(payload: ToolPayload, key: string): unknown {
  const v = payload[key];
  if (v !== null && typeof v === 'object' && 'value' in (v as Record<string, unknown>)) {
    return (v as Record<string, unknown>).value;
  }
  return v;
}

function scoreOf(raw: unknown, field: ScaleFieldDef | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (s === '') return null;
  if (field && field.scaleLabels.length > 0) {
    const idx = field.scaleLabels.findIndex((label) => label === s);
    if (idx >= 0) return idx;
  }
  const n = toNumber(s);
  if (n === null) return null;
  const max = field?.scaleMax ?? 3;
  return Math.min(max, Math.max(0, n));
}

function scaleFieldsOf(fieldsJson: string | null, keys: readonly string[]): Map<string, ScaleFieldDef> {
  let parsed: unknown = null;
  if (fieldsJson) {
    try {
      parsed = JSON.parse(fieldsJson);
    } catch {
      parsed = null;
    }
  }
  const out = new Map<string, ScaleFieldDef>();
  if (!Array.isArray(parsed)) return out;
  for (const item of parsed as Array<Record<string, unknown>>) {
    if (typeof item.key !== 'string' || !keys.includes(item.key)) continue;
    out.set(item.key, {
      key: item.key,
      scaleMax: typeof item.scaleMax === 'number' ? item.scaleMax : 3,
      scaleLabels: Array.isArray(item.scaleLabels) ? (item.scaleLabels as string[]) : []
    });
  }
  return out;
}

async function fieldDefsOf(db: DbClient, typeKey: string, keys: readonly string[]): Promise<Map<string, ScaleFieldDef>> {
  const row = await db.queryOne<{ fields: string | null }>(
    `SELECT fields FROM case_event_types WHERE key = ? AND deleted_at IS NULL`,
    [typeKey]
  );
  return scaleFieldsOf(row?.fields ?? null, keys);
}

interface SnapEventRow {
  readonly id: string;
  readonly occurred_at: string;
  readonly payload: string | null;
}

function withinWindow(occurredAt: string, snapOccurredAt: string): boolean {
  const a = Date.parse(occurredAt);
  const b = Date.parse(snapOccurredAt);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= WINDOW_DAYS * DAY_MS;
}

function snapPayloadOf(snap: SnapEventRow): ToolPayload {
  try {
    return snap.payload ? (JSON.parse(snap.payload) as ToolPayload) : {};
  } catch {
    return {};
  }
}

async function snapOddCountOf(db: DbClient, snap: SnapEventRow): Promise<number> {
  const defs = await fieldDefsOf(db, SNAP_PARENT_KEY, SNAP_ODD_ITEM_KEYS);
  const payload = snapPayloadOf(snap);
  let count = 0;
  for (const key of SNAP_ODD_ITEM_KEYS) {
    const score = scoreOf(rawOf(payload, key), defs.get(key));
    if (score !== null && score >= SNAP_ODD_PASS_SCORE) count += 1;
  }
  return Math.min(count, ODD_ITEM_TOTAL);
}

function bandOf(aCount: number): ToolBand {
  if (aCount >= ODD_DANGER_MIN) return { label: BAND_DANGER_FA, color: 'danger' };
  if (aCount >= ODD_WARN_MIN) return { label: BAND_WARN_FA, color: 'warn' };
  return { label: BAND_OK_FA, color: 'ok' };
}

function validityChip(): ToolChip {
  return { key: 'chip_v2_validity', label: 'شرط اعتبار', value: VALIDITY_FA };
}

function criterionLinesOf(
  scores: Map<string, number | null>,
  defs: Map<string, ScaleFieldDef>,
  into: string[]
): void {
  const pushIfMax = (key: string, line: string): void => {
    const score = scores.get(key);
    const max = defs.get(key)?.scaleMax ?? 2;
    if (score !== null && score !== undefined && score >= max) into.push(line);
  };
  pushIfMax('oB1', IMPACT_MAX_FA);
  pushIfMax('oC1', DURATION_MAX_FA);
  pushIfMax('oD1', DIFFERENTIATE_MAX_FA);
}

function emptyOutput(): ToolAnalysisOutput {
  return {
    dataStatus: 'empty',
    score: null,
    band: null,
    answered: 0,
    total: CRITERION_KEYS.length,
    maxScore: ODD_ITEM_TOTAL,
    subscaleScores: [],
    flags: [],
    interpretation: [SCOPE_FA, NO_ANSWER_FA],
    chips: [validityChip()],
    normFa: '',
    limitationFa: LIMITATION_FA
  };
}

function incompleteOutput(
  answered: number,
  reasonFa: string,
  counted?: { aCount: number; partial: boolean }
): ToolAnalysisOutput {
  const chips: ToolChip[] = [validityChip(), { key: 'chip_v2_reason', label: 'دلیل تحلیل‌نشدن', value: reasonFa }];
  let band: ToolBand | null = null;
  let subscaleScores: ToolSubscaleScore[] = [];
  let flags: ToolFlag[] = [];
  const lines = [SCOPE_FA, reasonFa];
  if (counted) {
    band = bandOf(counted.aCount);
    subscaleScores = [{ id: 'main', name: 'نشانه‌های مقابله‌گری', score: counted.aCount, max: ODD_ITEM_TOTAL, color: band.color }];
    flags = [{ label: MERGE_FLAG_FA, kind: 'info' }];
    chips.unshift({ key: 'chip_count_a', label: COUNT_LABEL_FA, value: `${faNum(counted.aCount)} از ${faNum(ODD_ITEM_TOTAL)}` });
  }
  return {
    dataStatus: 'incomplete',
    score: counted ? counted.aCount : null,
    band,
    answered,
    total: CRITERION_KEYS.length,
    maxScore: ODD_ITEM_TOTAL,
    subscaleScores,
    flags,
    interpretation: lines,
    chips,
    normFa: '',
    limitationFa: LIMITATION_FA
  };
}

export async function analyzeOddV2(event: ToolPayload, ctx: ToolAnalyzerContext): Promise<ToolAnalysisOutput> {
  const defs = await fieldDefsOf(ctx.db, ODD_V2_KEY, CRITERION_KEYS);
  const scores = new Map<string, number | null>(
    CRITERION_KEYS.map((key) => [key, scoreOf(rawOf(event, key), defs.get(key))])
  );
  const answered = CRITERION_KEYS.filter((key) => scores.get(key) !== null).length;

  if (answered === 0) return emptyOutput();

  const informant = ctx.informantId?.trim() ?? '';
  if (informant === '') return incompleteOutput(answered, NO_INFORMANT_FA);

  const snapRows = await ctx.db.query<SnapEventRow>(
    `SELECT e.id, e.occurred_at, e.payload
       FROM case_events e
       JOIN case_event_types t ON t.id = e.event_type_id
      WHERE t.key = ? AND e.student_id = ? AND e.status = 'completed'
        AND e.deleted_at IS NULL AND e.informant_id = ?
      ORDER BY e.occurred_at DESC`,
    [SNAP_PARENT_KEY, ctx.studentId, informant]
  );
  const snap = snapRows.find((row) => withinWindow(ctx.occurredAt, row.occurred_at)) ?? null;
  if (!snap) {
    return incompleteOutput(answered, snapRows.length === 0 ? NO_SNAP_FA : STALE_SNAP_FA);
  }

  const aCount = await snapOddCountOf(ctx.db, snap);
  if (answered < CRITERION_KEYS.length) {
    const counted = { aCount, partial: true };
    const out = incompleteOutput(answered, PARTIAL_FA, counted);
    criterionLinesOf(scores, defs, out.interpretation);
    return out;
  }

  const band = bandOf(aCount);
  const interpretation = [SCOPE_FA];
  criterionLinesOf(scores, defs, interpretation);
  const subscaleScores: ToolSubscaleScore[] = [
    { id: 'main', name: 'نشانه‌های مقابله‌گری', score: aCount, max: ODD_ITEM_TOTAL, color: band.color }
  ];
  const flags: ToolFlag[] = [{ label: MERGE_FLAG_FA, kind: 'info' }];
  const chips: ToolChip[] = [
    { key: 'chip_count_a', label: COUNT_LABEL_FA, value: `${faNum(aCount)} از ${faNum(ODD_ITEM_TOTAL)}` }
  ];

  return {
    dataStatus: 'complete',
    score: aCount,
    band,
    answered,
    total: CRITERION_KEYS.length,
    maxScore: ODD_ITEM_TOTAL,
    subscaleScores,
    flags,
    interpretation,
    chips,
    normFa: '',
    limitationFa: LIMITATION_FA
  };
}
