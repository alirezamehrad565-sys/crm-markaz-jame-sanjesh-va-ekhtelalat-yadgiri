import { describe, expect, it, beforeAll } from 'vitest';
import { createTestDb } from '../../../test/harness';
import { MockD1 } from '../../../test/mock-d1';
import { createDb } from '@core/db';
import type { DbClient } from '@core/db';
import { analyzeProbeCalcV2, analyzeProbeReadV2, analyzeProbeWriteV2 } from '../probe-v2';
import { analyzeOddV2, ODD_V2_KEY } from '../odd-v2';
import {
  analyzeExternalNoteV1,
  EXTERNAL_NOTE_V1_KEY,
  HEARING_CONFIRMED_FLAG_FA,
  VISION_CONFIRMED_FLAG_FA,
  HEARING_SOURCE_FA,
  VISION_SOURCE_FA,
  NOTE_CONFIRMED_STATUS_FA,
  NOTE_RULED_OUT_STATUS_FA,
  NOTE_UNKNOWN_STATUS_FA
} from '../external-note';
import { analyzeToolEvent } from '../registry';
import { analyzeChecklist, analyzeProbe, analyzeRehabFx, analyzeReadCore, analyzeSensoryChip } from '../../case-events/pure';
import type { CaseEventField, CaseEventSubscale } from '../../case-events/types';
import type { ToolPayload } from '../types';

const KIND_REFERRAL = 'referral' as const;
const KIND_INFO = 'info' as const;

const readBase = { grade: 'سوم', words_total: 80, errors: 5 };

describe('نوع پرچم هر تولیدکننده — پرچم یا info است یا referral', () => {
  it('پروب خواندن v۲ — هر پرچم در هر سناریو نوع صریح دارد', () => {
    const scenarios: ToolPayload[] = [
      readBase,
      { ...readBase, condition: 'کمکی' },
      { ...readBase, condition: 'خسته/پرت' },
      { ...readBase, pseudo_correct: 5, comprehension: 1 },
      { ...readBase, pseudo_correct: 4, comprehension: 0, condition: 'خسته/پرت' }
    ];
    for (const p of scenarios) {
      const out = analyzeProbeReadV2(p);
      for (const f of out.flags) expect([KIND_INFO, KIND_REFERRAL]).toContain(f.kind);
    }
    expect(analyzeProbeReadV2({ ...readBase, condition: 'کمکی' }).flags.every((f) => f.kind === KIND_INFO)).toBe(true);
    expect(analyzeProbeReadV2({ ...readBase, condition: 'خسته/پرت' }).flags.every((f) => f.kind === KIND_INFO)).toBe(true);
  });

  it('پروب نوشتن v۲ — رونویسی کند پرچم info می‌گیرد نه ارجاع', () => {
    const out = analyzeProbeWriteV2({ grade: 'سوم', dict_words_total: 20, dict_words_correct: 17, transcription_15s: '۱۵' });
    expect(out.flags.map((f) => f.kind)).toEqual([KIND_INFO]);
    expect(out.flags[0].label).toContain('پایش روانی‌نویسی');
  });

  it('پروب حساب v۲ — بی‌راه‌حل تنها پرچم referral ابزارهای پروب است', () => {
    const out = analyzeProbeCalcV2({ grade: 'سوم', calc_correct_2min: 18, word_problem: 'بی‌راه‌حل' });
    expect(out.flags).toEqual([{ label: 'مسئله بی‌راه‌حل — نشانه پرخطر؛ پیگیری مداخله و ارزیابی زبان.', kind: KIND_REFERRAL }]);
    const calm = analyzeProbeCalcV2({ grade: 'سوم', calc_correct_2min: 18, word_problem: 'با توضیح کلامی' });
    expect(calm.flags).toEqual([]);
  });

  it('پروب‌های v۱ در case-events/pure — همه پرچم‌ها info هستند (یادداشت عملکرد، نه ارجاع بیرونی)', () => {
    const read = analyzeProbe('read', { text_grade: 'سوم', wcpm: 60, errors: 6, pseudo_correct: 8, comprehension: 1 });
    const write = analyzeProbe('write', { dict_grade: 'سوم', dict_words: 20, err_phonetic: 2, alpha15s: 20 });
    const calc = analyzeProbe('calc', { calc_grade: 'سوم', digits2min: 20, compare_errors: 5, number_line_pct: 30, word_problem_support: 'زیاد' });
    for (const r of [read, write, calc]) {
      expect(r.flags.length).toBeGreaterThan(0);
      expect(r.flags.every((f) => f.kind === KIND_INFO)).toBe(true);
    }
  });

  it('ارزیابی عملکردی ذهنی (ce-rehab-fx-v1) — پرچم حیطه ضعیف info است', () => {
    const result = analyzeRehabFx({
      d_att_sus: 3, d_att_sel: 2, d_wm: 4, d_inh: 2, d_flex: 1, d_ps: 9, d_ps_story: 1
    });
    const labels = result.flags.map((f) => f.key);
    expect(labels).toContain('att_sus');
    expect(labels).toContain('ps_story');
    expect(result.flags.every((f) => f.kind === KIND_INFO)).toBe(true);
  });

  it('چیپ حسی و هسته خواندن — پرچمی نمی‌سازند (پوشش نوع با تراوا)', () => {
    expect(analyzeSensoryChip({ sound: 2, light: 2, touch: 2 }).flags).toBeUndefined();
    expect(analyzeReadCore({ pa: 2, dec: 2, flu: 2, voc: 2, comp: 2 }).flags).toBeUndefined();
  });

  it('آیتم بحرانی چک‌لیست‌های seed (spR1/sc39 الگو) — پرچم referral می‌گیرد', () => {
    const fields: CaseEventField[] = [
      { key: 'cr1', label: 'مشکوک به کم‌شنوایی است', type: 'scale', scaleMax: 2, scaleLabels: ['آشکار نیست', 'کم و گاهی', 'آشکار و مکرر'], required: true, subscaleId: 's1', critical: true, criticalMin: 2 },
      { key: 'nc1', label: 'نگرانی درباره آینده', type: 'scale', scaleMax: 2, scaleLabels: ['درست نیست', 'کمی درست است', 'کاملاً درست است'], required: true, subscaleId: 's1' }
    ];
    const subs: CaseEventSubscale[] = [{ id: 's1', name: 'نمونه', bands: null }];
    const out = analyzeChecklist(fields, null, { cr1: 2, nc1: 2 }, subs);
    expect(out.flags).toEqual([{ key: 'cr1', label: 'مشکوک به کم‌شنوایی است', value: 2, kind: KIND_REFERRAL }]);
  });
});

