import { describe, it, expect, beforeAll } from 'vitest';
import {
  createTestApp,
  Api,
  asRole,
  loginToken,
  createStudent,
  STUDENT1_ID
} from '../../test/harness';

interface RankedBody {
  targetKey: string;
  targetTitle: string;
  confidence: string;
  score: number;
  evidenceFa: string[];
  missingFa: string[];
  criteriaSummary: { met: number; partial: number; unknown: number; notMet: number };
  narrative: { targetKey: string; saw: string; means: string; next: string };
}

interface InsightsBody {
  batteryVersion: string;
  generatedAt: string;
  criteria: { targetKey: string; criterionId: string; status: string }[];
  ranked: RankedBody[];
  discrepancies: string[];
  nextActions: string[];
  dataCoverage: { seen: string[]; seenTitles: string[] };
  referralFlags: string[];
  student: { id: string; name: string; grade: string | null };
  narrative: string;
  anamnesisSignals: { domain: string; key: string; value: number; source: string; fa: string }[] | null;
  iqScreening: {
    score: number | null;
    verdictLabel: string | null;
    recordedAt: string | null;
    contradictionFa: string | null;
  };
}

interface PathBody {
  id: string;
  studentId: string;
  targetKey: string;
  targetTitle: string;
  status: string;
  engineHypothesis: RankedBody | null;
  decision: { action: string; by: string; byName: string; at: string; note: string | null } | null;
  steps: { key: string; title: string; doneAt: string | null }[];
  exerciseIds: string[];
  exerciseTitles?: string[] | null;
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('تفسیر بالینی (GET clinical-insights)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let sec: Api;
  let ali: Api;
  let maryam: Api;
  let studentId: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    ali = await asRole(A, 'therapist');
    maryam = new Api(A, await loginToken(A, 'maryam'));
    studentId = (await createStudent(ali)).id;
  });

  it('پرونده بی‌داده → ۲۰۰ با خروجی خالیِ سالم + پانویس', async () => {
    const res = await ali.get(`/api/students/${studentId}/clinical-insights`);
    expect(res.status).toBe(200);
    const body = dataOf<InsightsBody>(res);
    expect(body.batteryVersion).toBe('battery-v1');
    expect(body.ranked).toHaveLength(0);
    expect(body.criteria).toHaveLength(0);
    expect('disclaimer' in body).toBe(false);
    expect(body.student.id).toBe(studentId);
    expect(body.narrative).toContain('فرضیه روشنی ساخته نشده');
  });

  it('RBAC — مسئول ۲۰۰؛ مدیر/منشی ۲۰۰؛ درمانگرِ غیرمسئول ۴۰۳', async () => {
    expect((await ali.get(`/api/students/${studentId}/clinical-insights`)).status).toBe(200);
    expect((await mgr.get(`/api/students/${studentId}/clinical-insights`)).status).toBe(200);
    expect((await sec.get(`/api/students/${studentId}/clinical-insights`)).status).toBe(200);
    const other = await maryam.get(`/api/students/${studentId}/clinical-insights`);
    expect(other.status).toBe(403);
  });

  it('با دو چک‌لیست ملاکی والد+معلم → فرضیه نارساخوانی با هم‌رأیی + snapshot', async () => {
    const types = dataOf<{ id: string; key: string }[]>(await ali.get('/api/case-events/types?active=true'));
    const sldRead = types.find((t) => t.key === 'ce-sld-read-v1');
    expect(sldRead).toBeDefined();

    const values = { rA1: 2, rA2: 2, rA3: 2, rA4: 2, rA5: 2, rA6: 2, rB1: 2, rB2: 2, rC1: 2, rD1: 0 };
    for (let i = 0; i < 2; i++) {
      const created = await ali.post(`/api/students/${studentId}/case-events`, { eventTypeId: sldRead!.id });
      expect(created.status).toBe(201);
      const id = (created.body as { data: { id: string } }).data.id;
      const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(id) as { fill_token: string }).fill_token;
      const fill = await ali.post(`/public/case-events/${id}/fill`, { token, answers: values });
      expect(fill.status).toBe(200);
    }

    const res = await ali.get(`/api/students/${studentId}/clinical-insights`);
    expect(res.status).toBe(200);
    const body = dataOf<InsightsBody>(res);
    const dys = body.ranked.find((h) => h.targetKey === 'dyslexia');
    expect(dys).toBeDefined();
    expect(dys!.confidence).toBe('زیاد');
    expect(dys!.evidenceFa.some((e) => e.includes('خانه و مدرسه'))).toBe(true);
    const dysCrit = body.criteria.filter((c) => c.targetKey === 'dyslexia');
    expect(dysCrit.length).toBeGreaterThanOrEqual(6);
    expect(dysCrit.filter((c) => c.status === 'met').length).toBeGreaterThanOrEqual(4);
    expect(body.narrative).toContain('چه دیدیم');
    expect(body.narrative).toContain('یعنی چه');
    expect(body.narrative).toContain('گام بعدی');
    expect(dys!.narrative.targetKey).toBe('dyslexia');
    expect(dys!.narrative.saw).toContain('خانه و مدرسه');
    expect(dys!.narrative.means).toContain('نارساخوانی');
    expect(dys!.narrative.next.length).toBeGreaterThan(0);
  });
});

