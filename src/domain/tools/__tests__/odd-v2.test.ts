import { describe, expect, it, beforeAll } from 'vitest';
import { createTestDb } from '../../../test/harness';
import { MockD1 } from '../../../test/mock-d1';
import { createDb } from '@core/db';
import type { DbClient } from '@core/db';
import { analyzeOddV2, ODD_V2_KEY } from '../odd-v2';
import type { ToolPayload } from '../types';

const store = createTestDb();
const db: DbClient = createDb(new MockD1(store) as unknown as D1Database);

const STUDENT_ID = '20000000-0000-0000-0000-000000000001';
const NOW = '2026-03-10T09:00:00.000Z';
const DAY_MS = 86_400_000;

const SNAP_STRONG_FOUR: Record<string, number> = { s19: 3, s20: 3, s21: 3, s22: 3, s23: 0, s24: 0, s25: 0, s26: 0 };
const CRIT_MAX = { oB1: 2, oC1: 2, oD1: 2 };

let eventSeq = 0;

function insertChecklistEvent(input: {
  typeKey: string;
  studentId?: string;
  informantId: string | null;
  occurredAt: string;
  answers: Record<string, number | string>;
}): string {
  const typeRow = store.prepare(`SELECT id FROM case_event_types WHERE key = ? AND deleted_at IS NULL`).get(input.typeKey) as { id: string };
  if (!typeRow) throw new Error(`type not found: ${input.typeKey}`);
  eventSeq += 1;
  const id = `evt-pure-${eventSeq}`;
  const payload = JSON.stringify(
    Object.fromEntries(
      Object.entries(input.answers).map(([k, v]) => [k, { value: String(v), label: k }])
    )
  );
  store.prepare(
    `INSERT INTO case_events (id, event_type_id, student_id, occurred_at, status, payload, created_by, created_at, updated_at, informant_id)
     VALUES (?, ?, ?, ?, 'completed', ?, 'test', ?, ?, ?)`
  ).run(id, typeRow.id, input.studentId ?? STUDENT_ID, input.occurredAt, payload, input.occurredAt, input.occurredAt, input.informantId);
  return id;
}

function ctxOf(input: { studentId?: string; occurredAt?: string; informantId: string | null }) {
  return {
    db,
    studentId: input.studentId ?? STUDENT_ID,
    occurredAt: input.occurredAt ?? NOW,
    informantId: input.informantId
  };
}

function snapEvent(overrides: {
  informantId?: string | null;
  daysAgo?: number;
  answers?: Record<string, number | string>;
  typeKey?: string;
  studentId?: string;
} = {}): string {
  const daysAgo = overrides.daysAgo ?? 10;
  return insertChecklistEvent({
    typeKey: overrides.typeKey ?? 'ce-snap-iv-p-v1',
    studentId: overrides.studentId,
    informantId: overrides.informantId ?? 'chat-parent-9',
    occurredAt: new Date(Date.parse(NOW) - daysAgo * DAY_MS).toISOString(),
    answers: overrides.answers ?? SNAP_STRONG_FOUR
  });
}

function snapStrongOf(strong: number): Record<string, number> {
  const answers: Record<string, number> = {};
  for (let i = 0; i < 8; i++) answers[`s${19 + i}`] = i < strong ? 3 : 0;
  return answers;
}

interface OddOutput {
  dataStatus: string;
  score: number | null;
  band: { label: string; color: string } | null;
  answered: number;
  total: number;
  maxScore: number;
  subscaleScores: { id: string; score: number; max?: number; color?: string }[];
  flags: { label: string; kind?: 'referral' | 'info' }[];
  interpretation: string[];
  chips: { key: string; label: string; value: string }[];
  normFa: string;
  limitationFa: string;
}

beforeAll(() => {
  expect(store.prepare(`SELECT key FROM case_event_types WHERE key = 'ce-odd-criteria-v2'`).get()).toBeTruthy();
  expect(store.prepare(`SELECT key FROM case_event_types WHERE key = 'ce-snap-iv-p-v1'`).get()).toBeTruthy();
});

