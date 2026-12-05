import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSchulteSeedSql, SCHULTE_BANKS, SCHULTE2_BANK_V110 } from '../../scripts/make-schulte-seed-sql.mjs';
import type { SchulteBank, SchulteItem } from '../../scripts/make-schulte-seed-sql.mjs';

const MIGRATION_144 = join(__dirname, '../../migrations/0144_schulte_bank.sql');
const MIGRATION_149 = join(__dirname, '../../migrations/0149_schulte_bank_s6.sql');

const missionOf = (bank: SchulteBank) => bank.body.missions[0];
const itemsOf = (bank: SchulteBank) => missionOf(bank).items;
const bandItems = (bank: SchulteBank, band: 'e7' | 'g7'): SchulteItem[] =>
  itemsOf(bank).filter((it) => it.stim.band === band);

const ROW_RE = /\('schulte2', '(1\.1\.0)', '(?:[^']|'')*', 'B', '((?:[^']|'')*)', 'published', '((?:[^']|'')*)', NULL, '[^']*', '[^']*'\)/g;
const unescape = (s: string) => s.replace(/''/g, "'");

describe('گیت طلایی بانک schulte — موج s6 (0149_schulte_bank_s6.sql ↔ make-schulte-seed-sql.mjs --bank2-v110)', () => {
  it('خروجی پیش‌فرض مولد همچنان هم‌بایت با مایگریشن 0144 است (گارد فایل پروداکشن)', () => {
    expect(buildSchulteSeedSql()).toBe(readFileSync(MIGRATION_144, 'utf8'));
    expect(buildSchulteSeedSql('1.0.0')).toBe(readFileSync(MIGRATION_144, 'utf8'));
  });

  it('خروجی build نسخهٔ ۱٫۱٫۰ هم‌بایت با مایگریشن 0149 است', () => {
    expect(buildSchulteSeedSql('1.1.0')).toBe(readFileSync(MIGRATION_149, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی هر دو build یک رشته می‌سازند', () => {
    expect(buildSchulteSeedSql('1.1.0')).toBe(buildSchulteSeedSql('1.1.0'));
    expect(JSON.stringify(SCHULTE2_BANK_V110)).toBe(JSON.stringify(SCHULTE2_BANK_V110));
    const sql = buildSchulteSeedSql('1.1.0');
    expect(sql).not.toContain('new Date');
    expect(sql).not.toContain('Math.random');
  });

  it('سربرگ مایگریشن 0149 است نه 0148 و نه شمارهٔ دیگری — با ذکر مولد نسخه‌دار', () => {
    const sql = buildSchulteSeedSql('1.1.0');
    expect(sql.startsWith('-- 0149')).toBe(true);
    expect(sql).not.toContain('-- 0148');
    expect(sql).toContain('0149_schulte_bank_s6.sql');
    expect(sql).toContain('--bank2-v110');
  });

  it('فقط یک ردیف بستهٔ تازه: schulte2@1.1.0 — بدون ردیف schulte1 و بدون نسخهٔ 1.0.0', () => {
    const sql = buildSchulteSeedSql('1.1.0');
    expect(sql).toContain("('schulte2', '1.1.0'");
    expect(sql).not.toContain("('schulte1'");
    expect(sql).not.toContain("'1.0.0'");
    expect([...sql.matchAll(ROW_RE)]).toHaveLength(1);
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/retire/i);
    expect(sql).not.toMatch(/trail/i);
    expect(sql).not.toMatch(/drop\s+table/i);
  });

  it('ردیف game_packages رشتهٔ SQL با SCHULTE2_BANK_V110 برابر است (round-trip esc/JSON.parse)', () => {
    const m = [...buildSchulteSeedSql('1.1.0').matchAll(ROW_RE)][0];
    expect(m).toBeDefined();
    expect(JSON.parse(unescape(m![2]))).toEqual(SCHULTE2_BANK_V110.dose);
    expect(JSON.parse(unescape(m![3]))).toEqual(SCHULTE2_BANK_V110.body);
  });

  it('شناسنامهٔ schulte2@1.1.0 عین موج ۱: title/dose/evidence/status/goals/age/mastery/tone/parent_copy و mission و probe', () => {
    const bank = SCHULTE2_BANK_V110;
    expect(bank.package_id).toBe('schulte2');
    expect(bank.version).toBe('1.1.0');
    expect(bank.title_fa).toBe('توجه پایدار و سرعت پردازش — جدول اعداد شولته ۲');
    expect(bank.status).toBe('published');
    expect(bank.evidence_level).toBe('B');
    expect(bank.dose).toEqual({ days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 });
    expect(bank.body.goals).toEqual(['sustained_attention', 'processing_speed']);
    expect(bank.body.age).toEqual({ min: 7, max: 12 });
    expect(bank.body.mode).toBe('training');
    expect(bank.body.stages_enabled).toBe(true);
    expect(bank.body.adaptive_enabled).toBe(true);
    expect(bank.body.mastery).toEqual({ threshold: 78, sessions: 2 });
    expect(bank.body.tone_rules).toEqual(['no_timer', 'no_rank', 'no_streak', 'no_fail_message']);
    expect(bank.body.parent_copy).toEqual({
      before: 'این بازی تمرین توجه و تمرکز است، نه درمان.',
      after: 'فردا ۱۰ دقیقه کافی است.'
    });
    expect(missionOf(bank).id).toBe('schulte_m1');
    expect(missionOf(bank).game).toBe('schulte');
    expect(missionOf(bank).goal).toBe('sustained_attention');
    expect(missionOf(bank).metric).toBe('accuracy_schulte');
    expect(missionOf(bank).metrics).toEqual(['accuracy_schulte', 'total_time_ms', 'error_count_schulte']);
    expect(missionOf(bank).probe).toEqual({ items: 6, feedback: false, position: 'end' });
    expect(missionOf(bank).mastery).toEqual({ threshold: 78, sessions: 2 });
  });

  it('سه‌گانهٔ رجیستری موج ۱ عیناً بازتابیده شده — سه سنجه و دو هدف با نگاشت بسته', () => {
    const sql = buildSchulteSeedSql('1.1.0');
    expect(sql).toContain("('accuracy_schulte', 'دقت لمس اعداد به ترتیب', 'percent', 1, 'auto', 'accuracy')");
    expect(sql).toContain("('total_time_ms', 'کل زمان مأموریت جدول شولته', 'ms', 0, 'auto', 'none')");
    expect(sql).toContain("('error_count_schulte', 'شمار لمس اشتباه جدول شولته', 'count', 0, 'auto', 'commission')");
    expect(sql).toContain("('sustained_attention', 'توجه پایدار — جدول اعداد شولته', 'schulte1', 'accuracy_schulte', 4, 12)");
    expect(sql).toContain("('processing_speed', 'سرعت پردازش — جدول اعداد شولته ۲', 'schulte2', 'accuracy_schulte', 7, 12)");
  });

  it('بانک ۲ از ۳۸ به ۴۶ آیتم — ۳۸ آیتم قدیمی دست‌نخورده (salt discipline)', () => {
    expect(itemsOf(SCHULTE2_BANK_V110)).toHaveLength(46);
    const old38 = itemsOf(SCHULTE_BANKS[1]);
    const new46 = itemsOf(SCHULTE2_BANK_V110);
    expect(JSON.stringify(new46.slice(0, 38))).toBe(JSON.stringify(old38));
    expect(JSON.stringify(new46.slice(38))).not.toBe(JSON.stringify(old38.slice(0, 8)));
    for (const it of new46.slice(0, 38)) expect('band' in it.stim).toBe(false);
    // پروب‌ها همچنان شش آیتم ۵×۵ بی‌باند با پنجرهٔ ۹۰هزار — بدون پروب تازه
    const probes = new46.filter((it) => it.phase === 'probe');
    expect(probes).toHaveLength(6);
    for (const it of probes) {
      expect('band' in it.stim).toBe(false);
      expect(it.stim.cols).toBe(5);
      expect(it.stim.window_ms).toBe(90000);
    }
  });

  it('هشت آیتم تازه: e7 چهار صعودی و g7 چهار گوربوو — هر یک ۷×۷ با band صریح و پنجرهٔ ۱۲۰۰۰۰', () => {
    const e7 = bandItems(SCHULTE2_BANK_V110, 'e7');
    const g7 = bandItems(SCHULTE2_BANK_V110, 'g7');
    expect(e7).toHaveLength(4);
    expect(g7).toHaveLength(4);
    expect(e7.map((it) => it.id)).toEqual(['s2-train-e7-01', 's2-train-e7-02', 's2-train-e7-03', 's2-train-e7-04']);
    expect(g7.map((it) => it.id)).toEqual(['s2-train-g7-01', 's2-train-g7-02', 's2-train-g7-03', 's2-train-g7-04']);
    for (const it of [...e7, ...g7]) {
      expect(it.phase).toBe('train');
      expect(it.type).toBe('schulte');
      expect(it.stim.band).toBe(it.id.startsWith('s2-train-e7') ? 'e7' : 'g7');
      expect(it.stim.cols).toBe(7);
      expect(it.stim.rows).toBe(7);
      expect(it.stim.grid).toHaveLength(49);
      expect(it.correct).toHaveLength(49);
      expect(new Set(it.correct).size).toBe(49);
      expect(it.stim.window_ms).toBe(120000);
    }
    expect(e7.every((it) => it.stim.mode === 'ascending')).toBe(true);
    expect(g7.every((it) => it.stim.mode === 'gorbov')).toBe(true);
    // پنجرهٔ ۱۲۰۰۰۰ فقط برای آیتم‌های مرحلهٔ ششم — بقیهٔ بانک همان ۹۰هزار
    const windows = new Set(itemsOf(SCHULTE2_BANK_V110).map((it) => it.stim.window_ms));
    expect([...windows].sort((a, b) => a - b)).toEqual([90000, 120000]);
    expect(itemsOf(SCHULTE2_BANK_V110).filter((it) => it.stim.window_ms === 120000)).toHaveLength(8);
  });

  it('placement بی‌نقطهٔ ثابت در همهٔ ۴۶ آیتم — شامل جدول‌های ۷×۷', () => {
    for (const it of itemsOf(SCHULTE2_BANK_V110)) {
      it.stim.grid.forEach((cell, i) => {
        expect(cell.n === i + 1).toBe(false);
      });
    }
  });

  it('e7 صعودی: مقادیر ۱..۴۹ کامل و correct ترتیب اندیس‌های صعودی', () => {
    for (const it of bandItems(SCHULTE2_BANK_V110, 'e7')) {
      const values = it.stim.grid.map((c) => c.n).sort((x, y) => x - y);
      expect(values).toEqual(Array.from({ length: 49 }, (_, k) => k + 1));
      it.correct.forEach((idx, k) => {
        expect(it.stim.grid[idx].n).toBe(k + 1);
      });
    }
  });

  it('g7 گوربوو: warm ۲۵ و cool ۲۴ — ترتیب warm1، cool24، warm2، cool23…', () => {
    for (const it of bandItems(SCHULTE2_BANK_V110, 'g7')) {
      const warm = it.stim.grid.filter((c) => c.c === 'warm').map((c) => c.n).sort((x, y) => x - y);
      const cool = it.stim.grid.filter((c) => c.c === 'cool').map((c) => c.n).sort((x, y) => x - y);
      expect(warm).toEqual(Array.from({ length: 25 }, (_, k) => k + 1));
      expect(cool).toEqual(Array.from({ length: 24 }, (_, k) => k + 1));
      it.correct.forEach((idx, k) => {
        const cell = it.stim.grid[idx];
        if (k % 2 === 0) {
          expect(cell.c).toBe('warm');
          expect(cell.n).toBe(k / 2 + 1);
        } else {
          expect(cell.c).toBe('cool');
          expect(cell.n).toBe(24 - (k - 1) / 2);
        }
      });
      expect(it.stim.grid[it.correct[0]].n).toBe(1);
      expect(it.stim.grid[it.correct[0]].c).toBe('warm');
    }
  });

  it('بانک ۱ در نسخهٔ ۱٫۱٫۰ دست‌نخورده — هیچ آیتم SCHULTE_BANKS باند ندارد', () => {
    for (const bank of SCHULTE_BANKS) {
      for (const it of itemsOf(bank)) expect('band' in it.stim).toBe(false);
    }
    expect(SCHULTE_BANKS.map((b) => b.version)).toEqual(['1.0.0', '1.0.0']);
  });
});
