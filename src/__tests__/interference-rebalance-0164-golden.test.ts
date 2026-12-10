import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { GAME_KINDS } from '../domain/games/registry';
import {
  buildInterferenceRebalance164Sql,
  LEDGER_MAX,
  INTERFERENCE_BANKS
} from '../../scripts/make-interference-rebalance-164.mjs';
import { FLANKER_BANKS, FLANKER_DURATION_BANK, FLANKER_INTERFERENCE_BANK } from '../../scripts/make-flanker-seed-sql.mjs';
import { STROOP_BANKS, STROOP_DURATION_BANK, STROOP_INTERFERENCE_BANK } from '../../scripts/make-stroop-seed-sql.mjs';
import {
  scoreAttempt,
  interferenceAccepted,
  interferenceCongruentCountOf,
  computeMetricValue,
  INTERFERENCE_MIN_CONGRUENT_RT,
  type ScoredAttempt
} from '../domain/games/pure';
import type { MissionItem, MissionConfig } from '../domain/games/types';
import { aggregateActivity, scoreActivityForAge, activityLineFa } from '../domain/games/results';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

const MIGRATION = join(__dirname, '../../migrations/0164_interference_probe_rebalance.sql');

type AnyBank = {
  package_id: string;
  version: string;
  status: string;
  dose: { minutes: number };
  body: { missions: Array<{ items: Array<Record<string, unknown>> }> };
};

const itemsOf = (bank: AnyBank) => bank.body.missions[0].items as unknown as Array<Record<string, any>>;
const probesOf = (bank: AnyBank) => itemsOf(bank).filter((it) => it.phase === 'probe');
const isCong = (it: Record<string, any>) => it.stim.congruent === true || it.stim.cond === 'congruent';

function stageCountsOf(kind: 'flanker' | 'stroop', items: Array<Record<string, unknown>>): Record<string, number> {
  const spec = GAME_KINDS[kind];
  const out: Record<string, number> = {};
  for (const stage of spec.stageList('7-12')) {
    out[stage.id] = items.filter((it) => spec.itemInStage(it as never, stage.id)).length;
  }
  return out;
}

function scoredOf(kind: 'flanker' | 'stroop', bank: AnyBank, opts?: { missCongruent?: number }): ScoredAttempt[] {
  const mission = bank.body.missions[0] as unknown as MissionConfig;
  let missed = 0;
  return (probesOf(bank) as unknown as MissionItem[]).map((item) => {
    const stim = (item.stim ?? {}) as { congruent?: boolean; cond?: string };
    const congruent = stim.congruent === true || stim.cond === 'congruent';
    const miss = opts?.missCongruent && congruent && missed++ < opts.missCongruent;
    const wrong = item.type === 'flanker'
      ? { option: ((item.correct as number) + 1) % 2 }
      : { option: ((item.correct as number) + 1) % ((item.options as unknown as string[]).length) };
    return scoreAttempt(item, mission, miss ? wrong : { option: item.correct }, 800);
  });
}

function lineOf(kind: 'flanker' | 'stroop', bank: AnyBank, opts?: { missCongruent?: number }): string {
  const scored = scoredOf(kind, bank, opts);
  const aggregate = aggregateActivity({ kind, mission_ref: 'm1', mission_title_fa: null, scored, evidence: [], stage: null });
  return activityLineFa(scoreActivityForAge(aggregate, 8));
}

const PKG_DDL = `CREATE TABLE game_packages (
  id TEXT NOT NULL,
  version TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  evidence_level TEXT NOT NULL CHECK (evidence_level IN ('A','B','C')),
  dose_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  body_json TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, version)
);`;
const GOAL_DDL = `CREATE TABLE game_goals (
  id TEXT PRIMARY KEY,
  title_fa TEXT NOT NULL,
  package_id TEXT,
  metric_id TEXT NOT NULL,
  age_min INTEGER,
  age_max INTEGER
);`;

type SqliteDb = InstanceType<typeof import('node:sqlite').DatabaseSync>;