describe('مسیر مداخله و پروتکل قضاوت', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let sec: Api;
  let ali: Api;
  let maryam: Api;
  let studentId: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    ali = await asRole(A, 'therapist');
    maryam = new Api(A, await loginToken(A, 'maryam'));
    studentId = (await createStudent(ali)).id;
  });

  async function createPath(api: Api, targetKey = 'dyslexia'): Promise<{ status: number; body: PathBody }> {
    const res = await api.post(`/api/students/${studentId}/clinical-paths`, { target_key: targetKey });
    return { status: res.status, body: dataOf<PathBody>(res) };
  }

  async function seedExercise(api: Api, title: string): Promise<string> {
    const res = await api.post('/api/exercises', { title, format: 'worksheet' });
    expect(res.status).toBe(201);
    return dataOf<{ id: string }>(res).id;
  }

  it('ساخت مسیر توسط مسئول — suggested + گام‌های مسیر + snapshot فرضیه', async () => {
    const { status, body } = await createPath(ali);
    expect(status).toBe(201);
    expect(body.status).toBe('suggested');
    expect(body.targetTitle).toBe('نارساخوانی (اختلال خواندن)');
    expect(body.steps.map((s) => s.key)).toEqual(['observe', 'assess', 'intervene', 'monitor']);
    expect(body.steps.every((s) => s.doneAt === null)).toBe(true);
    expect(body.engineHypothesis).toBeNull();
  });

  it('RBAC — منشی ساخت/تصمیم ۴۰۳؛ درمانگر غیرمسئول ۴۰۳؛ مشاهده ۲۰۰', async () => {
    const { body } = await createPath(ali);
    expect((await sec.post(`/api/students/${studentId}/clinical-paths`, { target_key: 'adhd' })).status).toBe(403);
    expect((await maryam.post(`/api/students/${studentId}/clinical-paths`, { target_key: 'adhd' })).status).toBe(403);
    expect((await sec.get(`/api/students/${studentId}/clinical-paths`)).status).toBe(200);
    expect((await maryam.post(`/api/clinical-paths/${body.id}/decision`, { action: 'confirm' })).status).toBe(403);
  });

  it('تأیید → active + تصمیم ثبت‌شده + audit؛ تصمیم دوم روی مسیر فعال ۴۰۹', async () => {
    const { body } = await createPath(ali);
    const ex1 = await seedExercise(ali, 'تمرین آهنگ واژه‌ها');
    const ex2 = await seedExercise(ali, 'کاربرگ خط‌خطی توجه');
    const res = await ali.post(`/api/clinical-paths/${body.id}/decision`, {
      action: 'confirm',
      note: 'با پروب تأیید شد',
      exercise_ids: [ex1, ex2]
    });
    expect(res.status).toBe(200);
    const decided = dataOf<PathBody>(res);
    expect(decided.status).toBe('active');
    expect(decided.decision?.action).toBe('confirm');
    expect(decided.decision?.byName).toBeTruthy();
    expect(decided.exerciseIds).toEqual([ex1, ex2]);
    expect(decided.exerciseTitles).toEqual(['تمرین آهنگ واژه‌ها', 'کاربرگ خط‌خطی توجه']);

    const again = await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'reject', note: 'x' });
    expect(again.status).toBe(409);

    const p2 = await createPath(ali, 'adhd');
    expect(p2.status).toBe(201);
    expect((await ali.post(`/api/clinical-paths/${p2.body.id}/decision`, { action: 'confirm' })).status).toBe(200);
    const p3 = await createPath(ali, 'anxiety');
    expect(p3.status).toBe(201);
    const cap = await ali.post(`/api/clinical-paths/${p3.body.id}/decision`, { action: 'confirm' });
    expect(cap.status).toBe(409);
  });

  it('تمرین‌های تجویز — شناسه ناشناخته بانک تمرین ۴۰۰ با نام نخستین شناسه؛ ساخت مسیر هم همین گیت را دارد', async () => {
    const sid = (await createStudent(ali)).id;
    const body = dataOf<PathBody>(await ali.post(`/api/students/${sid}/clinical-paths`, { target_key: 'dyslexia' }));
    const ex = await seedExercise(ali, 'کاربرگ هم‌آواها');
    const ghostConfirm = await ali.post(`/api/clinical-paths/${body.id}/decision`, {
      action: 'confirm',
      exercise_ids: [ex, 'ghost-ex-9', 'ghost-ex-1']
    });
    expect(ghostConfirm.status).toBe(400);
    expect((ghostConfirm.body as { message?: string }).message ?? '').toContain('ghost-ex-9');
    expect((ghostConfirm.body as { message?: string }).message ?? '').toContain('بانک تمرین');

    const ghostCreate = await ali.post(`/api/students/${sid}/clinical-paths`, {
      target_key: 'adhd',
      exercise_ids: ['ghost-ex-2']
    });
    expect(ghostCreate.status).toBe(400);
    expect((ghostCreate.body as { message?: string }).message ?? '').toContain('ghost-ex-2');
  });

  it('فهرست مسیرها exerciseTitles هم‌تراز با exerciseIds برمی‌گرداند', async () => {
    const sid = (await createStudent(ali)).id;
    const body = dataOf<PathBody>(await ali.post(`/api/students/${sid}/clinical-paths`, { target_key: 'dyslexia' }));
    const ex = await seedExercise(ali, 'تمرین بازی واژه‌های کوتاه');
    const conf = await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'confirm', exercise_ids: [ex] });
    expect(conf.status).toBe(200);
    const paths = dataOf<PathBody[]>(await ali.get(`/api/students/${sid}/clinical-paths`));
    const mine = paths.find((p) => p.id === body.id)!;
    expect(mine.exerciseIds).toEqual([ex]);
    expect(mine.exerciseTitles).toEqual(['تمرین بازی واژه‌های کوتاه']);
  });

  it('رد بدون یادداشت ۴۰۰؛ رد با یادداشت → closed + تصمیم برای کالیبراسیون', async () => {
    const { body } = await createPath(ali);
    const noNote = await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'reject' });
    expect(noNote.status).toBe(400);
    const res = await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'reject', note: 'شواهد کافی نیست — به ADHD نزدیک‌تر است' });
    expect(res.status).toBe(200);
    const decided = dataOf<PathBody>(res);
    expect(decided.status).toBe('closed');
    expect(decided.decision?.note).toContain('ADHD');
  });

  it('مسیر بسته — ویرایش/حذف جلسه و ویرایش پراپ ۴۰۹؛ تصمیمِ دوباره هم ۴۰۹', async () => {
    const { body } = await createPath(ali);
    const ses = dataOf<{ id: string }>(await ali.post(`/api/clinical-paths/${body.id}/sessions`, { title: 'جلسه پیش از بستن' }));
    await ali.post(`/api/clinical-paths/${body.id}/probes`, { metric: 'واژه درست در دقیقه', value: 30, unit: 'واژه' });
    const probeId = (A.sql.prepare(`SELECT id FROM pathway_probes WHERE pathway_id = ?`).get(body.id) as { id: string }).id;
    await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'reject', note: 'بستن برای آزمون گارد' });
    expect((await ali.patch(`/api/clinical-paths/${body.id}/sessions/${ses.id}`, { title: 'دستکاری' })).status).toBe(409);
    expect((await ali.delete(`/api/clinical-paths/${body.id}/sessions/${ses.id}`)).status).toBe(409);
    expect((await ali.patch(`/api/clinical-paths/${body.id}/probes/${probeId}`, { value: 44 })).status).toBe(409);
    expect((await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'confirm' })).status).toBe(409);
  });

  it('دو تأیید هم‌زمان با یک جا خالی فعال — دقیقاً یکی ۲۰۰ و دیگری ۴۰۹ (گارد اتمیک UPDATE مشروط)', async () => {
    const sid = (await createStudent(ali)).id;
    const p1 = dataOf<{ id: string }>(await ali.post(`/api/students/${sid}/clinical-paths`, { target_key: 'dyslexia' }));
    expect((await ali.post(`/api/clinical-paths/${p1.id}/decision`, { action: 'confirm' })).status).toBe(200);
    const p2 = dataOf<{ id: string }>(await ali.post(`/api/students/${sid}/clinical-paths`, { target_key: 'adhd' }));
    const p3 = dataOf<{ id: string }>(await ali.post(`/api/students/${sid}/clinical-paths`, { target_key: 'anxiety' }));
    const [r2, r3] = await Promise.all([
      ali.post(`/api/clinical-paths/${p2.id}/decision`, { action: 'confirm' }),
      ali.post(`/api/clinical-paths/${p3.id}/decision`, { action: 'confirm' })
    ]);
    expect([r2.status, r3.status].sort((a, b) => a - b)).toEqual([200, 409]);
  });

  it('اصلاح هدف → reviewed + targetKey جدید؛ target ناموجود ۴۰۰', async () => {
    const { body } = await createPath(ali);
    const bad = await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'edit', target_key: 'nope' });
    expect(bad.status).toBe(400);
    const res = await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'edit', target_key: 'dysgraphia', note: 'خطای املایی غالب است' });
    expect(res.status).toBe(200);
    const decided = dataOf<PathBody>(res);
    expect(decided.status).toBe('reviewed');
    expect(decided.targetKey).toBe('dysgraphia');
  });

  it('هدف ناموجود در دانش‌نامه → ساخت ۴۰۰؛ مسیر پرونده ناموجود ۴۰۴', async () => {
    expect((await ali.post(`/api/students/${studentId}/clinical-paths`, { target_key: 'nope' })).status).toBe(400);
    expect((await ali.get('/api/students/99999999-0000-0000-0000-000000000001/clinical-insights')).status).toBe(404);
  });

  it('audit — clinical_path.create و clinical_path.decision با changes', async () => {
    const { body } = await createPath(ali);
    await ali.post(`/api/clinical-paths/${body.id}/decision`, { action: 'need_info', note: 'SCARED معلم لازم است' });
    const rows = A.sql
      .prepare(`SELECT action FROM audit_log WHERE resource_id = ? AND resource_type = 'intervention_path' ORDER BY rowid`)
      .all(body.id) as Array<{ action: string }>;
    expect(rows.map((r) => r.action)).toEqual(['clinical_path.create', 'clinical_path.decision']);
  });

  it('مسیر تکی حذف شده () → ۴۰۴ + دانش‌نامه اهداف', async () => {
    const { body } = await createPath(ali);
    expect((await ali.get(`/api/clinical-paths/${body.id}`)).status).toBe(404);
    const targets = dataOf<{ key: string; group: string }[]>(await ali.get('/api/clinical-targets'));
    expect(targets.filter((t) => t.group === 'clinical')).toHaveLength(10);
    expect(targets.filter((t) => t.group === 'support')).toHaveLength(12);
    for (const key of ['rehab_cognitive', 'rehab_motor', 'rehab_adl', 'rehab_family']) {
      expect(targets.some((t) => t.key === key)).toBe(true);
    }
  });
});

