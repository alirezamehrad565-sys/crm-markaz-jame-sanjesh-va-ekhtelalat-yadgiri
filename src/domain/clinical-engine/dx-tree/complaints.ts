import type { EvidenceEvent } from '../types';
import type { DxActivationInput, DxActivationResult, DxAnamnesisFacts, DxComplaintCode, DxComplaintHit } from './types';
import { DX_COMPLAINT_CODES } from './types';
import { DX_COMPLAINT_FA } from './knowledge';
import { ANAM_V3_EVENT_KEY } from '../anamnesis-signals';

const ANAMNESIS_V2_EVENT_KEY = 'ce-anamnesis-v2' as const;

const STRUCTURED_BASIS_FA = 'از سیگنال ساختاریافتهٔ شرح‌حال';
const SOMATIC_NOTE_FA = 'نشانهٔ جسمی صبحگاهی یا خستگی مزمن بدون علت پزشکی ثبت شده است';
const SEIZURES_NOTE_FA = 'سابقهٔ تشنج یا نشانهٔ عصبی ثبت شده است — کد شکایت صادر نشد؛ هشدار wrn-03 پیش از استنتاج بررسی می‌شود.';
const SAFETY_NOTE_FA = 'نگرانی ایمنی یا رویداد بحرانی ثبت شده است — کد شکایت صادر نشد؛ هشدار wrn-05 پیش از استنتاج بررسی می‌شود.';
const APNEA_NOTE_FA = 'خروپف یا وقفهٔ تنفس محتمل ثبت شده است — پیش از تفسیر خواب‌محور، ارزیابی گوش‌حلق‌بینی انجام شود.';
const BULLY_NOTE_FA = 'گزارش قلدری ثبت شده است — بررسی شاخهٔ هیجانی با حساسیت بالا انجام شود؛ در صورت آسیب جسمی، هشدار wrn-07 ملاک است.';
const MULTI_NOTE_FA = 'غربالگری جامع چندحوزه‌ای — همهٔ گره‌های دارای دادهٔ غربال بررسی می‌شوند.';
const TRAUMA_RECENT_NOTE_FA = 'رویداد تروماتیک تازه با کلیدواژهٔ زمانی در شکایت ثبت شده است — تاریخ رویداد دادهٔ الزامی است؛ پس از یک ماه فرضیهٔ استرس پس از سانحه بررسی می‌شود.';
const ADJUSTMENT_ONSET_NOTE_FA = 'شکایت پس از رویداد مشخص و قابل شناسایی آغاز شده است — فاصلهٔ شروع نشانه‌ها تا عامل تنش‌زا باید ظرف سه ماه بررسی شود.';

const FA_CHAR_MAP: Readonly<Record<string, string>> = { 'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ؤ': 'و', 'ئ': 'ی', 'ة': 'ه' };
const FA_DIACRITIC_PATTERN = /[\u064B-\u065F\u0670\u0640]/g;

export const DX_COMPLAINT_NODE_ACTIVATION = {
  'in-read': ['dx-a5-read', 'dx-a6-lang', 'dx-a3-adhd', 'dx-a1-id'],
  'in-write': ['dx-a5-write', 'dx-a6-lang', 'dx-a10-dcd', 'dx-a3-adhd'],
  'in-math': ['dx-a5-math', 'dx-a1-id', 'dx-a3-adhd'],
  'in-academic': ['dx-a5-read', 'dx-a5-write', 'dx-a5-math', 'dx-c1-mdd', 'dx-c2-pdd'],
  'in-attn': ['dx-a3-adhd', 'dx-b5-gad', 'dx-c1-mdd', 'dx-c3-dmdd'],
  'in-lang': ['dx-a6-lang', 'dx-a7-ssd', 'dx-a4-asd', 'dx-a1-id'],
  'in-social': ['dx-a4-asd', 'dx-a9-spcd', 'dx-b4-social'],
  'in-dev': ['dx-a1-id', 'dx-a2-gdd', 'dx-a6-lang', 'dx-a10-dcd'],
  'in-motor': ['dx-a10-dcd'],
  'in-emotion': ['dx-b1-separation', 'dx-b4-social', 'dx-b5-gad', 'dx-b3-phobia', 'dx-b6-panic', 'dx-b7-agoraphobia', 'dx-c1-mdd', 'dx-c2-pdd', 'dx-e-ocd', 'dx-f-ptsd'],
  'in-behavior': ['dx-a3-adhd', 'dx-d1-odd', 'dx-d2-cd', 'dx-c3-dmdd', 'dx-c4-bipolar', 'dx-f-ptsd'],
  'in-sleep': ['dx-a3-adhd', 'dx-c1-mdd'],
  'in-regression': [],
  'in-multi': [],
  'in-tic': ['dx-a11-tic', 'dx-a12-smd', 'dx-a3-adhd']
} as const;

