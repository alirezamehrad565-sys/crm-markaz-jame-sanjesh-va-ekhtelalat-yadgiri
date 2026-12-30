import { ATOM_SOURCE_FA } from '@domain/evidence-core';
import type { AtomSource, EvidenceAtom } from '@domain/evidence-core';

export interface DigestEventLike {
  toolKey: string;
  status?: string | null;
}

export interface FormulationDigestOptions {
  targetTitlesFa?: Readonly<Record<string, string>> | null;
}

export interface EvidenceDigestTarget {
  targetKey: string;
  titleFa: string;
  support: number;
  against: number;
  conflict: number;
  sparse: number;
  sourcesFa: string[];
  coverageFa: string;
}

export interface EvidenceDigest {
  total: number;
  toolCount: number;
  sourceCount: number;
  distinctSourcesFa: string[];
  targets: EvidenceDigestTarget[];
  summaryFa: string;
}

function faNum(n: number): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  return String(n).replace(/\d/g, (d) => fa[Number(d)]);
}

function sourceNameOf(source: AtomSource): string {
  return ATOM_SOURCE_FA[source] ?? 'سایر';
}

function distinctSourceNamesOf(atoms: readonly EvidenceAtom[]): string[] {
  const out: string[] = [];
  for (const atom of atoms) {
    const name = sourceNameOf(atom.source);
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

function joinFa(names: readonly string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join('، ')} و ${names[names.length - 1]}`;
}

interface TargetTally {
  targetKey: string;
  titleFa: string;
  support: number;
  against: number;
  conflict: number;
  sparse: number;
  atoms: EvidenceAtom[];
}

function coverageFaOf(t: TargetTally): string {
  const sources = distinctSourceNamesOf(t.atoms);
  const total = t.atoms.length;
  if (t.conflict > 0) {
    return `پوشش شواهد «${t.titleFa}»: درباره آن ${joinFa(sources)} گزارش متعارض داده‌اند — جمع‌بندی به جلسه بالینی موکول می‌شود.`;
  }
  if (t.support >= 2 && t.against === 0) {
    return `پوشش شواهد «${t.titleFa}»: ${joinFa(sources)} هم‌جهت نشانه گزارش کرده‌اند و پوشش چندمنبعی دارد.`;
  }
  if (t.support >= 1 && t.against > 0) {
    return `پوشش شواهد «${t.titleFa}»: ${joinFa(sources)} هم‌رأی نیستند — هیچ‌کدام را قطعی نگیرید؛ بررسی بیشتر لازم است.`;
  }
  if (t.support === 0 && t.against > 0) {
    return `پوشش شواهد «${t.titleFa}»: ${joinFa(sources)} نشانه قابل توجهی گزارش نکرده‌اند — فعلاً شاهدی برای فرضیه ثبت نشده است.`;
  }
  if (t.sparse === total && total > 0) {
    return `پوشش شواهد «${t.titleFa}»: فعلاً فقط سرنخ کم‌شواهد از ${joinFa(sources)} ثبت شده است — در شمارش تشخیصی حساب نمی‌شود.`;
  }
  return `پوشش شواهد «${t.titleFa}»: نشانه آن فعلاً فقط از سوی ${joinFa(sources)} گزارش شده است (${faNum(total)} اتم) — دیدگاه منبع دیگر لازم است.`;
}

function emptyDigest(toolCount: number, hasEvents: boolean): EvidenceDigest {
  return {
    total: 0,
    toolCount,
    sourceCount: 0,
    distinctSourcesFa: [],
    targets: [],
    summaryFa: hasEvents
      ? `روی ${faNum(toolCount)} ابزار ثبت‌شده هنوز اتم شواهدی تولید نشده است — با تکمیل چک‌لیست‌ها و آزمون‌ها همین‌جا پوشش شواهد گزارش می‌شود.`
      : 'هنوز شواهدی برای چکیده‌سازی ثبت نشده است — با تکمیل چک‌لیست‌ها و آزمون‌ها همین‌جا پوشش شواهد گزارش می‌شود.'
  };
}

export function formulationEvidenceFromAtoms(
  atoms: readonly EvidenceAtom[] | null | undefined,
  events?: readonly DigestEventLike[] | null,
  opts?: FormulationDigestOptions
): EvidenceDigest {
  const toolSet = new Set<string>();
  for (const e of events ?? []) {
    if (e && typeof e.toolKey === 'string' && e.toolKey) toolSet.add(e.toolKey);
  }
  const toolCount = toolSet.size;
  const list = (atoms ?? []).filter(Boolean);
  if (!list.length) return emptyDigest(toolCount, toolCount > 0);

  const order: string[] = [];
  const groups = new Map<string, TargetTally>();
  for (const atom of list) {
    const key = atom.targetKey ?? 'unknown';
    let g = groups.get(key);
    if (!g) {
      g = {
        targetKey: key,
        titleFa: opts?.targetTitlesFa?.[key] ?? key,
        support: 0,
        against: 0,
        conflict: 0,
        sparse: 0,
        atoms: []
      };
      groups.set(key, g);
      order.push(key);
    }
    if (atom.polarity === 'support') g.support += 1;
    else if (atom.polarity === 'against') g.against += 1;
    else if (atom.polarity === 'conflict') g.conflict += 1;
    else g.sparse += 1;
    g.atoms.push(atom);
  }

  const targets: EvidenceDigestTarget[] = order.map((key) => {
    const g = groups.get(key)!;
    return {
      targetKey: g.targetKey,
      titleFa: g.titleFa,
      support: g.support,
      against: g.against,
      conflict: g.conflict,
      sparse: g.sparse,
      sourcesFa: distinctSourceNamesOf(g.atoms),
      coverageFa: coverageFaOf(g)
    };
  });

  const distinctSourcesFa = distinctSourceNamesOf(list);
  const conflicted = targets.filter((t) => t.conflict > 0);
  const multiSource = targets.filter((t) => t.support >= 2 && t.conflict === 0);
  const summaryTail = conflicted.length
    ? `${faNum(conflicted.length)} محور متعارض است — جمع‌بندی به جلسه بالینی موکول می‌شود.`
    : multiSource.length
      ? `${faNum(multiSource.length)} محور پوشش چندمنبعی دارد.`
      : 'پوشش چندمنبعی هنوز شکل نگرفته است — دیدگاه منبع دیگر (خانه، مدرسه یا آزمون تکمیلی) لازم است.';

  return {
    total: list.length,
    toolCount,
    sourceCount: distinctSourcesFa.length,
    distinctSourcesFa,
    targets,
    summaryFa: `این چکیده از ${faNum(list.length)} اتم شواهد در ${faNum(targets.length)} محور و ${faNum(toolCount)} ابزار ثبت‌شده ساخته شده است؛ ${summaryTail}`
  };
}
