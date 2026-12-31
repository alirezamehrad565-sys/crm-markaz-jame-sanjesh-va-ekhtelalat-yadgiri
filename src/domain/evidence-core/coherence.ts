import { ATOM_SOURCE_FA } from './types';
import type { AtomSource, EvidenceAtom, TargetAgreement } from './types';

function distinctSources(atoms: readonly EvidenceAtom[]): AtomSource[] {
  const out: AtomSource[] = [];
  for (const atom of atoms) if (!out.includes(atom.source)) out.push(atom.source);
  return out;
}

function joinFa(names: readonly string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join('، ')} و ${names[names.length - 1]}`;
}

export function agreementOf(
  targetKey: string,
  targetTitle: string,
  atoms: readonly EvidenceAtom[]
): TargetAgreement | null {
  const mine = atoms.filter((a) => a.targetKey === targetKey);
  const positive = mine.filter((a) => a.polarity === 'support' && a.diagnosticAllowed);
  if (!positive.length) return null;
  const against = mine.filter((a) => a.polarity === 'against');
  const hints = mine.filter((a) => a.polarity === 'support' && !a.diagnosticAllowed);
  const posSources = distinctSources(positive);
  const againstSources = distinctSources(against);
  const posNames = posSources.map((s) => ATOM_SOURCE_FA[s]);
  const againstNames = againstSources.map((s) => ATOM_SOURCE_FA[s]);
  const hintNames = distinctSources(hints).map((s) => ATOM_SOURCE_FA[s]);

  let level: TargetAgreement['level'];
  let reasonFa: string;
  if (posSources.length >= 2) {
    if (againstSources.length === 0) {
      level = 'high';
      reasonFa = `برای «${targetTitle}» ${joinFa(posNames)} هم‌جهت نشانه گزارش کرده‌اند؛ این فرضیه پشتوانه چندمنبعی دارد و در جمع‌بندی با اطمینان بالاتری طرح می‌شود.`;
    } else {
      level = 'medium';
      reasonFa = `برای «${targetTitle}» ${joinFa(posNames)} هم‌جهت نشانه گزارش کرده‌اند؛ با وجود داده مخالف از ${joinFa(againstNames)}، جمع‌بندی به جلسه بالینی موکول می‌شود.`;
    }
  } else if (hints.length > 0 && againstSources.length > 0) {
    level = 'medium';
    reasonFa = `نشانه‌های «${targetTitle}» فقط از سوی ${joinFa(posNames)} گزارش شده است؛ سرنخ تکمیلی از ${joinFa(hintNames)} ثبت شده ولی ${joinFa(againstNames)} داده مخالف دارد — جمع‌بندی به جلسه بالینی موکول می‌شود.`;
  } else if (hints.length > 0) {
    level = 'medium';
    reasonFa = `نشانه‌های «${targetTitle}» فقط از سوی ${joinFa(posNames)} گزارش شده است؛ سرنخ تکمیلی از ${joinFa(hintNames)} هم ثبت شده است و جمع‌بندی به جلسه بالینی موکول می‌شود.`;
  } else if (againstSources.length > 0 && againstSources.every((s) => posSources.includes(s))) {
    level = 'low';
    reasonFa = `درباره «${targetTitle}» ${joinFa(posNames)} در یک فرم نشانه گزارش کرده و در فرم دیگر نه — ناهم‌خوانی درون‌منبعی؛ پیش از هر جمع‌بندی، روشن‌کردن همین منبع و دیدگاه منبع دیگر لازم است.`;
  } else if (againstSources.length > 0) {
    level = 'low';
    reasonFa = `درباره «${targetTitle}» منابع هم‌رأی نیستند — ${joinFa(posNames)} نشانه می‌دهد ولی ${joinFa(againstNames)} با وجود پاسخ‌دادن، نشانه قابل توجهی گزارش نکرده است؛ جمع‌بندی به جلسه بالینی موکول می‌شود.`;
  } else {
    level = 'low';
    reasonFa = `نشانه‌های «${targetTitle}» فعلاً فقط از سوی ${joinFa(posNames)} گزارش شده است — پیش از هر جمع‌بندی، دیدگاه منبع دیگر (خانه، مدرسه یا آزمون تکمیلی) لازم است.`;
  }

  const state: TargetAgreement['state'] =
    posSources.length >= 2 ? 'هم‌گرا' : againstSources.length > 0 ? 'واگرا' : 'تنها';

  return { targetKey, targetTitle, level, reasonFa, state, sourceNamesFa: posNames };
}

export function conflictExplanationFa(atoms: readonly EvidenceAtom[]): string | null {
  const first = atoms.find((a) => a.polarity === 'conflict');
  if (!first) return null;
  const groupKey = first.canonicalKey ?? first.dependencyGroupId;
  const group = groupKey
    ? atoms.filter((a) => a.polarity === 'conflict' && (a.canonicalKey ?? a.dependencyGroupId) === groupKey)
    : [first];
  const names = distinctSources(group).map((s) => ATOM_SOURCE_FA[s]);
  return `دو منبع درباره همان نشانه گزارش متضاد داده‌اند — ${joinFa(names)}؛ جمع‌بندی به جلسه بالینی موکول می‌شود.`;
}
