import type {
  EvidenceEvent,
  EvidenceRule,
  InferenceOutput,
  RankedHypothesis,
  RuleSet,
  ConfidenceLevel,
  DsmCriterionStatus
} from './types';
import { BATTERY_VERSION } from './types';
import { RULES, rulesOf, CONFIDENCE_THRESHOLDS, ODD_MIN_FULL_CRITERIA, ASD_B_FULL_CRITERIA, FSIQ_BAND_BIF, ID_PATH_MAX_FSIQ, SCATTER_UNIFORM_MAX, fsiqBandOf } from './rules';
import { familyOfTarget } from './scenario-catalog';
import { DSM_RECORDS } from './dsm-criteria';
import { targetOf } from './targets';
import { batteryDef } from './instruments';
import { WECHSLER_W4_EVENT_KEY, wechslerEngineOutputOf } from './wechsler-link';
import { guardedWechslerFactsOf } from './wechsler-guard';
import type { WechslerFsiqBand } from './signals';
import { anamnesisSignalsOf, anamV3ValueOf } from './anamnesis-signals';
import { scaredSchoolAvoidanceOf, scaredViewOf } from './scared-view';
import { hearingReferralClosedBy } from './hearing-closure';
import { probeContextSignalsOf, PROBE_CONTEXT_TOOL_KEYS } from './probe-context';
import { confidenceBasisFaOf } from './confidence-basis';
import { prioritizeFa } from './output-shape';

export { anamnesisSignalsOf, anamV3ValueOf };
import { convergenceSourceOfEvent, convergenceItemOf, idAdaptLevelOfEvent, ID_ADAPT_EVENT_KEY, type ConvergenceSource, type ConvergenceItem, type AdaptLevel } from './convergence';
import { collectExclusions, exclusionsForTarget, exclusionPenaltyOf, needsExclusionRulingOf } from './exclusions';
import { criterionStatus, fullCriteriaCount, autismPattern, num, DCDQ_TOOL_KEY, type CriterionContext } from './criteria';
import { markConflicts, agreementOf, conflictExplanationFa, ODD_PATTERN_GROUP } from '@domain/evidence-core';
import type { TargetAgreement } from '@domain/evidence-core';
import { PROBES, probeDefOf, payloadText, ruleColor, consensusOf } from './consensus';
import { oddPatternTagOf, ODD_PATTERN_RULE_KEYS, ruleKeyOf, canonicalKeyOfRule, dependencyGroupOfRule, diagnosticAllowedOf, informantKeyOf, eventLikeOf, atomSeedOf, createAtomCollector } from './atom-wiring';

export { PROBES, ruleColor, consensusOf } from './consensus';

export const ANAMNESIS_V2_KEY = 'ce-anamnesis-v2';
export const ANAMNESIS_V3_KEY = 'ce-anamnesis-v3';
export const ANAMNESIS_V4_KEY = 'ce-anamnesis-v4';
export const SPEECH_CRITERIA_TOOL_KEY = 'ce-speech-criteria-v1';
export const HEARING_REFERRAL_FLAG = 'ارجاع برای ارزیابی شنوایی';
export const DCDQ_AGE_MISSING_FA = 'تاریخ تولد دانش‌آموز ثبت نشده است — ملاک A هماهنگی حرکتی (DCDQ) با مرزِ گروه سنی مقایسه نشد؛ تاریخ تولد را در پرونده ثبت کنید.';

interface SldProcessingSpec {
  related: ('vci' | 'pri' | 'wmi' | 'psi')[];
  contrast: ('vci' | 'pri' | 'wmi' | 'psi')[];
  faHead: string;
  mechanism: string;
}

const SLD_FA_OF: Record<string, string> = { vci: 'درک کلامی', pri: 'استدلال ادراکی', wmi: 'حافظه فعال', psi: 'سرعت پردازش' };

const SLD_PROCESSING: Record<string, SldProcessingSpec> = {
  dyslexia: {
    related: ['wmi', 'psi'],
    contrast: ['vci', 'pri'],
    faHead: 'خواندن',
    mechanism: 'فشار بر نگه‌داشت زبانی و خودکارسازی'
  },
  dysgraphia: {
    related: ['wmi', 'psi'],
    contrast: ['vci', 'pri'],
    faHead: 'نوشتن',
    mechanism: 'فشار بر نگه‌داشت در حین تولید نوشتاری و خودکارسازی دیداری-حرکتی'
  },
  dyscalculia: {
    related: ['wmi', 'pri', 'psi'],
    contrast: ['vci'],
    faHead: 'حساب',
    mechanism: 'فشار بر حافظه کاری عددی، استدلال دیداری-منطقی و خودکارسازی'
  }
};

