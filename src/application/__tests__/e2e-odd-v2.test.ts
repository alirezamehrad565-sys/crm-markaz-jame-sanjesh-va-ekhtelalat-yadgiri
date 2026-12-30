import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, asRole, createStudent, silentLogger } from '../../test/harness';
import { createAuditWriter } from '@core/audit';
import { createCaseEventsService } from '@domain/case-events';

interface Analysis {
  score: number | null;
  band: string | null;
  answered?: number;
  total?: number;
  maxScore?: number;
  dataStatus?: string;
  subscaleScores?: { id: string; score: number; max?: number; color?: string | null }[];
  flags?: { key?: string; label: string }[];
  interpretation?: string | null;
  chips?: { key: string; label: string; value: string }[] | null;
  limitationFa?: string | null;
}
interface EventView {
  id: string;
  status: string;
  informantId: string | null;
  informantRole: string | null;
  occurredAt: string;
  analysis: Analysis | null;
  payload: Record<string, { value: string; label: string }> | null;
}
interface TypeRow { id: string; key: string; title: string }

const DAY_MS = 86_400_000;
const FILL_ACTOR = { staffId: 'bale-bot', email: 'bale-bot@system.local', role: 'manager' as const, displayName: 'فرم خانواده' };

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function snapAnswers(strongKeys: string[]): Record<string, number> {
  const answers: Record<string, number> = {};
  for (let i = 1; i <= 26; i++) answers[`s${String(i).padStart(2, '0')}`] = strongKeys.includes(`s${String(i).padStart(2, '0')}`) ? 3 : 0;
  return answers;
}

const SNAP_STRONG = snapAnswers(['s19', 's20', 's21', 's22']);
const V2_MAX = { oB1: 2, oC1: 2, oD1: 2 };

