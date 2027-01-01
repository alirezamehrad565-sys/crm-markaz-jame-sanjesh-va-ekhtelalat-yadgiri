import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../../test/harness';

interface DecisionBody {
  id: string;
  decisionKey: string;
  action: 'confirm' | 'reject' | 'note';
  noteFa: string | null;
  actorId: string;
  actorName: string | null;
  createdAt: string;
  engineStatus: string | null;
}

interface HypothesisBody {
  nodeId: string;
  status: string;
  activeRule: string | null;
  decision?: {
    action: 'confirm' | 'reject' | 'note';
    rule: string | null;
    stale: boolean;
    reasonFa: string;
    actorName: string | null;
    createdAt: string;
    noteFa: string | null;
  };
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('POST /api/students/:id/dx-tree/decision — تصمیم متخصص روی درخت مادر', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let sec: Api;
  let ali: Api;
  let studentId: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    ali = await asRole(A, 'therapist');
    studentId = (await createStudent(ali)).id;
    const typeRow = await A.db.queryOne<{ id: string }>(`SELECT id FROM case_event_types WHERE key = ?`, ['ce-anamnesis-v3']);
    if (!typeRow) throw new Error('نوع رویداد ce-anamnesis-v3 seed نشده است');
    await A.db.execute(
      `INSERT INTO case_events (id, event_type_id, student_id, occurred_at, status, payload, summary, created_by)
       VALUES (?, ?, ?, ?, 'completed', ?, 'شرح‌حال تست', 'e2e')`,
      [crypto.randomUUID(), typeRow.id, studentId, new Date().toISOString(), JSON.stringify({ chief_complaint: { value: 'حواس‌پرتی و بی‌قراری در کلاس', label: 'شکایت اصلی' } })]
    );
  });

  it('تأیید متخصص → ۲۰۱ با decisionKey درختی و اسنپ‌شات وضعیت موتور', async () => {
    const res = await mgr.post(`/api/students/${studentId}/dx-tree/decision`, { hypothesis_id: 'dx-a3-adhd', action: 'confirm', note_fa: 'هم‌خوان با ارزیابی بالینی' });
    expect(res.status).toBe(201);
    const data = dataOf<DecisionBody>(res);
    expect(data.decisionKey).toBe('target:dx-a3-adhd');
    expect(data.action).toBe('confirm');
    expect(data.noteFa).toBe('هم‌خوان با ارزیابی بالینی');
    expect(typeof data.engineStatus).toBe('string');
    expect(data.engineStatus!.length).toBeGreaterThan(0);
    expect(data.id.startsWith('dec_')).toBe(true);
    expect(data.actorId).toBeTruthy();
    expect(data.actorName).toBeTruthy();
    expect(data.createdAt).toBeTruthy();
  });

  it('GET درخت پس از تأیید → فرضیه confirmed_by_clinician با decision.action confirm و rule-05', async () => {
    const tree = dataOf<{ hypotheses: HypothesisBody[] }>(await mgr.get(`/api/students/${studentId}/dx-tree`));
    const h = tree.hypotheses.find((x) => x.nodeId === 'dx-a3-adhd');
    expect(h).toBeDefined();
    expect(h!.status).toBe('confirmed_by_clinician');
    expect(h!.activeRule).toBe('rule-05');
    expect(h!.decision?.action).toBe('confirm');
    expect(h!.decision?.rule).toBe('rule-05');
    expect(h!.decision?.stale).toBe(false);
    expect(h!.decision?.noteFa).toBe('هم‌خوان با ارزیابی بالینی');
    expect(h!.decision?.actorName).toBeTruthy();
  });

  it('منشی اجازه ثبت تصمیم درختی ندارد → ۴۰۳', async () => {
    const denied = await sec.post(`/api/students/${studentId}/dx-tree/decision`, { hypothesis_id: 'dx-a3-adhd', action: 'note' });
    expect(denied.status).toBe(403);
  });

  it('فرضیهٔ ناشناخته و شناسهٔ بدقواره → ۴۰۰', async () => {
    const unknown = await mgr.post(`/api/students/${studentId}/dx-tree/decision`, { hypothesis_id: 'dx-zzz-not-real', action: 'confirm' });
    expect(unknown.status).toBe(400);
    const malformed = await mgr.post(`/api/students/${studentId}/dx-tree/decision`, { hypothesis_id: 'adhd', action: 'confirm' });
    expect(malformed.status).toBe(400);
  });

  it('یادداشت دوم → آخرین تصمیم note می‌شود ولی وضعیت به محاسبهٔ موتور برمی‌گردد', async () => {
    const noteRes = await ali.post(`/api/students/${studentId}/dx-tree/decision`, { hypothesis_id: 'dx-a3-adhd', action: 'note', note_fa: 'منتظر نتیجه پرسش‌نامه معلم' });
    expect(noteRes.status).toBe(201);
    const noteData = dataOf<DecisionBody>(noteRes);
    expect(noteData.decisionKey).toBe('target:dx-a3-adhd');
    expect(typeof noteData.engineStatus).toBe('string');
    const after = dataOf<{ hypotheses: HypothesisBody[] }>(await mgr.get(`/api/students/${studentId}/dx-tree`));
    const h = after.hypotheses.find((x) => x.nodeId === 'dx-a3-adhd')!;
    expect(h.decision?.action).toBe('note');
    expect(h.decision?.rule).toBeNull();
    expect(h.decision?.noteFa).toBe('منتظر نتیجه پرسش‌نامه معلم');
    expect(h.decision?.stale).toBe(false);
    expect(h.status).toBe(noteData.engineStatus);
    expect(h.status).not.toBe('confirmed_by_clinician');
    expect(h.activeRule).not.toBe('rule-05');
  });

  it('ردیف پایگاه — engine_status و knowledge_version ثبت شده‌اند', async () => {
    const row = A.sql.prepare(`SELECT decision_key, action, engine_status, knowledge_version, note_fa FROM clinician_decisions WHERE student_id = ? ORDER BY rowid DESC LIMIT 1`).get(studentId) as {
      decision_key: string;
      action: string;
      engine_status: string | null;
      knowledge_version: string | null;
      note_fa: string | null;
    };
    expect(row.decision_key).toBe('target:dx-a3-adhd');
    expect(row.action).toBe('note');
    expect(row.engine_status).not.toBeNull();
    expect(row.knowledge_version).toBe('dx-knowledge-v1');
    expect(row.note_fa).toBe('منتظر نتیجه پرسش‌نامه معلم');
  });
});
