import { ANAMNESIS_V2_KEY, ANAMNESIS_V3_KEY, DCDQ_AGE_MISSING_FA, engineFactsOf, runInference } from '../infer';
import { ID_PATH_MAX_FSIQ, rulesOf } from '../rules';
import { hearingReferralClosedBy } from '../hearing-closure';
import type { EvidenceEvent, InferenceOutput, RankedHypothesis } from '../types';
import type {
  DxActivationResult,
  DxCriterionRecord,
  DxCriterionValue,
  DxHypothesisView,
  DxReferralView,
  DxScreenNode,
  DxScreenView,
  DxEngineCriterionEntry,
  DxTreeOptions,
  DxTreeOutput,
  DxWarning
} from './types';
import { DX_KNOWLEDGE_VERSION, DX_REFERRAL_RULE_ID } from './types';
import { DX_CRITERION_VALUE_FA, DX_FSIQ70_NOTE_FA, DX_KNOWLEDGE_NOTE_FA, DX_STATUS_FA } from './knowledge';
import { activateComplaints, dxAnamnesisFactsOf } from './complaints';
import { evaluateWarnings } from './warnings';
import { symptomTally } from './criterion-tally';
import { evaluateScreenCheck } from './screen-crossing';
import { toDxCriterionValue } from './criterion-values';
import { statusOfCriteria } from './states';
import { DX_L1_NODES } from './criteria-records';
import { DX_SCREEN_NODES } from './screen-nodes';
import { anamnesisV4ValueOf, faNum } from './anamnesis-v4-eval';

const HALT_NOTE_FA = 'مسیر استنتاج به‌سبب کد هشدار متوقف شده است — پس از رسیدگی به هشدار، نما را دوباره اجرا کنید.';

const DX_B8_OTHER_BLOCKER_IDS: readonly string[] = ['dx-b1-separation', 'dx-b2-mutism', 'dx-b3-phobia', 'dx-b4-social', 'dx-b5-gad', 'dx-b6-panic', 'dx-b7-agoraphobia'];
const DX_E_OTHER_BLOCKER_IDS: readonly string[] = ['dx-e-ocd', 'dx-e-bdd', 'dx-e-trich', 'dx-e-skinpick'];
const DX_SPECIFIC_ENTRY_NODE_IDS: readonly string[] = ['dx-f-asd-trauma', 'dx-f-adjustment'];
const DX_A2_GDD_AGE_GATE_MONTHS = 60;
const DX_A2_GDD_AGE_GATE_FA = 'سن ثبت‌شده {months} ماه (پنج سال یا بیشتر) — تبدیل خودکار به ناتوانی هوشی (A1) ممنوع است و بازارزیابی لازم است';
const DX_ENTRY_MET_FA: Readonly<Record<string, string>> = {
  'dx-b8-other': 'در این اجرا هیچ‌یک از گره‌های B1 تا B7 عبور نکرد',
  'dx-e-other': 'در این اجرا هیچ‌یک از گره‌های شاخهٔ E (وسواس فکری-عملی، بدشکلی بدن، کندن مو، کندن پوست) عبور نکرد',
  'dx-f-asd-trauma': 'ورود با رویداد تروماتیک تازه و کلیدواژهٔ زمانی — تاریخ رویداد دادهٔ الزامی است و پس از یک ماه فرضیهٔ استرس پس از سانحه بررسی می‌شود',
  'dx-f-adjustment': 'ورود با شکایت آغازشده پس از رویداد مشخص — فاصلهٔ شروع نشانه‌ها تا عامل تنش‌زا باید ظرف سه ماه باشد'
};

function blockerIdsOf(nodeId: string): readonly string[] {
  if (nodeId === 'dx-b8-other') return DX_B8_OTHER_BLOCKER_IDS;
  if (nodeId === 'dx-e-other') return DX_E_OTHER_BLOCKER_IDS;
  return [];
}

