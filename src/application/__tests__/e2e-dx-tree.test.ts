import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, loginToken, createStudent } from '../../test/harness';

interface DxCriterionView {
  id: string;
  group: string;
  required: boolean;
  value: string;
  sourcesFa: string[];
  basisFa: string;
}

interface DxHypothesisView {
  nodeId: string;
  titleFa: string;
  targetKey: string;
  tier: number;
  status: string;
  activeRule: string | null;
  criteria: DxCriterionView[];
  supportsFa: string[];
  againstFa: string[];
  insufficientFa: string[];
  noteFa: string;
}

interface DxScreenView {
  nodeId: string;
  titleFa: string;
  status: string;
  raiseFa: string;
  referFa: string;
  referToFa: string;
  basisFa: string;
}

interface DxWarningView {
  code: string;
  titleFa: string;
  stop: string;
  triggerFa: string;
  referToFa: string;
  reopenFa: string;
}

interface DxReferralView {
  nodeId: string | null;
  reasonFa: string;
  targetFa: string;
}

interface DxTreeBody {
  knowledgeVersion: string;
  generatedAt: string;
  warnings: DxWarningView[];
  complaints: { code: string; basisFa: string }[];
  hypotheses: DxHypothesisView[];
  screens: DxScreenView[];
  referrals: DxReferralView[];
  coverageFa: string[];
  noteFa: string[];
}

const TIER1_NODE_IDS = ['dx-a5-read', 'dx-a5-write', 'dx-a5-math', 'dx-a3-adhd', 'dx-a6-lang', 'dx-a10-dcd'];
const FORBIDDEN_STATUSES = ['confirmed_by_clinician', 'deferred', 'referred_out'];
const DX_TREE_PATH = (studentId: string) => `/api/students/${studentId}/dx-tree`;

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function expectStringArray(value: unknown, label: string): void {
  expect(Array.isArray(value), label).toBe(true);
  for (const item of value as unknown[]) expect(typeof item, `${label} item`).toBe('string');
}

function expectHypothesesWellFormed(hypotheses: DxHypothesisView[]): void {
  const nodeIds = hypotheses.map((h) => h.nodeId);
  expect(new Set(nodeIds).size).toBe(nodeIds.length);
  for (const h of hypotheses) {
    expect(TIER1_NODE_IDS).toContain(h.nodeId);
    expect(h.tier).toBe(1);
    expect(typeof h.targetKey).toBe('string');
    expect(h.targetKey.length).toBeGreaterThan(0);
    expect(typeof h.titleFa).toBe('string');
    expect(Array.isArray(h.criteria)).toBe(true);
    expectStringArray(h.supportsFa, 'supportsFa');
    expectStringArray(h.againstFa, 'againstFa');
    expectStringArray(h.insufficientFa, 'insufficientFa');
    expect(typeof h.noteFa).toBe('string');
    expect(FORBIDDEN_STATUSES).not.toContain(h.status);
  }
}

function expectTreeEnvelope(body: DxTreeBody): void {
  expect(body.knowledgeVersion).toBe('dx-knowledge-v1');
  expect(typeof body.generatedAt).toBe('string');
  expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
  expect(Array.isArray(body.warnings)).toBe(true);
  for (const w of body.warnings) {
    expect(typeof w.code).toBe('string');
    expect(['halt', 'suspend', 'conditional']).toContain(w.stop);
  }
  expect(Array.isArray(body.complaints)).toBe(true);
  expect(Array.isArray(body.screens)).toBe(true);
  for (const s of body.screens) {
    expect(typeof s.nodeId).toBe('string');
    expect(typeof s.status).toBe('string');
    expect(typeof s.basisFa).toBe('string');
    expect(['confirmed_by_clinician', 'deferred']).not.toContain(s.status);
  }
  expect(Array.isArray(body.referrals)).toBe(true);
  for (const r of body.referrals) {
    expect(r.nodeId === null || typeof r.nodeId === 'string').toBe(true);
    expect(typeof r.reasonFa).toBe('string');
    expect(typeof r.targetFa).toBe('string');
  }
  expectStringArray(body.coverageFa, 'coverageFa');
  expect(body.coverageFa.length).toBeGreaterThan(0);
  expect(body.coverageFa.some((line) => line.includes('dx-knowledge-v1'))).toBe(true);
  expectStringArray(body.noteFa, 'noteFa');
  expectHypothesesWellFormed(body.hypotheses);
}