describe('گزارش بیرونی (ce-external-note-v1) — پرچم‌های ارجاع شنوایی/بینایی تأییدشده', () => {
  const confirmed = (source: string, status: string): ToolPayload => ({
    source_type: source,
    summary: 'خلاصه گزارش بیرونی ثبت شد',
    status
  });

  it('شنوایی‌سنجی + مشکل تأییدشده → تنها پرچم ارجاع شنوایی', () => {
    const out = analyzeExternalNoteV1(confirmed(HEARING_SOURCE_FA, NOTE_CONFIRMED_STATUS_FA));
    expect(out.dataStatus).toBe('complete');
    expect(out.flags).toEqual([{ label: HEARING_CONFIRMED_FLAG_FA, kind: KIND_REFERRAL }]);
    expect(HEARING_CONFIRMED_FLAG_FA).toContain('شنوایی‌سنج');
  });

  it('بینایی‌سنجی + مشکل تأییدشده → تنها پرچم ارجاع بینایی', () => {
    const out = analyzeExternalNoteV1(confirmed(VISION_SOURCE_FA, NOTE_CONFIRMED_STATUS_FA));
    expect(out.flags).toEqual([{ label: VISION_CONFIRMED_FLAG_FA, kind: KIND_REFERRAL }]);
  });

  it('رد شده در هیچ منبعی پرچم ارجاع نمی‌سازد', () => {
    for (const src of [HEARING_SOURCE_FA, VISION_SOURCE_FA, 'مدرسه', 'کلینیک/متخصص دیگر', 'سایر']) {
      expect(analyzeExternalNoteV1(confirmed(src, NOTE_RULED_OUT_STATUS_FA)).flags).toEqual([]);
    }
  });

  it('نامشخص در هیچ منبعی پرچم ارجاع نمی‌سازد', () => {
    for (const src of [HEARING_SOURCE_FA, VISION_SOURCE_FA, 'مدرسه']) {
      const out = analyzeExternalNoteV1(confirmed(src, NOTE_UNKNOWN_STATUS_FA));
      expect(out.flags).toEqual([]);
      expect(out.dataStatus).toBe('complete');
    }
  });

  it('مشکل تأییدشده از مدرسه/کلینیک/سایر پرچم ساخته‌شده ندارد (فقط شنوایی/بینایی)', () => {
    for (const src of ['مدرسه', 'کلینیک/متخصص دیگر', 'سایر']) {
      expect(analyzeExternalNoteV1(confirmed(src, NOTE_CONFIRMED_STATUS_FA)).flags).toEqual([]);
    }
  });

  it('شکل payload رویداد پرونده { value, label } هم پذیرفته می‌شود', () => {
    const out = analyzeExternalNoteV1({
      source_type: { value: HEARING_SOURCE_FA, label: 'منبع گزارش' },
      summary: { value: 'گزارش شنوایی‌سنجی', label: 'خلاصه گزارش' },
      status: { value: NOTE_CONFIRMED_STATUS_FA, label: 'نتیجه گزارش' }
    });
    expect(out.flags).toEqual([{ label: HEARING_CONFIRMED_FLAG_FA, kind: KIND_REFERRAL }]);
    expect(out.answered).toBe(3);
    expect(out.total).toBe(5);
  });

  it('بدون نتیجه گزارش → partial_draft و بدون پرچم؛ payload خالی → empty', () => {
    const partial = analyzeExternalNoteV1({ source_type: HEARING_SOURCE_FA, summary: 'گزارش' });
    expect(partial.dataStatus).toBe('partial_draft');
    expect(partial.flags).toEqual([]);
    expect(analyzeExternalNoteV1({}).dataStatus).toBe('empty');
  });

  it('از رجیستری ابزار هم همان تحلیلگر می‌رسد', () => {
    const out = analyzeToolEvent(EXTERNAL_NOTE_V1_KEY, confirmed(HEARING_SOURCE_FA, NOTE_CONFIRMED_STATUS_FA));
    expect(out?.flags).toEqual([{ label: HEARING_CONFIRMED_FLAG_FA, kind: KIND_REFERRAL }]);
    expect(out?.limitationFa).toBe('بدون نمره‌دهی');
  });
});