function entryOpenOf(node: DxScreenNode, activatedNodeIds: readonly string[], crossedIds: ReadonlySet<string>): boolean {
  if (DX_SPECIFIC_ENTRY_NODE_IDS.includes(node.id) && !activatedNodeIds.includes(node.id)) return false;
  return !blockerIdsOf(node.id).some((id) => crossedIds.has(id));
}

function entryViewOf(node: DxScreenNode, view: DxScreenView, studentAgeMonths: number | null): DxScreenView {
  const entryFa = DX_ENTRY_MET_FA[node.id];
  if (entryFa !== undefined) return { ...view, basisFa: `${view.basisFa} — ${entryFa}` };
  if (node.id === 'dx-a2-gdd' && studentAgeMonths !== null && studentAgeMonths >= DX_A2_GDD_AGE_GATE_MONTHS) {
    return { ...view, raiseFa: `${view.raiseFa} — ${DX_A2_GDD_AGE_GATE_FA.replace('{months}', faNum(studentAgeMonths))}` };
  }
  return view;
}

function engineCriterionMapOf(inf: InferenceOutput): Map<string, DxEngineCriterionEntry> {
  const map = new Map<string, DxEngineCriterionEntry>();
  for (const c of inf.criteria) {
    map.set(`${c.targetKey}:${c.criterionId}`, {
      value: toDxCriterionValue(c.status),
      sourcesFa: [...c.sources]
    });
  }
  return map;
}

function aggregateValues(values: DxCriterionValue[], aggregation: 'all' | 'any'): DxCriterionValue {
  if (values.length === 0) return 'not_assessed';
  if (values.every((v) => v === 'not_assessed')) return 'not_assessed';
  if (aggregation === 'any') {
    if (values.some((v) => v === 'present')) return 'present';
    if (values.some((v) => v === 'uncertain')) return 'uncertain';
    return 'absent';
  }
  if (values.every((v) => v === 'present')) return 'present';
  if (values.some((v) => v === 'absent')) return 'absent';
  return 'uncertain';
}

export interface CriterionEval {
  value: DxCriterionValue;
  sourcesFa: string[];
  basisFa: string;
}

function criteriaStatusValueOf(
  node: { targetKey: string },
  rec: DxCriterionRecord,
  engineMap: Map<string, DxEngineCriterionEntry>
): CriterionEval {
  const entries = rec.engineCriterionIds
    .map((id) => ({ id, entry: engineMap.get(`${node.targetKey}:${id}`) ?? null }))
    .filter((x) => x.entry !== null) as { id: string; entry: DxEngineCriterionEntry }[];
  if (entries.length === 0) {
    return {
      value: 'not_assessed',
      sourcesFa: [],
      basisFa: rec.gapFa ?? 'شواهد ابزار این ملاک در پرونده ثبت نشده است'
    };
  }
  const values = entries.map((x) => x.entry.value);
  const detailFa = entries.map((x) => `${x.id}: ${DX_CRITERION_VALUE_FA[x.entry.value]}`).join('، ');
  const sourcesFa = [...new Set(entries.flatMap((x) => x.entry.sourcesFa))];
  return {
    value: aggregateValues(values, rec.aggregation),
    sourcesFa,
    basisFa: `نگاشت موتور — ${detailFa}`
  };
}