describe('شمارش نشانه‌های A از SNAP — مکانیزم ادغام', () => {
  it('چهار نشانهٔ قوی در SNAP والد همان پرکننده → danger با نمره ۴', async () => {
    snapEvent();
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: 'chat-parent-9' }))) as OddOutput;
    expect(out.dataStatus).toBe('complete');
    expect(out.band).toEqual({ label: 'الگوی مقابله‌گری بالای حد انتظار (بر پایه SNAP)', color: 'danger' });
    expect(out.score).toBe(4);
    const main = out.subscaleScores[0];
    expect(main.id).toBe('main');
    expect(main.score).toBe(4);
    expect(main.max).toBe(8);
    expect(main.color).toBe('danger');
    expect(out.chips.find((c) => c.key === 'chip_count_a')?.value).toBe('۴ از ۸');
    expect(out.flags.some((f) => f.label.includes('آیتم مشترک یک‌بار شمرده می‌شود'))).toBe(true);
    expect(out.flags.every((f) => f.kind === 'info')).toBe(true);
    expect(out.answered).toBe(3);
    expect(out.total).toBe(3);
    expect(out.maxScore).toBe(8);
    expect(out.limitationFa).toContain('جایگزین چک‌لیست کامل');
    expect(out.normFa).toBe('');
  });

  it('مرزهای ۴/۲ — چهار قرمز، سه و دو زرد، یکی و صفر سبز', async () => {
    const run = async (strong: number) => {
      const informant = `chat-edge-${strong}`;
      snapEvent({ informantId: informant, answers: snapStrongOf(strong) });
      return (await analyzeOddV2({ oB1: 0, oC1: 0, oD1: 0 }, ctxOf({ informantId: informant }))) as OddOutput;
    };
    expect((await run(4)).band?.color).toBe('danger');
    expect((await run(3)).band?.color).toBe('warn');
    expect((await run(2)).band?.color).toBe('warn');
    expect((await run(2)).band?.label).toBe('چند نشانه مقابله‌گری — نیازمند بررسی');
    expect((await run(1)).band?.color).toBe('ok');
    expect((await run(1)).band?.label).toBe('نشانه مقابله‌گری قابل توجه گزارش نشده');
    expect((await run(0)).band?.color).toBe('ok');
    expect((await run(0)).score).toBe(0);
  });

  it('نگاشت لیبل→نمره از تعریف فیلد SNAP خوانده می‌شود — «خیلی/خیلی زیاد» شمرده، «کمی» نه', async () => {
    const informant = 'chat-labels-1';
    snapEvent({
      informantId: informant,
      answers: { s19: 'خیلی زیاد', s20: 'خیلی', s21: 'کمی', s22: 'اصلاً', s23: 'کمی', s24: 'کمی', s25: 'کمی', s26: 'کمی' }
    });
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: informant }))) as OddOutput;
    expect(out.score).toBe(2);
    expect(out.band?.color).toBe('warn');
  });

  it('ارقام فارسی در پاسخ‌ها — همان شمارش و چیپ فارسی', async () => {
    const informant = 'chat-fa-digits';
    snapEvent({
      informantId: informant,
      answers: { s19: '۳', s20: '۳', s21: '۳', s22: '۳', s23: '۰', s24: '۰', s25: '۰', s26: '۰' }
    });
    const out = (await analyzeOddV2({ oB1: '۲', oC1: '۲', oD1: '۲' }, ctxOf({ informantId: informant }))) as OddOutput;
    expect(out.dataStatus).toBe('complete');
    expect(out.score).toBe(4);
    expect(out.chips.find((c) => c.key === 'chip_count_a')?.value).toBe('۴ از ۸');
  });

  it('شکل { value, label } پیلود رویداد پرونده هم پذیرفته می‌شود', async () => {
    const informant = 'chat-wrapper-1';
    snapEvent({ informantId: informant });
    const payload: ToolPayload = {
      oB1: { value: 2, label: 'تأثیر بر زندگی روزمره' },
      oC1: { value: '2', label: 'طول ≥ ۶ ماه' },
      oD1: { value: 'آشکار و مکرر', label: 'تفکیک از بی‌قراری تکانشی' }
    };
    const out = (await analyzeOddV2(payload, ctxOf({ informantId: informant }))) as OddOutput;
    expect(out.dataStatus).toBe('complete');
    expect(out.score).toBe(4);
  });
});

