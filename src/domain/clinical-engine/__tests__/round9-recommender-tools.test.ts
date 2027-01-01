import { describe, it, expect } from 'vitest';
import { checklistPlanContextOf, recommendChecklistPlan, PLAN_TOOL_KEYS } from '../recommender';
import { rulesOf } from '../rules';
import { BATTERY } from '../instruments';
import { TOOL_REGISTRY } from '@domain/tools';
import type { EvidenceEvent } from '../types';

const TOOL = PLAN_TOOL_KEYS;

const EV = (e: Partial<EvidenceEvent> & { toolKey: string; eventId: string }): EvidenceEvent => ({
  typeTitle: e.toolKey,
  status: 'completed',
  occurredAt: '2026-11-02T08:00:00.000Z',
  payload: null,
  analysis: null,
  bands: null,
  subscales: null,
  ...e
});

function payloadEvent(toolKey: string, values: Record<string, number>): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) payload[k] = { value: String(v), label: k };
  return EV({ eventId: `p-${toolKey}-${Object.keys(values).join('-')}`, toolKey, payload });
}

function anamV3(fields: Record<string, string>): EvidenceEvent {
  const payload = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, { value: v, label: k }]));
  return EV({ eventId: 'anam1', toolKey: 'ce-anamnesis-v3', payload });
}

function itemsOf(events: EvidenceEvent[]) {
  return recommendChecklistPlan(checklistPlanContextOf(events)).items;
}

const SLD_V2_PAIRS = [
  { v1: TOOL.probeRead, v2: TOOL.probeReadV2, label: 'خواندن' },
  { v1: TOOL.probeWrite, v2: TOOL.probeWriteV2, label: 'نوشتن' },
  { v1: TOOL.probeCalc, v2: TOOL.probeCalcV2, label: 'حساب' }
] as const;

describe('round-9 — توصیه‌گر نسل جدید: ارتقای پروب SLD به نسخهٔ دوم', () => {
  it('فقط پروب v1 در پرونده است و v2 همان حوزه نبود → پروب v2 همان حوزه recommended با دلیل نسل ابزار', () => {
    for (const pair of SLD_V2_PAIRS) {
      const items = itemsOf([payloadEvent(pair.v1, pair.v1 === TOOL.probeRead ? { wcpm: 40, text_grade: 2 } : pair.v1 === TOOL.probeWrite ? { alpha15s: 4 } : { digits2min: 5 })]);
      const item = items.find((i) => i.toolKey === pair.v2);
      expect(item, pair.v2).toBeDefined();
      expect(item!.priority).toBe('recommended');
      expect(item!.hypothesisKeys).toContain('r15');
      expect(item!.reasonFa).toContain('نسخهٔ دوم');
      expect(item!.reasonFa).toContain('تخمین داخلی');
      expect(item!.reasonFa).toContain(pair.label);
    }
  });

  it('پروب v2 همان حوزه موجود → دیگر پیشنهاد نمی‌شود و پلن بدون آن می‌ماند', () => {
    const items = itemsOf([payloadEvent(TOOL.probeRead, { wcpm: 40, text_grade: 2 }), payloadEvent(TOOL.probeReadV2, {}), EV({ eventId: 'sdqP', toolKey: TOOL.sdqP }), EV({ eventId: 'sdqT', toolKey: TOOL.sdqT })]);
    expect(items.map((i) => i.toolKey)).toEqual([]);
  });
});