describe('چک‌لیست مراحل مسیر مداخله (toggle)', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let sec: Api;
  let ali: Api;
  let maryam: Api;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    sec = await asRole(A, 'secretary');
    ali = await asRole(A, 'therapist');
    maryam = new Api(A, await loginToken(A, 'maryam'));
  });

  async function newActiveCase(): Promise<{ studentId: string; pathId: string }> {
    const studentId = (await createStudent(ali)).id;
    const created = await ali.post(`/api/students/${studentId}/clinical-paths`, { target_key: 'dyslexia' });
    const pathId = dataOf<PathBody>(created).id;
    const conf = await ali.post(`/api/clinical-paths/${pathId}/decision`, { action: 'confirm' });
    expect(conf.status).toBe(200);
    return { studentId, pathId };
  }

  it('toggle روی مسیر پیشنهادی ۴۰۹؛ روی فعال → doneAt ثبت و دوباره لغو', async () => {
    const studentId = (await createStudent(ali)).id;
    const created = await ali.post(`/api/students/${studentId}/clinical-paths`, { target_key: 'adhd' });
    const suggested = dataOf<PathBody>(created);
    const early = await ali.post(`/api/clinical-paths/${suggested.id}/steps/toggle`, { step_key: 'observe' });
    expect(early.status).toBe(409);

    const { pathId } = await newActiveCase();
    const on = await ali.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'observe' });
    expect(on.status).toBe(200);
    const onBody = dataOf<PathBody>(on);
    expect(onBody.steps.find((s) => s.key === 'observe')?.doneAt).toBeTruthy();
    expect(onBody.steps.filter((s) => s.key !== 'observe').every((s) => s.doneAt === null)).toBe(true);

    const off = await ali.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'observe' });
    expect(off.status).toBe(200);
    expect(dataOf<PathBody>(off).steps.find((s) => s.key === 'observe')?.doneAt).toBeNull();
  });

  it('RBAC — منشی ۴۰۳؛ درمانگر غیرمسئول ۴۰۳؛ مدیر ۲۰۰؛ گام قلابی ۴۰۴', async () => {
    const { pathId } = await newActiveCase();
    expect((await sec.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'observe' })).status).toBe(403);
    expect((await maryam.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'observe' })).status).toBe(403);
    expect((await mgr.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'observe' })).status).toBe(200);
    expect((await ali.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'nope' })).status).toBe(404);
  });

  it('audit — clinical_path.step_toggle روی مسیر', async () => {
    const { pathId } = await newActiveCase();
    await ali.post(`/api/clinical-paths/${pathId}/steps/toggle`, { step_key: 'intervene' });
    const rows = A.sql
      .prepare(`SELECT action FROM audit_log WHERE resource_id = ? AND action = 'clinical_path.step_toggle'`)
      .all(pathId) as Array<{ action: string }>;
    expect(rows).toHaveLength(1);
  });
});

