import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildNumlineSeedSql, NUMLINE_BANK } from '../../scripts/make-numline-seed-sql.mjs';
import type { NumlineBank, NumlineItem } from '../../scripts/make-numline-seed-sql.mjs';

const MIGRATION = join(__dirname, '../../migrations/0148_numline_bank_s6.sql');

const missionOf = (bank: NumlineBank) => bank.body.missions[0];
const itemsOf = (bank: NumlineBank) => missionOf(bank).items;
const bandItems = (items: NumlineItem[], band: string): NumlineItem[] =>
  items.filter((it) => it.id[1] === band);

const ROW_RE = /\('numline1', '(1\.1\.0)', '((?:[^']|'')*)', 'B', '((?:[^']|'')*)', 'published', '((?:[^']|'')*)', NULL, '[^']*', '[^']*'\)/g;
const unescape = (s: string) => s.replace(/''/g, "'");

const TOL: Record<string, number> = { a: 0.5, b: 1, c: 2, d: 4, e: 40 };
const MAX: Record<string, number> = { a: 10, b: 20, c: 50, d: 100, e: 1000 };

describe('گیت طلایی بانک numline — موج s6 (0148_numline_bank_s6.sql ↔ make-numline-seed-sql.mjs)', () => {
  it('خروجی buildNumlineSeedSql هم‌بایت با مایگریشن 0148 است', () => {
    expect(buildNumlineSeedSql()).toBe(readFileSync(MIGRATION, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی با mulberry32 یک رشته می‌سازند (بدون Date/Math.random)', () => {
    const a = buildNumlineSeedSql();
    const b = buildNumlineSeedSql();
    expect(a).toBe(b);
    expect(JSON.stringify(NUMLINE_BANK)).toBe(JSON.stringify(NUMLINE_BANK));
    expect(a).not.toContain('new Date');
    expect(a).not.toContain('Math.random');
  });

  it('سربرگ مایگریشن 0148 است نه 0149 و نه شمارهٔ دیگری', () => {
    const sql = buildNumlineSeedSql();
    expect(sql.startsWith('-- 0148')).toBe(true);
    expect(sql).not.toContain('-- 0149');
    expect(sql).toContain('0148_numline_bank_s6.sql');
  });

  it('نسخهٔ 1.1.0 فقط یک ردیف بسته — بدون DELETE و بدون retire و بدون drop', () => {
    const sql = buildNumlineSeedSql();
    expect(sql).toContain('INSERT OR REPLACE INTO game_packages');
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/retire/i);
    expect(sql).not.toContain("'numline1', '1.0.0'");
    expect([...sql.matchAll(ROW_RE)]).toHaveLength(1);
  });

  it('ردیف game_packages رشتهٔ SQL با NUMLINE_BANK برابر است (round-trip esc/JSON.parse)', () => {
    const m = [...buildNumlineSeedSql().matchAll(ROW_RE)][0];
    expect(m).toBeDefined();
    expect(JSON.parse(unescape(m![3]))).toEqual(NUMLINE_BANK.dose);
    expect(JSON.parse(unescape(m![4]))).toEqual(NUMLINE_BANK.body);
  });

  it('شناسنامهٔ بسته: numline1@1.1.0 — title/dose/goals/mastery/tone/parent_copy و مأموریت numline_v1', () => {
    expect(NUMLINE_BANK.package_id).toBe('numline1');
    expect(NUMLINE_BANK.version).toBe('1.1.0');
    expect(NUMLINE_BANK.title_fa).toBe('حس عدد — جادهٔ عددها');
    expect(NUMLINE_BANK.status).toBe('published');
    expect(NUMLINE_BANK.evidence_level).toBe('B');
    expect(NUMLINE_BANK.dose).toEqual({ days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 });
    expect(NUMLINE_BANK.body.package_id).toBe('numline1');
    expect(NUMLINE_BANK.body.goals).toEqual(['numline']);
    expect(NUMLINE_BANK.body.mastery).toEqual({ threshold: 30, sessions: 2 });
    expect(NUMLINE_BANK.body.tone_rules).toEqual(['no_timer', 'no_rank', 'no_streak', 'no_fail_message']);
    expect(NUMLINE_BANK.body.parent_copy).toEqual({
      before: 'این بازی تمرین مهارت است، نه درمان.',
      after: 'فردا ۱۰ دقیقه کافی است.'
    });
    expect(missionOf(NUMLINE_BANK).id).toBe('numline_v1');
    expect(missionOf(NUMLINE_BANK).game).toBe('numline');
    expect(missionOf(NUMLINE_BANK).goal).toBe('numline');
    expect(missionOf(NUMLINE_BANK).metric).toBe('pct_error_numline');
    expect(missionOf(NUMLINE_BANK).metrics).toEqual(['pct_error_numline', 'accuracy_numline']);
    expect(missionOf(NUMLINE_BANK).title).toBe('جادهٔ عددها');
  });

  it('شمارش بانک کامل — ۴۲ آیتم: هر باند a تا d شش آموزش + دو پروب و باند e هشت آموزش + دو پروب', () => {
    const items = itemsOf(NUMLINE_BANK);
    expect(items).toHaveLength(42);
    expect(items.filter((it) => it.phase === 'train')).toHaveLength(32);
    expect(items.filter((it) => it.phase === 'probe')).toHaveLength(10);
    for (const band of ['a', 'b', 'c', 'd']) {
      expect(bandItems(items, band).filter((it) => it.phase === 'train')).toHaveLength(6);
      expect(bandItems(items, band).filter((it) => it.phase === 'probe')).toHaveLength(2);
    }
    expect(bandItems(items, 'e').filter((it) => it.phase === 'train')).toHaveLength(8);
    expect(bandItems(items, 'e').filter((it) => it.phase === 'probe')).toHaveLength(2);
    expect(new Set(items.map((it) => it.id)).size).toBe(42);
    // آیتم‌های پروب در انتهای مأموریت (قرارداد numline)
    expect(items.slice(-10).every((it) => it.phase === 'probe')).toBe(true);
    expect(items.slice(-2).map((it) => it.id)).toEqual(['pe1', 'pe2']);
  });

  it('قرارداد آیتم numline: prompt گردانده‌نشده + گستره/tolerance هر باند + correct=stim.number', () => {
    for (const it of itemsOf(NUMLINE_BANK)) {
      const band = it.id[1];
      expect(it.type).toBe('numline');
      expect(it.prompt).toBe('این عدد کجای جاده است؟');
      expect(it.range).toEqual([0, MAX[band]]);
      expect(it.correct).toBe(it.stim.number);
      expect(it.tolerance).toBe(TOL[band]);
      expect(it.correct).toBeGreaterThan(0);
      expect(it.correct).toBeLessThan(MAX[band]);
    }
  });

  it('باند e — گسترهٔ [0,1000] و tolerance ۴۰ با شناسه‌های te1..te8 و pe1 و pe2', () => {
    const e = bandItems(itemsOf(NUMLINE_BANK), 'e');
    expect(e.map((it) => it.id).sort()).toEqual(
      ['pe1', 'pe2', 'te1', 'te2', 'te3', 'te4', 'te5', 'te6', 'te7', 'te8'].sort()
    );
    for (const it of e) {
      expect(it.range).toEqual([0, 1000]);
      expect(it.tolerance).toBe(40);
      expect(it.correct % 100).not.toBe(0);
    }
    for (const it of e.filter((x) => x.phase === 'probe')) {
      expect(it.correct % 50).not.toBe(0);
    }
  });

  it('پوشش هر یک‌سوم جاده در آموزش هر باند — بدون لنگر مضرب ۱۰ در باندهای b تا d', () => {
    const items = itemsOf(NUMLINE_BANK);
    for (const band of ['a', 'b', 'c', 'd', 'e'] as const) {
      const nums = bandItems(items, band).filter((it) => it.phase === 'train').map((it) => it.correct);
      for (let t = 0; t < 3; t++) {
        const lo = t === 0 ? 1 : Math.floor((MAX[band] * t) / 3) + 1;
        const hi = t === 2 ? MAX[band] - 1 : Math.floor((MAX[band] * (t + 1)) / 3);
        expect(nums.some((n) => n >= lo && n <= hi)).toBe(true);
      }
    }
    for (const band of ['b', 'c', 'd'] as const) {
      for (const it of bandItems(items, band)) expect(it.correct % 10).not.toBe(0);
    }
    // بی‌تکراری عدد درون هر باند
    for (const band of ['a', 'b', 'c', 'd', 'e'] as const) {
      const nums = bandItems(items, band).map((it) => it.correct);
      expect(new Set(nums).size).toBe(nums.length);
    }
  });

  it('ترمیم هدف بی‌بسته — دو UPDATE گارددار در SQL و اجرای دوباره no-op', () => {
    const sql = buildNumlineSeedSql();
    expect(sql).toContain("UPDATE game_goals SET package_id = 'numline1' WHERE id = 'numline' AND package_id <> 'numline1';");
    expect(sql).toContain("UPDATE game_goals SET package_id = 'attention2' WHERE id = 'inhibition' AND package_id <> 'attention2';");
    expect(sql).toContain('-- ترمیم هدف بی‌بسته');
    expect(sql).toContain("WHERE id = 'numline' AND package_id <> 'numline1'");
  });
});
