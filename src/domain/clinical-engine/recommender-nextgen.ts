import type { EvidenceEvent } from './types';
import { rulesOf } from './rules';
import type { AnamFacts, PlanBuilder } from './recommender';

export const RECOMMENDER_THRESHOLDS = {
  INDEX_GAP_HIGH: 10,
  INDEX_GAP_SECONDARY: 5,
  LOW_INDEX: 85,
  SCATTER_SEVERE: 23,
  SCATTER_TWO_E: 20,
  STRONG_INDEX: 120,
  EXEC_WEAK: 90,
  SUBTEST_WEAK: 7,
  SIGNAL_ENDORSED: 0.5,
  SIGNAL_STRONG: 0.67,
  NORMAL_INDEX_MAX: 110,
  SENSORY_EXCLUSION_OPEN: 0.67,
  ABSENCE_EXCLUSION_OPEN: 0.67,
  SCHOOL_CHANGE_EXCLUSION_OPEN: 0.67,
  HOME_LANGUAGE_EXCLUSION_OPEN: 0.5
} as const;

export const PLAN_TOOL_KEYS = {
  snapP: 'ce-snap-iv-p-v1',
  snapT: 'ce-snap-iv-t-v1',
  sdqP: 'ce-sdq-p-v1',
  sdqT: 'ce-sdq-t-v1',
  scared: 'ce-scared-p-v1',
  dcdq: 'ce-dcdq-v1',
  sldRead: 'ce-sld-read-v1',
  sldWri: 'ce-sld-wri-v1',
  sldCalc: 'ce-sld-calc-v1',
  asd: 'ce-asd-criteria-v1',
  speech: 'ce-speech-criteria-v1',
  odd: 'ce-odd-criteria-v1',
  probeRead: 'ce-probe-read-v1',
  probeWrite: 'ce-probe-write-v1',
  probeCalc: 'ce-probe-calc-v1',
  idAdapt: 'ce-id-adapt-v1',
  anamnesisV3: 'ce-anamnesis-v3',
  probeReadV2: 'ce-probe-read-v2',
  probeWriteV2: 'ce-probe-write-v2',
  probeCalcV2: 'ce-probe-calc-v2',
  scaredV2: 'ce-scared-p-v2',
  oddV2: 'ce-odd-criteria-v2',
  externalNote: 'ce-external-note-v1',
  sensoryChip: 'ce-sensory-chip-v1',
  dxStructured: 'ce-dx-structured-v1'
} as const;

export function numOf(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
  return Number.isFinite(n) ? n : null;
}

const SLD_DOMAINS: readonly { targetKey: string; checklistKey: string; probeV1Key: string; probeV2Key: string; label: string }[] = [
  { targetKey: 'dyslexia', checklistKey: 'ce-sld-read-v1', probeV1Key: 'ce-probe-read-v1', probeV2Key: 'ce-probe-read-v2', label: 'خواندن' },
  { targetKey: 'dysgraphia', checklistKey: 'ce-sld-wri-v1', probeV1Key: 'ce-probe-write-v1', probeV2Key: 'ce-probe-write-v2', label: 'نوشتن' },
  { targetKey: 'dyscalculia', checklistKey: 'ce-sld-calc-v1', probeV1Key: 'ce-probe-calc-v1', probeV2Key: 'ce-probe-calc-v2', label: 'حساب' }
];

const DX_STRUCTURED_SECTIONS: readonly { fa: string; groups: readonly (readonly string[])[] }[] = [
  { fa: 'تیک', groups: [['تیک'], ['پلک زدن مکرر'], ['پلک می‌زند مکرر'], ['تکان سر و شانه'], ['تکان شانه'], ['صداسازی تکراری'], ['صدای تکراری']] },
  { fa: 'حرکت قالبی', groups: [['بال زدن'], ['بال می‌زند'], ['تکان دادن دست'], ['چرخیدن به خود'], ['خیرگی']] },
  { fa: 'بی‌نظمی خلق', groups: [['طغیان'], ['خلق تحریک‌پذیر']] },
  { fa: 'آگورافوبیا', groups: [['اجتناب از جمعیت'], ['ترس از جمعیت'], ['مکان بسته'], ['مکان‌های بسته'], ['فضای بسته']] },
  { fa: 'دوقطبی', groups: [['خلق غیرمعمول'], ['دوره', 'خلق']] },
  { fa: 'وسواس', groups: [['فکر مزاحم'], ['فکرهای مزاحم'], ['وسواس'], ['شست‌وشو'], ['دست می‌شوید', 'مدام'], ['چک کردن'], ['چک می‌کند'], ['سؤال تکراری'], ['سوال تکراری'], ['نظم وسواسی']] },
  { fa: 'تروما', groups: [['تصادف'], ['مرگ'], ['فوت'], ['خشونت خانگی'], ['سوء استفاده'], ['تنبیه شدید']] }
];

