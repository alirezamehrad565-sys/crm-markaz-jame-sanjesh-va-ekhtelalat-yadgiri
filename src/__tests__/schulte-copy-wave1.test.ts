import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSchulteSeedSql, SCHULTE_BANKS } from '../../scripts/make-schulte-seed-sql.mjs';
import type { SchulteBank, SchulteItem } from '../../scripts/make-schulte-seed-sql.mjs';

const MIGRATION = join(__dirname, '../../migrations/0144_schulte_bank.sql');

const missionOf = (bank: SchulteBank) => bank.body.missions[0];
const itemsOf = (bank: SchulteBank) => missionOf(bank).items;
const groupItems = (bank: SchulteBank, prefix: string): SchulteItem[] =>
  itemsOf(bank).filter((it) => it.id.startsWith(prefix));

const ROW_RE = /\('(schulte\d)', '(1\.0\.0)', '(?:[^']|'')*', 'B', '((?:[^']|'')*)', 'published', '((?:[^']|'')*)', NULL, '[^']*', '[^']*'\)/g;
const unescape = (s: string) => s.replace(/''/g, "'");

function pkgRows(sql: string): Map<string, { dose: unknown; body: unknown }> {
  const out = new Map<string, { dose: unknown; body: unknown }>();
  for (const m of sql.matchAll(ROW_RE)) {
    out.set(m[1], { dose: JSON.parse(unescape(m[2])), body: JSON.parse(unescape(m[3])) });
  }
  return out;
}

