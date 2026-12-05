import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMathfactsSeedSql, MATHFACTS_BANKS } from '../../scripts/make-mathfacts-seed-sql.mjs';
import type { MathFactsBank, MathFactsItem } from '../../scripts/make-mathfacts-seed-sql.mjs';
import { stripAnswerKeys, toItemView } from '../domain/games/stimuli';

const MIGRATION = join(__dirname, '../../migrations/0151_mathfacts_bank.sql');
const GENERATOR = join(__dirname, '../../scripts/make-mathfacts-seed-sql.mjs');
const FA = '۰۱۲۳۴۵۶۷۸۹';

const bank: MathFactsBank = MATHFACTS_BANKS[0];
const mission = bank.body.missions[0];
const items = mission.items as MathFactsItem[];

const groupOf = (prefix: string): MathFactsItem[] => items.filter((it) => it.id.startsWith(prefix));
const GROUP_PREFIXES = ['mf1-train-a', 'mf1-train-b', 'mf1-train-c', 'mf1-train-d', 'mf1-probe-'] as const;

function answerOf(op: '+' | '-' | '×', a: number, b: number): number {
  return op === '+' ? a + b : op === '-' ? a - b : a * b;
}

function labelToNumber(label: string): number {
  const digits = [...label].map((ch) => {
    const i = FA.indexOf(ch);
    if (i < 0) throw new Error('برچسب غیررقم فارسی: ' + label);
    return String(i);
  }).join('');
  return Number(digits);
}

function swapValueOf(it: MathFactsItem): number {
  const s = it.stim;
  return s.op === '+' ? s.a - s.b : s.op === '-' ? s.a + s.b : (s.a + 1) * s.b;
}

const ROW_RE = /\('(mathfacts1)', '(1\.0\.0)', '((?:[^']|'')*)', 'B', '((?:[^']|'')*)', 'published', '((?:[^']|'')*)', NULL, '[^']*', '[^']*'\)/;
const unescape = (s: string) => s.replace(/''/g, "'");