function symptomCountValueOf(
  node: { targetKey: string },
  rec: DxCriterionRecord,
  events: EvidenceEvent[]
): CriterionEval {
  const ruleSet = rulesOf(node.targetKey);
  if (!ruleSet || rec.engineCriterionIds.length === 0 || rec.minSymptoms === null) {
    return {
      value: 'not_assessed',
      sourcesFa: [],
      basisFa: rec.gapFa ?? 'نگاشت آیتم‌های این ملاک در قواعد موتور ثبت نشده است'
    };
  }
  const clusterEvals: CriterionEval[] = [];
  for (const engineId of rec.engineCriterionIds) {
    const entries = ruleSet.criteriaMap.filter((m) => m.criterionId === engineId);
    if (entries.length === 0) continue;
    const refsByTool = new Map<string, string[]>();
    let passScore = rec.passScore ?? 2;
    for (const entry of entries) {
      passScore = entry.passScore;
      const refs = refsByTool.get(entry.toolKey) ?? [];
      for (const ref of entry.itemRefs) if (!refs.includes(ref)) refs.push(ref);
      refsByTool.set(entry.toolKey, refs);
    }
    const clusterRefCount = [...refsByTool.values()].reduce((sum, refs) => sum + refs.length, 0);
    const tallies = [...refsByTool.entries()].map(([toolKey, refs]) =>
      symptomTally({ events, toolKey, itemRefs: refs, passScore })
    );
    const answered = tallies.some((t) => t.sourcesFa.length > 0);
    if (!answered) {
      clusterEvals.push({
        value: 'not_assessed',
        sourcesFa: [],
        basisFa: `${engineId}: هیچ پاسخ ثبت‌شده‌ای نیست`
      });
      continue;
    }
    const endorsed = [...new Set(tallies.flatMap((t) => t.endorsedItems))];
    const informants = tallies.reduce((sum, t) => sum + t.distinctInformants, 0);
    const anonymous = tallies.reduce((sum, t) => sum + t.anonymousAnswered, 0);
    const sourcesFa = [...new Set(tallies.flatMap((t) => t.sourcesFa))];
    const min = rec.minSymptoms;
    if (endorsed.length >= min && (informants >= 2 || (informants === 0 && anonymous >= 2))) {
      const basis = informants >= 2
        ? `${engineId}: ${faNum(endorsed.length)} نشانه از ${faNum(clusterRefCount)} آیتم با ${faNum(informants)} پرکنندهٔ متمایز`
        : `${engineId}: ${faNum(endorsed.length)} نشانه از ${faNum(clusterRefCount)} آیتم با دو رویداد بی‌هویت — مطابق قاعدهٔ دو-منبع قدیمی`;
      clusterEvals.push({ value: 'present', sourcesFa, basisFa: basis });
    } else if (endorsed.length >= min) {
      const mixed = informants >= 1 && anonymous >= 1;
      clusterEvals.push({
        value: 'uncertain',
        sourcesFa,
        basisFa: mixed
          ? `${engineId}: ترکیب رویداد هویت‌دار و بی‌هویت — شمارش دو-منبع مستقل ناقص است`
          : `${engineId}: شمار نشانهٔ کافی است اما معیار دو-منبع مستقل کامل نشده (${faNum(informants)} پرکنندهٔ متمایز)`
      });
    } else {
      clusterEvals.push({
        value: 'absent',
        sourcesFa,
        basisFa: `${engineId}: ${faNum(endorsed.length)} نشانه از آستانهٔ ${faNum(min)} کمتر است`
      });
    }
  }
  if (clusterEvals.length === 0) {
    return { value: 'not_assessed', sourcesFa: [], basisFa: rec.gapFa ?? 'نگاشت آیتم‌های این ملاک یافت نشد' };
  }
  const value = aggregateValues(
    clusterEvals.map((c) => c.value),
    rec.aggregation
  );
  const sourcesFa = [...new Set(clusterEvals.flatMap((c) => c.sourcesFa))];
  const basisFa = `شمارش نشانه — ${clusterEvals.map((c) => c.basisFa).join('؛ ')}`;
  return { value, sourcesFa, basisFa };
}

function exclusionValueOf(
  rec: DxCriterionRecord,
  exclusionActive: boolean,
  exclusionComplete: boolean
): CriterionEval {
  if (!exclusionComplete) {
    return {
      value: 'uncertain',
      sourcesFa: [],
      basisFa: 'استثناها هنوز کامل رأی‌گیری نشده‌اند — نتیجه‌گیری تبیین بهتر با ثبت نظر متخصص بسته می‌شود'
    };
  }
  if (exclusionActive) {
    return {
      value: 'absent',
      sourcesFa: [],
      basisFa: 'استثنای تعیین‌کننده فعال است — احتمال تبیین بهتر مطرح است'
    };
  }
  return {
    value: 'present',
    sourcesFa: [],
    basisFa: 'استثناهای گره بررسی شده‌اند و هیچ تبیین بهتر تعیین‌کننده‌ای فعال نیست'
  };
}