function freshDb(): SqliteDb {
  const db = new DatabaseSync(':memory:');
  db.exec(PKG_DDL);
  db.exec(GOAL_DDL);
  const pkg = db.prepare(
    `INSERT INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json) VALUES (?, ?, 'عنوان', 'B', '{}', 'published', ?)`
  );
  pkg.run('flanker1', '1.0.0', JSON.stringify(FLANKER_BANKS[0].body));
  pkg.run('flanker1', '1.1.0', JSON.stringify(FLANKER_DURATION_BANK.body));
  pkg.run('stroop1', '1.1.0', JSON.stringify(STROOP_BANKS[0].body));
  pkg.run('stroop1', '1.2.0', JSON.stringify(STROOP_DURATION_BANK.body));
  db.prepare(`INSERT INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES (?, ?, ?, ?, 4, 12)`)
    .run('flanker_attention', 'هدف فلانکر', 'flanker1', 'accuracy_flanker');
  db.prepare(`INSERT INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES (?, ?, ?, ?, 4, 12)`)
    .run('stroop_attention', 'هدف استروپ', 'stroop1', 'accuracy_stroop');
  return db;
}

const rowsOf = (db: SqliteDb) =>
  db.prepare('SELECT id, version, status, body_json FROM game_packages ORDER BY id, version').all() as Array<{
    id: string; version: string; status: string; body_json: string;
  }>;