describe('round-9 — حکم استثنایی SLD: گزارش بیرونی و چیپ حسی', () => {
  const firedChecklist = (d1: number | null): EvidenceEvent =>
    payloadEvent('ce-sld-read-v1', d1 === null ? { rA1: 2, rA2: 2, rB1: 2 } : { rA1: 2, rA2: 2, rB1: 2, rD1: d1 });

  it('نشانه‌های محوری چک‌لیست خواندن برقرار و ملاک D کامل نیست → گزارش بیرونی recommended با دلیل حکم استثنایی', () => {
    const item = itemsOf([firedChecklist(null)]).find((i) => i.toolKey === TOOL.externalNote);
    expect(item).toBeDefined();
    expect(item!.priority).toBe('recommended');
    expect(item!.hypothesisKeys).toContain('r16');
    expect(item!.reasonFa).toContain('خواندن');
    expect(item!.reasonFa).toContain('استثنایی');
    expect(item!.reasonFa).toContain('گزارش بیرونی');
  });

  it('ملاک D کامل بسته شده (rD1=۲) و شرح‌حال استثنایی‌زا نیست → گزارش بیرونی پیشنهاد نمی‌شود', () => {
    expect(itemsOf([firedChecklist(2)]).map((i) => i.toolKey)).not.toContain(TOOL.externalNote);
  });

  it('حکم D بسته ولی استثنایی شرح‌حالی فعال است (دوزبانگی) → گزارش بیرونی همچنان پیشنهاد می‌شود', () => {
    const item = itemsOf([firedChecklist(2), anamV3({ home_language: 'دوزبانه' })]).find((i) => i.toolKey === TOOL.externalNote);
    expect(item).toBeDefined();
    expect(item!.reasonFa).toContain('استثنایی');
  });

  it('حساسیت حسی شرح‌حال «متوسط» و چیپ حسی نبود → چیپ مشاهدهٔ حسی پیشنهاد می‌شود', () => {
    const item = itemsOf([firedChecklist(null), anamV3({ sensory_concern: 'متوسط' })]).find((i) => i.toolKey === TOOL.sensoryChip);
    expect(item).toBeDefined();
    expect(item!.priority).toBe('recommended');
    expect(item!.hypothesisKeys).toContain('r16');
    expect(item!.reasonFa).toContain('حساسیت حسی');
    expect(item!.reasonFa).toContain('چیپ');
  });

  it('چیپ حسی ثبت شده یا حساسیت حسی «بدون نگرانی» است → چیپ پیشنهاد نمی‌شود', () => {
    const withChip = itemsOf([firedChecklist(null), anamV3({ sensory_concern: 'متوسط' }), payloadEvent(TOOL.sensoryChip, { sound: 0, light: 0, touch: 0 })]);
    expect(withChip.map((i) => i.toolKey)).not.toContain(TOOL.sensoryChip);
    const calmAnam = itemsOf([firedChecklist(null), anamV3({ sensory_concern: 'بدون نگرانی' })]);
    expect(calmAnam.map((i) => i.toolKey)).not.toContain(TOOL.sensoryChip);
  });

  it('چک‌لیست ملاکی برقرار نشده (بدون نشانهٔ محوری) → گزارش بیرونی و چیپ حسی پیشنهاد نمی‌شوند', () => {
    const items = itemsOf([payloadEvent('ce-sld-read-v1', { rA1: 0, rA2: 0 }), anamV3({ sensory_concern: 'متوسط' })]);
    expect(items.map((i) => i.toolKey)).not.toContain(TOOL.externalNote);
    expect(items.map((i) => i.toolKey)).not.toContain(TOOL.sensoryChip);
  });
});

describe('round-9 — SCARED نسخهٔ دوم کنار نسخهٔ خوانا', () => {
  it('فقط SCARED v1 موجود است → پیشنهاد SCARED v2 با یادداشت خوانا‌ماندنِ v1', () => {
    const item = itemsOf([payloadEvent(TOOL.scared, { sc01: 2 })]).find((i) => i.toolKey === TOOL.scaredV2);
    expect(item).toBeDefined();
    expect(item!.priority).toBe('recommended');
    expect(item!.hypothesisKeys).toContain('r17');
    expect(item!.reasonFa).toContain('نسخهٔ دوم');
    expect(item!.reasonFa).toContain('خوانا');
  });

  it('SCARED v2 موجود → پیشنهاد تکرار نمی‌شود', () => {
    const items = itemsOf([payloadEvent(TOOL.scared, { sc01: 2 }), payloadEvent(TOOL.scaredV2, { sc01: 2 }), EV({ eventId: 'sdqP', toolKey: TOOL.sdqP }), EV({ eventId: 'sdqT', toolKey: TOOL.sdqT })]);
    expect(items.map((i) => i.toolKey)).toEqual([]);
  });
});