interface DxKeywordRuleSpec {
  code: DxComplaintCode;
  extraNodeIds: readonly string[];
  labelGroups: readonly (readonly string[])[];
}

const DX_COMPLAINT_KEYWORD_RULES = [
  { code: 'in-read', extraNodeIds: [], labelGroups: [ ['مشکل خواندن'], ['خواندن', 'مشکل'], ['خواندن', 'ضعف'], ['خواندن', 'کند'], ['خواندن', 'غلط'], ['خواندن', 'افت'], ['کندخوانی'], ['غلط‌خوانی'], ['کند می‌خواند'], ['غلط می‌خواند'], ['درک مطلب', 'ندارد'], ['درک مطلب', 'ضعف'] ] },
  { code: 'in-write', extraNodeIds: [], labelGroups: [ ['املا', 'مشکل'], ['املا', 'ضعف'], ['املا', 'غلط'], ['املا', 'افت'], ['املا', 'بد'], ['دست‌خط', 'بد'], ['دست‌خط', 'ضعف'], ['دست‌خط', 'ناخوانا'], ['نوشتن', 'مشکل'], ['نوشتن', 'ضعف'], ['نوشتن', 'کند'], ['نوشتن', 'افت'], ['جمله‌سازی', 'مشکل'], ['جمله‌سازی', 'ضعف'] ] },
  { code: 'in-math', extraNodeIds: [], labelGroups: [ ['ریاضی', 'مشکل'], ['ریاضی', 'ضعف'], ['ریاضی', 'افت'], ['ریاضی', 'کند'], ['حساب', 'مشکل'], ['حساب', 'ضعف'], ['حساب', 'افت'], ['محاسبه', 'مشکل'], ['محاسبه', 'ضعف'], ['حس عدد', 'ضعف'] ] },
  { code: 'in-academic', extraNodeIds: [], labelGroups: [ ['افت تحصیلی'], ['افت', 'درس'], ['درس‌ها', 'افت'], ['همه درس‌ها', 'افت'] ] },
  { code: 'in-attn', extraNodeIds: [], labelGroups: [ ['حواس‌پرتی'], ['حواسش پرت'], ['توجه', 'مشکل'], ['توجه', 'ضعف'], ['توجه', 'ندارد'], ['تمرکز', 'مشکل'], ['تمرکز', 'ضعف'], ['تمرکز', 'ندارد'], ['بی‌قراری'], ['بی‌قرار'], ['تکانشگری'] ] },
  { code: 'in-lang', extraNodeIds: [], labelGroups: [ ['تأخیر گفتار'], ['تاخیر گفتار'], ['گفتار', 'تأخیر'], ['گفتار', 'تاخیر'], ['گفتار', 'ضعف'], ['گفتار', 'دیر'], ['حرف زدن', 'دیر'], ['حرف زدن', 'تأخیر'], ['حرف زدن', 'تاخیر'], ['صحبت', 'دیر'], ['صحبت', 'کم'], ['فهم', 'ضعف'], ['فهم', 'مشکل'], ['بیان', 'ضعف'], ['بیان', 'مشکل'] ] },
  { code: 'in-social', extraNodeIds: [], labelGroups: [ ['تعامل اجتماعی', 'مشکل'], ['تعامل اجتماعی', 'ضعف'], ['تعامل اجتماعی', 'ندارد'], ['رفتار تکراری'], ['دوست ندارد'], ['هم‌بازی ندارد'], ['ارتباط چشمی', 'ندارد'], ['ارتباط چشمی', 'برقرار'] ] },
  { code: 'in-dev', extraNodeIds: [], labelGroups: [ ['تأخیر رشدی'], ['تاخیر رشدی'], ['رشد', 'تأخیر'], ['رشد', 'تاخیر'], ['رشد', 'عقب'], ['رشد', 'دیر'], ['همه‌چیز', 'دیر'] ] },
  { code: 'in-motor', extraNodeIds: [], labelGroups: [ ['ناهماهنگی'], ['هماهنگی', 'مشکل'], ['هماهنگی', 'ضعف'], ['هماهنگی', 'ندارد'] ] },
  { code: 'in-emotion', extraNodeIds: [], labelGroups: [ ['نگرانی', 'دارد'], ['نگرانی‌های'], ['نگران', 'همیشه'], ['اضطراب'], ['ترس'], ['ترسیدن'], ['اجتناب'], ['غمگین'], ['خلق پایین'] ] },
  { code: 'in-behavior', extraNodeIds: [], labelGroups: [ ['مخالفت'], ['مخالف'], ['پرخاشگری'], ['پرخاش'], ['نافرمانی'], ['قانون‌شکنی'], ['عصبانیت', 'شدید'] ] },
  { code: 'in-sleep', extraNodeIds: [], labelGroups: [ ['خواب', 'مشکل'], ['خواب', 'کم'], ['خواب', 'بد'], ['خواب‌آلودگی'], ['شب‌بیداری'], ['بیدار', 'شب'], ['به‌سختی می‌خوابد'] ] },
  { code: 'in-tic', extraNodeIds: [], labelGroups: [ ['تیک'], ['پلک زدن مکرر'], ['پلک می‌زند مکرر'], ['تکان سر و شانه'], ['تکان شانه'], ['صداسازی تکراری'], ['صدای تکراری'] ] },
  { code: 'in-lang', extraNodeIds: ['dx-a8-fluency'], labelGroups: [['لکنت'], ['تکرار صدا'], ['کشیدن صدا']] },
  { code: 'in-emotion', extraNodeIds: ['dx-b2-mutism'], labelGroups: [['حرف نمی‌زند', 'در خانه'], ['صحبت نمی‌کند', 'در خانه']] },
  { code: 'in-social', extraNodeIds: ['dx-a12-smd'], labelGroups: [['بال زدن'], ['بال می‌زند'], ['تکان دادن دست'], ['چرخیدن به خود'], ['خیرگی']] },
  { code: 'in-behavior', extraNodeIds: ['dx-d2-cd'], labelGroups: [['دزدی'], ['دروغ پایدار'], ['دروغ مداوم'], ['دروغ می‌گوید', 'مدام'], ['آزار حیوان'], ['آزار دادن حیوان'], ['آتش زدن'], ['آتش‌افروزی']] },
  { code: 'in-behavior', extraNodeIds: ['dx-d3-ied'], labelGroups: [['طغیان', 'بی‌برنامه'], ['طغیان', 'تخریب']] },
  { code: 'in-emotion', extraNodeIds: [], labelGroups: [['تپش قلب', 'حمله'], ['تپش قلب', 'ناگهان'], ['تنگی نفس', 'حمله'], ['تنگی نفس', 'ناگهان']] },
  { code: 'in-emotion', extraNodeIds: [], labelGroups: [['اجتناب از جمعیت'], ['ترس از جمعیت'], ['مکان بسته'], ['مکان‌های بسته'], ['فضای بسته']] },
  { code: 'in-emotion', extraNodeIds: ['dx-e-bdd'], labelGroups: [['نقص ظاهر'], ['آینه بازی'], ['ظاهرش', 'مدام']] },
  { code: 'in-emotion', extraNodeIds: ['dx-e-trich'], labelGroups: [['کندن مو'], ['موهایش را می‌کند'], ['موهاش را می‌کند'], ['کندن مژه'], ['مژه‌هایش را می‌کند'], ['مژه می‌کند']] },
  { code: 'in-emotion', extraNodeIds: ['dx-e-skinpick'], labelGroups: [['کندن پوست'], ['پوستش را می‌کند'], ['پوست انگشت'], ['پوست لب'], ['زخم انگشت'], ['زخم لب']] },
  { code: 'in-emotion', extraNodeIds: [], labelGroups: [['فکر مزاحم'], ['فکرهای مزاحم'], ['وسواس'], ['شست‌وشو'], ['دست می‌شوید', 'مدام'], ['چک کردن'], ['چک می‌کند'], ['سؤال تکراری'], ['سوال تکراری'], ['نظم وسواسی']] },
  { code: 'in-sleep', extraNodeIds: [], labelGroups: [['خروپف'], ['وقفه تنفس'], ['تنفس دهانی'], ['با دهان باز می‌خوابد']] }
] as const;

