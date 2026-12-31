import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROBE_DANGER_RATIO, PROBE_NORM_CONFIG, toolOf } from '@domain/tools';
import { PROBES, PROBE_COVERAGE_NOTE_FA, probeCoverageNoteFa, ruleColor } from '../consensus';
import { basisSnapshotForTarget, basisSuggestionsOf, BASIS_RULES } from '../basis';
import { runInference } from '../infer';
import type { EvidenceEvent, EvidenceRule } from '../types';

const ENGINE_DIR = join(__dirname, '..');
const CUT_FILES = ['consensus.ts', 'basis.ts'] as const;
const DANGER_LITERAL_RE = /(?<![\d.])0\.8(?!\d)/;
const TOOLS_IMPORT_RE = /import \{[^}]*\bPROBE_DANGER_RATIO\b[^}]*\} from '@domain\/tools'/;

function probeEvent(toolKey: string, value: number | null, grade: string | null): EvidenceEvent {
  const def = PROBES.find((p) => p.toolKey === toolKey)!;
  const payload: Record<string, { value: string; label: string }> = {};
  if (value !== null) payload[def.valueField] = { value: String(value), label: String(value) };
  if (grade !== null) payload[def.gradeField] = { value: grade, label: grade };
  return {
    eventId: `${toolKey}-${grade ?? 'nograde'}`,
    toolKey,
    typeTitle: def.fa,
    status: 'completed',
    occurredAt: '2026-10-03T07:00:00.000Z',
    payload,
    analysis: null,
    bands: null,
    subscales: null
  };
}

function probeRule(toolKey: string): EvidenceRule {
  return { kind: 'probe', toolKey, band: 'danger', weight: 1, fa: '' };
}

const rulesOf = (out: ReturnType<typeof basisSuggestionsOf>, targetKey: string) =>
  out.find((b) => b.targetKey === targetKey)?.rules ?? [];

describe('برش خطر پروب — یک منبع واحد (PROBE_DANGER_RATIO)', () => {
  it.each(CUT_FILES)('%s دیگر لیترال ۰٫۸ ندارد و PROBE_DANGER_RATIO را از @domain/tools می‌گیرد', (file) => {
    const src = readFileSync(join(ENGINE_DIR, file), 'utf8');
    expect(src.match(DANGER_LITERAL_RE), `${file}: لیترال برش پروب دوباره سرایت کرده است`).toBeNull();
    expect(src, `${file}: باید PROBE_DANGER_RATIO را از @domain/tools وارد کند`).toMatch(TOOLS_IMPORT_RE);
  });

  it('ثابت صادرشده همان dangerRatio کانفیگ هنجارها است', () => {
    expect(PROBE_DANGER_RATIO).toBe(PROBE_NORM_CONFIG.legacyV1.dangerRatio);
    for (const p of PROBES) expect(toolOf(p.toolKey)?.cutoffs.dangerRatio).toBe(PROBE_DANGER_RATIO);
  });

  it.each(PROBES.map((p) => [p.toolKey, p] as const))('ruleColor برای %s دقیقاً روی نسبت ثابت می‌بُرد: برابر = ok، ذره‌ای زیر = danger', (_key, def) => {
    const [grade, norm] = Object.entries(def.norm)[0];
    const cut = norm * PROBE_DANGER_RATIO;
    expect(ruleColor(probeRule(def.toolKey), probeEvent(def.toolKey, cut, grade))).toBe('ok');
    expect(ruleColor(probeRule(def.toolKey), probeEvent(def.toolKey, cut - 0.001, grade))).toBe('danger');
    expect(ruleColor(probeRule(def.toolKey), probeEvent(def.toolKey, norm, grade))).toBe('ok');
  });

  it('مبنای مداخله (basis) همان برش را می‌گیرد: زیر نسبت → قاعده مهارت، روی نسبت → بدون قاعده', () => {
    const cut = PROBE_NORM_CONFIG.legacyV1.wcpm50['دوم'] * PROBE_DANGER_RATIO;
    const below = basisSuggestionsOf([probeEvent('ce-probe-read-v1', cut - 0.001, 'دوم')]);
    expect(rulesOf(below, 'dyslexia').some((r) => r.key === 'dyslexia_fluency')).toBe(true);
    const onCut = basisSuggestionsOf([probeEvent('ce-probe-read-v1', cut, 'دوم')]);
    expect(rulesOf(onCut, 'dyslexia')).toHaveLength(0);
  });
});

