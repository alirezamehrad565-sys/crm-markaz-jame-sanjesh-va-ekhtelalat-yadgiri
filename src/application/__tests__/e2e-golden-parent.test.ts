import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, createStudent, WEBHOOK_SECRET } from '../../test/harness';
import { createAuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import { createD1ObjectStore } from '@core/storage';
import { createExerciseBankService } from '@domain/exercise-bank';

/* جریان طلایی والد و خانه (مرحله ۴ رودمپ) — ساخت لینک والد از پنل، رفتار بات روی همان لینک
   و دانلود محافظت‌شده فایل تمرین با توکن امضاشده (الگوی dl بانک تمرین) — مصرف فقط‌خواندنی
   از توکن‌ها و TTL؛ هیچ تنظیمی از این لایه تغییر نمی‌کند. */

type Update = Record<string, unknown>;

interface BotResponse {
  ok: boolean;
  handled: boolean;
  reply: string | null;
  buttons: { text: string; callbackData: string }[][] | null;
  keyboard: string[][] | null;
}

async function bot(A: ReturnType<typeof createTestApp>, raw: Update): Promise<BotResponse> {
  const res = await A.app.request(
    `/webhook/bale/${WEBHOOK_SECRET}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(raw) },
    A.env as never
  );
  return (await res.json()) as BotResponse;
}

const tx = (t: string, chatId: number, updateId = 1): Update => ({
  update_id: updateId,
  message: { chat: { id: chatId }, text: t }
});

const CHAT_PARENT = 8902;

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function silentLogger(scope: string): Logger {
  const base: Logger = {
    debug: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    child: (sub) => silentLogger(`${scope}.${sub}`)
  };
  return base;
}

describe('جریان طلایی والد و خانه — لینک اتصال، بات و دانلود محافظت‌شده', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let anon: Api;
  let kid = '';
  let linkId = '';
  let linkCode = '';
  let exerciseId = '';
  let directService: ReturnType<typeof createExerciseBankService>;

  const PDF_B64 = Buffer.from('%PDF-1.4 کاربرگ طلایی والد برای خانه').toString('base64');

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    anon = new Api(A);
    kid = (await createStudent(manager, { guardian_phone: '09121118877' })).id;
    directService = createExerciseBankService({
      db: A.db,
      audit: createAuditWriter(A.db),
      logger: silentLogger('golden-parent'),
      storage: createD1ObjectStore(A.db),
      downloadSecret: WEBHOOK_SECRET
    });
  });

  it('ساخت لینک والد از پنل — کد شش‌نویسه‌ای با وضعیت pending و ثبت در فهرست', async () => {
    const res = await manager.post('/api/notifications/links', { student_id: kid });
    expect(res.status).toBe(201);
    const link = dataOf<{ id: string; code: string; status: string; studentId: string }>(res);
    expect(link.studentId).toBe(kid);
    expect(link.status).toBe('pending');
    expect(link.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    linkId = link.id;
    linkCode = link.code;

    const list = dataOf<Array<{ id: string; code: string }>>(
      await manager.get(`/api/notifications/links?student_id=${kid}`)
    );
    expect(list.some((l) => l.id === linkId && l.code === linkCode)).toBe(true);
  });

  it('کد نامعتبر روی بات — پیام فارسی کد اتصال معتبر نیست', async () => {
    const bad = await bot(A, tx('/link ZZZZ99', CHAT_PARENT, 900));
    expect(bad.handled).toBe(true);
    expect(bad.reply).toContain('کد اتصال معتبر نیست');
  });

  it('رفتار بات روی همان لینک — اتصال موفق و انتقال یادآورها به گفتگوی والد', async () => {
    const first = await bot(A, tx(`/link ${linkCode}`, CHAT_PARENT, 901));
    expect(first.handled).toBe(true);
    expect(first.reply).toContain('اتصال با موفقیت');

    // اتصال لینک، گفتگوی والد را به یادآوری‌های همان پرونده می‌بندد
    const prefs = dataOf<{ chatId: string | null; remindersEnabled: boolean }>(
      await manager.get(`/api/notifications/prefs/${kid}`)
    );
    expect(prefs.chatId).toBe(String(CHAT_PARENT));
    expect(prefs.remindersEnabled).toBe(true);
  });

  it('منوی والد پس از اتصال — دستور /start کیبورد نقش خانواده می‌دهد', async () => {
    const menu = await bot(A, tx('/start', CHAT_PARENT, 902));
    expect(menu.handled).toBe(true);
    expect(menu.keyboard).not.toBeNull();
    expect(menu.keyboard![0]).toEqual(['معرفی دانش‌آموز']);
  });

  it('استفاده دوباره از همان لینک از همان گفتگو — موفق و بدون پیام نامعتبر', async () => {
    const again = await bot(A, tx(`/link ${linkCode}`, CHAT_PARENT, 903));
    expect(again.handled).toBe(true);
    expect(again.reply).toContain('اتصال با موفقیت');
    expect(again.reply).not.toContain('معتبر نیست');
  });

  it('فایل تمرین منتشرشده — دانلود با توکن امضاشده ۲۰۰ و محتوای درست', async () => {
    const res = await manager.post('/api/exercises', {
      title: 'کاربرگ خانه طلایی',
      description: 'تمرین خانه برای جریان والد.',
      format: 'worksheet',
      published: true,
      file: { filename: 'کاربرگ-خانه.pdf', mime_type: 'application/pdf', content_b64: PDF_B64 }
    });
    expect(res.status).toBe(201);
    const ex = dataOf<{ id: string; file: { filename: string } | null }>(res);
    expect(ex.file).not.toBeNull();
    exerciseId = ex.id;

    // صدور توکن فقط‌خواندنی از همان سرویس بانک تمرین (الگوی dl) — بدون تغییر توکن/TTL
    const token = await directService.mintDownloadToken(exerciseId);
    const ok = await A.app.request(`/public/exercise-files/${exerciseId}?token=${token}`, {}, A.env as never);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe('private, no-store');
    const text = await ok.text();
    expect(text).toContain('کاربرگ طلایی والد');
  });

  it('همان فایل بدون توکن یا با توکن دستکاری‌شده — ۴۰۴ و مسیر کارکنان بی‌احراز ۴۰۱', async () => {
    const noToken = await A.app.request(`/public/exercise-files/${exerciseId}`, {}, A.env as never);
    expect(noToken.status).toBe(404);

    const token = await directService.mintDownloadToken(exerciseId);
    const tampered = await A.app.request(`/public/exercise-files/${exerciseId}?token=${token}x`, {}, A.env as never);
    expect(tampered.status).toBe(404);

    const swapped = await A.app.request(`/public/exercise-files/00000000-0000-4000-8000-0000000000aa?token=${token}`, {}, A.env as never);
    expect(swapped.status).toBe(404);

    // دانلود از مسیر کارکنان بدون احراز هویت هم بسته است
    const staffRoute = await anon.get(`/api/exercises/${exerciseId}/file`);
    expect(staffRoute.status).toBe(401);
  });
});