describe('درخت مادر تشخیصی (GET dx-tree)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let sec: Api;
  let ali: Api;
  let studentId: string;
  let emptyStudentId: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    ali = await asRole(A, 'therapist');
    studentId = (await createStudent(ali, { first_name: 'بردیا', last_name: 'درخت‌مادر' })).id;
    emptyStudentId = (await createStudent(ali, { first_name: 'خالی', last_name: 'پرونده' })).id;
  });

  it('پرونده بی‌داده → ۲۰۰؛ مهر نسخهٔ دانش و پاکت سالم، فقط شاخه‌های فعال فهرست می‌شوند (hypotheses خالی)', async () => {
    const res = await ali.get(DX_TREE_PATH(emptyStudentId));
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe('no-store');
    const body = dataOf<DxTreeBody>(res);
    expectTreeEnvelope(body);
    expect(body.hypotheses).toHaveLength(0);
    expect(body.screens).toHaveLength(0);
    expect(body.complaints).toHaveLength(0);
    expect(body.warnings).toHaveLength(0);
    expect(body.referrals).toHaveLength(0);
    expect(body.noteFa).toHaveLength(0);
  });

  it('سیاست نقش — مدیر، منشی و درمانگرِ مسئول ۲۰۰؛ درمانگرِ غیرمسئول ۴۰۳؛ ناظر ۴۰۳؛ بدون توکن ۴۰۱', async () => {
    for (const api of [mgr, sec, ali]) {
      const res = await api.get(DX_TREE_PATH(studentId));
      expect(res.status).toBe(200);
      expectTreeEnvelope(dataOf<DxTreeBody>(res));
    }

    const maryam = new Api(A, await loginToken(A, 'maryam'));
    const otherTherapist = await maryam.get(DX_TREE_PATH(studentId));
    expect(otherTherapist.status).toBe(403);
    expect(otherTherapist.body).not.toHaveProperty('data');

    const created = await mgr.post('/api/staff', {
      full_name: 'ناظر درخت مادر',
      username: 'sup-dx-tree-r1',
      role: 'supervisor',
      password: 'sup-pass-2026'
    });
    expect(created.status).toBe(201);
    const supervisor = new Api(A, await loginToken(A, 'sup-dx-tree-r1', 'sup-pass-2026'));
    const denied = await supervisor.get(DX_TREE_PATH(studentId));
    expect(denied.status).toBe(403);
    expect(denied.body).not.toHaveProperty('data');

    const anonymous = await new Api(A).get(DX_TREE_PATH(studentId));
    expect(anonymous.status).toBe(401);
    expect(anonymous.body).not.toHaveProperty('data');
  });

  it('شناسهٔ دانش‌آموز ناشناخته → ۴۰۴ برای مدیر و درمانگر', async () => {
    const unknownId = '7f3c2a1e-9b4d-4c6e-8a2f-1d5e7b9c0a3f';
    for (const api of [mgr, ali]) {
      const res = await api.get(DX_TREE_PATH(unknownId));
      expect(res.status).toBe(404);
      expect(res.body).not.toHaveProperty('data');
    }
  });

  it('SNAP-IV والد با هویت پرکننده → dx-a3-adhd فعال ولی «اطلاعات ناکافی» و غربال dx-d1-odd در سقف «در حال ارزیابی»', async () => {
    const types = dataOf<{ id: string; key: string }[]>(await ali.get('/api/case-events/types?active=true'));
    const snapType = types.find((t) => t.key === 'ce-snap-iv-p-v1');
    expect(snapType).toBeDefined();

    const answers: Record<string, number> = {};
    for (let i = 1; i <= 26; i++) {
      const ref = `s${String(i).padStart(2, '0')}`;
      answers[ref] = i <= 6 || (i >= 19 && i <= 22) ? 3 : 0;
    }

    const created = await ali.post(`/api/students/${studentId}/case-events`, { eventTypeId: snapType!.id });
    expect(created.status).toBe(201);
    const eventId = (created.body as { data: { id: string } }).data.id;
    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(eventId) as { fill_token: string }).fill_token;
    const fill = await ali.post(`/public/case-events/${eventId}/fill`, { token, answers });
    expect(fill.status).toBe(200);

    const row = A.sql
      .prepare(`SELECT status, informant_id, informant_role FROM case_events WHERE id = ?`)
      .get(eventId) as { status: string; informant_id: string | null; informant_role: string | null };
    expect(row.status).toBe('completed');
    expect(row.informant_id).toMatch(/^web:/);
    expect(row.informant_role).toBe('parent');

    const res = await ali.get(DX_TREE_PATH(studentId));
    expect(res.status).toBe(200);
    const body = dataOf<DxTreeBody>(res);
    expectTreeEnvelope(body);

    const adhd = body.hypotheses.find((h) => h.nodeId === 'dx-a3-adhd');
    expect(adhd).toBeDefined();
    expect(adhd!.targetKey).toBe('adhd');
    expect(adhd!.status).toBe('insufficient_information');
    expect(adhd!.activeRule).toBe('rule-08');
    const symptomCriterion = adhd!.criteria.find((c) => c.id === 'dx-a3-adhd.cA');
    expect(symptomCriterion).toBeDefined();
    expect(symptomCriterion!.value).toBe('uncertain');
    expect(symptomCriterion!.basisFa).toContain('دو-منبع');
    for (const gapId of ['dx-a3-adhd.cB', 'dx-a3-adhd.cC', 'dx-a3-adhd.cE']) {
      expect(adhd!.criteria.find((c) => c.id === gapId)?.value).toBe('not_assessed');
    }

    const oddScreen = body.screens.find((s) => s.nodeId === 'dx-d1-odd');
    expect(oddScreen).toBeDefined();
    expect(oddScreen!.status).toBe('under_evaluation');
    expect(oddScreen!.basisFa).toContain('odd.a1');
    expect(oddScreen!.basisFa).toContain('SNAP-IV');

    const raw = JSON.stringify(res.body);
    for (const forbidden of ['confirmed_by_clinician', 'deferred', 'criteria_met_pending_review']) {
      expect(raw).not.toContain(`"${forbidden}"`);
    }
  });
});
