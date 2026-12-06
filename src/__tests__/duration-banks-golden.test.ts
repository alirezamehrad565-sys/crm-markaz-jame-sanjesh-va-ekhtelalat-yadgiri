import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAME_KINDS } from '../domain/games/registry';
import {
  buildNumlineSeedSql,
  buildNumlineDurationSeedSql,
  NUMLINE_BANK,
  NUMLINE_DURATION_BANK
} from '../../scripts/make-numline-seed-sql.mjs';
import {
  buildNumcompareSeedSql,
  buildNumcompareDurationSeedSql,
  NUMCOMPARE_BANKS,
  NUMCOMPARE_DURATION_BANK
} from '../../scripts/make-numcompare-seed-sql.mjs';
import {
  buildMathfactsSeedSql,
  buildMathfactsDurationSeedSql,
  MATHFACTS_BANKS,
  MATHFACTS_DURATION_BANK
} from '../../scripts/make-mathfacts-seed-sql.mjs';
import {
  buildFlankerSeedSql,
  buildFlankerDurationSeedSql,
  FLANKER_BANKS,
  FLANKER_DURATION_BANK
} from '../../scripts/make-flanker-seed-sql.mjs';
import {
  buildStroopSeedSql,
  buildStroopDurationSeedSql,
  STROOP_BANKS,
  STROOP_DURATION_BANK
} from '../../scripts/make-stroop-seed-sql.mjs';
import {
  buildScanSeedSql,
  buildScanDurationSeedSql,
  SWARM_BANKS,
  SWARM_DURATION_BANK
} from '../../scripts/make-scan-seed-sql.mjs';
import {
  buildAttention2SeedSql,
  ATTENTION2_BASE_BODY,
  ATTENTION2_DURATION_BODY
} from '../../scripts/make-attention2-seed-sql.mjs';

const ROOT = join(__dirname, '../..');

const MIGRATIONS: Array<{ n: string; file: string; build: () => string }> = [
  { n: '0153', file: '0153_numline_bank_duration.sql', build: buildNumlineDurationSeedSql },
  { n: '0154', file: '0154_numcompare_bank_duration.sql', build: buildNumcompareDurationSeedSql },
  { n: '0155', file: '0155_mathfacts_bank_duration.sql', build: buildMathfactsDurationSeedSql },
  { n: '0156', file: '0156_flanker_bank_duration.sql', build: buildFlankerDurationSeedSql },
  { n: '0157', file: '0157_stroop_bank_duration.sql', build: buildStroopDurationSeedSql },
  { n: '0158', file: '0158_swarm_bank_duration.sql', build: buildScanDurationSeedSql },
  { n: '0159', file: '0159_attention_bank_duration.sql', build: buildAttention2SeedSql }
];

type AnySeedBank = { body: { missions: ReadonlyArray<{ items: ReadonlyArray<unknown> }> } };
const missionOf = (bank: AnySeedBank) =>
  bank.body.missions[0] as { items: Array<Record<string, unknown>> };
const itemsOf = (bank: AnySeedBank) => missionOf(bank).items;

function stageCountsOf(kind: keyof typeof GAME_KINDS, items: Array<Record<string, unknown>>): Record<string, number> {
  const spec = GAME_KINDS[kind];
  const out: Record<string, number> = {};
  for (const stage of spec.stageList('7-12')) {
    out[stage.id] = items.filter((it) => spec.itemInStage(it as never, stage.id)).length;
  }
  return out;
}

function expectGrowth(oldCounts: Record<string, number>, newCounts: Record<string, number>, minGrowth: number) {
  expect(Object.keys(oldCounts).sort()).toEqual(Object.keys(newCounts).sort());
  for (const stageId of Object.keys(oldCounts)) {
    expect(newCounts[stageId]).toBeGreaterThan(oldCounts[stageId]);
    expect(newCounts[stageId] / oldCounts[stageId]).toBeGreaterThanOrEqual(minGrowth);
  }
}