function criterionEvalOf(
  node: { targetKey: string },
  rec: DxCriterionRecord,
  engineMap: Map<string, DxEngineCriterionEntry>,
  events: EvidenceEvent[],
  exclusionActive: boolean,
  exclusionComplete: boolean
): CriterionEval {
  if (rec.tallyMode === 'criteria_status') return criteriaStatusValueOf(node, rec, engineMap);
  if (rec.tallyMode === 'symptom_count') return symptomCountValueOf(node, rec, events);
  if (rec.tallyMode === 'exclusion') return exclusionValueOf(rec, exclusionActive, exclusionComplete);
  if (rec.tallyMode === 'anamnesis_v4') return anamnesisV4ValueOf(rec, events);
  return {
    value: 'not_assessed',
    sourcesFa: [],
    basisFa: rec.gapFa ?? 'ابزار این ملاک در مرکز موجود نیست'
  };
}

function rankedOf(inf: InferenceOutput, targetKey: string): RankedHypothesis | undefined {
  return inf.ranked.find((h) => h.targetKey === targetKey);
}

function hypothesisViewOf(
  node: (typeof DX_L1_NODES)[number],
  inf: InferenceOutput,
  engineMap: Map<string, DxEngineCriterionEntry>,
  events: EvidenceEvent[],
  exclusionActive: boolean
): DxHypothesisView {
  const ranked = rankedOf(inf, node.targetKey);
  const exclusionComplete = ranked ? !ranked.needsExclusionRuling : false;
  const criteria = node.criteria.map((rec) => {
    const evalResult = criterionEvalOf(node, rec, engineMap, events, exclusionActive, exclusionComplete);
    return {
      id: rec.id,
      group: rec.group,
      textFa: rec.textFa,
      required: rec.required,
      value: evalResult.value,
      sourcesFa: evalResult.sourcesFa,
      basisFa: evalResult.basisFa
    };
  });
  const values: Record<string, DxCriterionValue> = {};
  for (const c of criteria) values[c.id] = c.value;
  const requiredIds = node.criteria.filter((r) => r.required).map((r) => r.id);
  const statusResult = statusOfCriteria({
    values,
    requiredIds,
    decidingExclusionActive: exclusionActive,
    exclusionRulingComplete: exclusionComplete,
    tier: node.tier
  });
  const insufficientFa = criteria
    .filter((c) => c.value === 'uncertain' || c.value === 'not_assessed')
    .slice(0, 6)
    .map((c) => `${c.id}: ${c.basisFa}`);
  return {
    nodeId: node.id,
    titleFa: node.titleFa,
    targetKey: node.targetKey,
    tier: 1,
    status: statusResult.status,
    activeRule: statusResult.rule,
    criteria,
    supportsFa: ranked ? ranked.evidenceFa.slice(0, 4) : [],
    againstFa: ranked ? ranked.differentialsFa.slice(0, 3) : [],
    insufficientFa,
    noteFa: `${node.noteFa} — وضعیت: ${DX_STATUS_FA[statusResult.status]}.`
  };
}

function subscaleScoreOf(node: DxScreenNode, latest: Map<string, EvidenceEvent>): number | null {
  if (node.subscaleId === null) return null;
  let best: number | null = null;
  for (const toolKey of node.sourceToolKeys) {
    const event = latest.get(toolKey);
    const scores = event?.analysis?.subscaleScores ?? [];
    for (const s of scores) {
      if (s.id !== node.subscaleId) continue;
      if (best === null || s.score > best) best = s.score;
    }
  }
  return best;
}

