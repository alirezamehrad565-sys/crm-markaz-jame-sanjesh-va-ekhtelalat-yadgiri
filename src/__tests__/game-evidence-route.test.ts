import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, asRole, Api, MANAGER_ID, createStudent } from '../test/harness';
import { buildEvidenceDossier } from '@domain/games/evidence';
import { summarizeAttempts } from '@domain/games/scoring';
import { scoreAttempt } from '@domain/games/pure';
import type { MissionConfig, MissionItem } from '@domain/games/types';

let A: ReturnType<typeof createTestApp>;
let mgr: Api;
let th: Api;
let sec: Api;
let kid: string;
let kidOfTh: string;
let gonogoNewId: string;
let gonogoOldId: string;
let stroopId: string;
let seq = 0;

const items: MissionItem[] = [
  { id: 'g1', phase: 'probe', type: 'touch_report', correct_touch: true },
  { id: 'g2', phase: 'probe', type: 'touch_report', correct_touch: true },
  { id: 'g3', phase: 'probe', type: 'touch_report', correct_touch: true },
  { id: 'n1', phase: 'probe', type: 'touch_report', correct_touch: false },
  { id: 'n2', phase: 'probe', type: 'touch_report', correct_touch: false }
];
const mission = { id: 'm', game: 'gonogo', goal: 'inhibition', metric: 'accuracy_gonogo', items } as MissionConfig;

function summaryJsonOf(kind: 'gonogo' | 'stroop', passed: boolean): string {
  const scored = [
    scoreAttempt(items[0], mission, { touched: true }, 500),
    scoreAttempt(items[1], mission, { touched: true }, 520),
    scoreAttempt(items[2], mission, { touched: true }, 480),
    scoreAttempt(items[3], mission, { touched: false }, null),
    scoreAttempt(items[4], mission, { touched: false }, null)
  ];
  const summary = summarizeAttempts(scored, [], 24);
  const evidence = buildEvidenceDossier(kind, summary, passed);
  return JSON.stringify({ ...summary, evidence });
}

