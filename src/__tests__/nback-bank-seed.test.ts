import { describe, expect, it } from 'vitest';
import { buildNbackSeedSql, NBACK_BANKS } from '../../scripts/make-nback-seed-sql.mjs';
import type { NbackBank, NbackItem } from '../../scripts/make-nback-seed-sql.mjs';
import { nbackOrderedItems } from '../domain/games/stimulus';
import { GAME_KINDS, NBACK_STAGE_LEVELS } from '../domain/games/registry';

const FISH_KEYS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'teal', 'pink', 'lime', 'indigo'];
const LEVELS = [1, 2, 3];
const CHAINS_PER_LEVEL = 3;

const itemsOf = (bank: NbackBank) => bank.items;
const probesOf = (bank: NbackBank, level: number): NbackItem[] =>
  itemsOf(bank).filter((it) => it.phase === 'probe' && it.stim.n === level);
const trainsOf = (bank: NbackBank, level: number): NbackItem[] =>
  itemsOf(bank).filter((it) => it.phase === 'train' && it.stim.n === level);

function chainsOf(bank: NbackBank, level: number): NbackItem[][] {
  const chains: NbackItem[][] = [];
  let cur: NbackItem[] = [];
  for (const it of probesOf(bank, level)) {
    if (it.stim.rot_start === true) {
      if (cur.length > 0) chains.push(cur);
      cur = [it];
    } else {
      cur.push(it);
    }
  }
  if (cur.length > 0) chains.push(cur);
  return chains;
}

function maxRun(seq: string[]): number {
  let run = 1;
  let max = seq.length === 0 ? 0 : 1;
  for (let i = 1; i < seq.length; i++) {
    run = seq[i] === seq[i - 1] ? run + 1 : 1;
    if (run > max) max = run;
  }
  return max;
}

function flowOf(bank: NbackBank, level: number): NbackItem[] {
  return [...trainsOf(bank, level), ...probesOf(bank, level)];
}

function presentedFor(flow: NbackItem[], trainCount: number, offset: number): NbackItem[] {
  return nbackOrderedItems(flow, { train_count: trainCount, offset });
}

describe('مولد بانک ن‌پشت — قطعیت و شناسنامه (C5)', () => {
  it('buildNbackSeedSql قطعی است — دو اجرای پیاپی یک رشته می‌سازد (بدون Date/Math.random در تولید)', () => {
    const a = buildNbackSeedSql();
    const b = buildNbackSeedSql();
    expect(a).toBe(b);
    expect(a).not.toContain('new Date');
    expect(a).not.toContain('Math.random');
    expect(JSON.stringify(NBACK_BANKS)).toBe(JSON.stringify(NBACK_BANKS));
  });

  it('دو بانک دو باند سنی — شناسنامهٔ بسته به سبک بانک‌های موجود', () => {
    expect(NBACK_BANKS.map((b) => b.package_id)).toEqual(['nback1', 'nback2']);
    for (const bank of NBACK_BANKS) {
      expect(bank.version).toBe('1.0.0');
      expect(bank.status).toBe('published');
      expect(bank.evidence_level).toBe('B');
      expect(bank.dose).toEqual({ days_per_week: 3, minutes: 10, max_missions_per_day: 2, min_weeks: 4 });
      expect(bank.body.tone_rules).toEqual(['no_timer', 'no_rank', 'no_streak', 'no_fail_message']);
      expect(bank.body.mode).toBe('training');
      expect(bank.body.stages_enabled).toBe(true);
      expect(bank.body.mastery).toEqual({ threshold: 65, sessions: 1 });
      const mission = bank.body.missions[0];
      expect(mission.game).toBe('nback');
      expect(mission.metric).toBe('accuracy_nback');
      expect(mission.mastery).toEqual({ threshold: 65, sessions: 1 });
      expect(mission.items.length).toBe(bank.items.length);
      expect(bank.body.parent_copy.before).toContain('نه درمان');
    }
    expect(NBACK_BANKS[0].body.age).toEqual({ min: 4, max: 6 });
    expect(NBACK_BANKS[1].body.age).toEqual({ min: 7, max: 12 });
  });

  it('SQL سه‌گانهٔ رجیستری — فقط-افزودنی، بدون DELETE/DROP، با سنجه و هدف و بسته', () => {
    const sql = buildNbackSeedSql();
    expect(sql).toContain('INSERT OR IGNORE INTO game_metrics');
    expect(sql).toContain('INSERT OR REPLACE INTO game_goals');
    expect(sql).toContain('INSERT OR REPLACE INTO game_packages');
    expect(sql).toContain("('accuracy_nback'");
    expect(sql).toContain("('nback_wm_4_6'");
    expect(sql).toContain("('nback_wm_7_12'");
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/drop\s+table/i);
    for (const m of sql.matchAll(/"window_ms":(\d+)/g)) {
      const w = Number(m[1]);
      expect(w).toBeGreaterThanOrEqual(1000);
      expect(w).toBeLessThanOrEqual(180000);
    }
    for (const m of sql.matchAll(/"phase":"([a-z]+)"/g)) {
      expect(['train', 'probe']).toContain(m[1]);
    }
  });
});

