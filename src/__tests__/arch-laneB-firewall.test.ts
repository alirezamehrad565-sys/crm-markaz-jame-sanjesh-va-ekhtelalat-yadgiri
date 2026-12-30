import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '../..');
const DOMAIN = join(ROOT, 'src/domain');

const DIAGNOSTIC_MODULES = ['clinical-engine', 'evidence-core', 'case-formulation', 'wechsler-engine'] as const;
const LANE_B_MODULES = ['games', 'exercise-bank', 'ot-engine', 'content-score', 'network-content'] as const;
const SURVEY_INSIGHTS_SPEC = '@domain/case-events/survey-insights';

const ALLOWED_DIAGNOSTIC_TO_LANE_B: Record<string, string> = {
  'clinical-engine→ot-engine': 'فقط-تایپ — قرارداد GatesOutput/OtProfile از @domain/ot-engine/types (یال موجود؛ هر ایمپورت مقداری یا مسیر دیگر ممنوع است)'
};

function moduleFiles(mod: string): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if ((p.endsWith('.ts') || p.endsWith('.js')) && !p.endsWith('.d.ts') && !p.includes('__tests__')) out.push(p);
    }
  };
  walk(join(DOMAIN, mod));
  return out;
}

const LANE_B_SOURCE_RE = /^@domain\/(games|exercise-bank|ot-engine|content-score|network-content)(\/|$)/;
const LANE_B_RELATIVE_RE = /^\.\.\/(games|exercise-bank|ot-engine|content-score|network-content)(\/|$)/;
const DIAGNOSTIC_SOURCE_RE = /^@domain\/(clinical-engine|evidence-core|case-formulation|wechsler-engine)(\/|$)/;
const DIAGNOSTIC_RELATIVE_RE = /^\.\.\/(clinical-engine|evidence-core|case-formulation|wechsler-engine)(\/|$)/;

export function laneBOffenderSpecOf(fileMod: string, spec: string, typeOnly: boolean): string | null {
  const laneBTarget = spec.match(LANE_B_SOURCE_RE)?.[1] ?? spec.match(LANE_B_RELATIVE_RE)?.[1] ?? null;
  if (DIAGNOSTIC_MODULES.includes(fileMod as (typeof DIAGNOSTIC_MODULES)[number]) && laneBTarget !== null) {
    if (typeOnly && fileMod === 'clinical-engine' && spec === '@domain/ot-engine/types') return null;
    return laneBTarget;
  }
  if (DIAGNOSTIC_MODULES.includes(fileMod as (typeof DIAGNOSTIC_MODULES)[number])
    && (spec.startsWith(SURVEY_INSIGHTS_SPEC) || spec === '../case-events/survey-insights' || spec.startsWith('../case-events/survey-insights/'))) {
    return 'case-events/survey-insights';
  }
  const diagnosticTarget = spec.match(DIAGNOSTIC_SOURCE_RE)?.[1] ?? spec.match(DIAGNOSTIC_RELATIVE_RE)?.[1] ?? null;
  if ((fileMod === 'games' || fileMod === 'exercise-bank') && diagnosticTarget !== null) return diagnosticTarget;
  return null;
}

function importSpecsOf(src: string): Array<{ spec: string; typeOnly: boolean }> {
  const out: Array<{ spec: string; typeOnly: boolean }> = [];
  for (const m of src.matchAll(/\b(?:import|export)\s+(type\s+)?[^;]*?\bfrom\s*['"]([^'"]+)['"]/g)) {
    out.push({ spec: m[2], typeOnly: Boolean(m[1]) });
  }
  for (const m of src.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g)) {
    out.push({ spec: m[1], typeOnly: false });
  }
  return out;
}

