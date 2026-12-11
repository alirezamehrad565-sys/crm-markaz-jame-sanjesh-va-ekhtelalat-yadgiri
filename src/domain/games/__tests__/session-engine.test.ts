import { describe, it, expect } from 'vitest';
import {
  SESSION_ENGINE_VERSION,
  SESSION_ENGINE_BUDGET_MINUTES,
  SESSION_ENGINE_MAX_QUEUE_REFS,
  KIND_GROUP,
  kindOfPackageId,
  composeSession,
  sanitizeLastQueueRefs,
  type SessionEngineInput
} from '../session-engine';
import { RECOMMENDER_DISCLAIMER_FA, RECO_CATALOG } from '../recommender';
import { GAME_KIND_IDS } from '../registry';

function row(slug: string, at: string, metrics: Record<string, unknown> = {}, scoreRaw: number | null = 600) {
  return {
    game_slug: slug,
    end_state: 'completed' as const,
    duration_ms: 120_000,
    score_raw: scoreRaw,
    metrics_json: metrics,
    created_at: at
  };
}

function baseInput(overrides: Partial<SessionEngineInput> = {}): SessionEngineInput {
  return {
    ageYears: 9,
    band: 'band7_12',
    focusKeys: [],
    arcadeRows: [],
    prescriptions: [],
    ...overrides
  };
}

const CAT_REFS = RECO_CATALOG.map((e) => e.ref);

describe('موتور جلسه — قرارداد خروجی', () => {
  it('نسخه و سلب مسئولیت عین قرارداد است و ترتیب اسلات‌ها گرم‌کردن→اصلی→خاتمه می‌ماند', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['attention'],
      arcadeRows: [row('sd-radar-fa', '2026-11-01 10:00:00', { flk_median_ms: 900 })]
    }));
    expect(draft.version).toBe(SESSION_ENGINE_VERSION);
    expect(draft.disclaimer_fa).toBe(RECOMMENDER_DISCLAIMER_FA);
    expect(draft.fallback_used).toBe(false);
    const slotOrder = { warmup: 0, main: 1, closing: 2 } as const;
    const slots = draft.items.map((i) => i.slot);
    const ranks = slots.map((s) => slotOrder[s]);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    for (let i = 0; i < draft.items.length; i++) expect(draft.items[i].order).toBe(i);
  });

  it('هر آیتم دلیل فارسی، مدت و ترتیب دارد و مجموع دقیقه‌ها با بودجه نمی‌شکند', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['memory'],
      arcadeRows: [row('sd-pairs-fa', '2026-11-02 09:00:00'), row('schulte-table-fa', '2026-11-05 09:00:00')]
    }));
    expect(draft.items.length).toBeGreaterThanOrEqual(3);
    for (const it of draft.items) {
      expect(it.reason_fa.length).toBeGreaterThan(3);
      expect(it.minutes).toBeGreaterThan(0);
      expect(['warmup', 'main', 'closing']).toContain(it.slot);
    }
    expect(draft.total_minutes).toBe(draft.items.reduce((a, i) => a + i.minutes, 0));
    expect(draft.total_minutes).toBeLessThanOrEqual(SESSION_ENGINE_BUDGET_MINUTES);
  });
});

describe('موتور جلسه — چرخش ماژول نسبت به جلسهٔ پیش', () => {
  it('فعالیت‌های جلسهٔ پیش در پیش‌نویس تازه نمی‌آیند (گرم‌کردن جانشین می‌گیرد)', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['attention'],
      arcadeRows: [row('sd-radar-fa', '2026-11-01 10:00:00')],
      lastQueueRefs: ['alertness-fa', 'vigilance-fa', 'sd-radar-fa', 'pursuit-rotor-fa']
    }));
    const refs = draft.items.map((i) => i.ref);
    expect(refs).not.toContain('alertness-fa');
    expect(refs).not.toContain('vigilance-fa');
    expect(refs).not.toContain('sd-radar-fa');
    expect(refs).not.toContain('pursuit-rotor-fa');
  });

  it('بی‌سرنخ جلسهٔ پیش هم پیش‌نویس کامل می‌چیند — چرخش اختیاری است', () => {
    const draft = composeSession(baseInput({ focusKeys: ['attention'], arcadeRows: [row('sd-radar-fa', '2026-11-01 10:00:00')] }));
    expect(draft.inputs.last_queue_count).toBe(0);
    expect(draft.items.length).toBeGreaterThanOrEqual(3);
  });
});