function screenViewOf(
  node: DxScreenNode,
  complaintCodes: string[],
  complaintBasis: Map<string, string>,
  latest: Map<string, EvidenceEvent>,
  fsiq: number | null,
  adapt: 'low' | 'border' | 'normal' | 'unknown',
  engineMap: ReadonlyMap<string, DxEngineCriterionEntry>,
  events: EvidenceEvent[]
): { view: DxScreenView | null; referral: DxReferralView | null; crossed: boolean } {
  const complaintActivated = node.complaints.some((code) => complaintCodes.includes(code));
  let crossed = false;
  let crossedBasisFa: string | null = null;
  if (node.id === 'dx-a1-id' && node.subscaleId === null && node.cutoff !== null) {
    if (fsiq !== null && fsiq < node.cutoff && adapt === 'low') {
      crossed = true;
      crossedBasisFa = `هوش‌بهر کل ${faNum(fsiq)} کمتر از ${faNum(node.cutoff)} با انطباق روزمرهٔ پایین است`;
    }
  } else {
    const score = subscaleScoreOf(node, latest);
    if (node.subscaleId !== null && node.cutoff !== null && score !== null && score >= node.cutoff) {
      crossed = true;
      crossedBasisFa = `زیرمقیاس ${node.subscaleId} برابر ${faNum(score)} با برش ${faNum(node.cutoff)} است`;
    }
    if (!crossed && node.checkSpec !== null) {
      const check = evaluateScreenCheck(node.checkSpec, engineMap, events, latest);
      if (check.crossed) {
        crossed = true;
        crossedBasisFa = check.basisFa;
      }
    }
  }
  if (!complaintActivated && !crossed) return { view: null, referral: null, crossed: false };
  const basisParts: string[] = [];
  if (complaintActivated) {
    const bases = node.complaints
      .filter((code) => complaintCodes.includes(code))
      .map((code) => complaintBasis.get(code) ?? code);
    if (bases.length > 0) basisParts.push(`فعال‌سازی از شکایت — ${bases.join('؛ ')}`);
  }
  if (crossedBasisFa !== null) basisParts.push(crossedBasisFa);
  if (basisParts.length === 0) basisParts.push('گره از مسیر غربال مطرح شد');
  const statusResult = statusOfCriteria({
    values: {},
    requiredIds: [],
    decidingExclusionActive: false,
    exclusionRulingComplete: false,
    tier: 2
  });
  const status = node.alwaysRefer && crossed
    ? 'referred_out'
    : crossed
      ? 'under_evaluation'
      : statusResult.status;
  const view: DxScreenView = {
    nodeId: node.id,
    titleFa: node.titleFa,
    status,
    raiseFa: node.raiseFa,
    referFa: node.referFa,
    referToFa: node.referToFa,
    basisFa: basisParts.join(' — ')
  };
  const referral =
    status === 'referred_out'
      ? { nodeId: node.id, reasonFa: node.referFa, targetFa: node.referToFa, ruleId: DX_REFERRAL_RULE_ID }
      : null;
  return { view, referral, crossed };
}

function haltedViewOf(activatedNodeIds: string[]): { hypotheses: DxHypothesisView[]; screens: DxScreenView[] } {
  const hypotheses: DxHypothesisView[] = [];
  for (const node of DX_L1_NODES) {
    if (!activatedNodeIds.includes(node.id)) continue;
    hypotheses.push({
      nodeId: node.id,
      titleFa: node.titleFa,
      targetKey: node.targetKey,
      tier: 1,
      status: 'not_considered',
      activeRule: null,
      criteria: [],
      supportsFa: [],
      againstFa: [],
      insufficientFa: [],
      noteFa: `${node.noteFa} — ${HALT_NOTE_FA}`
    });
  }
  const screens: DxScreenView[] = [];
  for (const node of DX_SCREEN_NODES) {
    if (!activatedNodeIds.includes(node.id)) continue;
    screens.push({
      nodeId: node.id,
      titleFa: node.titleFa,
      status: 'not_considered',
      raiseFa: node.raiseFa,
      referFa: node.referFa,
      referToFa: node.referToFa,
      basisFa: HALT_NOTE_FA
    });
  }
  return { hypotheses, screens };
}