describe('ODD v2 — تحلیل‌گر ادغام‌شونده با SNAP والد (۰۱۷۰)', () => {
  const A = createTestApp();
  let therapist: ReturnType<typeof asRole> extends Promise<infer T> ? T : never;
  let fillService: ReturnType<typeof createCaseEventsService>;
  const studentIds: Record<string, string> = {};
  const typeIds: Record<string, string> = {};
  const v2EventIds: Record<string, string> = {};

  const createEvent = (studentId: string, key: string, values: Record<string, unknown>, occurredAt?: string | null) =>
    therapist.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds[key], values, occurredAt: occurredAt ?? null });

  const fillViaWeb = async (eventId: string, answers: Record<string, unknown>) => {
    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(eventId) as { fill_token: string }).fill_token;
    const res = await A.app.request(`/public/case-events/${eventId}/fill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, answers })
    }, A.env as never);
    return res.status;
  };

  const fillViaBot = (eventId: string, answers: Record<string, unknown>, chatId: string) =>
    fillService.fillByFamily(eventId, { values: answers as Record<string, number | string>, sourceChatId: chatId, viaWeb: false }, FILL_ACTOR);

  const getEvent = async (eventId: string): Promise<EventView> =>
    dataOf<EventView>(await therapist.get(`/api/case-events/${eventId}`));

  beforeAll(async () => {
    therapist = await asRole(A, 'therapist');
    fillService = createCaseEventsService({ db: A.db, audit: createAuditWriter(A.db), logger: silentLogger('odd-v2-it') });
    const types = await therapist.get('/api/case-events/types');
    for (const t of dataOf<TypeRow[]>(types)) typeIds[t.key] = t.id;
    for (const name of ['merge', 'lonely', 'stale']) {
      const s = await createStudent(therapist, { first_name: 'آرش', last_name: `نافرمانی-${name}` });
      studentIds[name] = s.id;
    }
  });

  it('همان پرکنندهٔ SNAP والد — فرم کوتاه کامل: شمارش ۴ از ۸، باند danger، چیپ فارسی', async () => {
    const studentId = studentIds.merge;
    const snap = dataOf<EventView>(await createEvent(studentId, 'ce-snap-iv-p-v1', SNAP_STRONG));
    expect(snap.status).toBe('pending_family');
    expect(await fillViaWeb(snap.id, SNAP_STRONG)).toBe(200);

    const snapRow = A.sql.prepare(`SELECT informant_id FROM case_events WHERE id = ?`).get(snap.id) as { informant_id: string | null };
    expect(snapRow.informant_id).toBeTruthy();

    const v2 = dataOf<EventView>(await createEvent(studentId, 'ce-odd-criteria-v2', {}));
    v2EventIds.merge = v2.id;
    expect(v2.status).toBe('pending_family');
    const filled = await fillViaBot(v2.id, V2_MAX, snapRow.informant_id as string);
    expect(filled.status).toBe('completed');

    const ev = await getEvent(v2.id);
    expect(ev.informantId).toBe(snapRow.informant_id);
    expect(ev.analysis?.dataStatus).toBe('complete');
    expect(ev.analysis?.band).toBe('الگوی مقابله‌گری بالای حد انتظار (بر پایه SNAP)');
    const main = ev.analysis?.subscaleScores?.find((s) => s.id === 'main');
    expect(main?.score).toBe(4);
    expect(main?.max).toBe(8);
    expect(main?.color).toBe('danger');
    expect(ev.analysis?.score).toBe(4);
    const countChip = ev.analysis?.chips?.find((c) => c.key === 'chip_count_a');
    expect(countChip?.value).toBe('۴ از ۸');
    expect(countChip?.label).toBe('تعداد نشانه‌های A از SNAP');
    expect(ev.payload?.chip_metric_1?.value).toBe('۴ از ۸');
    expect(ev.payload?.chip_band?.value).toBe('الگوی مقابله‌گری بالای حد انتظار (بر پایه SNAP)');
    expect(ev.payload?.fa_summary?.value).toContain('فرم کوتاه فقط مکمل است');
    expect(ev.analysis?.interpretation ?? '').toContain('میزان اختلال کارکرد بالا');
    expect(ev.analysis?.flags?.some((f) => f.label.includes('آیتم مشترک یک‌بار شمرده می‌شود'))).toBe(true);
    expect(ev.analysis?.limitationFa ?? '').toContain('جایگزین چک‌لیست کامل');
  });

  it('بدون SNAP هم‌پرکننده — incomplete، بدون باند danger، چیپ شرط اعتبار', async () => {
    const studentId = studentIds.lonely;
    const v2 = dataOf<EventView>(await createEvent(studentId, 'ce-odd-criteria-v2', {}));
    expect(await fillViaWeb(v2.id, V2_MAX)).toBe(200);
    const ev = await getEvent(v2.id);
    v2EventIds.lonely = v2.id;
    expect(ev.status).toBe('completed');
    expect(ev.analysis?.dataStatus).toBe('incomplete');
    expect(ev.analysis?.band).toBeNull();
    expect(ev.analysis?.subscaleScores ?? []).toEqual([]);
    expect(ev.analysis?.chips?.find((c) => c.key === 'chip_v2_validity')?.value).toContain('۶۰ روز');
    expect(ev.analysis?.interpretation ?? '').toContain('SNAP-IV والد از همین پرکننده');
    expect(ev.payload?.chip_band).toBeUndefined();
  });

  it('SNAP قدیمی‌تر از ۶۰ روز — incomplete با دلیل پنجره', async () => {
    const studentId = studentIds.stale;
    const old = new Date(Date.now() - 61 * DAY_MS).toISOString();
    const snap = dataOf<EventView>(await createEvent(studentId, 'ce-snap-iv-p-v1', SNAP_STRONG, old));
    expect(await fillViaWeb(snap.id, SNAP_STRONG)).toBe(200);
    const snapRow = A.sql.prepare(`SELECT informant_id FROM case_events WHERE id = ?`).get(snap.id) as { informant_id: string | null };

    const v2 = dataOf<EventView>(await createEvent(studentId, 'ce-odd-criteria-v2', {}));
    v2EventIds.stale = v2.id;
    await fillViaBot(v2.id, V2_MAX, snapRow.informant_id as string);
    const ev = await getEvent(v2.id);
    expect(ev.analysis?.dataStatus).toBe('incomplete');
    expect(ev.analysis?.band).toBeNull();
    expect(ev.analysis?.chips?.find((c) => c.key === 'chip_v2_reason')?.value).toContain('قدیمی‌تر از ۶۰ روز');
  });

  it('PATCH تحلیل دوباره — تغییر oB1، چیپ‌ها و تفسیر به‌روز', async () => {
    const v2Id = v2EventIds.merge;
    const patched = await therapist.patch(`/api/case-events/${v2Id}`, { values: { oB1: 0 } });
    expect(patched.status).toBe(200);
    const ev = dataOf<EventView>(patched);
    expect(ev.payload?.oB1?.value).toBe('0');
    expect(ev.analysis?.dataStatus).toBe('complete');
    expect(ev.analysis?.band).toBe('الگوی مقابله‌گری بالای حد انتظار (بر پایه SNAP)');
    expect(ev.analysis?.subscaleScores?.find((s) => s.id === 'main')?.score).toBe(4);
    expect(ev.analysis?.interpretation ?? '').not.toContain('میزان اختلال کارکرد بالا');
    expect(ev.payload?.chip_metric_1?.value).toBe('۴ از ۸');
    expect(ev.payload?.fa_summary?.value).toContain('فرم کوتاه فقط مکمل است');

    const restored = await therapist.patch(`/api/case-events/${v2Id}`, { values: { oB1: 2 } });
    expect(dataOf<EventView>(restored).analysis?.interpretation ?? '').toContain('میزان اختلال کارکرد بالا');
  });

  it('منشی مشاهده دارد ولی ثبت/ویرایش رویداد پرونده ندارد (تحلیل فقط برای پرکنندهٔ مجاز)', async () => {
    const secretary = await asRole(A, 'secretary');
    const view = await secretary.get(`/api/case-events/${v2EventIds.merge}`);
    expect(view.status).toBe(200);
    const create = await secretary.post(`/api/students/${studentIds.merge}/case-events`, {
      eventTypeId: typeIds['ce-odd-criteria-v2'],
      values: V2_MAX
    });
    expect(create.status).toBe(403);
    const patch = await secretary.patch(`/api/case-events/${v2EventIds.merge}`, { values: { oB1: 0 } });
    expect(patch.status).toBe(403);
  });
});