describe('round-9 — مکمل سه‌پرسشی ODD برای شکاف B/C/D', () => {
  it('ملاک A نافرمانی با نمرهٔ کامل از چک‌لیست v1 و B/C/D بی‌پاسخ → فرم کوتاه مکمل v2 پیشنهاد می‌شود', () => {
    const item = itemsOf([payloadEvent(TOOL.odd, { oA1: 2, oA2: 2 })]).find((i) => i.toolKey === TOOL.oddV2);
    expect(item).toBeDefined();
    expect(item!.priority).toBe('recommended');
    expect(item!.hypothesisKeys).toContain('r18');
    expect(item!.reasonFa).toContain('سه‌پرسشی');
    expect(item!.reasonFa).toContain('B/C/D');
  });

  it('ملاک A کامل از SNAP-IV والد هم همان مکمل را می‌فروزاند', () => {
    const item = itemsOf([payloadEvent(TOOL.snapP, { s19: 2, s20: 1 })]).find((i) => i.toolKey === TOOL.oddV2);
    expect(item).toBeDefined();
    expect(item!.hypothesisKeys).toContain('r18');
  });

  it('فقط نمرهٔ ناقص A (۱ از ۲) کافی نیست → مکمل پیشنهاد نمی‌شود', () => {
    expect(itemsOf([payloadEvent(TOOL.odd, { oA1: 1 })]).map((i) => i.toolKey)).not.toContain(TOOL.oddV2);
  });

  it('B/C/D در چک‌لیست v1 پاسخ داده شده یا فرم مکمل v2 موجود است → پیشنهاد نمی‌شود', () => {
    const answeredV1 = itemsOf([payloadEvent(TOOL.odd, { oA1: 2, oB1: 2 })]);
    expect(answeredV1.map((i) => i.toolKey)).not.toContain(TOOL.oddV2);
    const withV2 = itemsOf([payloadEvent(TOOL.odd, { oA1: 2 }), payloadEvent(TOOL.oddV2, { oB1: 2, oC1: 0, oD1: 0 }), EV({ eventId: 'sdqP', toolKey: TOOL.sdqP }), EV({ eventId: 'sdqT', toolKey: TOOL.sdqT })]);
    expect(withV2.map((i) => i.toolKey)).toEqual([]);
  });
});

describe('round-9 — پیوند شکایت‌ها به چک‌لیست ساختاریافتهٔ درخت', () => {
  it('کلیدواژهٔ تیک در شکایت شرح‌حال و نبود چک‌لیست ساختاریافته → پیشنهاد با نام بخش «تیک»', () => {
    const item = itemsOf([anamV3({ chief_complaint: 'پلک زدن مکرر و تکان سر و شانه دارد' })]).find((i) => i.toolKey === TOOL.dxStructured);
    expect(item).toBeDefined();
    expect(item!.priority).toBe('recommended');
    expect(item!.hypothesisKeys).toContain('r19');
    expect(item!.reasonFa).toContain('تیک');
    expect(item!.reasonFa).toContain('ساختاریافته');
  });

  it('کلیدواژه‌های وسواس و تروما → نام بخش‌ها در دلیل می‌آید', () => {
    const ocd = itemsOf([anamV3({ chief_complaint: 'فکر مزاحم دارد و مدام دست می‌شوید' })]).find((i) => i.toolKey === TOOL.dxStructured);
    expect(ocd).toBeDefined();
    expect(ocd!.reasonFa).toContain('وسواس');
    const trauma = itemsOf([anamV3({ chief_complaint: 'بعد از خبر فوت پدربزرگ کابوس و برانگیختگی دارد' })]).find((i) => i.toolKey === TOOL.dxStructured);
    expect(trauma).toBeDefined();
    expect(trauma!.reasonFa).toContain('تروما');
  });

  it('کلیدواژه‌های طغیان/حرکت قالبی/دورهٔ خلق → نام بخش‌های بی‌نظمی خلق، حرکت قالبی و دوقطبی در دلیل می‌آید', () => {
    const item = itemsOf([anamV3({ chief_complaint: 'طغیان مکرر دارد؛ گاهی بال زدن و خیرگی؛ دوره خلقش غیرمعمول عوض می‌شود' })]).find((i) => i.toolKey === TOOL.dxStructured);
    expect(item).toBeDefined();
    expect(item!.reasonFa).toContain('بی‌نظمی خلق');
    expect(item!.reasonFa).toContain('حرکت قالبی');
    expect(item!.reasonFa).toContain('دوقطبی');
  });

  it('شکایت شرح‌حال نسخهٔ ۲ هم برای پیوند شکایت خوانده می‌شود', () => {
    const item = itemsOf([EV({ eventId: 'anam2', toolKey: 'ce-anamnesis-v2', payload: { chief_complaint: { value: 'در جمع و مکان‌های بسته نگران و اجتناب‌کننده است', label: 'شکایت اصلی' } } })]).find((i) => i.toolKey === TOOL.dxStructured);
    expect(item).toBeDefined();
    expect(item!.reasonFa).toContain('آگورافوبیا');
  });

  it('چک‌لیست ساختاریافته موجود → پیشنهاد نمی‌شود؛ بدون شکایت ساختاریافته هم پیشنهادی نیست', () => {
    const withStructured = itemsOf([anamV3({ chief_complaint: 'تیک پلک می‌زند' }), payloadEvent(TOOL.dxStructured, {}), EV({ eventId: 'sdqP', toolKey: TOOL.sdqP }), EV({ eventId: 'sdqT', toolKey: TOOL.sdqT })]);
    expect(withStructured.map((i) => i.toolKey)).toEqual([]);
    const withoutComplaint = itemsOf([anamV3({ sld_read_concern: 'متوسط' })]);
    expect(withoutComplaint.map((i) => i.toolKey)).not.toContain(TOOL.dxStructured);
  });
});