describe('ODD v۲ از SNAP — پرچم ادغام info می‌ماند', () => {
  const store = createTestDb();
  const db: DbClient = createDb(new MockD1(store) as unknown as D1Database);
  const STUDENT_ID = '20000000-0000-0000-0000-000000000001';
  const NOW = '2026-03-10T09:00:00.000Z';
  const DAY_MS = 86_400_000;
  const SNAP_STRONG_FOUR: Record<string, number> = { s19: 3, s20: 3, s21: 3, s22: 3, s23: 0, s24: 0, s25: 0, s26: 0 };
  const CRIT_MAX = { oB1: 2, oC1: 2, oD1: 2 };
  const INFORMANT = 'chat-parent-flagkinds';

  let eventSeq = 0;
  const insertEvent = (typeKey: string, occurredAt: string, answers: Record<string, number | string>): void => {
    const typeRow = store.prepare(`SELECT id FROM case_event_types WHERE key = ? AND deleted_at IS NULL`).get(typeKey) as { id: string };
    if (!typeRow) throw new Error(`type not found: ${typeKey}`);
    eventSeq += 1;
    const payload = JSON.stringify(Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, { value: String(v), label: k }])));
    store.prepare(
      `INSERT INTO case_events (id, event_type_id, student_id, occurred_at, status, payload, created_by, created_at, updated_at, informant_id)
       VALUES (?, ?, ?, ?, 'completed', ?, 'test', ?, ?, ?)`
    ).run(`evt-flagkinds-${eventSeq}`, typeRow.id, STUDENT_ID, occurredAt, payload, occurredAt, occurredAt, INFORMANT);
  };

  beforeAll(() => {
    insertEvent('ce-snap-iv-p-v1', new Date(Date.parse(NOW) - 10 * DAY_MS).toISOString(), SNAP_STRONG_FOUR);
  });

  it('خروجی کامل ODD — تنها پرچم آن MERGE است با kind info', async () => {
    const out = await analyzeOddV2({ ...CRIT_MAX }, {
      db,
      studentId: STUDENT_ID,
      occurredAt: NOW,
      informantId: INFORMANT
    });
    expect(out.dataStatus).toBe('complete');
    expect(out.flags.length).toBe(1);
    expect(out.flags[0].label).toContain('آیتم مشترک یک‌بار شمرده می‌شود');
    expect(out.flags.every((f) => f.kind === KIND_INFO)).toBe(true);
  });
});
