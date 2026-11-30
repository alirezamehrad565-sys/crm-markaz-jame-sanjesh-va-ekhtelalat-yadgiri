/**
 * e2e تجربهٔ میدان روی محتوای کتابخانه (0135) — ثبت حکم سه‌حکمی درمانگر روی هر محتوا
 * (فعالیت/تمرین/بازی/مطلب خانواده/مهارت) و خواندن «۲۰ تای آخر + شمارش حکم‌ها».
 * قرارداد سیم: POST → 201 {data:{verdict,note,author_name,created_at}}؛
 * GET → {data:{items, counts:{worked,adjusted,weak}, total}} — نقش‌ها: manager/therapist.
 * هم‌الگوی e2e-intervention-library.test.ts (اپ کامل روی MockD1).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole } from '../test/harness';

interface WireRow {
  data: {
    verdict: string;
    note: string | null;
    author_name: string;
    created_at: string;
  };
}

interface WireList {
  data: {
    items: { verdict: string; note: string | null; author_name: string; created_at: string }[];
    counts: { worked: number; adjusted: number; weak: number };
    total: number;
  };
}

describe('تجربهٔ میدان: ثبت، خواندن و شمارش حکم‌ها', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let therapist: Api;
  let secretary: Api;
  let authorName = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    therapist = await asRole(A, 'therapist');
    secretary = await asRole(A, 'secretary');
  });

  it('ثبت تازه: ۲۰۱ با قرارداد چهارفیلدی سیم — author_name از ثبت‌کننده و note تَرم‌خورده', async () => {
    const res = await therapist.post('/api/library/content-feedback', {
      content_kind: 'exercise',
      content_key: 'ex-101',
      verdict: 'worked',
      note: '  با دو دانش‌آموز اجرا شد؛ گام دوم را کوتاه‌تر کردم.  '
    });
    expect(res.status).toBe(201);
    const row = (res.body as WireRow).data;
    expect(Object.keys(row).sort()).toEqual(['author_name', 'created_at', 'note', 'verdict']); // قرارداد دقیق سیم
    expect(row.verdict).toBe('worked');
    expect(row.note).toBe('با دو دانش‌آموز اجرا شد؛ گام دوم را کوتاه‌تر کردم.'); // تَرم دو سر
    expect(row.author_name.length).toBeGreaterThan(0); // نام نمایشی actor (snapshot در لحظهٔ ثبت)
    authorName = row.author_name;
    expect(typeof row.created_at).toBe('string');
    expect(row.created_at.length).toBeGreaterThan(0);
  });

  it('سه حکم روی یک محتوا → شمارش‌ها و total درست؛ ۲۰ تای آخر تازه‌ترین اول', async () => {
    await therapist.post('/api/library/content-feedback', { content_kind: 'exercise', content_key: 'ex-101', verdict: 'adjusted', note: 'با تنظیم زمان' });
    const managerPost = await manager.post('/api/library/content-feedback', { content_kind: 'exercise', content_key: 'ex-101', verdict: 'weak' });
    const managerName = (managerPost.body as WireRow).data.author_name;
    expect(managerName.length).toBeGreaterThan(0);
    expect(managerName).not.toBe(authorName); // دو ثبت‌کنندهٔ متفاوت → دو snapshot نام
    await therapist.post('/api/library/content-feedback', { content_kind: 'exercise', content_key: 'ex-101', verdict: 'weak', note: 'دومین تجربهٔ ضعیف' });

    // datetime('now') در SQLite دقت یک‌ثانیه دارد — ترتیب میدان با مهر زمانی متمایز اثبات می‌شود
    // (هم‌الگوی زمان‌نگاری published_at در e2e-intervention-library.test.ts)
    A.sql.exec(`UPDATE library_content_feedback SET created_at = '2026-01-01 00:00:03' WHERE content_key = 'ex-101' AND note = 'دومین تجربهٔ ضعیف'`);
    A.sql.exec(`UPDATE library_content_feedback SET created_at = '2026-01-01 00:00:02' WHERE content_key = 'ex-101' AND note = 'با تنظیم زمان'`);
    A.sql.exec(`UPDATE library_content_feedback SET created_at = '2026-01-01 00:00:01' WHERE content_key = 'ex-101' AND note = 'با دو دانش‌آموز اجرا شد؛ گام دوم را کوتاه‌تر کردم.'`);
    A.sql.exec(`UPDATE library_content_feedback SET created_at = '2026-01-01 00:00:00' WHERE content_key = 'ex-101' AND verdict = 'weak' AND note IS NULL`);

    const res = await manager.get('/api/library/content-feedback?content_kind=exercise&content_key=ex-101');
    expect(res.status).toBe(200);
    const list = (res.body as WireList).data;
    expect(list.counts).toEqual({ worked: 1, adjusted: 1, weak: 2 });
    expect(list.total).toBe(4);
    expect(list.items).toHaveLength(4);
    // تازه‌ترین اول — آخرین ثبت («دومین تجربهٔ ضعیف») سر فهرست
    expect(list.items[0].note).toBe('دومین تجربهٔ ضعیف');
    expect(list.items[0].verdict).toBe('weak');
    expect(list.items.map((i) => i.note)).toEqual([
      'دومین تجربهٔ ضعیف',
      'با تنظیم زمان',
      'با دو دانش‌آموز اجرا شد؛ گام دوم را کوتاه‌تر کردم.',
      null
    ]);
    // همهٔ ردیف‌ها author_name دارند — snapshot نام نمایشیِ همان ثبت‌کننده در لحظهٔ ثبت
    for (const it of list.items) {
      expect(it.author_name.length).toBeGreaterThan(0);
      expect(it.author_name).toBe(it.verdict === 'weak' && it.note === null ? managerName : authorName);
      expect(['worked', 'adjusted', 'weak']).toContain(it.verdict);
    }
  });

  it('جداسازی محدوده: تجربهٔ کلید/نوع دیگر به شمارش این محتوا نمی‌ریزد', async () => {
    await therapist.post('/api/library/content-feedback', { content_kind: 'exercise', content_key: 'ex-999', verdict: 'worked' });
    await therapist.post('/api/library/content-feedback', { content_kind: 'game', content_key: 'ex-101', verdict: 'weak' });

    const res = await manager.get('/api/library/content-feedback?content_kind=exercise&content_key=ex-101');
    const list = (res.body as WireList).data;
    expect(list.total).toBe(4); // نه ۶ — کلید ex-999 و نوع game بیرون محدوده‌اند
    expect(list.counts).toEqual({ worked: 1, adjusted: 1, weak: 2 });

    const other = await manager.get('/api/library/content-feedback?content_kind=game&content_key=ex-101');
    expect((other.body as WireList).data).toEqual({ items: [(other.body as WireList).data.items[0]], counts: { worked: 0, adjusted: 0, weak: 1 }, total: 1 });
  });

  it('محتوای بی‌تجربه → خلاصهٔ صفر بدون خطا', async () => {
    const res = await manager.get('/api/library/content-feedback?content_kind=skill&content_key=attention_sustained');
    expect(res.status).toBe(200);
    expect((res.body as WireList).data).toEqual({ items: [], counts: { worked: 0, adjusted: 0, weak: 0 }, total: 0 });
  });

  it('ورودی نامعتبر رد می‌شود: حکم ناشناخته، نوع ناشناخته، کلید خالی، یادداشت بلندتر از ۵۰۰، خواندن بی‌کلید', async () => {
    const badVerdict = await therapist.post('/api/library/content-feedback', { content_kind: 'entry', content_key: 'lib-dyslexia-12345678', verdict: 'magic' });
    expect(badVerdict.status).toBe(400);

    const badKind = await therapist.post('/api/library/content-feedback', { content_kind: 'student', content_key: 'x', verdict: 'worked' });
    expect(badKind.status).toBe(400);

    const emptyKey = await therapist.post('/api/library/content-feedback', { content_kind: 'entry', content_key: '  ', verdict: 'worked' });
    expect(emptyKey.status).toBe(400);

    const longNote = await therapist.post('/api/library/content-feedback', { content_kind: 'entry', content_key: 'lib-dyslexia-12345678', verdict: 'worked', note: 'ا'.repeat(501) });
    expect(longNote.status).toBe(400);

    const badRead = await manager.get('/api/library/content-feedback?content_kind=entry&content_key=');
    expect(badRead.status).toBe(400);
    const badReadKind = await manager.get('/api/library/content-feedback?content_kind=nope&content_key=k');
    expect(badReadKind.status).toBe(400);
  });

  it('یادداشت اختیاری است — بدون note ردیف با note تهی ثبت می‌شود', async () => {
    const res = await therapist.post('/api/library/content-feedback', { content_kind: 'family', content_key: 'fam-sleep', verdict: 'adjusted' });
    expect(res.status).toBe(201);
    expect((res.body as WireRow).data.note).toBeNull();
  });

  it('نقش‌ها: منشی → ۴۰۳ در ثبت و خواندن؛ بدون توکن → ۴۰۱', async () => {
    const postDenied = await secretary.post('/api/library/content-feedback', { content_kind: 'entry', content_key: 'k', verdict: 'worked' });
    expect(postDenied.status).toBe(403);
    expect(postDenied.body).toMatchObject({ error: 'FORBIDDEN' });

    const readDenied = await secretary.get('/api/library/content-feedback?content_kind=entry&content_key=k');
    expect(readDenied.status).toBe(403);

    const anon = await new Api(A).get('/api/library/content-feedback?content_kind=entry&content_key=k');
    expect(anon.status).toBe(401);
  });

  it('هر ثبت یک ردیف audit می‌گذارد — action=library.content_feedback.created', async () => {
    const audits = A.sql.prepare(
      `SELECT COUNT(*) AS cnt FROM audit_log WHERE action = 'library.content_feedback.created' AND resource_type = 'library_content_feedback'`
    ).get() as { cnt: number };
    expect(audits.cnt).toBe(7); // ثبت‌های موفق همین فایل آزمون (it1: ۱ + it2: ۳ + it3: ۲ + it6: ۱) — نامعتبرها هیچ ردیفی نمی‌گذارند
  });
});
