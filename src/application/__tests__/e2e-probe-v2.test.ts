import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';

interface V2Analysis {
  score: number;
  band: string | null;
  answered: number;
  total: number;
  maxScore: number;
  dataStatus?: string;
  subscaleScores?: { id: string; score: number; color?: string }[];
  flags?: { key?: string; label: string }[];
  interpretation?: string[];
  limitationFa?: string;
  chips?: { key: string; label: string; value: string }[];
}
interface V2Event {
  id: string;
  status: string;
  informantRole: string | null;
  occurredAt: string;
  analysis: V2Analysis | null;
  payload: Record<string, { value: string; label: string }> | null;
  summary: string | null;
}
interface TypeRow { id: string; key: string; title: string }

const READ_OK = { grade: 'دوم', text_id: 'متن دوم-الف', words_total: 60, errors: 10, pseudo_correct: 3, comprehension: 2, dominant_error: 'هجی/بخش‌خوانی', condition: 'مستقل' };
const READ_WARN = { grade: 'دوم', text_id: 'متن دوم-الف', words_total: 47, errors: 5, pseudo_correct: 8, comprehension: 3, dominant_error: 'حدس از شکل/عجله', condition: 'مستقل' };
const READ_DANGER = { grade: 'دوم', text_id: 'متن دوم-الف', words_total: 35, errors: 5, pseudo_correct: 4, comprehension: 1, dominant_error: 'گیر در کسره اضافه/بی‌اعرابی', condition: 'کمکی' };
const SCARED_ALL_TWO = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`sc${String(i + 1).padStart(2, '0')}`, 2]));

