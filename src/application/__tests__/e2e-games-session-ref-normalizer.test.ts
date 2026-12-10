import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
import { SessionLinkItemSchema, SessionQueueSchema, sessionItemRefOf } from '@domain/games/routes';

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function todayYmd(): string {
  const now = new Date();
  const tehran = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return tehran.toISOString().slice(0, 10);
}

interface SeqAddress { index: number; ref: string; type: string; token: string | null; url: string }
interface GroupBody { session_id: string; token: string; seq: SeqAddress[]; expires_at: string }

const PACKAGE_ID = 'ref-norm';
const MISSION_REF = 'refnorm_m1';

function packageBody() {
  return {
    package_id: PACKAGE_ID, version: '1.0.0', title_fa: 'بستهٔ نرمال‌ساز ارجاع', evidence_level: 'B',
    dose: { days_per_week: 5, minutes: 20, max_missions_per_day: 8, min_weeks: 4 },
    body: {
      package_id: PACKAGE_ID, goals: ['inhibition_refnorm'],
      mastery: { threshold: 85, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [
        {
          id: MISSION_REF, game: 'gonogo', goal: 'inhibition_refnorm', metric: 'accuracy_gonogo',
          title: 'نگهبان ارجاع', mastery: { threshold: 85, sessions: 2 },
          items: [
            { id: 'rn-tr-go1', phase: 'train', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
            { id: 'rn-tr-nogo1', phase: 'train', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false },
            { id: 'rn-pr-go1', phase: 'probe', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true }
          ]
        }
      ]
    }
  };
}

describe('نرمال‌ساز دو-سر قرارداد ref و mission_ref در نشست چندفعالیتی', () => {
  it('اسکیمای آیتم هر دو کلید را می‌پذیرد و ref بر mission_ref اولویت دارد', () => {
    const byMission = SessionLinkItemSchema.parse({ mission_ref: MISSION_REF, slot: 'warmup', order: 0 });
    expect(sessionItemRefOf(byMission)).toBe(MISSION_REF);
    const both = SessionLinkItemSchema.parse({ ref: 'alertness-fa', mission_ref: MISSION_REF, slot: 'main', order: 1 });
    expect(sessionItemRefOf(both)).toBe('alertness-fa');
    const queue = SessionQueueSchema.parse([
      { mission_ref: MISSION_REF, slot: 'warmup', order: 0, type: 'pkg' },
      { ref: 'alertness-fa', slot: 'main', order: 1, type: 'arcade' }
    ]);
    expect(queue.map((q) => q.ref)).toEqual([MISSION_REF, 'alertness-fa']);
    expect(queue.map((q) => q.slot)).toEqual([0, 1]);
  });

  it('اسکیمای آیتم بدون هیچ ارجاعی ارجاع خالی می‌دهد و سرویس آن را با پیام فارسی رد می‌کند', () => {
    const noRef = SessionLinkItemSchema.safeParse({ slot: 'warmup', order: 0 });
    expect(noRef.success).toBe(true);
    if (noRef.success) expect(sessionItemRefOf(noRef.data)).toBe('');
    const badSlot = SessionLinkItemSchema.safeParse({ ref: 'x', slot: 7, order: 0 });
    expect(badSlot.success).toBe(false);
  });

  describe('انتها-به-انتها روی اپ کامل', () => {
    let A: ReturnType<typeof createTestApp>;
    let mgr: Api;
    let kid: string;

    beforeAll(async () => {
      A = createTestApp();
      mgr = await asRole(A, 'manager');
      kid = (await createStudent(mgr)).id;
      await mgr.post('/api/games/goals', { id: 'inhibition_refnorm', title_fa: 'بازداری پاسخ (نرمال‌ساز)', package_id: PACKAGE_ID, metric_id: 'accuracy_gonogo' });
      await mgr.post('/api/games/packages', packageBody());
      await mgr.post(`/api/games/packages/${PACKAGE_ID}/1.0.0/publish`, {});
      const rxId = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
        child_id: kid, package_id: PACKAGE_ID, package_version: '1.0.0', goal_id: 'inhibition_refnorm'
      })).id;
      const sch = await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: MISSION_REF, scheduled_for: todayYmd() });
      expect(sch.status).toBe(201);
    });

    it('قرارداد کلاینت امروز: ref با شناسهٔ بسته از طریق پرس‌وجوی بستهٔ ارسال به مأموریت می‌رسد', async () => {
      const res = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref: 'alertness-fa', slot: 'warmup', order: 0 },
          { ref: PACKAGE_ID, slot: 'main', order: 1 }
        ]
      });
      expect(res.status).toBe(201);
      const group = dataOf<GroupBody>(res);
      const pkgAddr = group.seq.find((a) => a.type === 'pkg');
      expect(pkgAddr?.ref).toBe(PACKAGE_ID);
      expect(pkgAddr?.url).toContain('/m/');
      expect(typeof pkgAddr?.token).toBe('string');
      expect(group.token).toBe(pkgAddr?.token);
    });

    it('قرارداد سرور: کلید mission_ref بدون ref هم ۲۰۱ می‌گیرد', async () => {
      const res = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref: 'alertness-fa', slot: 'warmup', order: 0 },
          { mission_ref: MISSION_REF, slot: 'closing', order: 1 }
        ]
      });
      expect(res.status).toBe(201);
      expect(dataOf<GroupBody>(res).seq.map((a) => a.type)).toEqual(['arcade', 'pkg']);
    });

    it('موج ۱.۲۷.۱۴۹: ارسال تک‌تمرین مستقل برای خانواده با یک فعالیت هم ۲۰۱ می‌گیرد', async () => {
      const res = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [{ ref: 'alertness-fa', slot: 'warmup', order: 0 }]
      });
      expect(res.status).toBe(201);
      const group = dataOf<GroupBody>(res);
      expect(group.seq).toHaveLength(1);
      expect(group.seq[0]).toMatchObject({ type: 'arcade', ref: 'alertness-fa', slot: 0, order: 0 });
      expect(group.seq[0].url).toContain('/arcade/alertness-fa/');
      expect(group.seq[0].url).toContain('bridge=');
    });

    it('پیام‌های خطای رایج zod این نقطهٔ API فارسی بایت‌به‌بایت و بدون ایموجی هستند — سقف نرم شش حکم دور ۴', async () => {
      const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
      const tooMany = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref: 'alertness-fa', slot: 'warmup', order: 0 },
          { ref: 'vigilance-fa', slot: 'main', order: 1 },
          { ref: 'stop-signal-fa', slot: 'main', order: 2 },
          { ref: 'trail-fa', slot: 'closing', order: 3 },
          { ref: 'pursuit-rotor-fa', slot: 'closing', order: 4 },
          { ref: 'pinball-recall-fa', slot: 'closing', order: 5 }
        ]
      });
      expect(tooMany.status).toBe(201);
      const overflow = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref: 'alertness-fa', slot: 'warmup', order: 0 },
          { ref: 'vigilance-fa', slot: 'main', order: 1 },
          { ref: 'stop-signal-fa', slot: 'main', order: 2 },
          { ref: 'trail-fa', slot: 'closing', order: 3 },
          { ref: 'pursuit-rotor-fa', slot: 'closing', order: 4 },
          { ref: 'pinball-recall-fa', slot: 'closing', order: 5 },
          { ref: 'sd-reaction-fa', slot: 'closing', order: 6 }
        ]
      });
      expect(overflow.status).toBe(400);
      const tooManyBody = overflow.body as { details: Array<{ path: string; message: string }> };
      expect(tooManyBody.details[0]).toEqual({ path: 'items', message: 'حداکثر شش فعالیت در یک نشست مجاز است' });
      const empty = await mgr.post('/api/games/session-links', { child_id: kid, items: [] });
      expect(empty.status).toBe(400);
      const emptyBody = empty.body as { details: Array<{ path: string; message: string }> };
      expect(emptyBody.details[0]).toEqual({ path: 'items', message: 'نشست با دست‌کم یک فعالیت ساخته می‌شود' });
      const badSlot = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { ref: 'alertness-fa', slot: 'warmup', order: 0 },
          { ref: 'vigilance-fa', slot: 7, order: 1 }
        ]
      });
      expect(badSlot.status).toBe(400);
      const badSlotBody = badSlot.body as { details: Array<{ path: string; message: string }> };
      expect(badSlotBody.details[0]).toEqual({ path: 'items.1.slot', message: 'اسلات فعالیت باید ۰ تا ۲ یا warmup/main/closing باشد' });
      const badType = await mgr.post('/api/games/session-links', {
        child_id: 5,
        items: [
          { ref: 'alertness-fa', slot: 'warmup', order: 0 },
          { ref: 'vigilance-fa', slot: 'main', order: 1 }
        ]
      });
      expect(badType.status).toBe(400);
      const badTypeBody = badType.body as { details: Array<{ path: string; message: string }> };
      expect(badTypeBody.details[0]).toEqual({ path: 'child_id', message: 'نوع مقدار نادرست است' });
      const noRef = await mgr.post('/api/games/session-links', {
        child_id: kid,
        items: [
          { slot: 'warmup', order: 0 },
          { ref: 'alertness-fa', slot: 'main', order: 1 }
        ]
      });
      expect(noRef.status).toBe(400);
      expect((noRef.body as { message?: string }).message).toBe('شناسهٔ فعالیت نامعتبر است');
      for (const body of [tooManyBody, emptyBody, badSlotBody, badTypeBody]) {
        for (const d of body.details) {
          expect(d.message, 'پیام بدون ایموجی').not.toMatch(emoji);
          expect(d.message).not.toMatch(/Too (big|small)|Invalid|Expected/);
        }
      }
    });

    it('پیام‌های خطای خلاصهٔ جلسه (سقف و کمینه) هم فارسی شده‌اند — سقف نرم شش حکم دور ۴', async () => {
      const six = await mgr.post('/api/games/sessions/summary', {
        session_ids: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']
      });
      expect(six.status).toBe(404);
      const tooMany = await mgr.post('/api/games/sessions/summary', {
        session_ids: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']
      });
      expect(tooMany.status).toBe(400);
      const tooManyBody = tooMany.body as { details: Array<{ path: string; message: string }> };
      expect(tooManyBody.details[0]).toEqual({ path: 'session_ids', message: 'حداکثر شش جلسه برای خلاصه مجاز است' });
      const empty = await mgr.post('/api/games/sessions/summary', { session_ids: [] });
      expect(empty.status).toBe(400);
      const emptyBody = empty.body as { details: Array<{ path: string; message: string }> };
      expect(emptyBody.details[0]).toEqual({ path: 'session_ids', message: 'حداقل یک جلسه برای خلاصه لازم است' });
    });
  });
});