describe('پرچم پوشش پایه — جدا کردن «خارج از پوشش هنجار» از «بدون داده»', () => {
  it('پایهٔ ثبت‌شدهٔ خارج از جدول هنجار → یادداشت صریح؛ پایهٔ پوشش‌داده‌شده یا بدون پایه → null', () => {
    expect(PROBE_COVERAGE_NOTE_FA).toBe('پایهٔ ثبت‌شده خارج از بازهٔ پوشش هنجار پروب است — نتیجه با هنجار نزدیک‌ترین پایه مقایسه نشد');
    expect(probeCoverageNoteFa(probeEvent('ce-probe-read-v1', 20, 'نهم'))).toBe(PROBE_COVERAGE_NOTE_FA);
    expect(probeCoverageNoteFa(probeEvent('ce-probe-write-v1', 10, 'پیش‌دبستانی'))).toBe(PROBE_COVERAGE_NOTE_FA);
    expect(probeCoverageNoteFa(probeEvent('ce-probe-calc-v1', 5, '۱۲'))).toBe(PROBE_COVERAGE_NOTE_FA);
    expect(probeCoverageNoteFa(probeEvent('ce-probe-read-v1', 20, 'سوم'))).toBeNull();
    expect(probeCoverageNoteFa(probeEvent('ce-probe-read-v1', 20, null))).toBeNull();
    expect(probeCoverageNoteFa(probeEvent('ce-probe-read-v1', null, 'سوم'))).toBeNull();
    const otherTool = (toolKey: string, payload: Record<string, { value: string; label: string }>): EvidenceEvent => ({
      eventId: toolKey, toolKey, typeTitle: toolKey, status: 'completed', occurredAt: '2026-10-03T07:00:00.000Z',
      payload, analysis: null, bands: null, subscales: null
    });
    expect(probeCoverageNoteFa(otherTool('ce-snap-iv-p-v1', { ia: { value: '3', label: '3' } }))).toBeNull();
    expect(probeCoverageNoteFa(otherTool('ce-probe-read-v2', { grade: { value: 'نهم', label: 'نهم' } }))).toBeNull();
  });

  it('ruleColor برای پایهٔ خارج از پوشش همچنان null است و استنتاج نمره‌ای نمی‌سازد', () => {
    const uncovered = probeEvent('ce-probe-read-v1', 1, 'نهم');
    expect(ruleColor(probeRule('ce-probe-read-v1'), uncovered)).toBeNull();
    const out = runInference([uncovered]);
    expect(out.ranked.some((h) => h.targetKey === 'dyslexia')).toBe(false);
  });

  it('مبنای مداخله یادداشت پوشش را در همان کانال اگر/آنگاه هر پروب نشان می‌دهد و قاعدهٔ مهارت را فعال نمی‌کند', () => {
    const out = basisSuggestionsOf([
      probeEvent('ce-probe-read-v1', 10, 'نهم'),
      probeEvent('ce-probe-write-v1', 5, 'نهم'),
      probeEvent('ce-probe-calc-v1', 2, 'نهم')
    ]);
    const expected: Array<[string, string, string]> = [
      ['dyslexia', 'dyslexia_probe_grade_uncovered', 'پروب روانی‌خواندن'],
      ['dysgraphia', 'dysgraphia_probe_grade_uncovered', 'پروب روانی‌نوشتن'],
      ['dyscalculia', 'dyscalculia_probe_grade_uncovered', 'پروب سلیقه حساب']
    ];
    for (const [targetKey, ruleKey, sourceFa] of expected) {
      const rules = rulesOf(out, targetKey);
      const caveat = rules.find((r) => r.key === ruleKey);
      expect(caveat, ruleKey).toBeDefined();
      expect(caveat?.ifFa).toBe(PROBE_COVERAGE_NOTE_FA);
      expect(caveat?.sourceFa).toBe(sourceFa);
      expect(caveat?.thenFa).toContain('دوباره ثبت شود');
      expect(rules.some((r) => r.key.endsWith('_probe') || r.key.endsWith('_probe_v2'))).toBe(false);
    }
    expect(rulesOf(out, 'single_subject')).toHaveLength(0);
    const snapshot = basisSnapshotForTarget([probeEvent('ce-probe-read-v1', 10, 'نهم')], 'dyslexia');
    expect(snapshot?.rules.map((r) => r.key)).toEqual(['dyslexia_probe_grade_uncovered']);
  });

  it('با پایهٔ پوشش‌داده‌شده (خطر یا برقرار) هیچ قاعدهٔ پوششی فعال نمی‌شود', () => {
    const danger = basisSuggestionsOf([
      probeEvent('ce-probe-read-v1', 10, 'دوم'),
      probeEvent('ce-probe-write-v1', 5, 'دوم'),
      probeEvent('ce-probe-calc-v1', 2, 'دوم')
    ]);
    const ok = basisSuggestionsOf([
      probeEvent('ce-probe-read-v1', 150, 'هشتم'),
      probeEvent('ce-probe-write-v1', 60, 'هشتم'),
      probeEvent('ce-probe-calc-v1', 55, 'هشتم')
    ]);
    const noGrade = basisSuggestionsOf([probeEvent('ce-probe-read-v1', 10, null)]);
    for (const o of [danger, ok, noGrade]) {
      expect(o.flatMap((b) => b.rules).filter((r) => r.key.endsWith('_probe_grade_uncovered'))).toHaveLength(0);
    }
    expect(rulesOf(danger, 'dyslexia').some((r) => r.key === 'dyslexia_fluency')).toBe(true);
    expect(BASIS_RULES.filter((r) => r.key.endsWith('_probe_grade_uncovered')).map((r) => r.targetKey)).toEqual(['dyslexia', 'dysgraphia', 'dyscalculia']);
  });
});
