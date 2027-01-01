import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';

interface DxOverviewBody {
  generatedAt: string;
  knowledgeVersion: string;
  studentCount: number;
  hypothesisCount: number;
  statusCounts: Record<string, number>;
  pendingReview: unknown[];
  insufficientTopFa: { titleFa: string; count: number }[];
  warningCount: number;
  referralCount: number;
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('GET /api/dx-overview — نمای تشخیص کلینیک (فقط مدیر)', () => {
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

  it('مدیر → ۲۰۰ با پوشهٔ کامل خروجی شامل statusCounts و pendingReview', async () => {
    const res = await mgr.get('/api/dx-overview');
    expect(res.status).toBe(200);
    const data = dataOf<DxOverviewBody>(res);
    expect(data.knowledgeVersion).toBe('dx-knowledge-v1');
    expect(typeof data.generatedAt).toBe('string');
    expect(data.generatedAt.length).toBeGreaterThan(0);
    expect(data.studentCount).toBe(1);
    expect(typeof data.hypothesisCount).toBe('number');
    expect(typeof data.statusCounts).toBe('object');
    expect(Array.isArray(data.pendingReview)).toBe(true);
    expect(Array.isArray(data.insufficientTopFa)).toBe(true);
    expect(typeof data.warningCount).toBe('number');
    expect(typeof data.referralCount).toBe('number');
  });

  it('منشی و درمانگر → ۴۰۳', async () => {
    expect((await sec.get('/api/dx-overview')).status).toBe(403);
    expect((await ali.get('/api/dx-overview')).status).toBe(403);
  });

  it('پایگاه خالی → studentCount صفر و فهرست‌های تهی', async () => {
    const B = createTestApp();
    const bMgr = await asRole(B, 'manager');
    const res = await bMgr.get('/api/dx-overview');
    expect(res.status).toBe(200);
    const data = dataOf<DxOverviewBody>(res);
    expect(data.studentCount).toBe(0);
    expect(data.hypothesisCount).toBe(0);
    expect(data.statusCounts).toEqual({});
    expect(data.pendingReview).toEqual([]);
    expect(data.insufficientTopFa).toEqual([]);
    expect(data.warningCount).toBe(0);
    expect(data.referralCount).toBe(0);
  });
});
