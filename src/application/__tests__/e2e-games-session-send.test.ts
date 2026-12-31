import { describe, it, expect, beforeAll } from 'vitest';
import { createHash } from 'node:crypto';
import { createTestApp, createTestDb, silentLogger, Api, asRole, createStudent, MANAGER_ID } from '../../test/harness';
import { MockD1 } from '../../test/mock-d1';
import { createDb } from '@core/db';
import { createAuditWriter } from '@core/audit';
import { createGamesService } from '@domain/games';
import { SESSION_ARCADE_GAMES } from '@domain/games/types';
import type { ArcadeResultReportPayload } from '@domain/games/types';
import { renderTemplate } from '@core/notify';

interface SeqAddress {
  index: number; ref: string; slot: number | string; order: number; type: string;
  mission_id: string | null; session_id: string | null; token: string | null; url: string;
  expires_at: string | null; no_record: boolean;
}
interface GroupBody {
  session_id: string; token: string; seq: SeqAddress[]; expires_at: string;
  goal_id: string | null; appointment_id: string | null;
}
interface SendBody { sent: boolean; targets: number; url: string }

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function bridgeTokenOf(addr: SeqAddress): string {
  expect(addr.type).toBe('arcade');
  const u = new URL(addr.url, 'https://center.test.example.com');
  const token = u.searchParams.get('bridge') ?? '';
  expect(token.length).toBeGreaterThanOrEqual(32);
  return token;
}

function sha256(v: string): string {
  return createHash('sha256').update(v).digest('hex');
}

function todayYmd(): string {
  const tehran = new Date(Date.now() + 210 * 60_000);
  return tehran.toISOString().slice(0, 10);
}

function trailPayload(overrides: Record<string, unknown> = {}): ArcadeResultReportPayload {
  return {
    schema_version: 1,
    game_slug: 'trail-fa',
    level_index: 5,
    end_state: 'completed',
    score_raw: 3,
    age_years: 8,
    duration_ms: 150000,
    metrics: { tr_wrong_taps: 2, tr_long_pauses: 1, tr_steps_total: 20, stars: 2, passed: 1 },
    ...overrides
  };
}

function packageBody() {
  return {
    package_id: 'send-wave-pkg', version: '1.0.0', title_fa: 'بسته ارسال بازی', evidence_level: 'B',
    dose: { days_per_week: 5, minutes: 20, max_missions_per_day: 8, min_weeks: 4 },
    body: {
      package_id: 'send-wave-pkg', goals: ['attention_send'],
      mastery: { threshold: 85, sessions: 2 },
      tone_rules: ['no_timer', 'no_rank', 'no_streak', 'no_fail_message'],
      missions: [
        {
          id: 'send_gng1', game: 'gonogo', goal: 'attention_send', metric: 'accuracy_gonogo',
          title: 'نگهبان سیاره', mastery: { threshold: 85, sessions: 2 },
          items: [
            { id: 'sw-tr-go1', phase: 'train', type: 'touch_report', stim: { shape: 'star', color: 'yellow' }, correct_touch: true },
            { id: 'sw-tr-nogo1', phase: 'train', type: 'touch_report', stim: { shape: 'square', color: 'blue' }, correct_touch: false },
            { id: 'sw-pr-go1', phase: 'probe', type: 'touch_report', stim: { shape: 'circle', color: 'yellow' }, correct_touch: true }
          ]
        }
      ]
    }
  };
}

function connectGuardian(A: ReturnType<typeof createTestApp>, studentId: string, chatId: string): void {
  A.sql
    .prepare(
      `INSERT INTO bot_links (id, code, student_id, chat_id, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'linked', 'seed', datetime('now'), datetime('now'))`
    )
    .run(`bl-${chatId}-${studentId.slice(0, 8)}`, `CD${chatId}${studentId.slice(0, 8)}`, studentId, chatId);
}

interface NotificationRow {
  id: string; channel: string; template: string; recipient: string | null; student_id: string | null;
  payload: string; status: string; dedup_key: string | null;
}

function notificationsOf(A: ReturnType<typeof createTestApp>, template: string): NotificationRow[] {
  return A.sql
    .prepare(`SELECT id, channel, template, recipient, student_id, payload, status, dedup_key FROM notifications WHERE template = ? ORDER BY created_at, id`)
    .all(template) as unknown as NotificationRow[];
}