interface TreeContext {
  now: () => Date;
  facts: ReturnType<typeof engineFactsOf>;
  activation: DxActivationResult;
  complaintCodes: string[];
  complaintBasis: Map<string, string>;
  warnings: DxWarning[];
  halted: boolean;
  referrals: DxReferralView[];
  noteFa: string[];
  coverageFa: string[];
  fsiq: number | null;
  adapt: 'low' | 'border' | 'normal' | 'unknown';
  fsiq70Edge: boolean;
}

function contextOf(events: EvidenceEvent[], options: DxTreeOptions): TreeContext {
  const now = options.now ?? (() => new Date());
  const facts = engineFactsOf(events);
  const anam = dxAnamnesisFactsOf(facts.latest.get(ANAMNESIS_V3_KEY) ?? facts.latest.get(ANAMNESIS_V2_KEY));
  const activation = activateComplaints({ anam });
  const complaintCodes = activation.complaints.map((c) => c.code);
  const complaintBasis = new Map<string, string>(activation.complaints.map((c) => [c.code, c.basisFa]));
  const hearing = hearingReferralClosedBy(facts.latest);
  const warnings = evaluateWarnings({
    anam,
    complaints: complaintCodes,
    hearingVisionScreened: hearing.closed,
    hearingClosed: hearing.closed,
    visionClosed: hearing.closed,
    safetyFlagged: false
  });
  const fsiq = facts.wFacts.fsiq;
  const adapt = facts.adapt;
  const fsiq70Edge = fsiq !== null && fsiq === ID_PATH_MAX_FSIQ && adapt === 'low';
  const noteFa: string[] = [...activation.noteFa];
  const coverageFa: string[] = [DX_KNOWLEDGE_NOTE_FA];
  if (fsiq70Edge) noteFa.push(DX_FSIQ70_NOTE_FA);
  if (fsiq !== null && fsiq >= 71 && fsiq <= 75 && adapt === 'low') {
    coverageFa.push('هوش‌بهر کل ۷۱ تا ۷۵ با انطباق پایین — «نیازمند ارزیابی تکمیلی» ثبت می‌شود، نه تشخیص.');
  }
  for (const note of facts.wFacts.notesFa) coverageFa.push(note);
  return {
    now,
    facts,
    activation,
    complaintCodes,
    complaintBasis,
    warnings,
    halted: warnings.some((w) => w.stop === 'halt'),
    referrals: warnings.map((w) => ({
      nodeId: null,
      reasonFa: `${w.code} — ${w.triggerFa}`,
      targetFa: w.referToFa,
      ruleId: DX_REFERRAL_RULE_ID
    })),
    noteFa,
    coverageFa,
    fsiq,
    adapt,
    fsiq70Edge
  };
}

function assembleOutputOf(ctx: TreeContext, hypotheses: DxHypothesisView[], screens: DxScreenView[]): DxTreeOutput {
  return {
    knowledgeVersion: DX_KNOWLEDGE_VERSION,
    generatedAt: ctx.now().toISOString(),
    warnings: ctx.warnings,
    complaints: ctx.activation.complaints,
    hypotheses,
    screens,
    referrals: ctx.referrals,
    coverageFa: ctx.coverageFa,
    noteFa: ctx.noteFa
  };
}

function haltedOutputOf(ctx: TreeContext): DxTreeOutput {
  const stopped = haltedViewOf(ctx.activation.nodeIds);
  ctx.coverageFa.push(`شمار رویدادهای پردازش‌شده: ${faNum(ctx.facts.done.length)} — استنتاج تشخیصی اجرا نشد.`);
  return assembleOutputOf(ctx, stopped.hypotheses, stopped.screens);
}