describe('گیت طلایی موج افزایش زمان تمرین‌ها (0153..0159 ↔ مولدهای نسخه‌دار)', () => {
  it('خروجی هر مولد هم‌بایت با مایگریشن خودش است و قطعی می‌ماند (بدون Date/Math.random)', () => {
    for (const m of MIGRATIONS) {
      const sql = m.build();
      expect(sql).toBe(readFileSync(join(ROOT, 'migrations', m.file), 'utf8'));
      expect(m.build()).toBe(sql);
      expect(sql).not.toContain('Math.random');
      expect(sql).not.toContain('new Date');
    }
  });

  it('همهٔ مایگریشن‌های موج فقط-افزودنی‌اند: سربرگ درست، یک INSERT OR REPLACE بسته، بدون حذف و بدون بازنشستگی', () => {
    for (const m of MIGRATIONS) {
      const sql = m.build();
      expect(sql.startsWith('-- ' + m.n)).toBe(true);
      expect(sql).toContain(m.file);
      expect((sql.match(/INSERT OR REPLACE INTO game_packages/g) ?? []).length).toBe(1);
      expect(sql).not.toMatch(/delete/i);
      expect(sql).not.toMatch(/retire/i);
      expect(sql).not.toMatch(/\bdrop\b/i);
    }
  });

  it('دوز جدید هر بسته minutes:15 می‌گوید و ردیف هدف با UPDATE گارددار به همان بسته می‌ماند', () => {
    expect(NUMLINE_DURATION_BANK.dose.minutes).toBe(15);
    expect(NUMCOMPARE_DURATION_BANK.dose.minutes).toBe(15);
    expect(MATHFACTS_DURATION_BANK.dose.minutes).toBe(15);
    expect(FLANKER_DURATION_BANK.dose.minutes).toBe(15);
    expect(STROOP_DURATION_BANK.dose.minutes).toBe(15);
    expect(SWARM_DURATION_BANK.dose.minutes).toBe(15);
    for (const m of MIGRATIONS) {
      const sql = m.build();
      expect((sql.match(/UPDATE game_goals SET package_id = '/g) ?? []).length).toBeGreaterThan(0);
      expect(sql).toContain("AND package_id <> '");
    }
  });

  it('numline1@1.2.0 — بانک ۷۵ آیتمی؛ ۴۲ آیتم 1.1.0 عیناً می‌ماند و بار هر مرحله ۱٫۸ برابر می‌شود', () => {
    expect(NUMLINE_DURATION_BANK.package_id).toBe('numline1');
    expect(NUMLINE_DURATION_BANK.version).toBe('1.2.0');
    const dur = itemsOf(NUMLINE_DURATION_BANK) as unknown as Array<{ id: string; phase: string; correct: number; tolerance: number; range: [number, number] }>;
    const base = itemsOf(NUMLINE_BANK) as unknown as Array<{ id: string; phase: string; correct: number; tolerance: number; range: [number, number] }>;
    expect(base).toHaveLength(42);
    expect(dur).toHaveLength(75);
    expect(dur.filter((it) => it.phase === 'train')).toHaveLength(60);
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(15);
    for (const band of ['a', 'b', 'c', 'd', 'e']) {
      const bandDur = dur.filter((it) => it.id[1] === band);
      expect(bandDur.filter((it) => it.phase === 'train')).toHaveLength(12);
      expect(bandDur.filter((it) => it.phase === 'probe')).toHaveLength(3);
    }
    for (const baseItem of base) {
      const keep = dur.find((it) => it.id === baseItem.id);
      expect(keep).toBeDefined();
      expect(keep!.correct).toBe(baseItem.correct);
      expect(keep!.tolerance).toBe(baseItem.tolerance);
      expect(keep!.range).toEqual(baseItem.range);
    }
    // بی‌تکراری عدد درون باندهای b تا e؛ باند a تکرار با فاصلهٔ دست‌کم سه موقعیت
    for (const band of ['b', 'c', 'd', 'e']) {
      const nums = dur.filter((it) => it.id[1] === band).map((it) => it.correct);
      expect(new Set(nums).size).toBe(nums.length);
    }
    const aStream = dur.filter((it) => it.id[1] === 'a').map((it) => it.correct);
    for (let i = 3; i < aStream.length; i++) {
      expect(aStream.slice(i - 3, i)).not.toContain(aStream[i]);
    }
    // پروب‌ها در انتهای مأموریت
    expect(dur.slice(-15).every((it) => it.phase === 'probe')).toBe(true);
    const oldCounts = stageCountsOf('numline', base as never);
    const newCounts = stageCountsOf('numline', dur as never);
    expect(oldCounts).toEqual({ s1: 8, s2: 16, s3: 24, s4: 32, s5: 32, s6: 42 });
    expect(newCounts).toEqual({ s1: 15, s2: 30, s3: 45, s4: 60, s5: 60, s6: 75 });
    expectGrowth(oldCounts, newCounts, 1.5);
  });

  it('numcompare1@1.1.0 — بانک ۴۸ آیتمی؛ ۳۲ آیتم 1.0.0 عیناً می‌ماند و بار هر مرحله ۱٫۳۸+ برابر', () => {
    expect(NUMCOMPARE_DURATION_BANK.version).toBe('1.1.0');
    const base = itemsOf(NUMCOMPARE_BANKS[0]) as Array<{ id: string; phase: string; correct: number; stim: Record<string, unknown> }>;
    const dur = itemsOf(NUMCOMPARE_DURATION_BANK) as Array<{ id: string; phase: string; correct: number; stim: Record<string, unknown> }>;
    expect(base).toHaveLength(32);
    expect(dur).toHaveLength(48);
    expect(dur.filter((it) => it.phase === 'train')).toHaveLength(40);
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(8);
    for (const baseItem of base) {
      const keep = dur.find((it) => it.id === baseItem.id);
      expect(keep).toBeDefined();
      expect(keep!.correct).toBe(baseItem.correct);
      expect(JSON.stringify(keep!.stim)).toBe(JSON.stringify(baseItem.stim));
    }
    for (const band of ['a', 'b', 'c', 'd']) {
      expect(dur.filter((it) => it.stim.band === band && it.phase === 'train')).toHaveLength(10);
    }
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(8);
    expect(dur.slice(-8).every((it) => it.phase === 'probe')).toBe(true);
    const mission = missionOf(NUMCOMPARE_DURATION_BANK) as unknown as { probe: { items: number } };
    expect(mission.probe).toEqual({ items: 8, feedback: false, position: 'end' });
    const oldCounts = stageCountsOf('numcompare', base as never);
    const newCounts = stageCountsOf('numcompare', dur as never);
    expect(oldCounts).toEqual({ s1: 13, s2: 20, s3: 26, s4: 32, s5: 32 });
    expect(newCounts).toEqual({ s1: 18, s2: 28, s3: 38, s4: 48, s5: 48 });
    expectGrowth(oldCounts, newCounts, 1.3);
  });

  it('mathfacts1@1.1.0 — بانک ۴۸ آیتمی؛ ۳۲ آیتم 1.0.0 عیناً می‌ماند و بار هر مرحله ۱٫۳۸+ برابر', () => {
    expect(MATHFACTS_DURATION_BANK.version).toBe('1.1.0');
    const base = itemsOf(MATHFACTS_BANKS[0]) as Array<{ id: string; phase: string; correct: number; stim: Record<string, unknown> }>;
    const dur = itemsOf(MATHFACTS_DURATION_BANK) as Array<{ id: string; phase: string; correct: number; stim: Record<string, unknown> }>;
    expect(base).toHaveLength(32);
    expect(dur).toHaveLength(48);
    expect(dur.filter((it) => it.phase === 'train')).toHaveLength(40);
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(8);
    for (const baseItem of base) {
      const keep = dur.find((it) => it.id === baseItem.id);
      expect(keep).toBeDefined();
      expect(keep!.correct).toBe(baseItem.correct);
      expect(JSON.stringify(keep!.stim)).toBe(JSON.stringify(baseItem.stim));
    }
    for (const band of ['a', 'b', 'c', 'd']) {
      expect(dur.filter((it) => it.stim.band === band && it.phase === 'train')).toHaveLength(10);
    }
    expect(dur.slice(-8).every((it) => it.phase === 'probe')).toBe(true);
    const mission = missionOf(MATHFACTS_DURATION_BANK) as unknown as { probe: { items: number } };
    expect(mission.probe).toEqual({ items: 8, feedback: false, position: 'end' });
    for (const it of dur) {
      expect((it.stim as { window_ms: number }).window_ms).toBeGreaterThanOrEqual(6000);
      expect((it.stim as { window_ms: number }).window_ms).toBeLessThanOrEqual(15000);
    }
    const oldCounts = stageCountsOf('mathfacts', base as never);
    const newCounts = stageCountsOf('mathfacts', dur as never);
    expect(oldCounts).toEqual({ s1: 13, s2: 20, s3: 26, s4: 32, s5: 32 });
    expect(newCounts).toEqual({ s1: 18, s2: 28, s3: 38, s4: 48, s5: 48 });
    expectGrowth(oldCounts, newCounts, 1.3);
  });

  it('flanker1@1.1.0 — بانک ۵۴ آیتمی؛ پنجرهٔ محرک بلندتر و بار هر مرحله ۱٫۳+ برابر', () => {
    expect(FLANKER_DURATION_BANK.version).toBe('1.1.0');
    const base = itemsOf(FLANKER_BANKS[0]) as Array<{ id: string; phase: string; correct: number; stim: { arrows: string[]; window_ms: number; band: string } }>;
    const dur = itemsOf(FLANKER_DURATION_BANK) as Array<{ id: string; phase: string; correct: number; stim: { arrows: string[]; window_ms: number; band: string } }>;
    expect(base).toHaveLength(36);
    expect(dur).toHaveLength(54);
    expect(dur.filter((it) => it.phase === 'train')).toHaveLength(42);
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(12);
    for (const baseItem of base) {
      const keep = dur.find((it) => it.id === baseItem.id);
      expect(keep).toBeDefined();
      expect(keep!.correct).toBe(baseItem.correct);
      expect(keep!.stim.arrows).toEqual(baseItem.stim.arrows);
      expect(keep!.stim.window_ms).toBeGreaterThan(baseItem.stim.window_ms);
    }
    const windows: Record<string, number> = { a: 4200, b: 3800, c: 3600, d: 3200, p: 3600 };
    for (const it of dur) {
      expect(it.stim.window_ms).toBe(windows[it.stim.band]);
      expect(it.stim.window_ms).toBeLessThanOrEqual(8000);
    }
    expect(dur.slice(-12).every((it) => it.phase === 'probe')).toBe(true);
    const oldCounts = stageCountsOf('flanker', base as never);
    const newCounts = stageCountsOf('flanker', dur as never);
    expect(oldCounts).toEqual({ s1: 18, s2: 24, s3: 30, s4: 36, s5: 36 });
    expect(newCounts).toEqual({ s1: 24, s2: 34, s3: 44, s4: 54, s5: 54 });
    expectGrowth(oldCounts, newCounts, 1.3);
  });

  it('stroop1@1.2.0 — بانک ۵۴ آیتمی؛ پنجرهٔ محرک بلندتر و بار هر مرحله ۱٫۵+ برابر', () => {
    expect(STROOP_DURATION_BANK.version).toBe('1.2.0');
    const base = itemsOf(STROOP_BANKS[0]) as Array<{ id: string; phase: string; correct: number; options: string[]; stim: { word: string; ink: string; window_ms: number; band: string } }>;
    const dur = itemsOf(STROOP_DURATION_BANK) as Array<{ id: string; phase: string; correct: number; options: string[]; stim: { word: string; ink: string; window_ms: number; band: string } }>;
    expect(base).toHaveLength(34);
    expect(dur).toHaveLength(54);
    expect(dur.filter((it) => it.phase === 'train')).toHaveLength(42);
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(12);
    for (const baseItem of base) {
      const keep = dur.find((it) => it.id === baseItem.id);
      expect(keep).toBeDefined();
      expect(keep!.correct).toBe(baseItem.correct);
      expect(keep!.options).toEqual(baseItem.options);
      expect(keep!.stim.word).toBe(baseItem.stim.word);
      expect(keep!.stim.ink).toBe(baseItem.stim.ink);
      expect(keep!.stim.window_ms).toBeGreaterThan(baseItem.stim.window_ms);
    }
    const windows: Record<string, number> = { a: 3800, b: 3500, c: 3200, d: 3000, p: 3400 };
    for (const it of dur) {
      expect(it.stim.window_ms).toBe(windows[it.stim.band]);
      expect(it.stim.window_ms).toBeLessThanOrEqual(8000);
    }
    expect(dur.slice(-12).every((it) => it.phase === 'probe')).toBe(true);
    const oldCounts = stageCountsOf('stroop', base as never);
    const newCounts = stageCountsOf('stroop', dur as never);
    expect(oldCounts).toEqual({ s1: 16, s2: 22, s3: 28, s4: 34, s5: 34 });
    expect(newCounts).toEqual({ s1: 24, s2: 34, s3: 44, s4: 54, s5: 54 });
    expectGrowth(oldCounts, newCounts, 1.5);
  });

  it('swarm1@1.1.0 — بانک ۴۷ موجی؛ پنجرهٔ موج بلندتر یا برابر و بار هر مرحله ۱٫۲۵+ برابر', () => {
    expect(SWARM_DURATION_BANK.version).toBe('1.1.0');
    const base = itemsOf(SWARM_BANKS[0]) as Array<{ id: string; phase: string; correct: number[]; stim: { tiles: number[]; wave_ms: number } }>;
    const dur = itemsOf(SWARM_DURATION_BANK) as Array<{ id: string; phase: string; correct: number[]; stim: { tiles: number[]; wave_ms: number } }>;
    expect(base).toHaveLength(34);
    expect(dur).toHaveLength(47);
    expect(dur.filter((it) => it.phase === 'train')).toHaveLength(37);
    expect(dur.filter((it) => it.phase === 'probe')).toHaveLength(10);
    for (const baseItem of base) {
      const keep = dur.find((it) => it.id === baseItem.id);
      expect(keep).toBeDefined();
      expect(keep!.correct).toEqual(baseItem.correct);
      expect(keep!.stim.tiles).toEqual(baseItem.stim.tiles);
      expect(keep!.stim.wave_ms).toBeGreaterThanOrEqual(baseItem.stim.wave_ms);
    }
    const waveMs = new Set(dur.map((it) => it.stim.wave_ms));
    for (const ms of waveMs) expect(ms).toBeLessThanOrEqual(30000);
    expect(waveMs).toEqual(new Set([22000, 19000, 17000, 15000]));
    expect(dur.slice(-10).every((it) => it.phase === 'probe')).toBe(true);
    const oldCounts = stageCountsOf('scan', base as never);
    const newCounts = stageCountsOf('scan', dur as never);
    expect(oldCounts).toEqual({ s1: 16, s2: 22, s3: 28, s4: 34, s5: 34 });
    expect(newCounts).toEqual({ s1: 20, s2: 29, s3: 38, s4: 47, s5: 47 });
    expectGrowth(oldCounts, newCounts, 1.25);
  });

  it('attention2@1.3.0 — شش مأموریت پربارتر؛ ۱۴۸ آیتم 1.2.0 عیناً می‌ماند و پنجرهٔ سطوح ثابت است', () => {
    const baseMissions = ATTENTION2_BASE_BODY.missions;
    const durMissions = ATTENTION2_DURATION_BODY.missions;
    expect(durMissions.map((m) => m.id)).toEqual(baseMissions.map((m) => m.id));
    const expectedTotals: Record<string, number> = {
      gonogo_l1: 28, gonogo_l2: 35, gonogo_l3: 35, gonogo_l4: 38, gonogo_l5: 38, gonogo_l6: 41
    };
    const expectedProbes: Record<string, number> = {
      gonogo_l1: 10, gonogo_l2: 14, gonogo_l3: 14, gonogo_l4: 14, gonogo_l5: 14, gonogo_l6: 16
    };
    for (const baseMission of baseMissions) {
      const durMission = durMissions.find((m) => m.id === baseMission.id)!;
      expect(durMission.items).toHaveLength(expectedTotals[baseMission.id]);
      expect(durMission.probe.items).toBe(expectedProbes[baseMission.id]);
      expect(durMission.items.filter((it) => it.phase === 'probe')).toHaveLength(expectedProbes[baseMission.id]);
      expect(durMission.items.slice(-expectedProbes[baseMission.id]).every((it) => it.phase === 'probe')).toBe(true);
      // آیتم‌های پایه عیناً می‌مانند
      for (const baseItem of baseMission.items) {
        const keep = durMission.items.find((it) => it.id === baseItem.id);
        expect(keep).toBeDefined();
        expect(JSON.stringify(keep)).toBe(JSON.stringify(baseItem));
      }
      // پنجرهٔ سطح ثابت (اهرم سختی گو/نوگو بانک نیست که دست بخورد)
      const win = new Set(durMission.items.map((it) => it.stim.window_ms));
      expect(win.size).toBe(1);
      // نسبت گو در آموزش در نوار ~۷۵٪ می‌ماند
      const train = durMission.items.filter((it) => it.phase === 'train');
      const goShare = train.filter((it) => it.correct_touch === true).length / train.length;
      expect(goShare).toBeGreaterThan(0.6);
      expect(goShare).toBeLessThan(0.85);
      // هیچ الگوی شکل/رنگ تازه‌ای وارد نشده است
      const baseKeys = new Set(baseMission.items.map((it) => it.stim.shape + ':' + it.stim.color + ':' + String(it.correct_touch)));
      for (const it of durMission.items) {
        expect(baseKeys.has(it.stim.shape + ':' + it.stim.color + ':' + String(it.correct_touch))).toBe(true);
      }
    }
    const baseTotal = baseMissions.reduce((a, m) => a + m.items.length, 0);
    const durTotal = durMissions.reduce((a, m) => a + m.items.length, 0);
    expect(baseTotal).toBe(148);
    expect(durTotal).toBe(215);
    for (const baseMission of baseMissions) {
      const durMission = durMissions.find((m) => m.id === baseMission.id)!;
      expect(durMission.items.length / baseMission.items.length).toBeGreaterThanOrEqual(1.4);
    }
  });
});