describe('موتور جلسه — پیوستگی پله (R8-BL) برای kindهای تجویز فعال', () => {
  it('kind تجویز فعال با سرنخ پله، stage_id s2 می‌گیرد و دلیلش پیوستگی پله را می‌گوید', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['memory'],
      arcadeRows: [row('sd-pairs-fa', '2026-11-01 10:00:00')],
      prescriptions: [{ ref: 'nback1', status: 'active' }],
      kindStageHints: { nback: 's2' }
    }));
    const kindItem = draft.items.find((i) => i.type === 'kind');
    expect(kindItem).toBeTruthy();
    expect(kindItem!.ref).toBe('nback');
    expect(kindItem!.stage_id).toBe('s2');
    expect(kindItem!.reason_fa).toContain('پیوستگی پله');
  });

  it('kind بی‌تجویز فعال هرگز پیشنهاد نمی‌شود؛ gonogo بازنشسته به‌عنوان kind قابل صدور نیست', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['attention'],
      arcadeRows: [row('sd-radar-fa', '2026-11-01 10:00:00')],
      prescriptions: [{ ref: 'gonogo1', status: 'stopped' }]
    }));
    expect(draft.items.every((i) => i.type !== 'kind')).toBe(true);
    expect(kindOfPackageId('gonogo1')).toBe(null);
  });

  it('نگاشت بسته→kind فقط شناسه‌های ثبت‌شدهٔ GameKind را می‌دهد', () => {
    expect(kindOfPackageId('flanker1')).toBe('flanker');
    expect(kindOfPackageId('stroop2')).toBe('stroop');
    expect(kindOfPackageId('mathfacts1')).toBe('mathfacts');
    const kinds = Object.keys(KIND_GROUP) as Array<keyof typeof KIND_GROUP>;
    for (const k of kinds) expect(GAME_KIND_IDS).toContain(k);
  });
});

describe('موتور جلسه — اولویت هدف پرونده و باند سنی', () => {
  it('فعالیت هم‌گروه هدف پرونده پیش از هم‌گروه بی‌هدف می‌آید — با پوشش همهٔ گروه‌ها تا neverTrained فعال نشود', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['memory_working'],
      arcadeRows: [
        row('pursuit-rotor-fa', '2026-10-01 10:00:00'),
        row('sd-rotate-fa', '2026-10-02 10:00:00'),
        row('challenge-10-seconds-fa', '2026-10-03 10:00:00'),
        row('sd-path-fa', '2026-10-04 10:00:00'),
        row('sd-fluency-fa', '2026-10-05 10:00:00'),
        row('sd-radar-fa', '2026-11-01 10:00:00'),
        row('sd-glance-fa', '2026-11-02 10:00:00'),
        row('sd-digits-fa', '2026-11-03 10:00:00'),
        row('sd-stories-fa', '2026-11-04 10:00:00'),
        row('sd-pairs-fa', '2026-11-05 10:00:00')
      ]
    }));
    const mains = draft.items.filter((i) => i.slot === 'main');
    expect(mains.length).toBeGreaterThanOrEqual(1);
    const groupOf = (ref: string) => (ref === 'nback' ? 'memory' : (RECO_CATALOG.find((e) => e.ref === ref)?.group ?? ''));
    expect(groupOf(mains[0].ref)).toBe('memory');
    expect(mains[0].reason_fa).toContain('هدف پرونده');
    expect(mains[0].ref).toBe('sd-echo-fa');
  });

  it('کودک زیر ۸ سال تمرین‌های نامناسب Under8 و بازی خارج از بازهٔ سنی را کنار می‌گذارد', () => {
    const draft = composeSession(baseInput({
      ageYears: 6,
      band: 'band4_6',
      focusKeys: ['attention_divided'],
      arcadeRows: [row('sd-pairs-fa', '2026-11-01 10:00:00')],
      prescriptions: [{ ref: 'nback1', status: 'active' }]
    }));
    for (const it of draft.items) {
      expect(['sd-dualTask-fa', 'sd-reading-fa']).not.toContain(it.ref);
      const entry = RECO_CATALOG.find((e) => e.ref === it.ref);
      if (entry?.ages && it.type === 'arcade') {
        expect(it.ref === 'vigilance-fa' ? 6 >= entry.ages.min : true).toBe(true);
      }
    }
  });

  it('بودجهٔ تنگ‌تر، بلوک اصلی را سبک‌تر می‌بندد ولی ساختار سه‌فازی را می‌شکند', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['memory'],
      arcadeRows: [row('sd-pairs-fa', '2026-11-01 10:00:00')],
      budgetMinutes: 8
    }));
    expect(draft.total_minutes).toBeLessThanOrEqual(8);
    expect(draft.items.some((i) => i.slot === 'warmup')).toBe(true);
  });
});