describe('جفت‌یابی هم‌پرکننده و پنجره ۶۰ روز', () => {
  it('informant تهی → هرگز حدس زده نمی‌شود — incomplete بدون باند', async () => {
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: null }))) as OddOutput;
    expect(out.dataStatus).toBe('incomplete');
    expect(out.band).toBeNull();
    expect(out.score).toBeNull();
    expect(out.subscaleScores).toEqual([]);
    expect(out.chips.find((c) => c.key === 'chip_v2_validity')?.value).toContain('۶۰ روز');
    expect(out.chips.find((c) => c.key === 'chip_v2_reason')?.value).toContain('هویت پرکننده');
  });

  it('بدون SNAP قبلی همان پرکننده → incomplete با دلیل نبود SNAP', async () => {
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: 'chat-no-snap' }))) as OddOutput;
    expect(out.dataStatus).toBe('incomplete');
    expect(out.band).toBeNull();
    expect(out.chips.find((c) => c.key === 'chip_v2_reason')?.value).toContain('SNAP-IV والد از همین پرکننده');
  });

  it('SNAP معلم همان پرکننده شمرده نمی‌شود — فقط فرم والد', async () => {
    snapEvent({ informantId: 'chat-teacher-2', typeKey: 'ce-snap-iv-t-v1' });
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: 'chat-teacher-2' }))) as OddOutput;
    expect(out.dataStatus).toBe('incomplete');
    expect(out.band).toBeNull();
  });

  it('SNAP قدیمی‌تر از ۶۰ روز → incomplete؛ دقیقاً مرز ۶۰ روز کامل', async () => {
    snapEvent({ informantId: 'chat-stale-61', daysAgo: 61 });
    const outStale = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: 'chat-stale-61' }))) as OddOutput;
    expect(outStale.dataStatus).toBe('incomplete');
    expect(outStale.chips.find((c) => c.key === 'chip_v2_reason')?.value).toContain('قدیمی‌تر از ۶۰ روز');

    snapEvent({ informantId: 'chat-stale-60', daysAgo: 60 });
    const out60 = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: 'chat-stale-60' }))) as OddOutput;
    expect(out60.dataStatus).toBe('complete');
    expect(out60.band?.color).toBe('danger');
  });

  it('جدیدترین SNAP در بازه انتخاب می‌شود — دو SNAP هم‌پرکننده', async () => {
    const informant = 'chat-two-snaps';
    snapEvent({ informantId: informant, daysAgo: 40, answers: snapStrongOf(0) });
    snapEvent({ informantId: informant, daysAgo: 5, answers: snapStrongOf(4) });
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: informant }))) as OddOutput;
    expect(out.score).toBe(4);
    expect(out.band?.color).toBe('danger');
  });

  it('دانش‌آموز دیگر — SNAP همان پرکننده ولی دانش‌آموز متفاوت شمرده نمی‌شود', async () => {
    const other = '20000000-0000-0000-0000-000000000002';
    snapEvent({ informantId: 'chat-cross-student', studentId: other });
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: 'chat-cross-student' }))) as OddOutput;
    expect(out.dataStatus).toBe('incomplete');
    expect(out.band).toBeNull();
  });
});

describe('وضعیت‌های داده و قطعیت', () => {
  it('هیچ پاسخی در سه فیلد → empty بدون باند', async () => {
    const out = (await analyzeOddV2({}, ctxOf({ informantId: 'chat-parent-9' }))) as OddOutput;
    expect(out.dataStatus).toBe('empty');
    expect(out.band).toBeNull();
    expect(out.answered).toBe(0);
    expect(out.interpretation.join(' ')).toContain('هیچ‌یک از سه پرسش تکمیلی');
    expect(out.chips.find((c) => c.key === 'chip_v2_validity')?.value).toBeTruthy();
  });

  it('پاسخ ناقص با SNAP تازه → incomplete اما شمارش و باند محفوظ', async () => {
    const informant = 'chat-partial-1';
    snapEvent({ informantId: informant });
    const out = (await analyzeOddV2({ oB1: 2 }, ctxOf({ informantId: informant }))) as OddOutput;
    expect(out.dataStatus).toBe('incomplete');
    expect(out.score).toBe(4);
    expect(out.band?.color).toBe('danger');
    expect(out.answered).toBe(1);
    expect(out.chips.find((c) => c.key === 'chip_v2_reason')?.value).toContain('کامل نیست');
  });

  it('خطوط تفسیر شرطی — سه ملاک در نمره بیشینه', async () => {
    const informant = 'chat-cond-max';
    snapEvent({ informantId: informant });
    const out = (await analyzeOddV2({ ...CRIT_MAX }, ctxOf({ informantId: informant }))) as OddOutput;
    const text = out.interpretation.join('\n');
    expect(text).toContain('فرم کوتاه فقط مکمل است');
    expect(text).toContain('میزان اختلال کارکرد بالا');
    expect(text).toContain('۶ ماه');
    expect(text).toContain('تفکیکی');
  });

  it('حذف خط شرطی وقتی پاسخ بیشینه نیست', async () => {
    const informant = 'chat-cond-min';
    snapEvent({ informantId: informant });
    const out = (await analyzeOddV2({ oB1: 0, oC1: 1, oD1: 0 }, ctxOf({ informantId: informant }))) as OddOutput;
    const text = out.interpretation.join('\n');
    expect(text).not.toContain('میزان اختلال کارکرد بالا');
    expect(text).not.toContain('تفکیکی');
  });

  it('قطعیت خروجی — دو اجرای یکسان، رشته JSON یکسان', async () => {
    const informant = 'chat-determinism';
    snapEvent({ informantId: informant });
    const ctx = ctxOf({ informantId: informant });
    const a = JSON.stringify(await analyzeOddV2({ ...CRIT_MAX }, ctx));
    const b = JSON.stringify(await analyzeOddV2({ ...CRIT_MAX }, ctx));
    expect(a).toBe(b);
  });
});
