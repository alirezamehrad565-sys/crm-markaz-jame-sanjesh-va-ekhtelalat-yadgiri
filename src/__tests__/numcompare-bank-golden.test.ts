import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildNumcompareSeedSql, NUMCOMPARE_BANKS } from '../../scripts/make-numcompare-seed-sql.mjs';
import type { NumcompareBank, NumcompareHerd, NumcompareItem } from '../../scripts/make-numcompare-seed-sql.mjs';
import { stripAnswerKeys, toItemView } from '../domain/games/stimuli';
import type { MissionItem } from '../domain/games/types';

const MIGRATION = join(__dirname, '../../migrations/0150_numcompare_bank.sql');

const BAND_WINDOWS: Record<string, { lo: number; hi: number }> = {
  a: { lo: 3.2, hi: 4.6 },
  b: { lo: 2.2, hi: 3.2 },
  c: { lo: 1.6, hi: 2.2 },
  d: { lo: 1.3, hi: 1.6 }
};

const STAGE_BANDS: Record<string, string[] | null> = {
  s1: ['a'], s2: ['a', 'b'], s3: ['a', 'b', 'c'], s4: ['a', 'b', 'c', 'd'], s5: null
};

const AREA_TOL = 0.12;
const PROBE_LO = 1.4;
const PROBE_HI = 3.0;
const EQUALIZED_PROBE_IDS = ['nc1-probe-p02', 'nc1-probe-p03', 'nc1-probe-p05'];

const bank: NumcompareBank = NUMCOMPARE_BANKS[0];
const mission = bank.body.missions[0];
const items: NumcompareItem[] = mission.items;
const itemById = new Map(items.map((it) => [it.id, it]));

const round1 = (v: number) => Math.round(v * 10) / 10;
const areaOf = (h: NumcompareHerd) => h.count * h.dot_mm * h.dot_mm;
const minPairDistance = (pts: [number, number][]) => {
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.sqrt((pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2);
      if (d < min) min = d;
    }
  }
  return min;
};

const ROW_RE = /\('(numcompare1)', '(1\.0\.0)', '(?:[^']|'')*', 'B', '((?:[^']|'')*)', 'published', '((?:[^']|'')*)', NULL, '[^']*', '[^']*'\)/g;
const unescape = (s: string) => s.replace(/''/g, "'");