describe('موتور جلسه — حالت بی‌داده', () => {
  it('بی‌سابقه و بی‌هدف: دستور باندی با پرچم fallback_used و برچسب «بر پایهٔ باند سنی»', () => {
    const draft = composeSession(baseInput({ ageYears: 5, band: 'band4_6' }));
    expect(draft.fallback_used).toBe(true);
    expect(draft.items.map((i) => [i.slot, i.type, i.ref])).toEqual([
      ['warmup', 'arcade', 'alertness-fa'],
      ['main', 'arcade', 'sd-memoria-fa'],
      ['main', 'kind', 'nback'],
      ['closing', 'arcade', 'pursuit-rotor-fa']
    ]);
    expect(draft.items.every((i) => i.reason_fa.startsWith('بر پایهٔ باند سنی'))).toBe(true);
  });

  it('حالت بی‌داده با سرنخ پله، kind را روی پلهٔ ثبت‌شده می‌نشاناند', () => {
    const draft = composeSession(baseInput({ ageYears: 5, band: 'band4_6', kindStageHints: { nback: 's3' } }));
    const nback = draft.items.find((i) => i.ref === 'nback');
    expect(nback?.stage_id).toBe('s3');
    expect(nback?.reason_fa).toContain('پیوستگی پله');
  });
});

describe('موتور جلسه — سلسله‌مراتب توجه درون‌بلوک', () => {
  it('در امتیاز برابرِ توجه، سلسله‌مراتب (پایدار→انتخابی→…) پیش از کاتالوگ و تازگی می‌نشیند', () => {
    const draft = composeSession(baseInput({
      focusKeys: ['attention'],
      arcadeRows: [
        row('vigilance-fa', '2026-10-01 10:00:00', { vg_inhib_rate: 0.4 }),
        row('sd-binding-fa', '2026-10-02 10:00:00', { tr_wrong_taps: 5 }),
        row('sd-pairs-fa', '2026-10-03 10:00:00'),
        row('frog-memory-fa', '2026-11-01 10:00:00')
      ]
    }));
    const mains = draft.items.filter((i) => i.slot === 'main' && i.type === 'arcade');
    expect(mains.length).toBeGreaterThanOrEqual(1);
    const groupOf = (ref: string) => (RECO_CATALOG.find((e) => e.ref === ref)?.group ?? '');
    expect(groupOf(mains[0].ref)).toBe('attention');
    expect(mains[0].ref).toBe('sd-flanker-fa');
  });
});

describe('موتور جلسه — قرارداد تازگی (قفل L1، عین rankScored توصیه‌گر)', () => {
  it('در هم‌امتیازی، هرگز-اجرا پیشِ اجراشده می‌نشیند — kindِ تجویزدارِ دارای سابقه پس از arcadeِ هرگز-اجرای هم‌امتیاز', () => {
    const draft = composeSession(baseInput({
      ageYears: 9,
      band: 'band7_12',
      focusKeys: ['math'],
      arcadeRows: [
        row('sd-binding-fa', '2026-10-01 10:00:00'),
        row('sd-glance-fa', '2026-10-02 10:00:00'),
        row('sd-pairs-fa', '2026-10-03 10:00:00'),
        row('sd-clash-fa', '2026-10-04 10:00:00'),
        row('sd-matrix-fa', '2026-10-05 10:00:00'),
        row('sd-tapSeq-fa', '2026-10-06 10:00:00'),
        row('sd-fluency-fa', '2026-10-07 10:00:00'),
        row('challenge-10-seconds-fa', '2026-10-08 10:00:00'),
        row('sd-dots-fa', '2026-11-01 10:00:00'),
        row('sd-dots-fa', '2026-11-02 10:00:00')
      ],
      prescriptions: [{ ref: 'numline1', status: 'active' }]
    }));
    const mains = draft.items.filter((i) => i.slot === 'main');
    expect(mains[0]?.ref).toBe('sd-math-fa');
    expect(draft.items.map((i) => i.ref)).not.toContain('numline');
  });
});

describe('موتور جلسه — پالایش last_queue_refs ورودی endpoint', () => {
  it('مقدار نگه‌داشته‌شده نسخهٔ trim‌شده است تا چرخش ماژول با شناسهٔ صف هم‌خوان شود', () => {
    expect(sanitizeLastQueueRefs([' span ', 'nback', '  frog-memory-fa\t'])).toEqual(['span', 'nback', 'frog-memory-fa']);
  });

  it('غیررشته، رشتهٔ خالی/فقط-فاصله و بلندتر از ۶۴ نویسه کنار گذاشته می‌شوند', () => {
    expect(sanitizeLastQueueRefs([42, null, '', '   ', 'ok', 'x'.repeat(65), 'x'.repeat(64)])).toEqual(['ok', 'x'.repeat(64)]);
  });

  it('سقف شش شناسه و ورودی غیرآرایه‌ای عین قرارداد endpoint است', () => {
    expect(SESSION_ENGINE_MAX_QUEUE_REFS).toBe(6);
    expect(sanitizeLastQueueRefs(['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(sanitizeLastQueueRefs('nback')).toEqual([]);
    expect(sanitizeLastQueueRefs(undefined)).toEqual([]);
    expect(sanitizeLastQueueRefs(null)).toEqual([]);
  });
});