describe('گیت طلایی بانک قطار حساب — 0151_mathfacts_bank.sql ↔ make-mathfacts-seed-sql.mjs', () => {
  it('خروجی buildMathfactsSeedSql هم‌بایت با مایگریشن 0151 است', () => {
    expect(buildMathfactsSeedSql()).toBe(readFileSync(MIGRATION, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی یک رشته می‌سازند و منبع بدون Date/Math.random است', () => {
    const a = buildMathfactsSeedSql();
    const b = buildMathfactsSeedSql();
    expect(a).toBe(b);
    expect(JSON.stringify(MATHFACTS_BANKS)).toBe(JSON.stringify(MATHFACTS_BANKS));
    const src = readFileSync(GENERATOR, 'utf8');
    expect(src).not.toMatch(/Math\.random/);
    expect(src).not.toMatch(/new Date|Date\.now/);
    expect(a).not.toContain('new Date');
  });

  it('سربرگ مایگریشن 0151 است — با توضیح ردیف آویزان 0087 و نقشهٔ تجویز math_facts', () => {
    const sql = buildMathfactsSeedSql();
    expect(sql.startsWith('-- 0151')).toBe(true);
    expect(sql).toContain('0151_mathfacts_bank.sql');
    expect(sql).toContain('numsense');
    expect(sql).toContain("UPDATE game_goals SET package_id = 'mathfacts1'");
    expect(sql).toContain("WHERE id = 'math_facts' AND package_id <> 'mathfacts1';");
    expect(sql).toContain('INSERT OR REPLACE INTO game_packages');
    expect(sql).toContain("('mathfacts1', '1.0.0', 'حس عدد — قطار حساب'");
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/retire/i);
    expect(sql).not.toMatch(/trail/i);
    expect(sql).not.toMatch(/drop\s+table/i);
    expect(sql).not.toMatch(/INSERT OR (IGNORE|REPLACE) INTO game_metrics/);
  });

  it('ردیف game_packages با MATHFACTS_BANKS رشته‌به‌رشته برابر است — JSON بدنه سالم', () => {
    const m = readFileSync(MIGRATION, 'utf8').match(ROW_RE);
    expect(m).not.toBeNull();
    expect(JSON.parse(unescape(m![4]))).toEqual(bank.dose);
    expect(JSON.parse(unescape(m![5]))).toEqual(bank.body);
  });

  it('شناسنامهٔ بسته: mathfacts1@1.0.0 — عنوان، هدف math_facts، تسلط ۶۵/۲، دوز، لحن، سن ۶..۸', () => {
    expect(bank.package_id).toBe('mathfacts1');
    expect(bank.version).toBe('1.0.0');
    expect(bank.title_fa).toBe('حس عدد — قطار حساب');
    expect(bank.evidence_level).toBe('B');
    expect(bank.status).toBe('published');
    expect(bank.dose).toEqual({ days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 });
    expect(bank.body.package_id).toBe('mathfacts1');
    expect(bank.body.goals).toEqual(['math_facts']);
    expect(bank.body.mode).toBe('training');
    expect(bank.body.age).toEqual({ min: 6, max: 8 });
    expect(bank.body.stages_enabled).toBe(true);
    expect(bank.body.adaptive_enabled).toBe(true);
    expect(bank.body.mastery).toEqual({ threshold: 65, sessions: 2 });
    expect(bank.body.tone_rules).toEqual(['no_timer', 'no_rank', 'no_streak', 'no_fail_message']);
    expect(bank.body.parent_copy.before).not.toMatch(/درمان شد|تضمین|رتبه/);
    expect(mission.id).toBe('mathfacts_m1');
    expect(mission.game).toBe('mathfacts');
    expect(mission.goal).toBe('math_facts');
    expect(mission.metric).toBe('accuracy_facts_math');
    expect(mission.metrics).toEqual(['accuracy_facts_math']);
    expect(mission.title).toBe('قطار حساب');
    expect(mission.probe).toEqual({ items: 6, feedback: false, position: 'end' });
    expect(mission.mastery).toEqual({ threshold: 65, sessions: 2 });
  });

  it('شمار بانک ۳۲ آیتم = ۲۶ آموزش + ۶ پروب — گروه‌های a:۷ b:۷ c:۶ d:۶ p:۶ با id یکتا', () => {
    expect(items).toHaveLength(32);
    expect(items.filter((it) => it.phase === 'train')).toHaveLength(26);
    expect(items.filter((it) => it.phase === 'probe')).toHaveLength(6);
    expect(groupOf('mf1-train-a')).toHaveLength(7);
    expect(groupOf('mf1-train-b')).toHaveLength(7);
    expect(groupOf('mf1-train-c')).toHaveLength(6);
    expect(groupOf('mf1-train-d')).toHaveLength(6);
    expect(groupOf('mf1-probe-')).toHaveLength(6);
    const probeBands = groupOf('mf1-probe-').map((it) => it.stim.band);
    expect(probeBands.filter((b) => b === 'a')).toHaveLength(1);
    expect(probeBands.filter((b) => b === 'b')).toHaveLength(1);
    expect(probeBands.filter((b) => b === 'c')).toHaveLength(2);
    expect(probeBands.filter((b) => b === 'd')).toHaveLength(2);
    expect(new Set(items.map((it) => it.id)).size).toBe(32);
    for (const it of items) {
      expect(/^mf1-(train|probe)-/.test(it.id)).toBe(true);
      expect(['train', 'probe']).toContain(it.phase);
      expect(it.type).toBe('choice');
    }
  });

  it('قرارداد آیتم choice: پرامپت معادلهٔ فارسی، سه گزینهٔ رقم‌فارسی یکتا، پنجرهٔ ۶۰۰۰..۱۵۰۰۰', () => {
    for (const it of items) {
      const s = it.stim;
      expect(it.prompt).toBe(faOf(s.a) + ' ' + glyphOf(s.op) + ' ' + faOf(s.b) + ' = ؟');
      expect(it.options).toHaveLength(3);
      expect(new Set(it.options.map((o) => o.label)).size).toBe(3);
      for (const o of it.options) expect(o.label).toMatch(/^[۰-۹]+$/);
      expect(Number.isInteger(it.correct) && it.correct >= 0 && it.correct <= 2).toBe(true);
      expect(Number.isInteger(s.window_ms)).toBe(true);
      expect(s.window_ms).toBeGreaterThanOrEqual(6000);
      expect(s.window_ms).toBeLessThanOrEqual(15000);
    }
  });

  it('جواب درست از a/op/b — جایگاه پاسخ با گزینهٔ درست یکی است', () => {
    for (const it of items) {
      const ans = answerOf(it.stim.op, it.stim.a, it.stim.b);
      expect(labelToNumber(it.options[it.correct].label)).toBe(ans);
    }
  });

  it('ناوردی باندها: a جمع ≤۱۰ · b جمع ≤۲۰ با a>b · c تفریق a>b · d ضرب ۲..۵ با حاصل ≤۲۵', () => {
    for (const it of items) {
      const s = it.stim;
      const ans = answerOf(s.op, s.a, s.b);
      if (s.band === 'a') {
        expect(s.op).toBe('+');
        expect(s.a + s.b).toBeLessThanOrEqual(10);
      } else if (s.band === 'b') {
        expect(s.op).toBe('+');
        expect(s.a + s.b).toBeLessThanOrEqual(20);
        expect(s.a).toBeGreaterThan(s.b);
      } else if (s.band === 'c') {
        expect(s.op).toBe('-');
        expect(s.a).toBeGreaterThan(s.b);
        expect(ans).toBeGreaterThanOrEqual(1);
      } else {
        expect(s.op).toBe('×');
        expect(s.a).toBeGreaterThanOrEqual(2);
        expect(s.a).toBeLessThanOrEqual(5);
        expect(s.b).toBeGreaterThanOrEqual(2);
        expect(s.b).toBeLessThanOrEqual(5);
        expect(ans).toBeLessThanOrEqual(25);
      }
    }
  });

  it('قواعد پریشان‌ساز بر پایهٔ باند — متمایز، غیرمنفی، نابرابر با جواب، از خانوادهٔ مجاز', () => {
    for (const it of items) {
      const s = it.stim;
      const ans = answerOf(s.op, s.a, s.b);
      const ds = it.options.map((o) => labelToNumber(o.label)).filter((_, i) => i !== it.correct);
      expect(ds[0]).not.toBe(ds[1]);
      for (const v of ds) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).not.toBe(ans);
      }
      const obo = ds.filter((v) => Math.abs(v - ans) === 1);
      const ten = ds.filter((v) => Math.abs(v - ans) === 10);
      const swap = ds.filter((v) => v === swapValueOf(it));
      if (s.band === 'a') {
        expect(obo).toHaveLength(2);
      } else if (s.band === 'b') {
        expect(obo).toHaveLength(1);
        expect(swap).toHaveLength(1);
      } else if (s.band === 'c') {
        expect(obo).toHaveLength(1);
        expect(ten.length + swap.length).toBeGreaterThanOrEqual(1);
      } else {
        expect(ten).toHaveLength(1);
        expect(swap).toHaveLength(1);
      }
    }
  });

  it('توازن جایگاه پاسخ — در هر گروه باندی هر جایگاه ۲ یا ۳ بار درست است', () => {
    for (const prefix of GROUP_PREFIXES) {
      const counts = [0, 0, 0];
      for (const it of groupOf(prefix)) counts[it.correct] += 1;
      for (const c of counts) {
        expect(c).toBeGreaterThanOrEqual(2);
        expect(c).toBeLessThanOrEqual(3);
      }
    }
  });

  it('پوشش نردبان پنج‌مرحله‌ای: s1=۱۳ آیتم (۷ آموزش + پروب) و هر مرحله آموزش و پروب دارد', () => {
    const STAGE_BANDS: Record<string, string[] | null> = {
      s1: ['a'], s2: ['a', 'b'], s3: ['a', 'b', 'c'], s4: ['a', 'b', 'c', 'd'], s5: null
    };
    for (const [stageId, allowed] of Object.entries(STAGE_BANDS)) {
      const inStage = items.filter((it) => it.phase === 'probe' || allowed === null || allowed.includes(it.stim.band));
      expect(inStage.length).toBeGreaterThan(0);
      expect(inStage.some((it) => it.phase === 'train')).toBe(true);
      if (stageId === 's1') expect(inStage).toHaveLength(13);
      if (stageId === 's4') expect(inStage).toHaveLength(32);
    }
  });

  it('ایمنی نشت کلید — stripAnswerKeys و toItemView هرگز correct/answer نمی‌برند', () => {
    for (const it of items) {
      const stripped = JSON.stringify(stripAnswerKeys(it as unknown as Record<string, unknown>));
      expect(stripped).not.toContain('"correct"');
      expect(stripped).not.toContain('"answer');
      const view = JSON.stringify(toItemView(it as unknown as Parameters<typeof toItemView>[0]));
      expect(view).not.toContain('correct');
      expect(view).not.toContain('answer');
      expect(view).toContain('"type":"choice"');
    }
  });
});

function faOf(n: number): string {
  return String(n).replace(/[0-9]/g, (d) => FA[Number(d)]);
}

function glyphOf(op: '+' | '-' | '×'): string {
  return op === '+' ? '+' : op === '-' ? '−' : '×';
}
