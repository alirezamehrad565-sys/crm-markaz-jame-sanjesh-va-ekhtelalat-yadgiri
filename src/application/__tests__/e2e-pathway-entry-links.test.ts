// e2e پیوند کارت جلسه به مدخل کتابخانهٔ مداخلات (entry_key — فاز ۲ رودمپ گام ۷):
// سه‌لایهٔ نگه‌داری (روت ← دامنه ← JSON) + گیت سرویس «فقط مدخل منتشرشده» + کپی به جلسات مسیر از قالب.
import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, loginToken, createStudent } from '../../test/harness';

const SECTIONS_FULL = {
  what: 'پیوند صدا ↔ حرف — مرجع گام‌بندی مداخلهٔ نارساخوانی برای درمانگر.',
  when: 'وقتی بچه واژه‌ها را از شکل کلی حدس می‌زند.',
  assess: 'پروب خواندن (wcpm) + درصد درک؛ چک جلسه‌ای.',
  how: 'آموزش صدا-حرف با ترتیب آوانگار و واژه‌های بی‌قاعدهٔ پرتکرار.',
  progress: 'دو جلسهٔ پشت‌سرهم ۸۰٪ درست در پروب خواندن.',
  family: 'روزی ده دقیقه روخوانی بلند با ثبت زمان.'
};

interface TemplateItem {
  type: string;
  text: string;
  linkId: string | null;
  entryKey: string | null;
}

interface TemplateBody {
  key: string;
  sessions: { title: string; items: TemplateItem[] }[];
}

interface PathBody {
  id: string;
  templateKey: string | null;
  sessions: { id: string; ord: number; title: string; items: TemplateItem[] }[];
}

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