describe('موج ۲ — پروب‌های فارسی v2، گزارش بیرونی و SCARED v2', () => {
  let A: ReturnType<typeof createTestApp>;
  let therapist: Api;
  let studentId = '';
  const typeIds: Record<string, string> = {};

  beforeAll(async () => {
    A = createTestApp();
    therapist = await asRole(A, 'therapist');
    const s = await createStudent(therapist, { first_name: 'آوا', last_name: 'واژه‌یاب' });
    studentId = s.id;
    const types = await therapist.get('/api/case-events/types');
    for (const t of (types.body as { data: TypeRow[] }).data) typeIds[t.key] = t.id;
  });

  const createEvent = (key: string, values: Record<string, unknown>, occurredAt?: string) =>
    therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds[key], values, occurredAt: occurredAt ?? null });

  it('خواندن v2 — بازهٔ ۸۵٪ → باند انتظار پایه + تحلیل شرطی حدس‌زدن', async () => {
    const res = await createEvent('ce-probe-read-v2', READ_OK);
    expect(res.status).toBe(201);
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.status).toBe('completed');
    expect(ev.analysis?.band).toBe('در محدوده انتظار پایه');
    expect(ev.analysis?.dataStatus).toBe('complete');
    const main = ev.analysis?.subscaleScores?.find((s) => s.id === 'main');
    expect(main?.color).toBe('ok');
    expect((main?.score ?? 0) + 1).toBeGreaterThan(84);
    expect(ev.payload?.norm_fa?.value).toContain('تخمین داخلی');
    expect(ev.analysis?.interpretation?.includes('حدس')).toBe(true);
  });

  it('خواندن v2 — ارقام فارسی همان نتیجهٔ ASCII را می‌دهد', async () => {
    const res = await createEvent('ce-probe-read-v2', { ...READ_OK, words_total: '۶۰', errors: '۱۰', pseudo_correct: '۳' });
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.analysis?.band).toBe('در محدوده انتظار پایه');
  });

  it('خواندن v2 — مرزی و دشواری با برش‌های ۶۵/۸۵', async () => {
    const warn = await createEvent('ce-probe-read-v2', READ_WARN);
    expect((warn.body as { data: V2Event }).data.analysis?.band).toBe('مرزی — نیازمند تمرین');
    const danger = await createEvent('ce-probe-read-v2', READ_DANGER);
    const ev = (danger.body as { data: V2Event }).data;
    expect(ev.analysis?.band).toBe('دشواری مشخص — اولویت مداخله');
    expect(ev.analysis?.subscaleScores?.find((s) => s.id === 'main')?.color).toBe('danger');
    expect(ev.analysis?.limitationFa).toContain('رتبه رسمی');
  });

  it('نوشتن v2 — پروفایل خطای غالب و رونویسی', async () => {
    const res = await createEvent('ce-probe-write-v2', {
      grade: 'سوم', dict_words_total: 20, dict_words_correct: 15, err_phonetic: 1, err_homophone: 5, err_visual_motor: 1, err_rule: 1, quality: 'کند ولی خوانا', transcription_15s: 25
    });
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.analysis?.band).toBe('مرزی — نیازمند تمرین');
    expect(ev.analysis?.interpretation?.includes('هم‌آوا')).toBe(true);
  });

  it('پل تمرین — چیپ «پیشنهاد کمکی» در payload رویداد v۲ می‌نشیند', async () => {
    const res = await createEvent('ce-probe-write-v2', {
      grade: 'سوم', dict_words_total: 20, dict_words_correct: 10, err_homophone: 5, transcription_15s: 20
    });
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.payload?.chip_bridge_exercise?.label).toBe('پیشنهاد کمکی — نیاز به تأیید متخصص');
    expect(ev.payload?.chip_bridge_exercise?.value).toContain('هم‌آوا');
    expect(ev.analysis?.chips?.some((c) => c.key === 'chip_bridge_exercise')).toBe(true);
    expect(Object.keys(ev.payload ?? {}).some((k) => /^chip_metric_[0-9]+$/.test(k) && (ev.payload as Record<string, { label: string }>)[k].label.includes('پیشنهاد کمکی'))).toBe(false);
    const healthy = await createEvent('ce-probe-calc-v2', {
      grade: 'چهارم', number_sense: 9, calc_correct_2min: 22, number_line_score: 5, word_problem: 'مستقل'
    });
    expect((healthy.body as { data: V2Event }).data.payload?.chip_bridge_exercise).toBeUndefined();
  });

  it('حساب v2 — حس عدد خوب و محاسبه ضعیف → تمرین روانی حقایق', async () => {
    const res = await createEvent('ce-probe-calc-v2', {
      grade: 'چهارم', number_sense: 9, calc_correct_2min: 10, number_line_score: 5, word_problem: 'با تصویر/جسم ملموس'
    });
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.analysis?.band).toBe('دشواری مشخص — اولویت مداخله');
    expect(ev.analysis?.interpretation?.includes('حقایق عددی')).toBe(true);
  });

  it('گزارش بیرونی — ثبت با وضعیت و منبع، پاسخ‌دهنده متخصص', async () => {
    const res = await createEvent('ce-external-note-v1', { source_type: 'شنوایی‌سنجی', summary: 'شنوایی هر دو گوش در محدوده نرمال گزارش شد.', status: 'رد شده', reported_at: '۱۴۰۴/۱۰/۰۵' });
    expect(res.status).toBe(201);
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.informantRole).toBe('clinician');
    expect(ev.payload?.status?.value).toBe('رد شده');
  });

  it('SCARED v2 — تراز زیرمقیاس‌ها، باند sch و پرچم اضطراب امتحان (پرکردن عمومی)', async () => {
    const created = await createEvent('ce-scared-p-v2', SCARED_ALL_TWO);
    expect(created.status).toBe(201);
    const eventId = (created.body as { data: { id: string } }).data.id;
    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(eventId) as { fill_token: string }).fill_token;
    expect(token).toBeTruthy();
    const fill = await A.app.request(`/public/case-events/${eventId}/fill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, answers: SCARED_ALL_TWO })
    });
    expect(fill.status).toBe(200);
    const row = A.sql.prepare(`SELECT analysis FROM case_events WHERE id = ?`).get(eventId) as { analysis: string };
    const analysis = JSON.parse(row.analysis) as V2Analysis;
    expect(analysis.band).toBe('بالای برش — نیاز به بررسی تخصصی');
    const sch = analysis.subscaleScores?.find((s) => s.id === 'sch');
    expect(sch?.color).toBe('warn');
    expect(analysis.flags?.some((f) => (f.key ?? f.label).toString().includes('sc39'))).toBe(true);
  });

  it('ویرایش پروب v2 — تحلیل دوباره ساخته می‌شود و چیپ‌ها پاک نمی‌شوند', async () => {
    const created = await createEvent('ce-probe-read-v2', READ_OK);
    const id = (created.body as { data: V2Event }).data.id;
    const patched = await therapist.patch(`/api/case-events/${id}`, { values: { ...READ_DANGER } });
    expect(patched.status).toBe(200);
    const ev = (patched.body as { data: V2Event }).data;
    expect(ev.analysis?.band).toBe('دشواری مشخص — اولویت مداخله');
    expect(ev.payload?.chip_metric_1?.value).toBeTruthy();
    expect(ev.payload?.norm_fa?.value).toBeTruthy();
  });

  it('تاریخ‌گذاری به گذشته — occurredAt پذیرفته می‌شود', async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const res = await createEvent('ce-probe-read-v2', { ...READ_WARN }, yesterday);
    const ev = (res.body as { data: V2Event }).data;
    expect(ev.occurredAt.startsWith(yesterday.slice(0, 10))).toBe(true);
  });

  it('سری زمانی پروب — نقاط صعودی با برچسب فارسی', async () => {
    await createEvent('ce-probe-read-v2', READ_OK);
    await createEvent('ce-probe-read-v2', READ_WARN);
    const res = await therapist.get(`/api/students/${studentId}/probe-series?keys=ce-probe-read-v2`);
    expect(res.status).toBe(200);
    const series = (res.body as { data: { key: string; metricLabel: string; points: { value: number; takenAt: string }[] }[] }).data;
    expect(series[0].key).toBe('ce-probe-read-v2');
    expect(series[0].metricLabel).toBe('روانی خواندن (٪)');
    expect(series[0].points.length).toBeGreaterThanOrEqual(4);
    const times = series[0].points.map((p) => p.takenAt);
    expect([...times].sort()).toEqual(times);
  });

  it('منشی اجازهٔ ثبت رویداد پرونده ندارد', async () => {
    const secretary = await asRole(A, 'secretary');
    const res = await secretary.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds['ce-probe-read-v2'], values: READ_OK });
    expect(res.status).toBe(403);
  });
});