const DX_TRAUMA_EVENT_TERMS: readonly string[] = ['تصادف', 'مرگ', 'فوت', 'خشونت خانگی', 'سوء استفاده', 'تنبیه شدید'];
const DX_RECENT_EVENT_TERMS: readonly string[] = ['اخیر', 'اخیراً', 'تازه', 'دیروز', 'همین هفته', 'همین ماه', 'هفتهٔ گذشته', 'هفتهٔ پیش', 'ماه گذشته'];
const DX_EVENT_ONSET_TERMS: readonly string[] = ['پس از', 'بعد از', 'از وقتی که'];
const DX_ADJUSTMENT_EVENT_TERMS: readonly string[] = ['منتقل', 'انتقال', 'طلاق', 'جدایی', 'فوت', 'مرگ', 'تغییر شهر', 'تغییر مدرسه', 'مهاجرت'];

interface DxEventTimeRuleSpec {
  code: DxComplaintCode;
  extraNodeIds: readonly string[];
  eventTerms: readonly string[];
  timeTerms: readonly string[];
}

const DX_EVENT_TIME_KEYWORD_RULES: readonly DxEventTimeRuleSpec[] = [
  { code: 'in-emotion', extraNodeIds: ['dx-f-asd-trauma'], eventTerms: DX_TRAUMA_EVENT_TERMS, timeTerms: DX_RECENT_EVENT_TERMS },
  { code: 'in-emotion', extraNodeIds: ['dx-f-adjustment'], eventTerms: DX_ADJUSTMENT_EVENT_TERMS, timeTerms: DX_EVENT_ONSET_TERMS }
];

