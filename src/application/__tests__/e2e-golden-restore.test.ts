import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent } from '../../test/harness';
// @ts-expect-error
import { demoArcadeRows } from '../../../scripts/engine/seed-demo.mjs';

/* مرحلهٔ ۷ رودمپ ارائه — تمرین واقعی بکاپ/بازیابی از راه HTTP روی هارنس e2e:
 * خروجی /api/backup/export (قالب gh-backup) → بازبینی /api/backup/inspect → بازیابی
 * واقعی /api/backup/restore با confirm → شمارش‌ها به حالت لحظهٔ خروجی برمی‌گردد.
 *
 * یافتهٔ راستی‌آزمایی مکانیسم فعلی (پین‌شده، نه ایده‌آل):
 *  - مسیر بازیابی واقعی و کامل همین endpoint است (wipe + درج توپولوژیک) — مسیر بازیابی دستی سطح فایل لازم نیست.
 *  - پشتیبان ستون‌های هش‌دار (staff.password_hash، api_keys.key_hash، arcade_bridge_tokens.token_hash)
 *    و مقدار settings (از جمله sys_auth_secret) را هم دارد — endpoint فقط برای مدیر است؛
 *    این رفتار فعلی پین شده و هر تغییر آن باید آگاهانه باشد. هَش‌های رمز عبور از نوع pbkdf2اند و
 *    هیچ رمز/توکن خامی در خروجی نیست.
 *  - retention هفت‌روزهٔ بکاپ وجود ندارد؛ مکانیسم فعلی «آرشیو تک‌نسخه‌ای آخرین پشتیبان»
 *    (settings/backup:archive-latest) از راه /api/backup/download است — همین پین شده است. */