describe('پیوند کارت جلسه به مدخل کتابخانه (entry_key — فاز ۲ گام ۷)', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let ali: Api;
  let maryam: Api;
  let publishedKey = '';
  let draftKey = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager'); // مؤلف + ناشر
    ali = await asRole(A, 'therapist'); // تدوین‌گر قالب/مسیر
    maryam = new Api(A, await loginToken(A, 'maryam')); // داور

    // یک مدخل منتشرشده (با گردش کامل) + یک پیش‌نویس برای گیت
    const created = await manager.post('/api/library/entries', {
      title: 'مرجع پیوند — نارساخوانی',
      target_key: 'dyslexia',
      sections: SECTIONS_FULL,
      references: ['Ehri et al. (2001) — Systematic phonics instruction, Review of Educational Research']
    });
    const id = dataOf<{ id: string }>(created).id;
    await manager.post(`/api/library/entries/${id}/submit`);
    await maryam.post(`/api/library/entries/${id}/review`, { decision: 'approved' });
    await manager.post(`/api/library/entries/${id}/publish`);
    publishedKey = dataOf<{ key: string }>(created).key;

    const draft = await manager.post('/api/library/entries', {
      title: 'پیش‌نویس پیوند — نباید لینک شود',
      target_key: 'dyslexia',
      sections: SECTIONS_FULL
    });
    draftKey = dataOf<{ key: string }>(draft).key;
  });

  it('قالب با entry_key منتشرشده → سه‌لایه ذخیره و بازخوانی می‌شود', async () => {
    const res = await ali.post('/api/pathway-templates', {
      key: 'tpl-entry-link-1',
      title: 'قالب پیوند کتابخانه',
      protocol: 'learning',
      target_key: 'dyslexia',
      sessions: [
        {
          title: 'جلسهٔ ۱ — مرجع و کارت',
          items: [
            { type: 'instruction', text: 'مرجع را باز کن و گام‌بندی را بخوان', entry_key: publishedKey },
            { type: 'exercise', text: 'کارت بدون پیوند کتابخانه' }
          ]
        }
      ]
    });
    expect(res.status).toBe(201);
    const tpl = dataOf<TemplateBody>(res);
    expect(tpl.sessions[0].items[0].entryKey).toBe(publishedKey); // ذخیره شد
    expect(tpl.sessions[0].items[1].entryKey).toBeNull(); // بدون پیوند هم شکل یکدست

    // بازخوانی از فهرست — sanitize سه‌لایه entry_key را نمی‌خورد
    const list = await ali.get('/api/pathway-templates');
    const found = dataOf<TemplateBody[]>(list).find((t) => t.key === 'tpl-entry-link-1');
    expect(found?.sessions[0].items[0].entryKey).toBe(publishedKey);
  });

  it('گیت: entry_key یتیم → ۴۰۰ «فقط مدخل منتشرشده»؛ کلید پیش‌نویس هم رد می‌شود (ساخت و آپدیت)', async () => {
    const orphan = await ali.post('/api/pathway-templates', {
      key: 'tpl-entry-orphan',
      title: 'پیوند یتیم',
      sessions: [{ title: 'جلسهٔ ۱', items: [{ type: 'instruction', text: 'x', entry_key: 'lib-dyslexia-deadbeef' }] }]
    });
    expect(orphan.status).toBe(400);
    expect(JSON.stringify(orphan.body)).toContain('منتشرشده');

    const draftLink = await ali.post('/api/pathway-templates', {
      key: 'tpl-entry-draftlink',
      title: 'پیوند به پیش‌نویس',
      sessions: [{ title: 'جلسهٔ ۱', items: [{ type: 'instruction', text: 'x', entry_key: draftKey }] }]
    });
    expect(draftLink.status).toBe(400); // پیش‌نویس «منتشرشده» نیست

    // گیت روی به‌روزرسانی قالب موجود هم فعال است
    const upd = await ali.patch('/api/pathway-templates/tpl-entry-link-1', {
      sessions: [{ title: 'جلسهٔ ۱ — ویرایش', items: [{ type: 'instruction', text: 'x', entry_key: draftKey }] }]
    });
    expect(upd.status).toBe(400);

    // فرمت خراب در لایهٔ اسکیما هم رد می‌شود
    const badFormat = await ali.patch('/api/pathway-templates/tpl-entry-link-1', {
      sessions: [{ title: 'جلسهٔ ۱ — ویرایش', items: [{ type: 'instruction', text: 'x', entry_key: 'BAD KEY!' }] }]
    });
    expect(badFormat.status).toBe(400);
  });

  it('نمونه‌سازی مسیر از قالب → entry_key به جلسات مسیر کپی می‌شود', async () => {
    const studentId = (await createStudent(ali)).id;
    const res = await ali.post(`/api/students/${studentId}/clinical-paths`, { template_key: 'tpl-entry-link-1' });
    expect(res.status).toBe(201);
    const path = dataOf<PathBody>(res);
    expect(path.templateKey).toBe('tpl-entry-link-1');
    expect(path.sessions[0].items[0].entryKey).toBe(publishedKey); // کپی از قالب
  });

  it('جلسهٔ مسیر: آپدیت با کلید معتبر ماندگار؛ کلید ناشناخته → ۴۰۰', async () => {
    const studentId = (await createStudent(ali)).id;
    const created = await ali.post(`/api/students/${studentId}/clinical-paths`, { template_key: 'tpl-entry-link-1' });
    const path = dataOf<PathBody>(created);

    const ok = await ali.patch(`/api/clinical-paths/${path.id}/sessions/${path.sessions[0].id}`, {
      items: [{ type: 'instruction', text: 'مرجع ویرایش‌شده', entry_key: publishedKey }]
    });
    expect(ok.status).toBe(200);
    expect(dataOf<{ items: TemplateItem[] }>(ok).items[0].entryKey).toBe(publishedKey);

    const bad = await ali.patch(`/api/clinical-paths/${path.id}/sessions/${path.sessions[0].id}`, {
      items: [{ type: 'instruction', text: 'مرجع ناموجود', entry_key: 'lib-ghost-00000000' }]
    });
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).toContain('منتشرشده');
  });
});