const FA_LETTER_PATTERN = '[\\u0620-\\u064A\\u066E-\\u06D3]';

function termPatternOf(term: string): RegExp {
  const parts = normalizeFaText(term)
    .split(' ')
    .filter((part) => part.length > 0)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`${parts.join(' ?')}(?!${FA_LETTER_PATTERN})`, 'u');
}

const DX_SEIZURE_TEXT_GROUPS = [['تشنج'], ['منجمد'], ['از دست دادن هوشیاری'], ['غش کرد']] as const;
const DX_REGRESSION_TEXT_GROUPS = [['پسرفت'], ['از دست دادن مهارت'], ['مهارت‌هایش را از دست'], ['قبلاً حرف می‌زد'], ['قبلا حرف می‌زد'], ['قبلاً راه می‌رفت'], ['قبلا راه می‌رفت'], ['دیگر حرف نمی‌زند']] as const;
const DX_SUDDEN_ONSET_TEXT_GROUPS = [['شروع', 'ناگهان'], ['ناگهان', 'شده'], ['یک شبه'], ['بعد از ضربه'], ['ضربه به سر'], ['بعد از بیماری'], ['بعد از تصادف'], ['بعد از تب']] as const;
const DX_SAFETY_TEXT_GROUPS = [['خودکشی'], ['خودآسیبی'], ['خودزنی'], ['به خودش آسیب'], ['آسیب به دیگران'], ['خطر برای دیگران']] as const;
const DX_SLEEP_APNEA_TEXT_GROUPS = [['خروپف'], ['وقفه تنفس'], ['تنفس دهانی'], ['با دهان باز می‌خوابد']] as const;
const DX_BULLY_TEXT_GROUPS = [['قلدری'], ['اذیت می‌شود'], ['اذیت میشه'], ['اذیتش می‌کنند'], ['اذیت می‌کنند'], ['آزار جسمی'], ['آزار جنسی'], ['کتک می‌خورد'], ['کتک گرفتن'], ['تمسخر'], ['تحقیر']] as const;
const DX_SOMATIC_TEXT_GROUPS = [['درد صبحگاهی'], ['دل‌درد صبح'], ['دل درد صبح'], ['سردرد صبحگاهی'], ['خستگی مزمن']] as const;