function coverageOf(ctx: TreeContext, hypotheses: DxHypothesisView[]): void {
  const suspendFa = ctx.warnings.find((w) => w.stop === 'suspend');
  const conditionalFa = ctx.warnings.find((w) => w.stop === 'conditional');
  if (suspendFa) ctx.coverageFa.push(`${suspendFa.code} — ${suspendFa.triggerFa}`);
  if (conditionalFa) ctx.coverageFa.push(`${conditionalFa.code} — ${conditionalFa.triggerFa}`);
  const gaps = new Set<string>();
  for (const h of hypotheses) {
    for (const c of h.criteria) {
      if (c.value === 'not_assessed' && c.basisFa.length > 0) gaps.add(c.basisFa);
    }
  }
  for (const gap of gaps) ctx.coverageFa.push(`شکاف شواهد — ${gap}`);
  ctx.coverageFa.push(`شمار رویدادهای پردازش‌شده: ${faNum(ctx.facts.done.length)}.`);
}

function inferredOutputOf(events: EvidenceEvent[], ctx: TreeContext, options: DxTreeOptions): DxTreeOutput {
  const inf = runInference(events, { now: ctx.now, studentAgeMonths: options.studentAgeMonths ?? null });
  const engineMap = engineCriterionMapOf(inf);
  const dangerExclusions = inf.exclusions.filter((h) => h.strength === 'danger');
  const idDeficitDecisive = ctx.adapt === 'low' && !ctx.fsiq70Edge;
  const exclusionActive = dangerExclusions.some((h) => h.key !== 'id_deficit' || idDeficitDecisive);
  if (!idDeficitDecisive && dangerExclusions.some((h) => h.key === 'id_deficit')) {
    ctx.coverageFa.push('هوش‌بهر ۷۰ یا کمتر بدون شواهد انطباق پایین — «نقص ذهنی» به‌عنوان استثنای تعیین‌کننده اعمال نشد؛ ارزیابی تکمیلی انطباق روزمره لازم است.');
  }
  if ((options.studentAgeMonths === null || options.studentAgeMonths === undefined) && events.some((e) => e.toolKey === 'ce-dcdq-v1')) {
    ctx.coverageFa.push(DCDQ_AGE_MISSING_FA);
  }
  const hypotheses: DxHypothesisView[] = [];
  for (const node of DX_L1_NODES) {
    const activated = ctx.activation.nodeIds.includes(node.id) || rankedOf(inf, node.targetKey) !== undefined;
    if (!activated) continue;
    hypotheses.push(hypothesisViewOf(node, inf, engineMap, events, exclusionActive));
  }
  const screens: DxScreenView[] = [];
  const evaluations = DX_SCREEN_NODES.map((node) => ({
    node,
    result: screenViewOf(node, ctx.complaintCodes, ctx.complaintBasis, ctx.facts.latest, ctx.fsiq, ctx.adapt, engineMap, events)
  }));
  const crossedIds = new Set(evaluations.filter((e) => e.result.crossed).map((e) => e.node.id));
  const studentAgeMonths = options.studentAgeMonths ?? null;
  for (const { node, result } of evaluations) {
    if (result.view === null || !entryOpenOf(node, ctx.activation.nodeIds, crossedIds)) continue;
    screens.push(entryViewOf(node, result.view, studentAgeMonths));
    if (result.referral !== null) ctx.referrals.push(result.referral);
  }
  if (hypotheses.some((h) => h.nodeId === 'dx-a6-lang')) {
    ctx.referrals.push({
      nodeId: 'dx-a6-lang',
      reasonFa: 'مسیر اختلال زبان پس از غربال شنوایی نیازمند ارزیابی تخصصی گفتاردرمانگر است',
      targetFa: 'گفتاردرمانگر',
      ruleId: DX_REFERRAL_RULE_ID
    });
  }
  coverageOf(ctx, hypotheses);
  return assembleOutputOf(ctx, hypotheses, screens);
}

export function treeViewOf(events: EvidenceEvent[], options: DxTreeOptions = {}): DxTreeOutput {
  const ctx = contextOf(events, options);
  if (ctx.halted) return haltedOutputOf(ctx);
  return inferredOutputOf(events, ctx, options);
}