describe('گیت طلایی کپی شولته — موج ۱ (0144_schulte_bank.sql ↔ make-schulte-seed-sql.mjs)', () => {
  it('خروجی buildSchulteSeedSql هم‌بایت با مایگریشن 0144 است', () => {
    expect(buildSchulteSeedSql()).toBe(readFileSync(MIGRATION, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی با mulberry32 یک رشته می‌سازند (بدون Date/Math.random)', () => {
    const a = buildSchulteSeedSql();
    const b = buildSchulteSeedSql();
    expect(a).toBe(b);
    expect(JSON.stringify(SCHULTE_BANKS)).toBe(JSON.stringify(SCHULTE_BANKS));
    expect(a).not.toContain('new Date');
  });

  it('سربرگ مایگریشن 0144 است نه 0141 و نه شمارهٔ دیگری', () => {
    const sql = buildSchulteSeedSql();
    expect(sql.startsWith('-- 0144')).toBe(true);
    expect(sql).not.toContain('-- 0141');
    expect(sql).toContain('0144_schulte_bank.sql');
  });

  it('سه‌گانهٔ INSERT رجیستری بازی — بدون retire، بدون trail، بدون DELETE', () => {
    const sql = buildSchulteSeedSql();
    expect(sql).toContain('INSERT OR IGNORE INTO game_metrics');
    expect(sql).toContain('INSERT OR REPLACE INTO game_goals');
    expect(sql).toContain('INSERT OR REPLACE INTO game_packages');
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/retire/i);
    expect(sql).not.toMatch(/trail/i);
    expect(sql).not.toMatch(/drop\s+table/i);
  });

  it('ردیف‌های game_packages رشتهٔ SQL با SCHULTE_BANKS برابرند (round-trip esc/JSON.parse)', () => {
    const rows = pkgRows(buildSchulteSeedSql());
    expect(rows.size).toBe(SCHULTE_BANKS.length);
    for (const bank of SCHULTE_BANKS) {
      const row = rows.get(bank.package_id);
      expect(row).toBeDefined();
      expect(row!.dose).toEqual(bank.dose);
      expect(row!.body).toEqual(bank.body);
    }
  });

  it('شناسنامهٔ هر دو بانک: نسخه/وضعیت/شواهد/دوز/لحن/تسلط/سن — به سبک بانک‌های موجود', () => {
    expect(SCHULTE_BANKS.map((b) => b.package_id)).toEqual(['schulte1', 'schulte2']);
    for (const bank of SCHULTE_BANKS) {
      expect(bank.version).toBe('1.0.0');
      expect(bank.status).toBe('published');
      expect(bank.evidence_level).toBe('B');
      expect(bank.dose).toEqual({ days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 });
      expect(bank.body.mode).toBe('training');
      expect(bank.body.stages_enabled).toBe(true);
      expect(bank.body.adaptive_enabled).toBe(true);
      expect(bank.body.tone_rules).toEqual(['no_timer', 'no_rank', 'no_streak', 'no_fail_message']);
      expect(bank.body.mastery).toEqual({ threshold: 78, sessions: 2 });
      expect(missionOf(bank).mastery).toEqual({ threshold: 78, sessions: 2 });
      expect(missionOf(bank).id).toBe('schulte_m1');
      expect(missionOf(bank).game).toBe('schulte');
      expect(missionOf(bank).metric).toBe('accuracy_schulte');
      expect(missionOf(bank).metrics).toEqual(['accuracy_schulte', 'total_time_ms', 'error_count_schulte']);
      expect(bank.body.parent_copy).toEqual({
        before: 'این بازی تمرین توجه و تمرکز است، نه درمان.',
        after: 'فردا ۱۰ دقیقه کافی است.'
      });
    }
    expect(SCHULTE_BANKS[0].body.goals).toEqual(['sustained_attention']);
    expect(SCHULTE_BANKS[0].body.age).toEqual({ min: 4, max: 6 });
    expect(SCHULTE_BANKS[1].body.goals).toEqual(['sustained_attention', 'processing_speed']);
    expect(SCHULTE_BANKS[1].body.age).toEqual({ min: 7, max: 12 });
  });

  it('شمارش گروه‌های schulte1 — a:۸ (۳×۳) · b:۸ (۴×۴) · g:۴ گوربوو (۴×۴) · probe p:۴ (۴×۴)', () => {
    const bank = SCHULTE_BANKS[0];
    expect(itemsOf(bank)).toHaveLength(24);
    expect(groupItems(bank, 's1-train-a')).toHaveLength(8);
    expect(groupItems(bank, 's1-train-b')).toHaveLength(8);
    expect(groupItems(bank, 's1-train-g')).toHaveLength(4);
    expect(groupItems(bank, 's1-probe-p')).toHaveLength(4);
    for (const [prefix, size, mode] of [
      ['s1-train-a', 3, 'ascending'],
      ['s1-train-b', 4, 'ascending'],
      ['s1-train-g', 4, 'gorbov'],
      ['s1-probe-p', 4, 'ascending']
    ] as const) {
      for (const it of groupItems(bank, prefix)) {
        expect(it.stim.cols).toBe(size);
        expect(it.stim.rows).toBe(size);
        expect(it.stim.mode).toBe(mode);
      }
    }
    expect(missionOf(bank).probe).toEqual({ items: 4, feedback: false, position: 'end' });
  });

  it('شمارش گروه‌های schulte2 — b2:۸ (۴×۴) · c:۸ (۵×۵) · d:۸ (۶×۶) · g5:۴ · g6:۴ گوربوو · probe p:۶ (۵×۵)', () => {
    const bank = SCHULTE_BANKS[1];
    expect(itemsOf(bank)).toHaveLength(38);
    expect(groupItems(bank, 's2-train-b2-')).toHaveLength(8);
    expect(groupItems(bank, 's2-train-c')).toHaveLength(8);
    expect(groupItems(bank, 's2-train-d')).toHaveLength(8);
    expect(groupItems(bank, 's2-train-g5-')).toHaveLength(4);
    expect(groupItems(bank, 's2-train-g6-')).toHaveLength(4);
    expect(groupItems(bank, 's2-probe-p')).toHaveLength(6);
    for (const [prefix, size, mode] of [
      ['s2-train-b2-', 4, 'ascending'],
      ['s2-train-c', 5, 'ascending'],
      ['s2-train-d', 6, 'ascending'],
      ['s2-train-g5-', 5, 'gorbov'],
      ['s2-train-g6-', 6, 'gorbov'],
      ['s2-probe-p', 5, 'ascending']
    ] as const) {
      for (const it of groupItems(bank, prefix)) {
        expect(it.stim.cols).toBe(size);
        expect(it.stim.rows).toBe(size);
        expect(it.stim.mode).toBe(mode);
      }
    }
    expect(missionOf(bank).probe).toEqual({ items: 6, feedback: false, position: 'end' });
  });

  it('قرارداد آیتم schulte: type/prompt فارسی/window_ms ۹۰هزار/اندیس‌های یکتا — پیشوندهای s1/s2 بسته', () => {
    const all = SCHULTE_BANKS.flatMap((b) => itemsOf(b));
    expect(all).toHaveLength(62);
    expect(new Set(all.map((it) => it.id)).size).toBe(62);
    for (const it of all) {
      expect(it.type).toBe('schulte');
      expect(['train', 'probe']).toContain(it.phase);
      expect(it.prompt.length).toBeGreaterThan(10);
      expect(it.stim.window_ms).toBe(90000);
      expect(it.stim.grid.length).toBe(it.stim.cols * it.stim.rows);
      expect(it.correct).toHaveLength(it.stim.grid.length);
      expect(new Set(it.correct).size).toBe(it.stim.grid.length);
      expect(it.correct.every((idx) => Number.isInteger(idx) && idx >= 0 && idx < it.stim.grid.length)).toBe(true);
      expect(/^s1-(train|probe)-/.test(it.id) || /^s2-(train|probe)-/.test(it.id)).toBe(true);
    }
  });

  it('placement بی‌نقطهٔ ثابت — هیچ خانه‌ای n===i+1 ندارد (پس از شافل و جابه‌جایی با همسایه)', () => {
    for (const bank of SCHULTE_BANKS) {
      for (const it of itemsOf(bank)) {
        it.stim.grid.forEach((cell, i) => {
          expect(cell.n === i + 1).toBe(false);
        });
      }
    }
  });

  it('ascending: correct = اندیس‌های خانه‌ها به ترتیب n صعودی — با اعداد ۱..N کامل', () => {
    for (const bank of SCHULTE_BANKS) {
      for (const it of itemsOf(bank).filter((x) => x.stim.mode === 'ascending')) {
        const values = it.stim.grid.map((c) => c.n).sort((x, y) => x - y);
        expect(values).toEqual(Array.from({ length: it.stim.grid.length }, (_, k) => k + 1));
        it.correct.forEach((idx, k) => {
          expect(it.stim.grid[idx].n).toBe(k + 1);
        });
      }
    }
  });

  it('gorbov: هر رنگ دنبالهٔ ۱..K خودش — ترتیب هدف warm1, coolK, warm2, coolK-1 …', () => {
    const gorbov = SCHULTE_BANKS.flatMap((b) => itemsOf(b).filter((x) => x.stim.mode === 'gorbov'));
    expect(gorbov).toHaveLength(12);
    for (const it of gorbov) {
      const N = it.stim.grid.length;
      const warmCount = Math.ceil(N / 2);
      const coolCount = N - warmCount;
      const warm = it.stim.grid.filter((c) => c.c === 'warm').map((c) => c.n).sort((x, y) => x - y);
      const cool = it.stim.grid.filter((c) => c.c === 'cool').map((c) => c.n).sort((x, y) => x - y);
      expect(warm).toEqual(Array.from({ length: warmCount }, (_, k) => k + 1));
      expect(cool).toEqual(Array.from({ length: coolCount }, (_, k) => k + 1));
      it.correct.forEach((idx, k) => {
        const cell = it.stim.grid[idx];
        if (k % 2 === 0) {
          expect(cell.c).toBe('warm');
          expect(cell.n).toBe(k / 2 + 1);
        } else {
          expect(cell.c).toBe('cool');
          expect(cell.n).toBe(coolCount - (k - 1) / 2);
        }
      });
      expect(it.stim.grid[it.correct[0]].n).toBe(1);
      expect(it.stim.grid[it.correct[0]].c).toBe('warm');
    }
  });

  it('سنجه و هدف‌های رجیستری در SQL — accuracy_schulte/total_time_ms/error_count_schulte + دو هدف با نگاشت بسته', () => {
    const sql = buildSchulteSeedSql();
    expect(sql).toContain("('accuracy_schulte', 'دقت لمس اعداد به ترتیب', 'percent', 1, 'auto', 'accuracy')");
    expect(sql).toContain("('total_time_ms', 'کل زمان مأموریت جدول شولته', 'ms', 0, 'auto', 'none')");
    expect(sql).toContain("('error_count_schulte', 'شمار لمس اشتباه جدول شولته', 'count', 0, 'auto', 'commission')");
    expect(sql).toContain("('sustained_attention', 'توجه پایدار — جدول اعداد شولته', 'schulte1', 'accuracy_schulte', 4, 12)");
    expect(sql).toContain("('processing_speed', 'سرعت پردازش — جدول اعداد شولته ۲', 'schulte2', 'accuracy_schulte', 7, 12)");
  });
});