export function emptyDxAnamnesisFacts(): DxAnamnesisFacts {
  return {
    complaintTextFa: '',
    seizures: false,
    sensoryIssue: false,
    medicalNoteFa: null,
    prevInterventionFa: null,
    onsetNoteFa: null,
    regressionSignal: false,
    suddenOnsetSignal: false,
    safetySignal: false,
    crisisSignal: false,
    sleepApneaSignal: false,
    bullySignal: false
  };
}

function normalizeFaText(raw: string): string {
  let mapped = '';
  for (const ch of raw) mapped += FA_CHAR_MAP[ch] ?? ch;
  return mapped.replace(FA_DIACRITIC_PATTERN, '').replace(/\u200C/g, ' ').replace(/\s+/g, ' ').trim();
}

function includesPhrase(normText: string, phrase: string): boolean {
  const p = normalizeFaText(phrase);
  if (!p || !normText) return false;
  if (normText.includes(p)) return true;
  return termPatternOf(phrase).test(normText);
}

function matchesGroups(normText: string, groups: readonly (readonly string[])[]): boolean {
  return groups.some((group) => group.every((phrase) => includesPhrase(normText, phrase)));
}

function firstMatchedPhrase(normText: string, groups: readonly (readonly string[])[]): string | null {
  for (const group of groups) {
    if (group.every((phrase) => includesPhrase(normText, phrase))) return group[0];
  }
  return null;
}

function firstMatchedTermPair(normText: string, eventTerms: readonly string[], timeTerms: readonly string[]): string | null {
  if (!normText) return null;
  for (const eventTerm of eventTerms) {
    if (!termPatternOf(eventTerm).test(normText)) continue;
    for (const timeTerm of timeTerms) {
      if (termPatternOf(timeTerm).test(normText)) return `${eventTerm} + ${timeTerm}`;
    }
  }
  return null;
}

function payloadValueOf(event: EvidenceEvent, fieldKey: string): string {
  const value = event.payload?.[fieldKey]?.value;
  return typeof value === 'string' ? value.trim() : '';
}

function textOrNull(value: string): string | null {
  return value.length > 0 ? value : null;
}

function applyComplaintTextSignals(facts: DxAnamnesisFacts, text: string): void {
  const norm = normalizeFaText(text);
  if (!norm) return;
  facts.seizures = facts.seizures || matchesGroups(norm, DX_SEIZURE_TEXT_GROUPS);
  facts.regressionSignal = matchesGroups(norm, DX_REGRESSION_TEXT_GROUPS);
  facts.suddenOnsetSignal = matchesGroups(norm, DX_SUDDEN_ONSET_TEXT_GROUPS);
  facts.safetySignal = matchesGroups(norm, DX_SAFETY_TEXT_GROUPS);
  facts.sleepApneaSignal = matchesGroups(norm, DX_SLEEP_APNEA_TEXT_GROUPS);
  facts.bullySignal = matchesGroups(norm, DX_BULLY_TEXT_GROUPS);
  if (facts.medicalNoteFa === null && matchesGroups(norm, DX_SOMATIC_TEXT_GROUPS)) {
    facts.medicalNoteFa = SOMATIC_NOTE_FA;
  }
}

export function dxAnamnesisFactsOf(event: EvidenceEvent | undefined): DxAnamnesisFacts {
  const facts = emptyDxAnamnesisFacts();
  if (!event || event.payload === null) return facts;
  if (event.toolKey !== ANAM_V3_EVENT_KEY && event.toolKey !== ANAMNESIS_V2_EVENT_KEY) return facts;
  const complaint = payloadValueOf(event, 'chief_complaint');
  facts.complaintTextFa = complaint;
  if (event.toolKey === ANAM_V3_EVENT_KEY) {
    facts.onsetNoteFa = textOrNull(payloadValueOf(event, 'onset_note'));
    facts.prevInterventionFa = textOrNull(payloadValueOf(event, 'prev_intervention'));
    const medical = payloadValueOf(event, 'medical');
    if (medical.length > 0) facts.medicalNoteFa = medical;
    const seizuresAnswer = payloadValueOf(event, 'seizures');
    facts.seizures = seizuresAnswer === 'دارد' || seizuresAnswer === 'مشکوک — بررسی نشده';
    const sensoryAnswer = payloadValueOf(event, 'sensory_issue');
    const sensoryConcernAnswer = payloadValueOf(event, 'sensory_concern');
    facts.sensoryIssue = sensoryAnswer === 'مشکوک — بررسی نشده' || sensoryAnswer === 'مشکل تأییدشده' || sensoryConcernAnswer === 'متوسط' || sensoryConcernAnswer === 'زیاد — نگران‌کننده';
    const crisisAnswer = payloadValueOf(event, 'crisis_event');
    facts.crisisSignal = crisisAnswer.length > 0 && crisisAnswer !== 'نه';
    if (facts.medicalNoteFa === null && payloadValueOf(event, 'morning_somatic') === 'بیشتر روزها — بدون علت پزشکی') {
      facts.medicalNoteFa = SOMATIC_NOTE_FA;
    }
  }
  applyComplaintTextSignals(facts, complaint);
  return facts;
}