function seedSession(sessionId: string, missionId: string, createdAt: string, summaryJson: string | null, validity = 'valid'): void {
  A.sql.prepare(
    `INSERT INTO game_sessions (id, mission_id, state, validity, started_at, ended_at, summary_json, created_at)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(sessionId, missionId, 'child_done', validity, createdAt + 'T09:00:00Z', createdAt + 'T09:20:00Z', summaryJson, createdAt);
}

function rxSeed(prefix: string, childId: string, createdBy: string): void {
  A.sql.prepare(
    `INSERT INTO game_prescriptions (id, child_id, package_id, package_version, goal_id, suggested_by, created_by, approved_by, approved_at, status)
     VALUES (?,?,?,?,?, 'therapist', ?,?,?, 'active')`
  ).run(`rx-${prefix}`, childId, 'pkg-gamev', '1.0.0', 'gw-gamev', createdBy, createdBy, new Date().toISOString());
  A.sql.prepare(
    `INSERT INTO game_missions (id, prescription_id, scheduled_for, mission_ref, status) VALUES (?,?,?, 'm1', 'pending')`
  ).run(`ms-${prefix}`, `rx-${prefix}`, '2026-12-01');
}

beforeAll(async () => {
  A = createTestApp();
  mgr = await asRole(A, 'manager');
  th = await asRole(A, 'therapist');
  sec = await asRole(A, 'secretary');
  kid = (await createStudent(mgr)).id;
  kidOfTh = (await createStudent(th)).id;
  A.sql.prepare(
    `INSERT INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES (?,?,?,?,?,?)
     ON CONFLICT(id) DO NOTHING`
  ).run('accuracy_gonogo', 'درصد پاسخ درست گو/نوگو', 'percent', 1, 'auto', 'accuracy');
  A.sql.prepare(
    `INSERT INTO game_goals (id, title_fa, package_id, metric_id) VALUES (?,?,?,?)`
  ).run('gw-gamev', 'هدف شواهد بازی', 'pkg-gamev', 'accuracy_gonogo');
  rxSeed('a', kid, MANAGER_ID);
  rxSeed('b', kidOfTh, MANAGER_ID);
  seq += 1;
  gonogoOldId = `gs-old-${seq}`;
  seedSession(gonogoOldId, 'ms-a', '2026-12-01', summaryJsonOf('gonogo', true));
  seq += 1;
  gonogoNewId = `gs-new-${seq}`;
  seedSession(gonogoNewId, 'ms-a', '2026-12-02', summaryJsonOf('gonogo', false));
  seq += 1;
  stroopId = `gs-stroop-${seq}`;
  seedSession(stroopId, 'ms-a', '2026-12-03', summaryJsonOf('stroop', true));
  seedSession(`gs-noev-${seq}`, 'ms-a', '2026-12-04', JSON.stringify({ totals: { total: 0 } }));
  seedSession(`gs-bad-${seq}`, 'ms-a', '2026-12-05', 'not-json');
  seedSession(`gs-future-${seq}`, 'ms-a', '2026-12-06', summaryJsonOf('gonogo', true), 'partial');
});

describe('GET /api/students/:id/game-evidence — دایجست فقط‌خواندنی لاین B', () => {
  it('مدیر: آخرین دایجست معتبر هر kind با تاریخ نشست و قرارداد غیرتشخیصی', async () => {
    const res = await mgr.get(`/api/students/${kid}/game-evidence`);
    expect(res.status).toBe(200);
    const data = (res.body as { data: Record<string, unknown> }).data as {
      lane: string;
      diagnostic_allowed: boolean;
      note_fa: string;
      child_id: string;
      kinds: Array<{ kind: string; session_id: string; started_at: string | null; validity: string; dossier: { rules_version: string; signals: unknown[]; flags: Record<string, boolean>; recommendation: { action: string; reason_fa: string } } }>;
    };
    expect(data.lane).toBe('B');
    expect(data.diagnostic_allowed).toBe(false);
    expect(data.note_fa).toContain('خارج از لاین تشخیص');
    expect(data.child_id).toBe(kid);
    const kinds = data.kinds.map((k) => k.kind);
    expect(kinds).toContain('gonogo');
    expect(kinds).toContain('stroop');
    const gonogo = data.kinds.find((k) => k.kind === 'gonogo');
    expect(gonogo?.session_id).toBe(gonogoNewId);
    expect(gonogo?.started_at).toContain('2026-12-02');
    expect(gonogo?.validity).toBe('valid');
    expect(gonogo?.dossier.signals.length).toBeGreaterThan(0);
    expect(Object.keys(gonogo?.dossier.flags ?? {}).sort()).toEqual(['disengagement', 'fatigue', 'impulsivity', 'instability']);
    expect(['promote', 'hold', 'review']).toContain(gonogo?.dossier.recommendation.action);
    expect(typeof gonogo?.dossier.recommendation.reason_fa).toBe('string');
    expect(gonogo?.dossier.rules_version).toBeTruthy();
  });

  it('نشست partial یا بی‌دایجست یا بدنام وارد پنل نمی‌شود — فقط جلسهٔ معتبر پله‌دار', async () => {
    const res = await mgr.get(`/api/students/${kid}/game-evidence`);
    const kinds = ((res.body as { data: unknown }).data as { kinds: Array<{ kind: string; session_id: string }> }).kinds;
    const gonogoRows = kinds.filter((k) => k.kind === 'gonogo');
    expect(gonogoRows).toHaveLength(1);
    expect(gonogoRows[0].session_id).not.toBe(`gs-noev-${seq}`);
    expect(gonogoRows[0].session_id).not.toBe(`gs-future-${seq}`);
  });

  it('درمانگرِ مسئول: ۲۰۰ با پنل خالی — پروندهٔ بدون جلسه خالی است نه خطا', async () => {
    const res = await th.get(`/api/students/${kidOfTh}/game-evidence`);
    expect(res.status).toBe(200);
    expect(((res.body as { data: unknown }).data as { kinds: unknown[] }).kinds).toEqual([]);
    expect(((res.body as { data: unknown }).data as { diagnostic_allowed: boolean }).diagnostic_allowed).toBe(false);
  });

  it('درمانگرِ بی‌مجوز روی کودک دیگر: ۴۰۳ — منشی: ۴۰۳', async () => {
    const forbTh = await th.get(`/api/students/${kid}/game-evidence`);
    expect(forbTh.status).toBe(403);
    const forbSec = await sec.get(`/api/students/${kid}/game-evidence`);
    expect(forbSec.status).toBe(403);
  });

  it('کودک ناشناس: ۴۰۴', async () => {
    const res = await mgr.get('/api/students/30000000-0000-0000-0000-000000009999/game-evidence');
    expect(res.status).toBe(404);
  });

  it('ناشناس: ۴۰۱', async () => {
    const anon = new Api(A);
    const res = await anon.get(`/api/students/${kid}/game-evidence`);
    expect(res.status).toBe(401);
  });
});