function offendersOf(mods: readonly string[]): Array<{ file: string; target: string }> {
  const out: Array<{ file: string; target: string }> = [];
  for (const mod of mods) {
    for (const f of moduleFiles(mod)) {
      for (const { spec, typeOnly } of importSpecsOf(readFileSync(f, 'utf8'))) {
        const target = laneBOffenderSpecOf(mod, spec, typeOnly);
        if (target !== null) out.push({ file: relative(ROOT, f), target });
      }
    }
  }
  return out;
}

describe('فایروال لاین B — سناریوی ۸ سند دور ۴ (بازی‌ها هرگز وارد استنتاج تشخیصی نمی‌شوند)', () => {
  it('ماژول‌های تشخیصی هیچ import از games/exercise-bank/ot-engine/content-score/network-content ندارند', () => {
    const offenders = offendersOf(DIAGNOSTIC_MODULES);
    expect(offenders, `فایروال لاین B شکست — این یال‌ها ممنوع‌اند: ${offenders.map((o) => `${o.file}→${o.target}`).join(', ')}`).toEqual([]);
  });

  it('یال مصوب باقی‌مانده فقط type-only به ot-engine/types است — هر گونه ایمپورت مقداری ممنوع', () => {
    const offenders: string[] = [];
    for (const f of moduleFiles('clinical-engine')) {
      for (const { spec, typeOnly } of importSpecsOf(readFileSync(f, 'utf8'))) {
        if (spec === '@domain/ot-engine/types' && typeOnly) continue;
        if (/@domain\/ot-engine/.test(spec)) offenders.push(`${relative(ROOT, f)}: ${typeOnly ? 'import type' : 'import'} از ${spec}`);
      }
    }
    expect(offenders, `کل یال clinical-engine→ot-engine فقط همان قرارداد type-only است: ${offenders.join(', ')}`).toEqual([]);
  });

  it('جهت معکوس — games و exercise-bank هیچ import از clinical-engine/evidence-core/case-formulation/wechsler-engine ندارند', () => {
    const offenders = offendersOf(['games', 'exercise-bank']);
    expect(offenders, `یال معکوس ممنوع: ${offenders.map((o) => `${o.file}→${o.target}`).join(', ')}`).toEqual([]);
  });

  it('الگوی‌کش آینده‌نگر — همان مأمور با ایمپورت‌های ساختگی دقیقاً fail می‌شود', () => {
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/games', false)).toBe('games');
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/games/adaptive', true)).toBe('games');
    expect(laneBOffenderSpecOf('clinical-engine', '../games/evidence', false)).toBe('games');
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/exercise-bank', false)).toBe('exercise-bank');
    expect(laneBOffenderSpecOf('evidence-core', '@domain/content-score', false)).toBe('content-score');
    expect(laneBOffenderSpecOf('case-formulation', '@domain/network-content/routes', false)).toBe('network-content');
    expect(laneBOffenderSpecOf('wechsler-engine', '@domain/ot-engine/service', true)).toBe('ot-engine');
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/case-events/survey-insights', false)).toBe('case-events/survey-insights');
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/case-events/survey-insights/types', true)).toBe('case-events/survey-insights');
    expect(laneBOffenderSpecOf('games', '@domain/clinical-engine', false)).toBe('clinical-engine');
    expect(laneBOffenderSpecOf('games', '@domain/evidence-core/core', true)).toBe('evidence-core');
    expect(laneBOffenderSpecOf('exercise-bank', '../clinical-engine/instruments', false)).toBe('clinical-engine');
    expect(laneBOffenderSpecOf('games', '@domain/case-events/survey-insights', false)).toBeNull();
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/ot-engine/types', true)).toBeNull();
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/ot-engine/types', false)).toBe('ot-engine');
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/ot-engine', true)).toBe('ot-engine');
    expect(laneBOffenderSpecOf('clinical-engine', '@domain/case-events', true)).toBeNull();
    expect(laneBOffenderSpecOf('clinical-engine', '@core/shared', false)).toBeNull();
    expect(laneBOffenderSpecOf('games', './pure', false)).toBeNull();
  });
});