describe('حلقهٔ بازخورد از جلسهٔ انجام‌شده (feedback-due + by-key — فاز ۲ گام ۸)', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let ali: Api;
  let maryam: Api;
  let publishedKey = '';
  let draftKey = '';
  let entryId = '';
  let pathId = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    ali = await asRole(A, 'therapist');
    maryam = new Api(A, await loginToken(A, 'maryam'));

    // یک مدخل منتشرشده (با گردش کامل) + یک پیش‌نویس برای گیت و قرارداد by-key
    const created = await manager.post('/api/library/entries', {
      title: 'مرجع حلقهٔ بازخورد — دیسکالکولی',
      target_key: 'dyscalculia',
      sections: SECTIONS_FULL,
      references: ['Butterworth & Varma (2011) — Dyscalculia: From brain to education, Science']
    });
    entryId = dataOf<{ id: string }>(created).id;
    await manager.post(`/api/library/entries/${entryId}/submit`);
    await maryam.post(`/api/library/entries/${entryId}/review`, { decision: 'approved' });
    await manager.post(`/api/library/entries/${entryId}/publish`);
    publishedKey = dataOf<{ key: string }>(created).key;

    const draft = await manager.post('/api/library/entries', {
      title: 'پیش‌نویس حلقهٔ بازخورد — بی‌ارجاع',
      target_key: 'dyscalculia',
      sections: SECTIONS_FULL
    });
    draftKey = dataOf<{ key: string }>(draft).key;

    const tpl = await ali.post('/api/pathway-templates', {
      key: 'tpl-feedback-loop-1',
      title: 'قالب حلقهٔ بازخورد',
      protocol: 'learning',
      target_key: 'dyscalculia',
      sessions: [{ title: 'جلسهٔ ۱ — اجرای مرجع', items: [{ type: 'instruction', text: 'مرجع را اجرا کن', entry_key: publishedKey }] }]
    });
    expect(tpl.status).toBe(201);

    const studentId = (await createStudent(ali)).id;
    const pathRes = await ali.post(`/api/students/${studentId}/clinical-paths`, { template_key: 'tpl-feedback-loop-1' });
    expect(pathRes.status).toBe(201);
    const path = dataOf<PathBody>(pathRes);
    pathId = path.id;
    // جلسه انجام می‌شود — نقطهٔ تریگر حلقهٔ بازخورد
    const done = await ali.patch(`/api/clinical-paths/${pathId}/sessions/${path.sessions[0].id}`, { status: 'done' });
    expect(done.status).toBe(200);
  });

  it('مدخل به‌کاررفته در جلسهٔ انجام‌شدهٔ تازه → صف بازخورد (با شمار استفاده)', async () => {
    const res = await ali.get('/api/library/feedback-due');
    expect(res.status).toBe(200);
    const items = (res.body as { data: { key: string; usedCount: number; lastUsedAt: string; version: number; entryId: string }[] }).data;
    const row = items.find((x) => x.key === publishedKey);
    expect(row).toBeTruthy();
    expect(row!.usedCount).toBeGreaterThanOrEqual(1);
    expect(row!.lastUsedAt).toBeTruthy();
    expect(row!.version).toBe(1);
    expect(row!.entryId).toBe(entryId);
  });

  it('پنجرهٔ روز: جلسهٔ کهنه‌تر از ۹۰ روز پیش‌فرض حذف؛ با پنجرهٔ ۳۶۵ برمی‌گردد', async () => {
    A.sql.exec(`UPDATE pathway_sessions SET done_at = datetime('now', '-120 days') WHERE pathway_id = '${pathId}'`);
    const fresh = await ali.get('/api/library/feedback-due');
    expect((fresh.body as { data: { key: string }[] }).data.map((x) => x.key)).not.toContain(publishedKey);
    const wide = await ali.get('/api/library/feedback-due?days=365');
    expect((wide.body as { data: { key: string }[] }).data.map((x) => x.key)).toContain(publishedKey);
    const badDays = await ali.get('/api/library/feedback-due?days=2'); // زیر کف ۷ → clamp به ۷؛ جلسهٔ ۱۲۰ روزه حذف
    expect((badDays.body as { data: { key: string }[] }).data.map((x) => x.key)).not.toContain(publishedKey);
  });

  it('پس از ثبت بازخورد میدانی → از صف خارج (حتی با پنجرهٔ بزرگ)؛ بازخورد روی منتشرنشده ۴۰۹', async () => {
    const fb = await ali.post(`/api/library/entries/${entryId}/feedback`, { kind: 'helpful', body: 'گام‌بندی در میدان جواب داد' });
    expect(fb.status).toBe(201);
    const wide = await ali.get('/api/library/feedback-due?days=365');
    expect((wide.body as { data: { key: string }[] }).data.map((x) => x.key)).not.toContain(publishedKey);
  });

  it('جستجو با کلید پایدار: منتشرشده ۲۰۰، پیش‌نویس ۲۰۰ با status، ناشناخته و فرمت خراب ۴۰۴', async () => {
    const pub = await ali.get(`/api/library/entries/by-key/${publishedKey}`);
    expect(pub.status).toBe(200);
    expect(dataOf<{ key: string; status: string }>(pub).status).toBe('published');

    const draft = await manager.get(`/api/library/entries/by-key/${draftKey}`);
    expect(draft.status).toBe(200);
    expect(dataOf<{ key: string; status: string }>(draft).status).toBe('draft');

    const ghost = await ali.get('/api/library/entries/by-key/lib-dyslexia-ghost99');
    expect(ghost.status).toBe(404);
    const badFormat = await ali.get('/api/library/entries/by-key/BAD KEY!');
    expect(badFormat.status).toBe(404);
  });
});