describe('گیت طلایی بانک numcompare — موج حس عدد (0150_numcompare_bank.sql ↔ make-numcompare-seed-sql.mjs)', () => {
  it('خروجی buildNumcompareSeedSql هم‌بایت با مایگریشن 0150 است', () => {
    expect(buildNumcompareSeedSql()).toBe(readFileSync(MIGRATION, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی با mulberry32 یک رشته می‌سازند (بدون Date/Math.random)', () => {
    const a = buildNumcompareSeedSql();
    const b = buildNumcompareSeedSql();
    expect(a).toBe(b);
    expect(JSON.stringify(NUMCOMPARE_BANKS)).toBe(JSON.stringify(NUMCOMPARE_BANKS));
    expect(a).not.toContain('new Date');
    expect(a).not.toContain('Math.random');
  });

  it('سربرگ مایگریشن 0150 است نه شمارهٔ دیگر و UPDATE هدف گارددار دارد', () => {
    const sql = buildNumcompareSeedSql();
    expect(sql.startsWith('-- 0150')).toBe(true);
    expect(sql).toContain('0150_numcompare_bank.sql');
    expect(sql).not.toContain('-- 0151');
    expect(sql).toContain("UPDATE game_goals SET package_id = 'numcompare1'");
    expect(sql).toContain("WHERE id = 'numcompare' AND package_id <> 'numcompare1'");
  });

  it('فقط-افزودنی: بدون DELETE، بدون retire، بدون DROP و بدون سطر تازهٔ game_metrics', () => {
    const sql = buildNumcompareSeedSql();
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/retire/i);
    expect(sql).not.toMatch(/trail/i);
    expect(sql).not.toMatch(/drop\s+table/i);
    expect(sql).not.toMatch(/insert\s+or\s+(ignore|replace)\s+into\s+game_metrics/i);
    expect(sql).toContain('INSERT OR REPLACE INTO game_packages');
  });

  it('ردیف game_packages رشتهٔ SQL با NUMCOMPARE_BANKS برابر است (round-trip esc/JSON.parse)', () => {
    const rows = [...buildNumcompareSeedSql().matchAll(ROW_RE)];
    expect(rows).toHaveLength(1);
    const parsed = { dose: JSON.parse(unescape(rows[0]![3])), body: JSON.parse(unescape(rows[0]![4])) };
    expect(parsed.dose).toEqual(bank.dose);
    expect(parsed.body).toEqual(bank.body);
  });

  it('شناسنامهٔ بسته numcompare1@1.0.0 — دوز/لحن/تسلط/سن/هدف/سنجه/پروب به الگوی 0144', () => {
    expect(bank.package_id).toBe('numcompare1');
    expect(bank.version).toBe('1.0.0');
    expect(bank.status).toBe('published');
    expect(bank.evidence_level).toBe('B');
    expect(bank.title_fa).toBe('حس عدد — مقایسهٔ گله‌ها');
    expect(bank.dose).toEqual({ days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 });
    expect(bank.body.package_id).toBe('numcompare1');
    expect(bank.body.goals).toEqual(['numcompare']);
    expect(bank.body.mode).toBe('training');
    expect(bank.body.age).toEqual({ min: 6, max: 8 });
    expect(bank.body.stages_enabled).toBe(true);
    expect(bank.body.adaptive_enabled).toBe(true);
    expect(bank.body.mastery).toEqual({ threshold: 78, sessions: 2 });
    expect(bank.body.tone_rules).toEqual(['no_timer', 'no_rank', 'no_streak', 'no_fail_message']);
    expect(bank.body.parent_copy.before.length).toBeGreaterThan(10);
    expect(bank.body.parent_copy.after.length).toBeGreaterThan(10);
    expect(mission.id).toBe('numcompare_m1');
    expect(mission.game).toBe('numcompare');
    expect(mission.goal).toBe('numcompare');
    expect(mission.metric).toBe('accuracy_numcompare');
    expect(mission.metrics).toEqual(['accuracy_numcompare']);
    expect(mission.mastery).toEqual({ threshold: 78, sessions: 2 });
    expect(mission.probe).toEqual({ items: 6, feedback: false, position: 'end' });
  });

  it('ترکیب بانک ۳۲ = ۲۶ آموزش (a:7 · b:7 · c:6 · d:6) + ۶ پروب — شناسه‌ها یکتا با الگوی nc1', () => {
    expect(items).toHaveLength(32);
    expect(items.filter((it) => it.phase === 'train')).toHaveLength(26);
    expect(items.filter((it) => it.phase === 'probe')).toHaveLength(6);
    expect(new Set(items.map((it) => it.id)).size).toBe(32);
    for (const it of items) {
      expect(/^nc1-(train-[abcd]|probe-p)\d{2}$/.test(it.id)).toBe(true);
    }
    for (const [band, n] of [['a', 7], ['b', 7], ['c', 6], ['d', 6]] as const) {
      expect(items.filter((it) => it.phase === 'train' && it.stim.band === band)).toHaveLength(n);
    }
    for (let k = 1; k <= 6; k++) {
      expect(itemById.get('nc1-probe-p' + String(k).padStart(2, '0'))?.phase).toBe('probe');
    }
  });

  it('قرارداد آیتم: type choice دوگزینه‌ای، پرامپت ثابت، correct عددی متوازن، بدون window_ms در stim', () => {
    for (const it of items) {
      expect(it.type).toBe('choice');
      expect(it.prompt).toBe('کدام گله بزرگ‌تر است؟');
      expect(it.options).toHaveLength(2);
      expect(it.options[0].label).toBe('گلهٔ اول');
      expect(it.options[1].label).toBe('گلهٔ دوم');
      expect([0, 1]).toContain(it.correct);
      expect(JSON.stringify(it.stim)).not.toContain('window_ms');
    }
    const trainLeft = items.filter((it) => it.phase === 'train' && it.correct === 0).length;
    const trainRight = items.filter((it) => it.phase === 'train' && it.correct === 1).length;
    expect(trainLeft).toBe(13);
    expect(trainRight).toBe(13);
    const probeLeft = items.filter((it) => it.phase === 'probe' && it.correct === 0).length;
    expect(probeLeft).toBeGreaterThanOrEqual(2);
    expect(probeLeft).toBeLessThanOrEqual(4);
  });

  it('گله‌ها: شمار ۲..۲۴ نابرابر و اندازهٔ نقطه ۹..۱۷ — گلهٔ بزرگ‌تر با correct هم‌راستاست', () => {
    for (const it of items) {
      const [h0, h1] = it.stim.herd;
      expect(it.stim.herd).toHaveLength(2);
      for (const h of [h0, h1]) {
        expect(h.count).toBeGreaterThanOrEqual(2);
        expect(h.count).toBeLessThanOrEqual(24);
        expect(Number.isInteger(h.count)).toBe(true);
        expect(h.dot_mm).toBeGreaterThanOrEqual(9);
        expect(h.dot_mm).toBeLessThanOrEqual(17);
        expect(Number.isInteger(h.dot_mm)).toBe(true);
        expect(h.pts).toHaveLength(h.count);
      }
      expect(h0.count).not.toBe(h1.count);
      const bigIdx = h0.count > h1.count ? 0 : 1;
      expect(it.correct).toBe(bigIdx);
    }
  });

  it('نقاط authored: درون شبکهٔ viewBox ۱۰۰×۷۰ با فاصلهٔ مرکز تا مرکز ≥ dot_mm+۶', () => {
    for (const it of items) {
      for (const h of it.stim.herd) {
        for (const [x, y] of h.pts) {
          expect(x).toBeGreaterThanOrEqual(h.dot_mm / 2);
          expect(x).toBeLessThanOrEqual(100 - h.dot_mm / 2);
          expect(y).toBeGreaterThanOrEqual(h.dot_mm / 2);
          expect(y).toBeLessThanOrEqual(70 - h.dot_mm / 2);
        }
        expect(minPairDistance(h.pts)).toBeGreaterThanOrEqual(h.dot_mm + 6 - 1e-6);
      }
    }
  });

  it('لِوری وبر: ratio ثبت‌شده == نسبت واقعی با یک رقم و درون پنجرهٔ باند؛ پروب‌ها ۱٫۴..۳٫۰', () => {
    for (const it of items) {
      const big = it.correct === 0 ? it.stim.herd[0] : it.stim.herd[1];
      const small = it.correct === 0 ? it.stim.herd[1] : it.stim.herd[0];
      const actual = round1(big.count / small.count);
      expect(it.stim.ratio).toBe(actual);
      const win = BAND_WINDOWS[it.stim.band]!;
      expect(it.stim.ratio).toBeGreaterThanOrEqual(win.lo - 1e-9);
      expect(it.stim.ratio).toBeLessThanOrEqual(win.hi + 1e-9);
      if (it.phase === 'probe') {
        expect(it.stim.ratio).toBeGreaterThanOrEqual(PROBE_LO - 1e-9);
        expect(it.stim.ratio).toBeLessThanOrEqual(PROBE_HI + 1e-9);
      }
    }
    const probeRatios = items.filter((it) => it.phase === 'probe').map((it) => it.stim.ratio);
    expect(Math.min(...probeRatios)).toBeGreaterThanOrEqual(PROBE_LO);
    expect(Math.max(...probeRatios)).toBeLessThanOrEqual(PROBE_HI);
  });

  it('قاعدهٔ هم‌وسعت پانامات: باندهای c/d و نیمی از پروب‌ها ±۱۲٪ جوهر برابر — باندهای a/b هم‌بستگی وسعت با تعداد', () => {
    for (const it of items) {
      const big = it.correct === 0 ? it.stim.herd[0] : it.stim.herd[1];
      const small = it.correct === 0 ? it.stim.herd[1] : it.stim.herd[0];
      const equalized = it.stim.band === 'c' || it.stim.band === 'd' || EQUALIZED_PROBE_IDS.includes(it.id);
      const ratio = areaOf(big) / areaOf(small);
      if (equalized) {
        expect(Math.abs(ratio - 1)).toBeLessThanOrEqual(AREA_TOL + 1e-9);
      } else {
        expect(ratio).toBeGreaterThanOrEqual(1.15 - 1e-9);
      }
    }
    const equalizedProbes = items.filter((it) => it.phase === 'probe' && Math.abs(areaOf(it.correct === 0 ? it.stim.herd[0] : it.stim.herd[1]) / areaOf(it.correct === 0 ? it.stim.herd[1] : it.stim.herd[0]) - 1) <= AREA_TOL + 1e-9);
    expect(equalizedProbes).toHaveLength(3);
  });

  it('پوشش هر مرحله: s1 تا s5 دست‌کم یک آیتم آموزشی مجاز و هر شش پروب مشترک', () => {
    for (const [stageId, allowed] of Object.entries(STAGE_BANDS)) {
      const inStage = items.filter((it) => it.phase === 'probe' || (allowed === null || allowed.includes(it.stim.band)));
      const trainInStage = inStage.filter((it) => it.phase === 'train');
      expect(trainInStage.length, stageId).toBeGreaterThan(0);
      expect(inStage.length - trainInStage.length, stageId).toBe(6);
    }
    expect(items.filter((it) => it.stim.band === 'a')).toHaveLength(7);
  });

  it('ایمنی نشت: serialize آیتم پس از stripAnswerKeys و toItemView هیچ correct/answer/tolerance ندارد', () => {
    for (const it of items) {
      const view = toItemView(it as unknown as MissionItem);
      const s = JSON.stringify(view);
      expect(s).not.toContain('"correct"');
      expect(s).not.toContain('correct');
      expect(s).not.toContain('tolerance');
      expect(s).not.toContain('answer_display');
      const stripped = JSON.stringify(stripAnswerKeys(it as unknown as Record<string, unknown>));
      expect(stripped).not.toContain('correct');
    }
  });
});