export function activateComplaints(input: DxActivationInput): DxActivationResult {
  const facts = input.anam;
  const basisByCode = new Map<DxComplaintCode, string[]>();
  const addBasis = (code: DxComplaintCode, basis: string): void => {
    if (!basis) return;
    const list = basisByCode.get(code) ?? [];
    if (!list.includes(basis)) list.push(basis);
    basisByCode.set(code, list);
  };

  if (facts.regressionSignal) addBasis('in-regression', STRUCTURED_BASIS_FA);
  if (facts.suddenOnsetSignal) addBasis('in-academic', STRUCTURED_BASIS_FA);
  if (facts.sleepApneaSignal) addBasis('in-sleep', STRUCTURED_BASIS_FA);
  if (facts.bullySignal) addBasis('in-emotion', STRUCTURED_BASIS_FA);

  const extraNodeIds = new Set<string>();
  const norm = normalizeFaText(facts.complaintTextFa);
  for (const rule of DX_COMPLAINT_KEYWORD_RULES) {
    const phrase = firstMatchedPhrase(norm, rule.labelGroups);
    if (phrase === null) continue;
    addBasis(rule.code, `از کلیدواژهٔ شکایت: ${phrase}`);
    for (const id of rule.extraNodeIds) extraNodeIds.add(id);
  }

  const eventNotes: string[] = [];
  for (const rule of DX_EVENT_TIME_KEYWORD_RULES) {
    const pairFa = firstMatchedTermPair(norm, rule.eventTerms, rule.timeTerms);
    if (pairFa === null) continue;
    addBasis(rule.code, `از کلیدواژهٔ شکایت: ${pairFa}`);
    for (const id of rule.extraNodeIds) extraNodeIds.add(id);
    if (rule.extraNodeIds.includes('dx-f-asd-trauma')) eventNotes.push(TRAUMA_RECENT_NOTE_FA);
    if (rule.extraNodeIds.includes('dx-f-adjustment')) eventNotes.push(ADJUSTMENT_ONSET_NOTE_FA);
  }

  if (basisByCode.size >= 3) addBasis('in-multi', DX_COMPLAINT_FA['in-multi']);

  const complaints: DxComplaintHit[] = [];
  for (const code of DX_COMPLAINT_CODES) {
    const bases = basisByCode.get(code);
    if (!bases || bases.length === 0) continue;
    complaints.push({ code, basisFa: bases.join('؛ ') });
  }

  const nodeIds = new Set<string>();
  for (const hit of complaints) {
    for (const id of DX_COMPLAINT_NODE_ACTIVATION[hit.code]) nodeIds.add(id);
  }
  for (const id of extraNodeIds) nodeIds.add(id);

  const noteFa: string[] = [];
  if (facts.seizures) noteFa.push(SEIZURES_NOTE_FA);
  if (facts.safetySignal || facts.crisisSignal) noteFa.push(SAFETY_NOTE_FA);
  if (facts.sleepApneaSignal) noteFa.push(APNEA_NOTE_FA);
  if (facts.bullySignal) noteFa.push(BULLY_NOTE_FA);
  noteFa.push(...eventNotes);
  if (basisByCode.size >= 3) noteFa.push(MULTI_NOTE_FA);

  return { complaints, nodeIds: [...nodeIds].sort(), noteFa };
}
