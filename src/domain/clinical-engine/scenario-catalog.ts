import { ALL_TARGETS_INCLUDING_REHAB, TARGET_FAMILIES } from './targets';

type ScenarioFamilyRef = { key: string; fa: string; order: number; summaryFa: string };

const FAMILY_BY_KEY = new Map(TARGET_FAMILIES.map((f) => [f.key, f]));

export function familyOfTarget(key: string): ScenarioFamilyRef | null {
  const target = ALL_TARGETS_INCLUDING_REHAB.find((t) => t.key === key);
  if (!target) return null;
  const fam = FAMILY_BY_KEY.get(target.family);
  if (!fam) return null;
  return { key: fam.key, fa: fam.fa, order: fam.order, summaryFa: fam.summaryFa };
}

export function familySectionFa(): { fa: string; summaryFa: string; order: number }[] {
  return TARGET_FAMILIES
    .map((f) => ({ fa: f.fa, summaryFa: f.summaryFa, order: f.order }))
    .sort((a, b) => a.order - b.order);
}