describe('قیدهای محرک بانک ن‌پشت (C5 — نسبت همسان، lure، پیاپی، توزیع، پنجره)', () => {
  it('ساختار هر سطح: سه زنجیرهٔ هم‌طول با rot_start فقط بر سر زنجیره + سه آیتم تمرین', () => {
    for (const bank of NBACK_BANKS) {
      for (const level of LEVELS) {
        const trains = trainsOf(bank, level);
        const chains = chainsOf(bank, level);
        expect(trains.length).toBe(3);
        expect(chains.length).toBe(CHAINS_PER_LEVEL);
        const len = chains[0].length;
        for (const ch of chains) {
          expect(ch.length).toBe(len);
          expect(ch[0].stim.rot_start).toBe(true);
          for (let i = 1; i < ch.length; i++) {
            expect(ch[i].stim.rot_start).toBeUndefined();
          }
        }
        const ids = itemsOf(bank).map((it) => it.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it('کلید همسانی درون زنجیره — match برابر با برابری ماهی n قدم عقب‌تر؛ سر زنجیره همیشه ناهمسان', () => {
    for (const bank of NBACK_BANKS) {
      for (const level of LEVELS) {
        for (const ch of chainsOf(bank, level)) {
          for (let i = 0; i < ch.length; i++) {
            const s = ch[i].stim;
            if (i < level) {
              expect(s.match).toBe(false);
            } else {
              const back = ch[i - level].stim;
              expect(s.match).toBe(back.fish === s.fish);
            }
            expect(ch[i].correct).toBe(s.match ? 0 : 1);
          }
        }
      }
    }
  });

  it('راستیِ حکم‌ها در هر آفست مجاز چرخش — شبیه‌سازی کامل جلسه برای هر سطح', () => {
    for (const bank of NBACK_BANKS) {
      for (const level of LEVELS) {
        const flow = flowOf(bank, level);
        const trainCount = trainsOf(bank, level).length;
        const suffix = flow.slice(trainCount);
        const anchors = suffix
          .map((it, i) => (it.stim.rot_start === true ? i : -1))
          .filter((i) => i >= 0);
        expect(anchors.length).toBe(CHAINS_PER_LEVEL);
        for (const off of anchors) {
          const seq = presentedFor(flow, trainCount, off);
          expect(seq.length).toBe(flow.length);
          const fishes = seq.map((it) => it.stim.fish);
          expect(maxRun(fishes)).toBeLessThanOrEqual(2);
          for (let i = 0; i < seq.length; i++) {
            const s = seq[i].stim;
            if (i < level) {
              expect(s.match).toBe(false);
            } else {
              expect(s.match).toBe(fishes[i] === fishes[i - level]);
            }
          }
        }
      }
    }
  });

  it('نسبت همسان ~۳۰٪ (۷-۱۲) و ~۲۵٪ (۴-۶) روی آیتم‌های پروب', () => {
    const ratios = NBACK_BANKS.map((bank) => {
      const probes = itemsOf(bank).filter((it) => it.phase === 'probe');
      const matches = probes.filter((it) => it.stim.match === true).length;
      return { bank, ratio: matches / probes.length };
    });
    expect(ratios[0].ratio).toBeGreaterThanOrEqual(0.2);
    expect(ratios[0].ratio).toBeLessThanOrEqual(0.3);
    expect(ratios[1].ratio).toBeGreaterThanOrEqual(0.25);
    expect(ratios[1].ratio).toBeLessThanOrEqual(0.35);
    for (const { bank } of ratios) {
      for (const level of LEVELS) {
        const probes = probesOf(bank, level);
        const matches = probes.filter((it) => it.stim.match === true).length;
        expect(matches / probes.length).toBeGreaterThanOrEqual(0.2);
      }
    }
  });

  it('lure ن±۱ در سطوح دو و سه-عقب — ناهمسانی که با ماهیِ یک‌قدم عقب‌تر یکی است', () => {
    for (const bank of NBACK_BANKS) {
      for (const level of [2, 3]) {
        const probes = probesOf(bank, level);
        const nonmatches = probes.filter((it) => it.stim.match === false).length;
        let lures = 0;
        for (let i = 0; i < probes.length; i++) {
          const it = probes[i];
          if (i < level) continue;
          const isLure = it.stim.match === false &&
            it.stim.fish === probes[i - 1].stim.fish &&
            it.stim.fish !== probes[i - level].stim.fish;
          if (isLure) lures += 1;
        }
        expect(lures).toBeGreaterThanOrEqual(1);
        expect(lures / nonmatches).toBeGreaterThanOrEqual(0.1);
        expect(lures / nonmatches).toBeLessThanOrEqual(0.35);
      }
    }
  });

  it('بیش از دو ماهی پیاپی ممنوع — در تمرین و هر زنجیره و هر مرز مجاز', () => {
    for (const bank of NBACK_BANKS) {
      for (const level of LEVELS) {
        expect(maxRun(trainsOf(bank, level).map((it) => it.stim.fish))).toBeLessThanOrEqual(2);
        for (const ch of chainsOf(bank, level)) {
          expect(maxRun(ch.map((it) => it.stim.fish))).toBeLessThanOrEqual(2);
        }
        const chains = chainsOf(bank, level);
        for (const p of chains) {
          for (const c of chains) {
            if (p === c) continue;
            const junction = [...p.slice(-2), ...c.slice(0, 2)].map((it) => it.stim.fish);
            expect(maxRun(junction)).toBeLessThanOrEqual(2);
          }
          const junctionTrain = [...trainsOf(bank, level).slice(-2), ...p.slice(0, 2)].map((it) => it.stim.fish);
          expect(maxRun(junctionTrain)).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it('توزیع متوازن ده ماهی — هر ده کلید حاضرند و پراکندگی ≤ ۳', () => {
    for (const bank of NBACK_BANKS) {
      const counts = FISH_KEYS.map((f) => itemsOf(bank).filter((it) => it.stim.fish === f).length);
      for (const c of counts) expect(c).toBeGreaterThanOrEqual(1);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(3);
    }
  });

  it('پنجرهٔ پله‌ای درون بازهٔ مرجع هر باند (اصلاح C8) — و پوشش سطح هر مرحلهٔ نردبان', () => {
    const caps = { nback1: 3800, nback2: 3400 } as Record<string, number>;
    for (const bank of NBACK_BANKS) {
      const cap = caps[bank.package_id];
      for (const it of itemsOf(bank)) {
        expect(it.stim.window_ms).toBeGreaterThanOrEqual(1000);
        expect(it.stim.window_ms).toBeLessThanOrEqual(cap);
        expect(it.type).toBe('nback');
        expect(it.options.map((o) => o.label)).toEqual(['همان است', 'فرق دارد']);
        expect(it.prompt).toContain('عقب‌تر');
      }
      for (const level of LEVELS) {
        const wins = new Set(probesOf(bank, level).map((it) => it.stim.window_ms));
        expect(wins.size).toBe(1);
      }
    }
    for (const band of ['4-6', '7-12'] as const) {
      const bank = band === '4-6' ? NBACK_BANKS[0] : NBACK_BANKS[1];
      for (const st of GAME_KINDS.nback.stageList(band)) {
        const level = NBACK_STAGE_LEVELS[st.id];
        expect(trainsOf(bank, level).length).toBeGreaterThanOrEqual(1);
        expect(probesOf(bank, level).length).toBeGreaterThanOrEqual(6);
      }
    }
  });
});