describe('جریان D-4 «ارسال بازی به دانش‌آموز»: پیوند هدف/نوبت در ساخت، ارسال به چت‌های ولیّ و خبر نتیجه', () => {
  let A: ReturnType<typeof createTestApp>;
  let mgr: Api;
  let anon: Api;
  let kid: string;

  beforeAll(async () => {
    A = createTestApp();
    mgr = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(mgr)).id;
    /* زیرساخت pkg برای آزمون ماندگاری ستون‌های 0166 در ردیف نشست (الگوی قرارداد نشست) */
    await mgr.post('/api/games/goals', { id: 'attention_send', title_fa: 'توجه پایدار (ارسال)', package_id: 'send-wave-pkg', metric_id: 'accuracy_gonogo' });
    await mgr.post('/api/games/packages', packageBody());
    await mgr.post('/api/games/packages/send-wave-pkg/1.0.0/publish', {});
    const rxId = dataOf<{ id: string }>(await mgr.post('/api/games/prescriptions', {
      child_id: kid, package_id: 'send-wave-pkg', package_version: '1.0.0', goal_id: 'attention_send'
    })).id;
    const mission = await mgr.post('/api/games/missions', { prescription_id: rxId, mission_ref: 'send_gng1', scheduled_for: todayYmd() });
    expect(mission.status).toBe(201);
  });

  it('ساخت با goal_id و appointment_id: در پاسخ برمی‌گردد و در ردیف نشست pkg می‌نشیند (0166)', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      goal_id: 'attention_send',
      appointment_id: '30000000-0000-4000-8000-0000000000aa',
      items: [{ ref: 'send_gng1', slot: 'main', order: 0 }]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.goal_id).toBe('attention_send');
    expect(group.appointment_id).toBe('30000000-0000-4000-8000-0000000000aa');
    const row = A.sql
      .prepare(`SELECT goal_id, appointment_id FROM game_sessions WHERE session_group_id = ?`)
      .get(group.session_id) as { goal_id: string; appointment_id: string };
    expect(row.goal_id).toBe('attention_send');
    expect(row.appointment_id).toBe('30000000-0000-4000-8000-0000000000aa');
  });

  it('ساخت بدون پیوند: پاسخ goal_id/appointment_id تهی می‌دهد و رفتار کهن دست‌نخورده می‌ماند', async () => {
    const res = await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'trail-fa', slot: 'warmup', order: 0 }]
    });
    expect(res.status).toBe(201);
    const group = dataOf<GroupBody>(res);
    expect(group.goal_id).toBeNull();
    expect(group.appointment_id).toBeNull();
    expect(group.seq[0].type).toBe('arcade');
  });

  it('ارسال موفق: پیام با عنوان بازی و لینک مطلق، ردیف notifications با dedup و audit ارسال', async () => {
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'trail-fa', slot: 'warmup', order: 0 }]
    }));
    connectGuardian(A, kid, '9876543');
    const res = await mgr.post(`/api/games/session-links/${group.session_id}/send`, { note: 'روزی دو نوبت' });
    expect(res.status).toBe(200);
    expect(res.cacheControl).toBe('no-store');
    const out = dataOf<SendBody>(res);
    expect(out.sent).toBe(true);
    expect(out.targets).toBe(1);
    expect(out.url).toContain('/arcade/trail-fa/');
    expect(out.url).toContain('bridge=');
    expect(out.url.startsWith('https://center.test.example.com/')).toBe(true);

    const rows = notificationsOf(A, 'game_sent');
    expect(rows.length).toBe(1);
    expect(rows[0].student_id).toBe(kid);
    expect(rows[0].recipient).toBe('9876543');
    expect(rows[0].dedup_key).toContain(`gs:${group.session_id}:`);
    expect(rows[0].status).toBe('sent');
    const payload = JSON.parse(rows[0].payload) as { studentName: string; extra: string };
    expect(payload.studentName).toContain('نام');
    expect(payload.extra).toContain('مسیر پیوند');
    expect(payload.extra).toContain(out.url);
    expect(payload.extra).toContain('لینک بازی');
    expect(payload.extra).toContain('مهلت استفاده');
    expect(payload.extra).toContain('یادداشت: روزی دو نوبت');
    /* متن قالب رندر می‌شود و پیام نهایی لینک را می‌برد */
    expect(renderTemplate('game_sent', payload)).toContain('bridge=');

    const auditRow = A.sql
      .prepare(`SELECT action FROM audit_log WHERE action = 'game_session_link_sent' AND resource_id = ?`)
      .get(group.session_id) as { action: string } | undefined;
    expect(auditRow?.action).toBe('game_session_link_sent');
    /* صدور تازه: ردیف پل دوم برای همین آیتم با هش متفاوت نشسته است */
    const bridges = A.sql
      .prepare(`SELECT token_hash FROM arcade_bridge_tokens WHERE group_id = ?`)
      .all(group.session_id) as unknown as { token_hash: string }[];
    expect(bridges.length).toBe(2);
    expect(bridges.some((b) => b.token_hash === sha256(new URL(out.url).searchParams.get('bridge') ?? ''))).toBe(true);
  });

  it('ارسال دوباره در همان دقیقه با dedup بی‌اثر می‌شود (sent=false) — دانش‌آموز مستقل برای شمار دقیق', async () => {
    const kidDedup = (await createStudent(mgr)).id;
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kidDedup,
      items: [{ ref: 'vigilance-fa', slot: 'warmup', order: 0 }]
    }));
    connectGuardian(A, kidDedup, '9876544');
    const first = await mgr.post(`/api/games/session-links/${group.session_id}/send`, {});
    expect(dataOf<SendBody>(first).sent).toBe(true);
    const second = await mgr.post(`/api/games/session-links/${group.session_id}/send`, {});
    expect(second.status).toBe(200);
    const out2 = dataOf<SendBody>(second);
    expect(out2.sent).toBe(false);
    expect(out2.targets).toBe(1);
    expect(notificationsOf(A, 'game_sent').filter((r) => r.recipient === '9876544').length).toBe(1);
  });

  it('بدون چت متصل: کد ۲۰۰ با sent=false و targets=0 و url کپی‌شدنی — نه خطا', async () => {
    const kid2 = (await createStudent(mgr)).id;
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid2,
      items: [{ ref: 'trail-fa', slot: 'warmup', order: 0 }]
    }));
    const res = await mgr.post(`/api/games/session-links/${group.session_id}/send`, {});
    expect(res.status).toBe(200);
    const out = dataOf<SendBody>(res);
    expect(out.sent).toBe(false);
    expect(out.targets).toBe(0);
    expect(out.url).toContain('/arcade/trail-fa/');
    expect(out.url).toContain('bridge=');
    expect(notificationsOf(A, 'game_sent').filter((r) => r.student_id === kid2).length).toBe(0);
  });

  it('گروه باطل‌شده لینک تازه نمی‌گیرد (۴۰۹) و منشی به ارسال راه ندارد', async () => {
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'trail-fa', slot: 'warmup', order: 0 }]
    }));
    connectGuardian(A, kid, '9876545');
    const rev = await mgr.post(`/api/games/session-links/${group.session_id}/revoke`);
    expect(rev.status).toBe(200);
    const send = await mgr.post(`/api/games/session-links/${group.session_id}/send`, {});
    expect(send.status).toBe(409);
    const secretary = await asRole(A, 'secretary');
    const forbidden = await secretary.post(`/api/games/session-links/${group.session_id}/send`, {});
    expect([403, 401]).toContain(forbidden.status);
  });

  it('نشست ناشناخته ۴۰۴ می‌دهد', async () => {
    const res = await mgr.post('/api/games/session-links/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/send', {});
    expect(res.status).toBe(404);
  });

  it('خبر نتیجه برای چت‌های ولیّ با کلید dedup پایدار می‌نشیند و پخش‌دوباره تکراری نمی‌سازد', async () => {
    const kidResult = (await createStudent(mgr)).id;
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kidResult,
      items: [
        { ref: 'trail-fa', slot: 'warmup', order: 0 },
        { ref: 'pursuit-rotor-fa', slot: 'closing', order: 1 }
      ]
    }));
    connectGuardian(A, kidResult, '9876546');
    const token = bridgeTokenOf(group.seq[0]);
    const res = await anon.post(`/api/arcade/${token}/results`, trailPayload());
    expect(res.status).toBe(200);
    const saved = dataOf<{ id: string }>(res);

    const rows = notificationsOf(A, 'game_result_reported').filter((r) => r.student_id === kidResult);
    expect(rows.length).toBe(1);
    expect(rows[0].recipient).toBe('9876546');
    expect(rows[0].dedup_key).toBe(`ff:game:${saved.id}:9876546`);
    const payload = JSON.parse(rows[0].payload) as { gameTitle: string; endStateFa: string; score: string };
    expect(payload.gameTitle).toBe(SESSION_ARCADE_GAMES.find((g) => g.slug === 'trail-fa')!.titleFa);
    expect(payload.endStateFa).toBe('کامل شد');
    expect(payload.score).toBe('۳');

    /* پخش‌دوبارهٔ همان گزارش: id ردیف نتیجه ثابت می‌ماند → dedup کلید تکراری می‌سازد، نه ردیف تازه */
    const again = await anon.post(`/api/arcade/${token}/results`, trailPayload());
    expect(again.status).toBe(200);
    expect(dataOf<{ id: string }>(again).id).toBe(saved.id);
    expect(notificationsOf(A, 'game_result_reported').filter((r) => r.student_id === kidResult).length).toBe(1);
  });

  it('برچسب «نیمه‌کاره» برای پایان رهاشده و بدون امتیاز، سنجه حذف می‌شود', async () => {
    const group = dataOf<GroupBody>(await mgr.post('/api/games/session-links', {
      child_id: kid,
      items: [{ ref: 'schulte-table-fa', slot: 'warmup', order: 0 }]
    }));
    connectGuardian(A, kid, '9876547');
    const token = bridgeTokenOf(group.seq[0]);
    const res = await anon.post(`/api/arcade/${token}/results`, {
      schema_version: 1, game_slug: 'schulte-table-fa', level_index: null, end_state: 'abandoned',
      score_raw: null, age_years: null, duration_ms: 45000, metrics: {}
    });
    expect(res.status).toBe(200);
    const rows = notificationsOf(A, 'game_result_reported').filter((r) => r.recipient === '9876547');
    expect(rows.length).toBe(1);
    const payload = JSON.parse(rows[0].payload) as { endStateFa: string; score?: string };
    expect(payload.endStateFa).toBe('نیمه‌کاره');
    expect(payload.score).toBeUndefined();
  });

  it('شکست اعلان، گزارش نتیجه را نمی‌شکند (تلاش-خوب) — نتیجه با کد ۲۰۰ ثبت می‌ماند', async () => {
    const db = createTestDb(false);
    const svcDb = createDb(new MockD1(db) as unknown as D1Database);
    /* پایگاه واحد آزمون واحد بدون seed است — ردیف کارمند و دانش‌آموز با حداقل ستون‌های لازم */
    await svcDb.execute(
      `INSERT INTO staff (id, email, full_name, role) VALUES (?, 'unit@center.test', 'کارمند آزمون', 'manager')`,
      [MANAGER_ID]
    );
    await svcDb.execute(
      `INSERT INTO students (id, national_id, first_name, last_name, active)
       VALUES ('30000000-0000-4000-8000-0000000000bb', '9900112233', 'نام', 'آزمون', 1)`
    );
    const unitKid = '30000000-0000-4000-8000-0000000000bb';
    await svcDb.execute(
      `INSERT INTO arcade_bridge_tokens (token_hash, group_id, child_id, game_slug, activity_index, issued_by, expires_at)
       VALUES (?, 'grp-unit-notify', ?, 'trail-fa', 0, ?, datetime('now', '+2 hours'))`,
      [sha256('f'.repeat(64)), unitKid, MANAGER_ID]
    );
    const svc = createGamesService({
      db: svcDb,
      audit: createAuditWriter(svcDb),
      logger: silentLogger('send-unit')
    });
    let calls = 0;
    svc.setNotifyObserver(async () => {
      calls += 1;
      throw new Error('bale down');
    });
    const row = await svc.arcadeResultReport('f'.repeat(64), trailPayload());
    expect(row.game_slug).toBe('trail-fa');
    expect(calls).toBe(0); /* بدون چت متصل، مشاهده‌گر اصلاً صدا زده نمی‌شود */
    /* با چت متصل، پرتاب مشاهده‌گر از مسیر بیرون نمی‌زند */
    await svcDb.execute(
      `INSERT INTO bot_links (id, code, student_id, chat_id, status, created_by, created_at, updated_at)
       VALUES ('bl-unit-1', 'CDUNIT1', ?, '9001', 'linked', 'seed', datetime('now'), datetime('now'))`,
      [unitKid]
    );
    const token2 = 'e'.repeat(64);
    await svcDb.execute(
      `INSERT INTO arcade_bridge_tokens (token_hash, group_id, child_id, game_slug, activity_index, issued_by, expires_at)
       VALUES (?, 'grp-unit-notify2', ?, 'trail-fa', 0, ?, datetime('now', '+2 hours'))`,
      [sha256(token2), unitKid, MANAGER_ID]
    );
    const row2 = await svc.arcadeResultReport(token2, trailPayload());
    expect(row2.id).toBeTruthy();
    expect(calls).toBe(1);
  });
});