describe('گیت طلایی موج گسترش بانک تداخل — 0164_interference_probe_rebalance.sql ↔ make-interference-rebalance-164.mjs', () => {
  it('خروجی مولد هم‌بایت با فایل مایگریشن 0164 است و قطعی می‌ماند', () => {
    const sql = buildInterferenceRebalance164Sql();
    expect(sql).toBe(readFileSync(MIGRATION, 'utf8'));
    expect(buildInterferenceRebalance164Sql()).toBe(sql);
    expect(sql).not.toContain('Math.random');
    expect(sql).not.toContain('new Date');
    expect(LEDGER_MAX).toBe('0163_retire_gonogo_bank.sql');
  });

  it('مایگریشن فقط-افزودنی است — سربرگ درست، یک INSERT OR REPLACE دو ردیفه، بدون حذف و بدون بازنشستگی', () => {
    const sql = buildInterferenceRebalance164Sql();
    expect(sql.startsWith('-- 0164')).toBe(true);
    expect(sql).toContain('0164_interference_probe_rebalance.sql');
    expect((sql.match(/INSERT OR REPLACE INTO game_packages/g) ?? []).length).toBe(1);
    expect(sql).not.toMatch(/delete/i);
    expect(sql).not.toMatch(/retire/i);
    expect(sql).not.toMatch(/\bdrop\b/i);
    for (const goal of ['flanker_attention', 'stroop_attention']) {
      expect(sql).toContain(`UPDATE game_goals SET package_id = '`);
      expect(sql).toContain(`WHERE id = '${goal}' AND package_id <> '`);
    }
  });

  it('flanker1@1.2.0 — بانک ۶۶ آیتمی؛ ۵۴ آیتم 1.1.0 عیناً می‌ماند و پروب ۲۴ آیتمی تراز ۱۲/۱۲ می‌گیرد', () => {
    expect(FLANKER_INTERFERENCE_BANK.version).toBe('1.2.0');
    expect(FLANKER_INTERFERENCE_BANK.status).toBe('published');
    const old = itemsOf(FLANKER_DURATION_BANK as unknown as AnyBank);
    const items = itemsOf(FLANKER_INTERFERENCE_BANK as unknown as AnyBank);
    expect(items).toHaveLength(66);
    expect(items.filter((it) => it.phase === 'train')).toHaveLength(42);
    const probes = probesOf(FLANKER_INTERFERENCE_BANK as unknown as AnyBank);
    expect(probes).toHaveLength(24);
    expect(probes.filter(isCong)).toHaveLength(12);
    expect(probes.filter((it) => !isCong(it))).toHaveLength(12);
    for (let i = 0; i < old.length; i++) {
      expect(JSON.stringify(items[i])).toBe(JSON.stringify(old[i]));
    }
    expect(items.slice(-24).every((it) => it.phase === 'probe')).toBe(true);
    expect(probes.slice(12).map((it) => it.id)).toEqual(['flp13', 'flp14', 'flp15', 'flp16', 'flp17', 'flp18', 'flp19', 'flp20', 'flp21', 'flp22', 'flp23', 'flp24']);
    const windows: Record<string, number> = { a: 4200, b: 3800, c: 3600, d: 3200, p: 3600 };
    for (const it of items) {
      const stim = it.stim as { window_ms: number; band: string };
      expect(stim.window_ms).toBe(windows[stim.band]);
      expect(stim.window_ms).toBeLessThanOrEqual(8000);
      expect(stim.band === 'p' || it.phase === 'train').toBe(true);
    }
    expect(stageCountsOf('flanker', items)).toEqual({ s1: 36, s2: 46, s3: 56, s4: 66, s5: 66 });
    expect(stageCountsOf('flanker', old)).toEqual({ s1: 24, s2: 34, s3: 44, s4: 54, s5: 54 });
  });

  it('stroop1@1.3.0 — بانک ۶۶ آیتمی؛ ۵۴ آیتم 1.2.0 عیناً می‌ماند و پروب ۲۴ آیتمی تراز ۱۲/۱۲ می‌گیرد', () => {
    expect(STROOP_INTERFERENCE_BANK.version).toBe('1.3.0');
    expect(STROOP_INTERFERENCE_BANK.status).toBe('published');
    const old = itemsOf(STROOP_DURATION_BANK as unknown as AnyBank);
    const items = itemsOf(STROOP_INTERFERENCE_BANK as unknown as AnyBank);
    expect(items).toHaveLength(66);
    expect(items.filter((it) => it.phase === 'train')).toHaveLength(42);
    const probes = probesOf(STROOP_INTERFERENCE_BANK as unknown as AnyBank);
    expect(probes).toHaveLength(24);
    expect(probes.filter(isCong)).toHaveLength(12);
    expect(probes.filter((it) => !isCong(it))).toHaveLength(12);
    for (let i = 0; i < old.length; i++) {
      expect(JSON.stringify(items[i])).toBe(JSON.stringify(old[i]));
    }
    expect(items.slice(-24).every((it) => it.phase === 'probe')).toBe(true);
    expect(probes.slice(12).map((it) => it.id)).toEqual(['stp13', 'stp14', 'stp15', 'stp16', 'stp17', 'stp18', 'stp19', 'stp20', 'stp21', 'stp22', 'stp23', 'stp24']);
    for (const it of probes) {
      expect([4, 6]).toContain((it.options as string[]).length);
      expect((it.stim as { window_ms: number }).window_ms).toBe(3400);
      expect(typeof (it.stim as { congruent: boolean }).congruent).toBe('boolean');
      expect((it.options as string[])[it.correct as number]).toBeTruthy();
    }
    expect(stageCountsOf('stroop', items)).toEqual({ s1: 36, s2: 46, s3: 56, s4: 66, s5: 66 });
    expect(stageCountsOf('stroop', old)).toEqual({ s1: 24, s2: 34, s3: 44, s4: 54, s5: 54 });
  });

  it('گیت ۸ (G5/D3.1) روی نشست کامل هر دو بانک تازه برقرار می‌شود — تداخل معتبر و بدون برچسب', () => {
    expect(INTERFERENCE_MIN_CONGRUENT_RT).toBe(8);
    for (const [kind, bank] of [['flanker', FLANKER_INTERFERENCE_BANK], ['stroop', STROOP_INTERFERENCE_BANK]] as const) {
      const scored = scoredOf(kind, bank as unknown as AnyBank);
      expect(interferenceCongruentCountOf(scored)).toBe(12);
      expect(computeMetricValue('interference_congruent_n', scored)).toBe(12);
      expect(interferenceAccepted(scored)).toBe(true);
      expect(computeMetricValue('interference_ms', scored)).not.toBeNull();
      const line = lineOf(kind, bank as unknown as AnyBank);
      expect(line).toContain('هزینهٔ تداخل');
      expect(line).not.toContain('نامعتبر — نمونهٔ کم');
    }
  });

  it('حاشیهٔ اطمینان: با چهار خطای هم‌خوان شمار سنجش‌پذیر دقیقاً ۸ می‌ماند و گیت هنوز پابرجاست', () => {
    const scored = scoredOf('flanker', FLANKER_INTERFERENCE_BANK as unknown as AnyBank, { missCongruent: 4 });
    expect(interferenceCongruentCountOf(scored)).toBe(INTERFERENCE_MIN_CONGRUENT_RT);
    expect(interferenceAccepted(scored)).toBe(true);
    const over = scoredOf('flanker', FLANKER_INTERFERENCE_BANK as unknown as AnyBank, { missCongruent: 5 });
    expect(interferenceCongruentCountOf(over)).toBe(7);
    expect(interferenceAccepted(over)).toBe(false);
  });

  it('نشست کوتاه قدیمی روی نسخه‌های پیشین همچنان صادقانه «نامعتبر — نمونهٔ کم» می‌گیرد و تداخل از نمرهٔ مرکب حذف می‌ماند', () => {
    for (const [kind, bank, n] of [['flanker', FLANKER_DURATION_BANK, 6], ['stroop', STROOP_DURATION_BANK, 3]] as const) {
      const scored = scoredOf(kind, bank as unknown as AnyBank);
      expect(interferenceCongruentCountOf(scored)).toBe(n);
      expect(interferenceAccepted(scored)).toBe(false);
      const aggregate = aggregateActivity({ kind, mission_ref: 'm1', mission_title_fa: null, scored, evidence: [], stage: null });
      const aged = scoreActivityForAge(aggregate, 8);
      const line = activityLineFa(aged);
      expect(line).toContain('نامعتبر — نمونهٔ کم');
      const inter = aged.metrics.find((m) => m.metric_id === `${kind}_interference_ms`);
      expect(inter?.value).not.toBeNull();
      expect(aged.metrics.find((m) => m.metric_id === `${kind}_interference_congruent_n`)?.value).toBe(n);
    }
    expect(lineOf('flanker', FLANKER_DURATION_BANK as unknown as AnyBank)).toContain('۶ هم‌خوانِ سنجش‌پذیر');
    expect(lineOf('stroop', STROOP_DURATION_BANK as unknown as AnyBank)).toContain('۳ هم‌خوانِ سنجش‌پذیر');
  });

  it('اجرای واقعی روی SQLite — دو نسخهٔ تازه منتشر می‌شوند، نسخه‌های پیشین بایت‌به‌بیت می‌مانند', () => {
    const db = freshDb();
    const before = rowsOf(db);
    expect(before).toHaveLength(4);
    db.exec(buildInterferenceRebalance164Sql());
    const rows = rowsOf(db);
    expect(rows).toHaveLength(6);
    const newRows = rows.filter((r) => (r.id === 'flanker1' && r.version === '1.2.0') || (r.id === 'stroop1' && r.version === '1.3.0'));
    expect(newRows).toHaveLength(2);
    for (const r of newRows) {
      expect(r.status).toBe('published');
      const body = JSON.parse(r.body_json);
      expect(body.missions[0].items).toHaveLength(66);
      expect(body.missions[0].items.filter((it: Record<string, unknown>) => it.phase === 'probe')).toHaveLength(24);
    }
    for (const old of before) {
      const after = rows.find((r) => r.id === old.id && r.version === old.version);
      expect(after?.body_json).toBe(old.body_json);
      expect(after?.status).toBe('published');
    }
    const goals = db.prepare('SELECT id, package_id FROM game_goals ORDER BY id').all() as Array<{ id: string; package_id: string }>;
    expect(goals.find((g) => g.id === 'flanker_attention')?.package_id).toBe('flanker1');
    expect(goals.find((g) => g.id === 'stroop_attention')?.package_id).toBe('stroop1');
  });

  it('اجرای دوباره بی‌اثر است — idempotency صفر تغییر', () => {
    const db = freshDb();
    db.exec(buildInterferenceRebalance164Sql());
    const first = rowsOf(db);
    db.exec(buildInterferenceRebalance164Sql());
    expect(rowsOf(db)).toEqual(first);
  });

  it('دوز هر دو بستهٔ تازه minutes:15 می‌گوید و خلاصهٔ بانک‌ها با نسخه‌های فعلی هم‌خوان است', () => {
    expect(FLANKER_INTERFERENCE_BANK.dose.minutes).toBe(15);
    expect(STROOP_INTERFERENCE_BANK.dose.minutes).toBe(15);
    expect(INTERFERENCE_BANKS.map((b) => `${b.package_id}@${b.version}`)).toEqual(['flanker1@1.2.0', 'stroop1@1.3.0']);
  });
});