describe('DCDQ و تاریخ تولد — ملاک A هماهنگی حرکتی با مرزِ سن (گزارش بالینی)', () => {
  let A: ReturnType<typeof createTestApp>;
  let ali: Api;
  let withBirth: string;
  let noBirth: string;

  const DCDQ_AGE_MISSING = 'ملاک A هماهنگی حرکتی (DCDQ) با مرزِ گروه سنی مقایسه نشد';

  beforeAll(async () => {
    A = createTestApp();
    ali = await asRole(A, 'therapist');
    withBirth = (await createStudent(ali, {
      birth_date: new Date(Date.now() - Math.round(8.2 * 365.2425 * 24 * 3600 * 1000)).toISOString().slice(0, 10)
    })).id;
    noBirth = (await createStudent(ali)).id;
  });

  async function fillDcdq(studentId: string, answer: number): Promise<void> {
    const types = dataOf<{ id: string; key: string }[]>(await ali.get('/api/case-events/types?active=true'));
    const dcdq = types.find((t) => t.key === 'ce-dcdq-v1');
    expect(dcdq).toBeDefined();
    const created = await ali.post(`/api/students/${studentId}/case-events`, { eventTypeId: dcdq!.id });
    expect(created.status).toBe(201);
    const id = (created.body as { data: { id: string } }).data.id;
    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(id) as { fill_token: string }).fill_token;
    const answers = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`d${String(i + 1).padStart(2, '0')}`, answer]));
    const fill = await ali.post(`/public/case-events/${id}/fill`, { token, answers });
    expect(fill.status).toBe(200);
  }

  function dcdAOf(body: InsightsBody) {
    return body.criteria.find((c) => c.targetKey === 'motor_coordination' && c.criterionId === 'dcd.a');
  }

  it('با تاریخ تولد (۸ ساله، مرز ۴۰): نمره کل ۱۵ برآورده؛ نمره کل ۶۰ برآورده‌نشده — حتی با آیتم‌های ۴', async () => {
    await fillDcdq(withBirth, 1);
    const low = dataOf<InsightsBody>(await ali.get(`/api/students/${withBirth}/clinical-insights`));
    expect(dcdAOf(low)!.status).toBe('met');
    expect(low.ranked.find((h) => h.targetKey === 'motor_coordination')!.missingFa.some((m) => m.includes(DCDQ_AGE_MISSING))).toBe(false);

    const high = (await createStudent(ali, {
      birth_date: new Date(Date.now() - Math.round(8.2 * 365.2425 * 24 * 3600 * 1000)).toISOString().slice(0, 10)
    })).id;
    await fillDcdq(high, 4);
    const highBody = dataOf<InsightsBody>(await ali.get(`/api/students/${high}/clinical-insights`));
    expect(dcdAOf(highBody)!.status).toBe('not_met');
  });

  it('بدون تاریخ تولد: dcd.a «نیاز به بررسی» + یادداشت نبودِ سن در missingFa و اقدام بعدی', async () => {
    await fillDcdq(noBirth, 1);
    const body = dataOf<InsightsBody>(await ali.get(`/api/students/${noBirth}/clinical-insights`));
    expect(dcdAOf(body)!.status).toBe('unknown');
    const h = body.ranked.find((x) => x.targetKey === 'motor_coordination')!;
    expect(h.missingFa.some((m) => m.includes(DCDQ_AGE_MISSING))).toBe(true);
    expect(body.nextActions.some((a) => a.includes(DCDQ_AGE_MISSING))).toBe(true);
  });

  it('با تاریخ تولد و مسیر مداخله: snapshot فرضیه هم همان وضعیت ملاک را می‌گیرد', async () => {
    const created = await ali.post(`/api/students/${withBirth}/clinical-paths`, { target_key: 'motor_coordination' });
    expect(created.status).toBe(201);
    const snap = dataOf<PathBody>(created).engineHypothesis;
    expect(snap).not.toBeNull();
    expect(snap!.criteriaSummary.met).toBe(1);
    expect(snap!.missingFa.some((m) => m.includes(DCDQ_AGE_MISSING))).toBe(false);
  });
});

