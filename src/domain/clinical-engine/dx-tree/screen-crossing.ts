import type { EvidenceEvent } from '../types';
import type {
  DxEngineCriteriaCheck,
  DxEngineCriterionEntry,
  DxItemGroupsCheck,
  DxScreenCheckResult,
  DxScreenCheckSpec,
  DxScoreCheck
} from './types';
import { symptomTally } from './criterion-tally';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function faNum(s: string | number): string {
  return String(s).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

function joinedFa(parts: string[]): string {
  return parts.join('، ');
}

function engineCriteriaCheck(
  spec: DxEngineCriteriaCheck,
  engineMap: ReadonlyMap<string, DxEngineCriterionEntry>
): DxScreenCheckResult {
  const entryOf = (id: string) => engineMap.get(`${spec.targetKey}:${id}`) ?? null;
  const metA = spec.criterionIdsA.filter((id) => entryOf(id)?.value === 'present');
  const metB = spec.criterionIdsB.filter((id) => entryOf(id)?.value === 'present');
  const bRequired = spec.criterionIdsB.length > 0 && spec.minB !== null;
  const anyData = [...spec.criterionIdsA, ...spec.criterionIdsB].some((id) => entryOf(id) !== null);
  if (!anyData) {
    return { crossed: false, basisFa: 'دادهٔ چک‌لیست این گره در پرونده ثبت نشده است' };
  }
  const sourcesFa = [...new Set([...metA, ...metB].flatMap((id) => entryOf(id)?.sourcesFa ?? []))];
  const aFa = `گروه A: ${faNum(metA.length)} ملاک از ${faNum(spec.criterionIdsA.length)} (آستانهٔ ${faNum(spec.minA)})`;
  const bFa = bRequired
    ? `گروه B: ${faNum(metB.length)} ملاک از ${faNum(spec.criterionIdsB.length)} (آستانهٔ ${faNum(spec.minB ?? 0)})`
    : null;
  const crossed = metA.length >= spec.minA && (!bRequired || metB.length >= (spec.minB ?? 0));
  const parts = [aFa];
  if (bFa !== null) parts.push(bFa);
  if (metA.length > 0 || metB.length > 0) parts.push(`ملاک‌های محقق‌شده: ${joinedFa([...metA, ...metB])}`);
  if (sourcesFa.length > 0) parts.push(`منابع: ${joinedFa(sourcesFa)}`);
  if (crossed && sourcesFa.length < 2) parts.push('تک‌منبع — عبور غربال است، نه اثبات دو-منبعی');
  return { crossed, basisFa: parts.join(' — ') };
}

function itemGroupsCheck(spec: DxItemGroupsCheck, events: EvidenceEvent[]): DxScreenCheckResult {
  const groupResults = spec.groups.map((group) => {
    const tallies = spec.toolKeys.map((toolKey) =>
      symptomTally({ events, toolKey, itemRefs: group.itemRefs, passScore: group.passScore })
    );
    const endorsed = new Set(tallies.flatMap((t) => t.endorsedItems));
    const informants = tallies.reduce((sum, t) => sum + t.distinctInformants, 0);
    const answered = tallies.some((t) => t.sourcesFa.length > 0);
    return {
      id: group.id,
      count: endorsed.size,
      total: group.itemRefs.length,
      informants,
      answered,
      met: endorsed.size >= group.minEndorsed
    };
  });
  const anyAnswered = groupResults.some((g) => g.answered);
  if (!anyAnswered) {
    return { crossed: false, basisFa: 'هیچ پاسخ ثبت‌شده‌ای برای بخش‌های این چک‌لیست نیست' };
  }
  const metGroups = groupResults.filter((g) => g.met);
  const groupFa = groupResults.map(
    (g) => `${g.id}: ${faNum(g.count)} از ${faNum(g.total)} نشانهٔ قوی با ${faNum(g.informants)} پرکنندهٔ متمایز`
  );
  const crossed = metGroups.length >= spec.minGroupsMet;
  const parts = [
    ...groupFa,
    `گروه‌های محقق‌شده: ${faNum(metGroups.length)} از ${faNum(spec.groups.length)} (آستانهٔ ${faNum(spec.minGroupsMet)})`
  ];
  const totalInformants = groupResults.reduce((sum, g) => Math.max(sum, g.informants), 0);
  if (crossed && totalInformants <= 1) parts.push('تک‌پرکننده — عبور غربال است، نه اثبات دو-منبعی');
  return { crossed, basisFa: parts.join(' — ') };
}

function scoreCheck(spec: DxScoreCheck, latest: ReadonlyMap<string, EvidenceEvent>): DxScreenCheckResult {
  let best: number | null = null;
  for (const toolKey of spec.toolKeys) {
    const score = latest.get(toolKey)?.analysis?.score ?? null;
    if (score !== null && (best === null || score > best)) best = score;
  }
  if (best === null) {
    return { crossed: false, basisFa: 'نمرهٔ کل ابزار این گره در پرونده ثبت نشده است' };
  }
  return {
    crossed: best >= spec.minScore,
    basisFa: `نمرهٔ کل برابر ${faNum(best)} با برش ${faNum(spec.minScore)} است`
  };
}

export function evaluateScreenCheck(
  spec: DxScreenCheckSpec,
  engineMap: ReadonlyMap<string, DxEngineCriterionEntry>,
  events: EvidenceEvent[],
  latest: ReadonlyMap<string, EvidenceEvent>
): DxScreenCheckResult {
  if (spec.kind === 'engine_criteria') return engineCriteriaCheck(spec, engineMap);
  if (spec.kind === 'item_groups') return itemGroupsCheck(spec, events);
  return scoreCheck(spec, latest);
}