describe('round-9 — قراردادهای صیانت', () => {
  it('همهٔ کلیدهای نسل جدید در باتری رسمی تعریف شده‌اند و کلیدهای تحلیلی رجیستری هم آنجاست (بدون کلید خیالی)', () => {
    const batteryKeys = new Set(BATTERY.map((d) => d.key));
    const nextGenKeys = [TOOL.probeReadV2, TOOL.probeWriteV2, TOOL.probeCalcV2, TOOL.scaredV2, TOOL.oddV2, TOOL.externalNote, TOOL.sensoryChip, TOOL.dxStructured];
    for (const key of nextGenKeys) {
      expect(batteryKeys.has(key), key).toBe(true);
    }
    for (const key of [TOOL.probeReadV2, TOOL.probeWriteV2, TOOL.probeCalcV2, TOOL.oddV2, TOOL.externalNote]) {
      expect(TOOL_REGISTRY[key], key).toBeDefined();
    }
    const suggested = new Set<string>([
      ...SLD_V2_PAIRS.map((p) => p.v2),
      TOOL.externalNote,
      TOOL.sensoryChip,
      TOOL.scaredV2,
      TOOL.oddV2,
      TOOL.dxStructured
    ]);
    for (const key of suggested) expect(batteryKeys.has(key), key).toBe(true);
  });

  it('هر پلن با وضعیت‌های نسل جدید، آیتم‌های معتبر شکل می‌گیرد (اولویت/دلیل/کلید فرضیه)', () => {
    const samples = [
      [payloadEvent(TOOL.probeRead, { wcpm: 40, text_grade: 2 })],
      [payloadEvent('ce-sld-read-v1', { rA1: 2 }), anamV3({ sensory_concern: 'متوسط' })],
      [payloadEvent(TOOL.scared, { sc01: 2 })],
      [payloadEvent(TOOL.snapP, { s19: 2 })],
      [anamV3({ chief_complaint: 'تیک دارد' })]
    ];
    for (const events of samples) {
      for (const item of itemsOf(events)) {
        expect(['core', 'recommended', 'optional']).toContain(item.priority);
        expect(item.reasonFa.length).toBeGreaterThan(10);
        expect(item.hypothesisKeys.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('مسیر خط قرمز ID پابرجاست — پرونده با پروب v1 در خط قرمز، هیچ پیشنهاد نسل جدید نمی‌گیرد', () => {
    const wechsler = EV({ eventId: 'w1', toolKey: 'ce-wechsler-w4-v1', payload: { fsiq: { value: '65', label: 'هوشبهر کلی' } } });
    const idAdapt = EV({
      eventId: 'id1',
      toolKey: TOOL.idAdapt,
      analysis: { score: 10, band: null, answered: 12, total: 12, maxScore: 24, subscaleScores: [{ id: 'id_adapt', name: 'انطباق روزمره', score: 10, max: 24, band: 'پایین — نیاز به بررسی', color: 'danger' }] }
    });
    const plan = recommendChecklistPlan(checklistPlanContextOf([wechsler, idAdapt, payloadEvent(TOOL.probeRead, { wcpm: 40, text_grade: 2 })]));
    expect(plan.items).toEqual([]);
    expect(plan.referralFa).toContain('خط قرمز');
  });

  it('nextInstrument قواعد: SLD پروب v2 + چک‌لیست می‌ماند؛ odd مکمل v2 را می‌گیرد؛ anxiety نسخهٔ دوم؛ slow_learner دست‌نخورده', () => {
    expect(rulesOf('dyslexia')!.nextInstrument).toEqual([TOOL.probeReadV2, TOOL.sldRead]);
    expect(rulesOf('dysgraphia')!.nextInstrument).toEqual([TOOL.probeWriteV2, TOOL.sldWri]);
    expect(rulesOf('dyscalculia')!.nextInstrument).toEqual([TOOL.probeCalcV2, TOOL.sldCalc]);
    expect(rulesOf('dyslexia')!.nextInstrument).not.toContain(TOOL.probeRead);
    expect(rulesOf('dyslexia')!.nextInstrument).not.toContain(TOOL.externalNote);
    expect(rulesOf('dyslexia')!.nextInstrument).not.toContain(TOOL.sensoryChip);
    expect(rulesOf('odd')!.nextInstrument).toEqual([TOOL.oddV2]);
    expect(rulesOf('anxiety')!.nextInstrument).toEqual([TOOL.scaredV2]);
    expect(rulesOf('slow_learner')!.nextInstrument).toEqual(['ce-anamnesis-v3']);
  });
});