const isWeakRelated = (facts: { vci: number | null; pri: number | null; wmi: number | null; psi: number | null; step5Weak: string[] }, key: 'vci' | 'pri' | 'wmi' | 'psi'): boolean =>
  (facts[key] !== null && facts[key] < 85) || facts.step5Weak.includes(key.toUpperCase());

const isIntactContrast = (facts: { vci: number | null; pri: number | null; wmi: number | null; psi: number | null; step5Weak: string[] }, key: 'vci' | 'pri' | 'wmi' | 'psi'): boolean =>
  facts[key] !== null && facts[key] >= 90 && !facts.step5Weak.includes(key.toUpperCase());

function completed(events: EvidenceEvent[]): EvidenceEvent[] {
  return events.filter((e) => e.status === 'completed');
}

function faNum(n: number): string {
  return String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function wechslerProfileFactsOf(event: EvidenceEvent | undefined): {
  fsiq: number | null;
  band: WechslerFsiqBand | null;
  indexScatter: number | null;
  vci: number | null;
  pri: number | null;
  wmi: number | null;
  psi: number | null;
  step5Weak: string[];
} {
  const profile = wechslerEngineOutputOf(event)?.profile ?? null;
  const idxNum = (x?: { scaled?: number | null } | null): number | null =>
    typeof x?.scaled === 'number' ? x.scaled : null;
  const fsiq = typeof profile?.fsiq === 'number' ? profile.fsiq : null;
  const bandRaw = typeof profile?.fsiqBand === 'string' ? profile.fsiqBand : null;
  const band = (bandRaw as WechslerFsiqBand | null) ?? (fsiq !== null ? fsiqBandOf(fsiq) : null);
  const scatter = typeof profile?.indexScatter === 'number' ? profile.indexScatter : null;
  const step5Weak = (profile?.step5?.weaknesses ?? []).filter((k): k is string => typeof k === 'string');
  return {
    fsiq,
    band,
    indexScatter: scatter,
    vci: idxNum(profile?.vci),
    pri: idxNum(profile?.pri),
    wmi: idxNum(profile?.wmi),
    psi: idxNum(profile?.psi),
    step5Weak
  };
}

function latestPerTool(events: EvidenceEvent[]): Map<string, EvidenceEvent> {
  const map = new Map<string, EvidenceEvent>();
  for (const e of events) {
    if (!map.has(e.toolKey)) map.set(e.toolKey, e);
  }
  return map;
}

function latestTwoPerTool(events: EvidenceEvent[]): Map<string, EvidenceEvent[]> {
  const map = new Map<string, EvidenceEvent[]>();
  for (const e of events) {
    const arr = map.get(e.toolKey);
    if (arr) {
      if (arr.length < 2) arr.push(e);
    } else {
      map.set(e.toolKey, [e]);
    }
  }
  return map;
}

const ANAMNESIS_TEXT_FIELDS = ['chief_complaint', 'weak_subjects', 'development', 'medical'];

export const ANAM_FLAG_FIELDS: Record<string, { fieldKey: string; min: number }[]> = {
  slow_learner: [{ fieldKey: 'decline_scope', min: 0.67 }],
  anxiety: [{ fieldKey: 'morning_somatic', min: 0.5 }],
  adhd: [{ fieldKey: 'attention_concern', min: 0.67 }, { fieldKey: 'hyper_concern', min: 0.67 }],
  dyslexia: [{ fieldKey: 'sld_read_concern', min: 0.67 }],
  dysgraphia: [{ fieldKey: 'sld_write_concern', min: 0.67 }],
  dyscalculia: [{ fieldKey: 'sld_calc_concern', min: 0.67 }],
  test_anxiety: [{ fieldKey: 'exam_anxiety', min: 0.67 }],
  family_stress: [{ fieldKey: 'crisis_event', min: 0.67 }]
};

export const ANAM_RULE_SIGNAL: Record<string, string> = {
  decline_scope: 'anam.decline_scope',
  morning_somatic: 'anam.morning_somatic',
  attention_concern: 'anam.attention',
  hyper_concern: 'anam.hyper',
  sld_read_concern: 'anam.sld_read',
  sld_write_concern: 'anam.sld_write',
  sld_calc_concern: 'anam.sld_calc',
  exam_anxiety: 'anam.exam_anxiety',
  crisis_event: 'anam.crisis_event'
};

const ANAM_V2_TEXT_TARGETS = new Set(['slow_learner', 'anxiety']);

function anamV2TextFlagFor(targetKey: string, event: EvidenceEvent | undefined): boolean {
  if (!event || event.toolKey !== ANAMNESIS_V2_KEY) return false;
  const text = payloadText(event, ANAMNESIS_TEXT_FIELDS);
  if (!text) return false;
  if (targetKey === 'slow_learner') {
    return text.includes('افت') && (text.includes('همه') || text.includes('بیشتر'));
  }
  if (targetKey === 'anxiety') {
    return text.includes('صبح') && ['دل‌درد', 'دل درد', 'تهوع', 'شکم', 'استفراغ', 'سردرد'].some((w) => text.includes(w));
  }
  return false;
}

function anamRowFired(targetKey: string, fieldKey: string, min: number, event: EvidenceEvent | undefined): boolean {
  if (event && event.toolKey === ANAMNESIS_V3_KEY) {
    const v = anamV3ValueOf(fieldKey, event.payload?.[fieldKey]?.value ?? '');
    return v !== null && v >= min;
  }
  return anamV2TextFlagFor(targetKey, event);
}

function anamnesisFlagFor(targetKey: string, event: EvidenceEvent | undefined): boolean {
  const specs = ANAM_FLAG_FIELDS[targetKey];
  if (!specs) return false;
  return specs.some((f) => anamRowFired(targetKey, f.fieldKey, f.min, event));
}

export interface InferOptions {
  now?: () => Date;
  studentAgeMonths?: number | null;
  studentId?: string | null;
}

function normalizeSdqParentKeys(done: EvidenceEvent[]): EvidenceEvent[] {
  const both = done.filter((e) => e.toolKey === 'sdq-parent' || e.toolKey === 'ce-sdq-p-v1');
  if (both.length === 0) return done;
  const newest = [...both].sort((a, b) =>
    String(b.occurredAt ?? '').localeCompare(String(a.occurredAt ?? ''))
  )[0];
  const winner: EvidenceEvent = newest.toolKey === 'sdq-parent' ? newest : { ...newest, toolKey: 'sdq-parent' };
  return done
    .filter((e) => e.toolKey !== 'sdq-parent' && e.toolKey !== 'ce-sdq-p-v1')
    .concat(winner);
}

export interface EngineFacts {
  done: EvidenceEvent[];
  latest: Map<string, EvidenceEvent>;
  perTool: Map<string, EvidenceEvent[]>;
  wEvent: EvidenceEvent | undefined;
  wFacts: ReturnType<typeof guardedWechslerFactsOf>;
  adapt: AdaptLevel;
  anamV3: EvidenceEvent | undefined;
  anamKey: string;
}

export function engineFactsOf(events: EvidenceEvent[]): EngineFacts {
  const done = normalizeSdqParentKeys(completed(events));
  const latest = latestPerTool(done);
  const perTool = latestTwoPerTool(done);
  const wEvent = latest.get(WECHSLER_W4_EVENT_KEY);
  const wFacts = guardedWechslerFactsOf(wEvent);
  const adapt = idAdaptLevelOfEvent(latest.get(ID_ADAPT_EVENT_KEY));
  const anamV3 = latest.get(ANAMNESIS_V3_KEY);
  const anamKey = latest.has(ANAMNESIS_V3_KEY) ? ANAMNESIS_V3_KEY : ANAMNESIS_V2_KEY;
  return { done, latest, perTool, wEvent, wFacts, adapt, anamV3, anamKey };
}

export function runInference(events: EvidenceEvent[], options: InferOptions = {}): InferenceOutput {
  const facts = engineFactsOf(events);
  const { latest, perTool, wEvent, wFacts, adapt, anamKey } = facts;
  const now = options.now ?? (() => new Date());
  const ctx: CriterionContext = { studentAgeMonths: options.studentAgeMonths ?? null };

  const seen = [...latest.keys()];
  const seenTitles = [...new Set([...latest.values()].map((e) => e.typeTitle))];
  const anamnesisSignals = anamnesisSignalsOf(latest.get(ANAMNESIS_V3_KEY));

  const collector = createAtomCollector(options.studentId ?? '');
  const addAtom = collector.addAtom;
  const addAtomFromRule = collector.addFromRule;
  const atoms = collector.atoms;
  const agreements: TargetAgreement[] = [];
  const oneSidedFa: string[] = [];

  const hypotheses: RankedHypothesis[] = [];
  const criteria: InferenceOutput['criteria'] = [];
  const discrepancies: string[] = [];
  const referralFlags: string[] = [];
  const nextActionsSet = new Set<string>();
  for (const note of wFacts.notesFa) discrepancies.push(note);

  const hearingClosure = hearingReferralClosedBy(latest);
  for (const e of facts.done) {
    if (e.toolKey !== SPEECH_CRITERIA_TOOL_KEY) continue;
    const hearing = num(e.payload?.['spR1']?.value);
    if (hearing !== null && hearing > 0 && !hearingClosure.closed) referralFlags.push(HEARING_REFERRAL_FLAG);
  }
  if (hearingClosure.closed && hearingClosure.noteFa) nextActionsSet.add(hearingClosure.noteFa);

  const exclusionHits = collectExclusions({ anamV3: latest.get(ANAMNESIS_V3_KEY), fsiq: wFacts.fsiq, adaptLow: adapt === 'low', sensoryChip: latest.get('ce-sensory-chip-v1') });
  const idPathActive = wFacts.fsiq !== null && wFacts.fsiq <= ID_PATH_MAX_FSIQ && adapt === 'low';
  if (idPathActive) {
    referralFlags.push('خط قرمز — مسیر ناتوانی هوشی: هوش‌بهر کل ۷۰ یا کمتر همراه انطباق روزمره «پایین» است؛ پرونده برای ارجاع تخصصی (روان‌پزشک/مدیر پرونده) علامت خورد — پلن چک‌لیست رفتاری پیشنهاد نمی‌شود.');
    nextActionsSet.add('مسیر ناتوانی هوشی (ID) فعال شده است — «ارجاع» به متخصص تخصصی پیش از هر پلن آموزشی؛ فرضیه دیرآموزی تقویت نمی‌شود.');
  }
  if (!idPathActive && wFacts.band === 'LOW_BORDER' && wFacts.indexScatter !== null && wFacts.indexScatter < SCATTER_UNIFORM_MAX) {
    nextActionsSet.add('نیم‌رخ هوشی در «مرز پایین» با شاخص‌های یکنواخت است — بدون برچسب تشخیصی، پایش دوره‌ای (شش‌ماهه) پیشنهاد می‌شود.');
  }
  if (!idPathActive && wFacts.fsiq !== null && wFacts.fsiq >= 71 && wFacts.fsiq <= 75 && adapt === 'low') {
    referralFlags.push('هوش‌بهر کل ۷۱–۷۵ همراه انطباق روزمره «پایین» است — با احتساب خطای استاندارد اندازه‌گیری وکسلر (SEM حدود ۳ نمره)، ناتوانی هوشی رد نمی‌شود؛ ارزیابی تخصصی انطباق و مشورت ارجاع لازم است.');
  }
  if (wFacts.fsiq !== null && wFacts.fsiq <= ID_PATH_MAX_FSIQ && adapt === 'unknown' && wEvent) {
    nextActionsSet.add('هوش‌بهر کل ۷۰ یا کمتر است ولی سنجه انطباق روزمره ثبت نشده — تفکیک مسیر ناتوانی هوشی از دیرآموزی به ثبت آن وابسته است (فرم جامع خانواده).');
  }
  const convergenceMap = new Map<string, { positive: ConvergenceSource[]; data: ConvergenceSource[] }>();

  for (const ruleSet of RULES) {
    const target = targetOf(ruleSet.targetKey);
    if (!target) continue;

    const toolKeys = new Set<string>([
      ...ruleSet.evidence.map((r) => r.toolKey),
      ...ruleSet.criteriaMap.map((m) => m.toolKey)
    ]);
    if (ruleSet.consensus) {
      toolKeys.add(ruleSet.consensus.parent);
      toolKeys.add(ruleSet.consensus.teacher);
    }
    if (toolKeys.has(ANAMNESIS_V3_KEY) && (latest.has(ANAMNESIS_V3_KEY) || ANAM_V2_TEXT_TARGETS.has(ruleSet.targetKey))) toolKeys.add(anamKey);
    const hasData = [...toolKeys].some((k) => {
      const e = latest.get(k);
      return Boolean(e && (e.analysis || e.payload));
    });
    if (!hasData && !PROBE_CONTEXT_TOOL_KEYS.some((k) => probeContextSignalsOf(latest.get(k)).some((s) => s.targetKey === ruleSet.targetKey))) continue;

    const evidenceFa: string[] = [];
    const seenFa = new Set<string>();
    const addFa = (fa: string) => {
      if (!seenFa.has(fa)) {
        seenFa.add(fa);
        evidenceFa.push(fa);
      }
    };
    const srcPositive: ConvergenceSource[] = [];
    const srcData: ConvergenceSource[] = [];
    const noteSource = (toolKey: string, fired: boolean, event: EvidenceEvent | undefined = latest.get(toolKey)) => {
      const s = convergenceSourceOfEvent(toolKey, event);
      if (!s) return;
      if (!srcData.includes(s)) srcData.push(s);
      if (fired && !srcPositive.includes(s)) srcPositive.push(s);
    };
    let score = 0;
    const patternCounted = new Map<string, number>();
    const countPatternWeight = (rule: EvidenceRule, event: EvidenceEvent, weight: number): number => {
      if (ruleSet.targetKey !== 'odd' || !ODD_PATTERN_RULE_KEYS.has(oddPatternTagOf(rule))) return weight;
      const key = informantKeyOf(event);
      const prev = patternCounted.get(key) ?? 0;
      const counted = Math.max(0, weight - prev);
      patternCounted.set(key, Math.max(prev, weight));
      return counted;
    };
    for (const rule of ruleSet.evidence) {
      if (rule.kind === 'anamnesis') continue;
      if (rule.kind === 'wechsler' && ruleSet.targetKey === 'slow_learner') continue;
      if (rule.kind === 'probe' || rule.kind === 'wechsler') {
        const event = latest.get(rule.toolKey);
        const color = ruleColor(rule, event);
        if (color === null || color !== rule.band) continue;
        score += rule.weight;
        addFa(rule.fa);
        addAtomFromRule(ruleSet, rule, event);
        continue;
      }
      for (const event of perTool.get(rule.toolKey) ?? []) {
        const color = ruleColor(rule, event);
        if (color === null || color !== rule.band) continue;
        score += countPatternWeight(rule, event, rule.weight);
        addFa(rule.fa);
        addAtomFromRule(ruleSet, rule, event);
      }
    }
    for (const rule of ruleSet.evidence) {
      if (rule.kind === 'anamnesis') continue;
      if (ruleSet.targetKey === 'slow_learner' && rule.kind === 'wechsler') continue;
      if (rule.kind === 'probe' || rule.kind === 'wechsler') {
        const color = ruleColor(rule, latest.get(rule.toolKey));
        if (color !== null) noteSource(rule.toolKey, color === rule.band);
        continue;
      }
      for (const event of perTool.get(rule.toolKey) ?? []) {
        const color = ruleColor(rule, event);
        if (color !== null) {
          noteSource(rule.toolKey, color === rule.band, event);
          break;
        }
      }
    }

    if (ruleSet.targetKey === 'slow_learner') {
      const cands: { weight: number; fa: string; rule?: EvidenceRule }[] = [];
      for (const rule of ruleSet.evidence) {
        if (rule.kind !== 'wechsler') continue;
        const color = ruleColor(rule, wEvent);
        if (color !== null) {
          noteSource(rule.toolKey, color === rule.band);
          if (color === rule.band) cands.push({ weight: rule.weight, fa: rule.fa, rule });
        }
      }
      if (wEvent?.payload || wEvent?.analysis) noteSource(WECHSLER_W4_EVENT_KEY, false);
      if (adapt === 'low' && latest.has(ID_ADAPT_EVENT_KEY)) noteSource(ID_ADAPT_EVENT_KEY, false);
      if (!idPathActive && wFacts.fsiq !== null && wFacts.fsiq >= FSIQ_BAND_BIF.min && wFacts.fsiq <= FSIQ_BAND_BIF.max && (adapt === 'normal' || adapt === 'unknown')) {
        cands.push({
          weight: 1,
          fa: `هوش‌بهر کل ${faNum(wFacts.fsiq)} در بازه مرزی/دیرآموزی (۷۰–۸۴) است و انطباق روزمره عادی یا ثبت‌نشده است — شاهد دیرآموزی (BIF).`
        });
      }
      if (!idPathActive) {
        const best = cands.reduce<{ weight: number; fa: string; rule?: EvidenceRule } | null>((a, b) => (a === null || b.weight > a.weight ? b : a), null);
        if (best) {
          score += best.weight;
          addFa(best.fa);
          noteSource(WECHSLER_W4_EVENT_KEY, true);
          addAtom(wEvent, atomSeedOf(ruleSet.targetKey, {
            ruleKey: best.rule ? ruleKeyOf(ruleSet.targetKey, best.rule) : `${ruleSet.targetKey}.${WECHSLER_W4_EVENT_KEY}.bif`,
            canonicalKey: null,
            dependencyGroupId: 'dg:id.path',
            band: best.rule ? best.rule.band : 'danger',
            weight: best.weight,
            summaryFa: best.fa,
            diagnosticAllowed: true
          }));
        }
      }
    }

    const sldSpec = SLD_PROCESSING[ruleSet.targetKey];
    if (sldSpec && !idPathActive && wFacts.fsiq !== null) {
      const weakRel = sldSpec.related.filter((k) => isWeakRelated(wFacts, k));
      if (weakRel.length) {
        const weakFa = weakRel.map((k) => SLD_FA_OF[k]).join(' و ');
        const intact = sldSpec.contrast.filter((k) => isIntactContrast(wFacts, k));
        const contrastFa = intact.map((k) => SLD_FA_OF[k]).join(' و ');
        const bifNote = wFacts.fsiq >= FSIQ_BAND_BIF.min && wFacts.fsiq <= FSIQ_BAND_BIF.max
          ? ' (هوش‌بهر کل در بازه مرزی است — تعبیر با احتیاط و در کنار شواهد دیرآموزی)'
          : '';
        addFa(intact.length
          ? `در نیم‌رخ وکسلر، ${weakFa} پایین‌تر از حد انتظار است و ${contrastFa} حفظ شده است — الگوی هم‌گرا با دشواری ${sldSpec.faHead} (رویکرد پردازش اطلاعات: ${sldSpec.mechanism})؛ شاهد پشتیبان ملاک‌های تحصیلی.${bifNote}`
          : `در نیم‌رخ وکسلر ${weakFa} پایین است — همسو با دشواری ${sldSpec.faHead} (${sldSpec.mechanism})؛ چون نیم‌رخ کلی ضعیف است، تعبیر اختصاصی محدودتر می‌ماند.${bifNote}`);
        score += 1;
        noteSource(WECHSLER_W4_EVENT_KEY, true);
      } else if (wEvent?.payload || wEvent?.analysis) {
        noteSource(WECHSLER_W4_EVENT_KEY, false);
      }
    }

    const anamRules = ruleSet.evidence.filter((r) => r.kind === 'anamnesis');
    const anamFieldSpecs = ANAM_FLAG_FIELDS[ruleSet.targetKey] ?? [];
    const anamEvent = latest.get(anamKey);
    const anamFired = anamnesisFlagFor(ruleSet.targetKey, anamEvent);
    for (let i = 0; i < anamRules.length; i++) {
      const rule = anamRules[i];
      const spec = anamFieldSpecs[i];
      if (!spec || !anamRowFired(ruleSet.targetKey, spec.fieldKey, spec.min, anamEvent)) continue;
      score += rule.weight;
      addFa(rule.fa);
      noteSource(anamKey, true, anamEvent);
      const sigKey = ANAM_RULE_SIGNAL[spec.fieldKey] ?? null;
      const sparse = sigKey ? anamnesisSignals.find((s) => s.key === sigKey && s.value > 0) : undefined;
      if (anamEvent && sparse) {
        addAtom(anamEvent, atomSeedOf(ruleSet.targetKey, {
          ruleKey: `${ruleSet.targetKey}.${anamKey}.${sparse.key}`,
          canonicalKey: null,
          dependencyGroupId: null,
          band: rule.band,
          weight: rule.weight,
          summaryFa: sparse.fa,
          diagnosticAllowed: false
        }));
      }
    }
    for (const probeKey of PROBE_CONTEXT_TOOL_KEYS) {
      const probeEvent = latest.get(probeKey);
      for (const sig of probeContextSignalsOf(probeEvent).filter((s) => s.targetKey === ruleSet.targetKey)) {
        score += sig.weight;
        addFa(sig.fa);
        addAtom(probeEvent as EvidenceEvent, atomSeedOf(ruleSet.targetKey, {
          ruleKey: `${ruleSet.targetKey}.${probeKey}.context.${sig.band}`,
          canonicalKey: null,
          dependencyGroupId: null,
          band: sig.band,
          weight: sig.weight,
          summaryFa: sig.fa,
          diagnosticAllowed: false
        }));
      }
    }
    if (anamRules.length > 0 && anamEvent?.payload) noteSource(anamKey, anamFired);

    const consensus = consensusOf(ruleSet, ruleSet.consensus?.parent === 'ce-scared-p-v1' && (perTool.get('ce-scared-p-v1') ?? []).length === 0 && (perTool.get('ce-scared-p-v2') ?? []).length > 0
      ? new Map([...perTool, ['ce-scared-p-v1', perTool.get('ce-scared-p-v2') as EvidenceEvent[]]])
      : perTool);
    score += consensus.bonus;
    if (consensus.bonus > 0) {
      evidenceFa.push('گزارش خانه و مدرسه هم‌رأی است — وزن شواهد بیشتر شد.');
    } else if (consensus.oneSided) {
      const oneSidedText = `برای «${target.title}» گزارش خانه و مدرسه هم‌رأی نیست — هیچ‌کدام را قطعی نگیرید؛ بررسی بیشتر لازم است.`;
      discrepancies.push(oneSidedText);
      oneSidedFa.push(oneSidedText);
      if (consensus.against) {
        addAtom(consensus.against.event, atomSeedOf(ruleSet.targetKey, {
          ruleKey: `${ruleSet.targetKey}.${consensus.against.toolKey}.no-sign`,
          canonicalKey: ruleSet.targetKey === 'odd' ? ODD_PATTERN_GROUP : null,
          dependencyGroupId: null,
          band: 'ok',
          weight: null,
          summaryFa: `${consensus.against.event.typeTitle} این منبع در همین محور نشانه‌ای بالاتر از حد انتظار گزارش نکرده است.`,
          diagnosticAllowed: true
        }));
      }
    }

    if (ruleSet.targetKey === 'odd') {
      const full = fullCriteriaCount('odd', perTool, ctx);
      if (full >= ODD_MIN_FULL_CRITERIA) {
        evidenceFa.push(`${faNum(full)} ملاک A نافرمانی با نمره کامل گزارش شده است (حداقل لازم: ${faNum(ODD_MIN_FULL_CRITERIA)}).`);
        score += 1;
      }
    }
    if (ruleSet.targetKey === 'autism') {
      const asd = autismPattern(perTool, ctx);
      if (asd.allA && asd.bMet >= ASD_B_FULL_CRITERIA) {
        evidenceFa.push(`هر سه ملاک A و ${faNum(asd.bMet)} ملاک B اتیسم برآورده شده است (حداقل B لازم: ${faNum(ASD_B_FULL_CRITERIA)}).`);
        score += 1;
      }
    }

    const dsm = DSM_RECORDS[ruleSet.targetKey];
    const targetHits = exclusionsForTarget(exclusionHits, ruleSet.targetKey);
    const exPenalty = exclusionPenaltyOf(targetHits);
    const needsRuling = needsExclusionRulingOf(targetHits);
    const critSummary = { met: 0, partial: 0, unknown: 0, notMet: 0 };
    if (dsm) {
      for (const criterion of dsm.criteria) {
        let status = criterionStatus(criterion.id, ruleSet, perTool, ctx);
        if (criterion.group === 'D' && targetHits.length) {
          const exFa = targetHits.map((x) => `${x.titleFa} — ${x.evidenceFa}`);
          if (needsRuling) status = { ...status, status: 'not_met', exclusionsFa: exFa };
          else if (status.status === 'unknown') status = { ...status, status: 'partial', exclusionsFa: exFa };
          else status = { ...status, exclusionsFa: exFa };
        }
        criteria.push({ ...status, targetKey: ruleSet.targetKey, textFa: criterion.textFa, group: criterion.group });
        critSummary[status.status === 'not_met' ? 'notMet' : status.status] += 1;
      }
    }

    const missingFa: string[] = [];
    if (ruleSet.targetKey === 'motor_coordination' && ctx.studentAgeMonths === null && (perTool.get(DCDQ_TOOL_KEY) ?? []).some((e) => e.analysis)) {
      missingFa.push(DCDQ_AGE_MISSING_FA);
    }
    for (const toolKey of ruleSet.nextInstrument) {
      const satisfied = latest.has(toolKey) || (toolKey === ANAMNESIS_V3_KEY && latest.has(ANAMNESIS_V2_KEY));
      if (!satisfied) {
        const probe = probeDefOf(toolKey);
        missingFa.push(probe ? `${probe.fa} هنوز گرفته نشده است.` : `${batteryDef(toolKey)?.title ?? `ابزار «${toolKey}»`} هنوز ارسال/ثبت نشده است.`);
      }
    }

    const confidence: ConfidenceLevel =
      score >= CONFIDENCE_THRESHOLDS.high ? 'زیاد' : score >= CONFIDENCE_THRESHOLDS.medium ? 'متوسط' : 'کم';
    const ruledConfidence: ConfidenceLevel = needsRuling && confidence === 'زیاد' ? 'متوسط' : confidence;

    const differentialsFa = ruledConfidence === 'کم' ? [] : ruleSet.differentials.map((d) => d.fa);

    if (score > 0) {
      hypotheses.push({
        targetKey: ruleSet.targetKey,
        targetTitle: target.title,
        confidence: ruledConfidence,
        score: Math.round(score * 10) / 10,
        evidenceFa,
        missingFa,
        differentialsFa,
        criteriaSummary: critSummary,
        exclusionsFa: targetHits.map((x) => `${x.titleFa} — ${x.evidenceFa}`),
        exclusionPenalty: exPenalty,
        needsExclusionRuling: needsRuling,
        atomIds: []
      });
    }

    if (needsRuling && score > 0) {
      nextActionsSet.add(`پیش از جمع‌بندی «${target.title}»: مالک استثنایی (${targetHits.filter((x) => x.strength === 'danger').map((x) => x.titleFa).join('، ')}) را رد یا تأیید کنید.`);
    }

    for (const m of missingFa) nextActionsSet.add(m);

    const consensusTools = [ruleSet.consensus?.parent, ruleSet.consensus?.teacher].filter(Boolean) as string[];
    for (const toolKey of new Set([...consensusTools, ...ruleSet.evidence.filter((r) => r.kind === 'instrument').map((r) => r.toolKey)])) {
      for (const e of perTool.get(toolKey) ?? []) {
        for (const flag of e.analysis?.flags ?? []) {
          if (flag.kind === 'info') continue;
          referralFlags.push(`${e.typeTitle}: ${flag.label}`);
        }
      }
    }

    convergenceMap.set(ruleSet.targetKey, { positive: srcPositive, data: srcData });
  }

  hypotheses.sort((a, b) =>
    (b.score - b.exclusionPenalty) - (a.score - a.exclusionPenalty) ||
    b.criteriaSummary.met - a.criteriaSummary.met
  );
  for (const h of hypotheses) {
    const fam = familyOfTarget(h.targetKey);
    if (fam) {
      h.familyFa = fam.fa;
      h.familyOrder = fam.order;
    }
  }
  for (const h of hypotheses) h.confidenceBasisFa = confidenceBasisFaOf(h.score, h.exclusionPenalty, h.evidenceFa.length, h.criteriaSummary.met);

  const ranked = hypotheses.slice(0, 3);

  if (scaredSchoolAvoidanceOf(scaredViewOf(latest))) {
    nextActionsSet.add('اجتناب از مدرسه در SCARED گزارش شده — با معلم و خانواده درباره موقعیت مدرسه صحبت کنید.');
  }

  if (ranked.length === 0) {
    nextActionsSet.add('هنوز داده کافی برای فرضیه نیست — SDQ (والد/معلم) و شرح حال ساخت‌یافته را کامل کنید.');
  }

  const convergence: ConvergenceItem[] = [];
  for (const h of ranked) {
    const s = convergenceMap.get(h.targetKey);
    if (!s) continue;
    const item = convergenceItemOf(h.targetKey, h.targetTitle, s.positive, s.data);
    if (item) convergence.push(item);
  }

  const conflictAtoms = markConflicts(atoms);
  for (const h of ranked) h.atomIds = collector.idsOf(h.targetKey);
  const AGREEMENT_LEVEL_FA: Record<TargetAgreement['level'], 'کم' | 'متوسط' | 'زیاد'> = { low: 'کم', medium: 'متوسط', high: 'زیاد' };
  for (const h of ranked) {
    const agreement = agreementOf(h.targetKey, h.targetTitle, conflictAtoms);
    if (!agreement) continue;
    agreements.push(agreement);
    const item = convergence.find((c) => c.targetKey === h.targetKey);
    if (item) {
      item.level = AGREEMENT_LEVEL_FA[agreement.level];
      item.reasonFa = agreement.reasonFa;
    }
  }
  const conflictFa = conflictExplanationFa(conflictAtoms) ?? oneSidedFa[0] ?? null;

  const output = {
    batteryVersion: BATTERY_VERSION,
    generatedAt: now().toISOString(),
    criteria,
    ranked,
    discrepancies: [...new Set(discrepancies)],
    nextActions: prioritizeFa([...nextActionsSet], 8),
    dataCoverage: { seen, seenTitles },
    referralFlags: prioritizeFa([...new Set(referralFlags)], 10),
    anamnesisSignals,
    exclusions: exclusionHits
  };
  return { ...output, convergence, atoms: conflictAtoms, runId: null, agreements, conflictFa };
}