interface BackupTableData { row_count?: number; rows: Record<string, unknown>[] }
interface BackupEnvelope {
  format: string; format_version: number; app_version?: string; created_at?: string;
  include_files?: boolean; excluded_tables?: string[]; tables: Record<string, BackupTableData>;
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('جریان طلایی بکاپ و بازیابی روز ارائه', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let therapist: Api;
  let anon: Api;
  let envelope: BackupEnvelope;
  let kidsAtExport = 0;
  let resultsAtExport = 0;
  let kid = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    therapist = await asRole(A, 'therapist');
    anon = new Api(A);
    // دادهٔ دمو: دو کودک + تاریخچهٔ arcade سیدشده (سازندهٔ سید، شکل ردیف واقعی)
    kid = (await createStudent(manager, {
      birth_date: new Date(Date.now() - Math.round(8.2 * 365.2425 * 24 * 3600 * 1000)).toISOString().slice(0, 10)
    })).id;
    await createStudent(manager, {
      birth_date: new Date(Date.now() - Math.round(12.2 * 365.2425 * 24 * 3600 * 1000)).toISOString().slice(0, 10)
    });
    const ins = A.sql.prepare(`INSERT OR IGNORE INTO arcade_results
      (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of (demoArcadeRows(Date.now()) as Array<Record<string, string | number | null>>).filter((r) => r.child_seq === 2)) {
      ins.run(r.id as string, r.group_id as string, kid, r.game_slug as string, r.activity_index ?? null, r.end_state as string, r.duration_ms as number,
        r.score_raw ?? null, r.age_years as number, JSON.stringify(r.metrics), '1', r.created_at as string, r.created_at as string);
    }
    const c1 = A.sql.prepare(`SELECT COUNT(*) AS c FROM students`).get() as { c: number };
    const c2 = A.sql.prepare(`SELECT COUNT(*) AS c FROM arcade_results`).get() as { c: number };
    kidsAtExport = Number(c1.c);
    resultsAtExport = Number(c2.c);
    const res = await manager.get('/api/backup/export');
    expect(res.status).toBe(200);
    // Api هارنس متن را JSON.parse می‌کند — پاکت آماده است
    envelope = res.body as unknown as BackupEnvelope;
  });

  it('خروجی پشتیبان قالب gh-backup دارد و شمارش کودکان و نتایج arcade آن درست است', () => {
    expect(envelope.format).toBe('gh-backup');
    expect(envelope.format_version).toBe(1);
    expect(envelope.app_version).toBeTruthy();
    expect(envelope.tables.students.row_count).toBe(kidsAtExport);
    expect(envelope.tables.students.rows).toHaveLength(kidsAtExport);
    expect(envelope.tables.arcade_results.row_count).toBe(resultsAtExport);
    expect(envelope.tables.arcade_results.rows).toHaveLength(resultsAtExport);
    // فایل‌های پیوستی به‌صورت پیش‌فرض کنار گذاشته می‌شوند (اعلان excluded_tables)
    expect(envelope.excluded_tables).toContain('exercise_file_chunks');
  });

  it('اعتبارنامه‌ها فقط هش‌دارند و هیچ رمز یا توکن خامی در خروجی نیست (مکانیسم فعلی پین شده)', () => {
    const raw = JSON.stringify(envelope);
    // ستون‌های هش‌دارِ شناخته‌شده در خروجی‌اند (رفتار فعلی — فقط مدیر این فایل را می‌گیرد)
    expect(envelope.tables.staff.rows.some((r) => typeof r.password_hash === 'string' && r.password_hash.startsWith('pbkdf2$'))).toBe(true);
    // هیچ کلید رمز/توکن خامی وجود ندارد — فقط نسخه‌های هش‌دار مجازند
    const forbidden = new Set(['password', 'token', 'secret', 'api_key', 'bridge_token']);
    for (const [table, t] of Object.entries(envelope.tables)) {
      for (const row of t.rows) for (const key of Object.keys(row)) {
        expect(forbidden.has(key), `کلید خام ${key} در جدول ${table}`).toBe(false);
      }
    }
    expect(raw.includes('pbkdf2$')).toBe(true);
  });

  it('مسیر خروجی فقط مدیر است — درمانگر و ناشناس ۴۰۳/۴۰۱ می‌گیرند', async () => {
    expect((await therapist.get('/api/backup/export')).status).toBe(403);
    expect((await anon.get('/api/backup/export')).status).toBe(401);
  });

  it('بازبینی پشتیبان: هم‌خوانی اسکیما و جمع ردیف‌ها با خروجی', async () => {
    const res = await manager.post('/api/backup/inspect', envelope);
    expect(res.status).toBe(200);
    const summary = dataOf<{ schemaCompatible: boolean; problems: string[]; totalRows: number; tables: Array<{ name: string; rows: number }> }>(res);
    expect(summary.schemaCompatible).toBe(true);
    expect(summary.problems).toEqual([]);
    expect(summary.tables.find((t) => t.name === 'students')?.rows).toBe(kidsAtExport);
    expect(summary.totalRows).toBeGreaterThan(0);
  });

  it('بازیابی بدون confirm رد می‌شود؛ با confirm تغییرات پس از خروجی پاک و شمارش‌ها برمی‌گردد', async () => {
    // بدون confirm → خطای اعتبارسنجی
    expect((await manager.post('/api/backup/restore', { backup: envelope })).status).toBe(400);

    // جهش پس از خروجی: یک کودک تازه + یک نتیجهٔ نمایشی تازه
    const marker = await createStudent(manager, { first_name: 'بعدازپشتیبان' });
    A.sql.prepare(`INSERT INTO arcade_results (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at)
      VALUES ('70000000-0000-4000-8000-000000000901', 'post-backup-marker', ?, 'alertness-fa', NULL, 'abandoned', 30000, NULL, 8, '{}', '1', '2026-01-01 00:00:00')`).run(marker.id);
    const after = A.sql.prepare(`SELECT COUNT(*) AS c FROM students`).get() as { c: number };
    expect(Number(after.c)).toBe(kidsAtExport + 1);

    const res = await manager.post('/api/backup/restore', { backup: envelope, confirm: true });
    expect(res.status).toBe(200);
    const report = dataOf<{ ok: boolean; totalRows: number; tables: Array<{ name: string; restoredRows: number }> }>(res);
    expect(report.ok).toBe(true);
    expect(report.tables.find((t) => t.name === 'students')?.restoredRows).toBe(kidsAtExport);
    expect(report.tables.find((t) => t.name === 'arcade_results')?.restoredRows).toBe(resultsAtExport);

    // پایگاه به لحظهٔ خروجی برگشته: نشانگر حذف و شمارش‌ها دقیق است
    const kids = A.sql.prepare(`SELECT COUNT(*) AS c FROM students`).get() as { c: number };
    expect(Number(kids.c)).toBe(kidsAtExport);
    const markerGone = A.sql.prepare(`SELECT COUNT(*) AS c FROM students WHERE id = ?`).get(marker.id) as { c: number };
    expect(Number(markerGone.c)).toBe(0);
    const results = A.sql.prepare(`SELECT COUNT(*) AS c FROM arcade_results`).get() as { c: number };
    expect(Number(results.c)).toBe(resultsAtExport);
    const metrics = A.sql.prepare(`SELECT metrics_json FROM arcade_results WHERE game_slug = 'alertness-fa' LIMIT 1`).get() as { metrics_json: string };
    expect(JSON.parse(metrics.metrics_json)).toBeTruthy();
  });

  it('مکانیسم آرشیو تک‌نسخه‌ای (download) کار می‌کند — retention هفت‌روزه وجود ندارد', async () => {
    const res = await manager.get('/api/backup/download');
    expect(res.status).toBe(200);
    expect(res.body).toBeTruthy();
    const archived = A.sql.prepare(`SELECT value FROM settings WHERE key = 'backup:archive-latest'`).get() as { value: string } | null;
    expect(archived).toBeTruthy();
    const parsed = JSON.parse(archived!.value) as { format: string; envelope: unknown };
    expect(parsed.format).toBe('gh-backup');
    expect((parsed.envelope as { tables: Record<string, unknown> }).tables.students).toBeTruthy();
  });
});