const FA_CHAR_MAP: Record<string, string> = { 'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ة': 'ه' };

function normalizeFaText(raw: string): string {
  let mapped = '';
  for (const ch of raw) mapped += FA_CHAR_MAP[ch] ?? ch;
  return mapped.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/\u200C/g, ' ').replace(/\s+/g, ' ').trim();
}

function structuredSectionFaOf(text: string): string[] {
  const norm = normalizeFaText(text);
  if (!norm) return [];
  const hits: string[] = [];
  for (const section of DX_STRUCTURED_SECTIONS) {
    if (section.groups.some((group) => group.every((phrase) => norm.includes(normalizeFaText(phrase))))) {
      hits.push(section.fa);
    }
  }
  return hits;
}

function answeredRefOf(event: EvidenceEvent, ref: string): number | null {
  return numOf(event.payload?.[ref]?.value);
}

function sldChecklistStateOf(events: EvidenceEvent[]): { firedLabels: string[]; rulingOpen: boolean } {
  const firedLabels: string[] = [];
  let rulingOpen = false;
  for (const domain of SLD_DOMAINS) {
    const ruleSet = rulesOf(domain.targetKey);
    if (!ruleSet) continue;
    const checklistEvents = events.filter((e) => e.toolKey === domain.checklistKey);
    if (checklistEvents.length === 0) continue;
    let aEndorsed = false;
    let dEndorsed = false;
    for (const entry of ruleSet.criteriaMap) {
      const isA = entry.criterionId.startsWith(`${domain.targetKey}.a`);
      const isD = entry.criterionId === 'sld.d';
      if (!isA && !isD) continue;
      for (const event of checklistEvents) {
        for (const ref of entry.itemRefs) {
          const v = answeredRefOf(event, ref);
          if (v === null) continue;
          if (isA && v >= entry.passScore) aEndorsed = true;
          if (isD && v >= entry.passScore) dEndorsed = true;
        }
      }
    }
    if (aEndorsed) firedLabels.push(domain.label);
    if (aEndorsed && !dEndorsed) rulingOpen = true;
  }
  return { firedLabels, rulingOpen };
}

function anamExclusionOpenOf(anam: AnamFacts): { rulingOpen: boolean; sensoryOpen: boolean } {
  const sigVal = (key: string): number | null => anam.signals.get(key)?.value ?? null;
  const absence = sigVal('anam.absence');
  const schoolChange = sigVal('anam.school_change');
  const homeLang = sigVal('anam.home_language');
  const sensory = sigVal('anam.sensory');
  const rulingOpen =
    (absence !== null && absence >= RECOMMENDER_THRESHOLDS.ABSENCE_EXCLUSION_OPEN) ||
    (schoolChange !== null && schoolChange >= RECOMMENDER_THRESHOLDS.SCHOOL_CHANGE_EXCLUSION_OPEN) ||
    (homeLang !== null && homeLang >= RECOMMENDER_THRESHOLDS.HOME_LANGUAGE_EXCLUSION_OPEN);
  const sensoryOpen = sensory !== null && sensory >= RECOMMENDER_THRESHOLDS.SENSORY_EXCLUSION_OPEN;
  return { rulingOpen, sensoryOpen };
}

function oddAEndorsedOf(events: EvidenceEvent[]): boolean {
  const ruleSet = rulesOf('odd');
  if (!ruleSet) return false;
  for (const entry of ruleSet.criteriaMap) {
    if (!entry.criterionId.startsWith('odd.a')) continue;
    for (const event of events) {
      if (event.toolKey !== entry.toolKey) continue;
      for (const ref of entry.itemRefs) {
        const v = answeredRefOf(event, ref);
        if (v !== null && v >= entry.passScore) return true;
      }
    }
  }
  return false;
}

function oddBCDAnsweredOf(events: EvidenceEvent[]): boolean {
  const ruleSet = rulesOf('odd');
  if (!ruleSet) return false;
  for (const entry of ruleSet.criteriaMap) {
    if (entry.criterionId !== 'odd.b' && entry.criterionId !== 'odd.c' && entry.criterionId !== 'odd.d') continue;
    for (const event of events) {
      if (event.toolKey !== entry.toolKey) continue;
      for (const ref of entry.itemRefs) {
        if (answeredRefOf(event, ref) !== null) return true;
      }
    }
  }
  return false;
}