describe('round-2 — anamnesisSignals و iqScreening در خروجی تفسیر بالینی', () => {
  let A: ReturnType<typeof createTestApp>;
  let ali: Api;
  let emptyStudent: string;
  let anamStudent: string;
  let anamTypeId: string;

  const LEVEL4 = ['بدون نگرانی', 'کم', 'متوسط', 'زیاد — نگران\u200cکننده'];

  beforeAll(async () => {
    A = createTestApp();
    ali = await asRole(A, 'therapist');
    emptyStudent = (await createStudent(ali)).id;
    anamStudent = (await createStudent(ali)).id;
    const types = dataOf<{ id: string; key: string }[]>(await ali.get('/api/case-events/types?active=true'));
    anamTypeId = types.find((t) => t.key === 'ce-anamnesis-v3')!.id;
  });

  function seedIqEvaluation(studentName: string, resultOption: number, wechslerScore: number | null): void {
    const entryId = `aaaaaaaa-7000-4000-8000-${String(Math.floor(Math.random() * 1e12)).padStart(12, '0')}`;
    const evalId = `aaaaaaaa-7000-4000-8000-${String(Math.floor(Math.random() * 1e12)).padStart(12, '0')}`;
    A.sql
      .prepare(`INSERT INTO screening_entries (id, name, day, tags, created_by, created_at, updated_at)
                VALUES (?, ?, '2026-10-01', '[]', 'seed', '2026-10-01T06:00:00.000Z', '2026-10-01T06:00:00.000Z')`)
      .run(entryId, studentName);
    A.sql
      .prepare(`INSERT INTO iq_evaluations (id, screening_entry_id, result_option, autism_referral, leiter_score,
                wechsler_verbal_score, goodenough_score, created_by, created_at, updated_at)
                VALUES (?, ?, ?, 0, NULL, ?, NULL, 'seed', '2026-10-02T06:00:00.000Z', '2026-10-02T06:00:00.000Z')`)
      .run(evalId, entryId, resultOption, wechslerScore);
  }

  it('پرونده بی‌داده → anamnesisSignals با «null» و iqScreening خالیِ سالم', async () => {
    const body = dataOf<InsightsBody>(await ali.get(`/api/students/${emptyStudent}/clinical-insights`));
    expect(body.anamnesisSignals).toBeNull();
    expect(body.iqScreening).toEqual({ score: null, verdictLabel: null, recordedAt: null, contradictionFa: null });
  });

  it('شرح‌حال نسخهٔ ۳ کامل → سیزده سیگنال ساخت‌یافته در خروجی', async () => {
    const created = await ali.post(`/api/students/${anamStudent}/case-events`, {
      eventTypeId: anamTypeId,
      values: {
        chief_complaint: 'نگرانی خانواده درباره یادگیری',
        sld_read_concern: LEVEL4[2],
        sld_write_concern: LEVEL4[1],
        sld_calc_concern: LEVEL4[3],
        attention_concern: LEVEL4[2],
        hyper_concern: LEVEL4[1],
        exam_anxiety: LEVEL4[2],
        morning_somatic: 'نه',
        crisis_event: 'نه',
        sensory_concern: LEVEL4[2],
        home_language: 'فارسی',
        decline_scope: 'همه درس\u200cها با هم افت کرده\u200cاند',
        absence_level: 'ندارد',
        school_change: 'هیچ'
      }
    });
    expect(created.status).toBe(201);
    const body = dataOf<InsightsBody>(await ali.get(`/api/students/${anamStudent}/clinical-insights`));
    expect(body.anamnesisSignals).not.toBeNull();
    expect(body.anamnesisSignals!).toHaveLength(13);
    for (const s of body.anamnesisSignals!) {
      expect(s.source).toBe('anamnesis');
      expect(s.domain.length).toBeGreaterThan(0);
      expect(s.fa).toContain(':');
      expect(s.value).toBeGreaterThanOrEqual(0);
      expect(s.value).toBeLessThanOrEqual(1);
    }
    const keys = body.anamnesisSignals!.map((s) => s.key);
    for (const k of ['anam.sld_read', 'anam.sld_write', 'anam.sld_calc', 'anam.attention', 'anam.sensory', 'anam.decline_scope']) {
      expect(keys, k).toContain(k);
    }
    expect(body.anamnesisSignals!.find((s) => s.key === 'anam.sld_calc')!.value).toBe(1);
    expect(body.anamnesisSignals!.find((s) => s.key === 'anam.sld_write')!.value).toBeCloseTo(0.33, 5);
  });

  it('غربالگری هوش — تناقض نتیجه/نمره پرچم می‌خورد؛ هم‌جهت بی‌تناقض؛ بی‌رکورد خالی', async () => {
    const contraName = `تناقضی${Math.floor(Math.random() * 100000)}`;
    A.sql.prepare(`UPDATE students SET first_name = 'تناقضی', last_name = ? WHERE id = ?`).run(contraName, anamStudent);
    seedIqEvaluation(`تناقضی ${contraName}`, 3, 105);
    const contra = dataOf<InsightsBody>(await ali.get(`/api/students/${anamStudent}/clinical-insights`));
    expect(contra.iqScreening.score).toBe(105);
    expect(contra.iqScreening.verdictLabel).toContain('نارسایی هوشی');
    expect(contra.iqScreening.recordedAt).toBeTruthy();
    expect(contra.iqScreening.contradictionFa).toContain('تناقض');
    expect(contra.iqScreening.contradictionFa).toContain('بازهٔ عادی');

    const okName = `همسو${Math.floor(Math.random() * 100000)}`;
    const okStudent = (await createStudent(ali, { first_name: 'همسو', last_name: okName })).id;
    seedIqEvaluation(`همسو ${okName}`, 1, 105);
    const okBody = dataOf<InsightsBody>(await ali.get(`/api/students/${okStudent}/clinical-insights`));
    expect(okBody.iqScreening.score).toBe(105);
    expect(okBody.iqScreening.verdictLabel).toContain('گروه عادی');
    expect(okBody.iqScreening.contradictionFa).toBeNull();

    const lowName = `مرزی${Math.floor(Math.random() * 100000)}`;
    const lowStudent = (await createStudent(ali, { first_name: 'مرزی', last_name: lowName })).id;
    seedIqEvaluation(`مرزی ${lowName}`, 2, 78);
    const lowBody = dataOf<InsightsBody>(await ali.get(`/api/students/${lowStudent}/clinical-insights`));
    expect(lowBody.iqScreening.score).toBe(78);
    expect(lowBody.iqScreening.contradictionFa).toBeNull();
  });
});