export function applyNextGenerationRules(args: { builder: PlanBuilder; existing: Set<string>; events: EvidenceEvent[]; anam: AnamFacts }): void {
  const { builder, existing, events, anam } = args;
  let academicAdded = false;
  for (const domain of SLD_DOMAINS) {
    if (!existing.has(domain.probeV1Key) || existing.has(domain.probeV2Key)) continue;
    builder.add(
      domain.probeV2Key,
      'recommended',
      `پروب ${domain.label} نسخهٔ اول در پرونده ثبت شده است و نسخهٔ دوم همان حوزه هنوز گرفته نشده — پروب ${domain.label} نسخهٔ دوم (تخمین داخلی) به‌عنوان سنجش بعدی همان حوزه پیشنهاد می‌شود.`,
      'r15'
    );
    academicAdded = true;
  }
  const checklist = sldChecklistStateOf(events);
  if (checklist.firedLabels.length > 0) {
    const opens = anamExclusionOpenOf(anam);
    if (!existing.has(PLAN_TOOL_KEYS.externalNote) && (checklist.rulingOpen || opens.rulingOpen)) {
      builder.add(
        PLAN_TOOL_KEYS.externalNote,
        'recommended',
        `نشانه‌های محوری ${checklist.firedLabels.join('، ')} در چک‌لیست ملاکی برقرار است ولی حکم استثنایی کامل بسته نشده است — گزارش بیرونی از مدرسه یا متخصص دیگر برای بستن حکم استثنایی پیشنهاد می‌شود.`,
        'r16'
      );
      academicAdded = true;
    }
    if (!existing.has(PLAN_TOOL_KEYS.sensoryChip) && opens.sensoryOpen) {
      builder.add(
        PLAN_TOOL_KEYS.sensoryChip,
        'recommended',
        'حساسیت حسی در شرح‌حال بالا گزارش شده و استثنایی حسی (شنوایی/بینایی) هنوز بسته نشده است — چیپ مشاهدهٔ حسی درمانگر برای بررسی الگوی حساسیت پیشنهاد می‌شود.',
        'r16'
      );
      academicAdded = true;
    }
  }
  if (existing.has(PLAN_TOOL_KEYS.scared) && !existing.has(PLAN_TOOL_KEYS.scaredV2)) {
    builder.add(
      PLAN_TOOL_KEYS.scaredV2,
      'recommended',
      'SCARED نسخهٔ اول در پرونده است — نسخهٔ دوم هم‌چفت با برش‌های رسمی برای هم‌راستایی نسل ابزارها پیشنهاد می‌شود؛ نسخهٔ اول همچنان خوانا و معتبر باقی می‌ماند.',
      'r17'
    );
    builder.domains.add('emotional');
  }
  if (oddAEndorsedOf(events) && !oddBCDAnsweredOf(events) && !existing.has(PLAN_TOOL_KEYS.oddV2)) {
    builder.add(
      PLAN_TOOL_KEYS.oddV2,
      'recommended',
      'ملاک‌های A نافرمانی با نمرهٔ کامل از یک گزارش‌دهنده ثبت شده ولی B/C/D (دو محیط، مدت شش‌ماهه، استثنای خواهر و برادر) بی‌پاسخ مانده است — فرم کوتاه سه‌پرسشی مکمل نافرمانی با همان پرکننده این شکاف را می‌بندد.',
      'r18'
    );
    builder.domains.add('behavior');
  }
  const structuredSections = structuredSectionFaOf(anam.text);
  if (structuredSections.length > 0 && !existing.has(PLAN_TOOL_KEYS.dxStructured)) {
    builder.add(
      PLAN_TOOL_KEYS.dxStructured,
      'recommended',
      `کلیدواژه‌های شکایت در شرح‌حال به بخش‌های مصاحبهٔ ساختاریافتهٔ مکمل (${structuredSections.join('، ')}) اشاره دارد — چک‌لیست ساختاریافتهٔ درخت تشخیص برای فعال‌شدن گره‌های همان بخش‌ها لازم است؛ SCARED و SDQ این بخش‌ها را نمی‌سنجند.`,
      'r19'
    );
  }
  if (academicAdded) builder.domains.add('academic');
}
