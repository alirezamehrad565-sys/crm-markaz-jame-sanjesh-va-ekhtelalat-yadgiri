// e2e کتابخانهٔ مداخلات — فاز ۱ رودمپ (دستهٔ ۱۱): گردش کامل تدوین ← داوری (داور ≠ مؤلف) ← انتشار
// + اثبات دروازهٔ G2 «انتشار بدون ارجاع ناممکن است» + قفل نسخه و تغییرناپذیری نسخه‌ها + بازخورد میدان.
import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, loginToken } from '../../test/harness';

const SECTIONS_FULL = {
  what: 'پیوند صدا ↔ حرف — مهارت اصلی نارساخوانی و بنیان واژه‌خوانی دقیق.',
  when: 'وقتی بچه واژه‌ها را از شکل کلی حدس می‌زند و حرف‌های نزدیک را جابه‌جا می‌خواند.',
  assess: 'پروب خواندن (wcpm) + درصد درک؛ چک جلسه‌ای با شمار «موفق از کل».',
  how: 'آموزش صدا-حرف با ترتیب آوانگار، واژه‌های بی‌قاعدهٔ پرتکرار و خواندن شبه‌واژه.',
  progress: 'دو جلسهٔ پشت‌سرهم ۸۰٪ درست در پروب خواندن.',
  family: 'روزی ده دقیقه روخوانی بلند با ثبت زمان؛ تشویق تلاش، نه مقایسه.'
};

const SECTIONS_INCOMPLETE = { what: 'فقط بخش اول پر است' };

interface EntryBody {
  data: {
    id: string;
    key: string;
    title: string;
    targetKey: string;
    targetTitle: string | null;
    status: string;
    version: number;
    publishedVersion: number | null;
    sections: Record<string, string>;
    references: string[];
    skillKeys: string[];
    reviewDecision: string | null;
    reviewNote: string | null;
    reviewedBy: string | null;
  };
}

describe('کتابخانهٔ مداخلات: ساخت، اعتبارسنجی و فهرست', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let therapist: Api;
  let secretary: Api;
  let entryId = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    therapist = await asRole(A, 'therapist');
    secretary = await asRole(A, 'secretary');
  });

  it('ساخت مدخل پیش‌نویس: ۲۰۱ + key پایدار + عنوان هدف کاتالوگ + پیوند مهارت به ترتیب درخت', async () => {
    const res = await manager.post('/api/library/entries', {
      title: 'مرجع مداخلهٔ نارساخوانی — دفترچهٔ درمانگر',
      target_key: 'dyslexia',
      sections: { what: 'پیوند صدا ↔ حرف' },
      skill_keys: ['reading_decode', 'lang_phonology']
    });
    expect(res.status).toBe(201);
    const entry = (res.body as EntryBody).data;
    entryId = entry.id;
    expect(entry.key).toMatch(/^lib-dyslexia-[0-9a-f]{8}$/);
    expect(entry.status).toBe('draft');
    expect(entry.version).toBe(1);
    expect(entry.publishedVersion).toBeNull();
    expect(entry.targetTitle).toBe('نارساخوانی');
    expect(entry.skillKeys).toEqual(['lang_phonology', 'reading_decode']); // ترتیب درخت
  });

  it('اعتبارسنجی: هدف ناشناخته → ۴۰۰؛ مهارت بیرون درخت → ۴۰۰ فارسی؛ منشی → ۴۰۳؛ بدون توکن → ۴۰۱', async () => {
    const badTarget = await manager.post('/api/library/entries', { title: 'مدخل بی‌هدف', target_key: 'nope_target' });
    expect(badTarget.status).toBe(400);
    expect(JSON.stringify(badTarget.body)).toContain('کاتالوگ هدف‌ها');

    const badSkill = await manager.post('/api/library/entries', {
      title: 'مدخل با مهارت ساختگی',
      target_key: 'dyslexia',
      skill_keys: ['not_a_skill']
    });
    expect(badSkill.status).toBe(400);
    expect(JSON.stringify(badSkill.body)).toContain('درخت اسکیل');

    const bySecretary = await secretary.post('/api/library/entries', { title: 'مدخل منشی', target_key: 'dyslexia' });
    expect(bySecretary.status).toBe(403);
    expect(bySecretary.body).toMatchObject({ error: 'FORBIDDEN' });

    const anon = await new Api(A).get('/api/library/entries');
    expect(anon.status).toBe(401);
  });

  it('فهرست + فیلتر status/target_key/skill + جستجوی فارسی', async () => {
    const byTarget = await manager.get('/api/library/entries?target_key=dyslexia');
    expect((byTarget.body as { data: { items: { id: string }[] } }).data.items.map((i) => i.id)).toContain(entryId);

    const bySkill = await manager.get('/api/library/entries?skill=reading_decode');
    expect((bySkill.body as { data: { items: { id: string }[] } }).data.items.map((i) => i.id)).toContain(entryId);

    const byOtherSkill = await manager.get('/api/library/entries?skill=ef_inhibition');
    expect((byOtherSkill.body as { data: { items: { id: string }[] } }).data.items.map((i) => i.id)).not.toContain(entryId);

    const byDraft = await manager.get('/api/library/entries?status=draft');
    expect((byDraft.body as { data: { items: { id: string }[] } }).data.items.map((i) => i.id)).toContain(entryId);

    const byQ = await manager.get('/api/library/entries?q=' + encodeURIComponent('نارساخوانی'));
    expect((byQ.body as { data: { items: { id: string }[] } }).data.items.map((i) => i.id)).toContain(entryId);
  });

  it('ویرایش پیش‌نویس توسط غیرمؤلف و غیرمدیر → ۴۰۳؛ ویرایش شش‌بخشی کامل توسط مؤلف → ۲۰۰', async () => {
    const byTherapist = await therapist.put(`/api/library/entries/${entryId}`, { title: 'عنوان دزدان کتابخانه' });
    expect(byTherapist.status).toBe(403);

    const full = await manager.put(`/api/library/entries/${entryId}`, { sections: SECTIONS_FULL });
    expect(full.status).toBe(200);
    const entry = (full.body as EntryBody).data;
    expect(Object.keys(entry.sections).sort()).toEqual(Object.keys(SECTIONS_FULL).sort());
  });
});

describe('کتابخانهٔ مداخلات: داوری (داور ≠ مؤلف) و دروازهٔ G2 انتشار', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let therapist: Api;
  let maryam: Api;
  let reviewId = ''; // مدخلِ مسیر داوری (از تست «ارسال» تا «ردّ»)
  let publishedId = ''; // مدخلِ منتشرشدهٔ مسیر G2

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager'); // مؤلف
    therapist = await asRole(A, 'therapist');
    maryam = new Api(A, await loginToken(A, 'maryam')); // داور — درمانگر دیگر
  });

  it('ارسال ناقص به داوری → ۴۰۹ با فهرست بخش‌های ناقص؛ ارسال کامل → in_review', async () => {
    const created = await manager.post('/api/library/entries', {
      title: 'مرجع اضطراب امتحان — مسیر داوری',
      target_key: 'test_anxiety',
      sections: SECTIONS_INCOMPLETE
    });
    reviewId = (created.body as EntryBody).data.id;

    const early = await manager.post(`/api/library/entries/${reviewId}/submit`);
    expect(early.status).toBe(409);
    expect(JSON.stringify(early.body)).toContain('بخش‌های ناقص');
    expect(JSON.stringify(early.body)).toContain('when');

    await manager.put(`/api/library/entries/${reviewId}`, { sections: SECTIONS_FULL });
    const ok = await manager.post(`/api/library/entries/${reviewId}/submit`);
    expect(ok.status).toBe(200);
    expect((ok.body as EntryBody).data.status).toBe('in_review');
  });

  it('ویرایش در انتظار داوری → ۴۰۹؛ داوری توسط خود مؤلف → ۴۰۳ (داور ≠ مؤلف)', async () => {
    const editLocked = await manager.put(`/api/library/entries/${reviewId}`, { title: 'ویرایش پشت در داوری' });
    expect(editLocked.status).toBe(409);

    const selfReview = await manager.post(`/api/library/entries/${reviewId}/review`, { decision: 'approved' });
    expect(selfReview.status).toBe(403);
    expect(JSON.stringify(selfReview.body)).toContain('مؤلف');
  });

  it('ردّ بدون یادداشت → ۴۰۰؛ ردّ با یادداشت → draft با review_note؛ داوری روی مدخل پیش‌نویس → ۴۰۹', async () => {
    const noNote = await maryam.post(`/api/library/entries/${reviewId}/review`, { decision: 'rejected' });
    expect(noNote.status).toBe(400);

    const rejected = await maryam.post(`/api/library/entries/${reviewId}/review`, {
      decision: 'rejected',
      note: 'بخش سنجش به ابزار واقعی سامانه پیوند نخورده است'
    });
    expect(rejected.status).toBe(200);
    const entry = (rejected.body as EntryBody).data;
    expect(entry.status).toBe('draft');
    expect(entry.reviewDecision).toBe('rejected');
    expect(entry.reviewNote).toContain('سنجش');

    const reviewDraft = await maryam.post(`/api/library/entries/${reviewId}/review`, { decision: 'approved' });
    expect(reviewDraft.status).toBe(409);
  });

  it('G2: انتشار مدخلِ تأییدشده بدون ارجاع → ۴۰۹ «بدون ارجاع منتشر نمی‌شود» — دو بار اثبات می‌شود', async () => {
    // مدخل تازه: کامل، ارجاع‌دار → داوری → انتشار موفق (نسخهٔ ۱)
    const okCreated = await manager.post('/api/library/entries', {
      title: 'مرجع حافظهٔ کاری — مسیر انتشار',
      target_key: 'working_memory',
      sections: SECTIONS_FULL,
      references: ['Ehrensperger & Kaufmann (2023) — Working memory interventions, Frontiers'],
      skill_keys: ['memory_working']
    });
    publishedId = (okCreated.body as EntryBody).data.id;
    await manager.post(`/api/library/entries/${publishedId}/submit`);
    await maryam.post(`/api/library/entries/${publishedId}/review`, { decision: 'approved' });
    const published = await manager.post(`/api/library/entries/${publishedId}/publish`);
    expect(published.status).toBe(200);
    const pub = (published.body as EntryBody).data;
    expect(pub.status).toBe('published');
    expect(pub.version).toBe(1);
    expect(pub.publishedVersion).toBe(1);
    expect(pub.reviewedBy).toBeTruthy();

    // مدخل دوم: بدون ارجاع → تأیید داوری → انتشار هرگز ممکن نیست
    const noRef = await manager.post('/api/library/entries', {
      title: 'مرجع بی‌ارجاع — نباید منتشر شود',
      target_key: 'dysgraphia',
      sections: SECTIONS_FULL
    });
    const noRefId = (noRef.body as EntryBody).data.id;
    await manager.post(`/api/library/entries/${noRefId}/submit`);
    await maryam.post(`/api/library/entries/${noRefId}/review`, { decision: 'approved' });
    const blocked = await manager.post(`/api/library/entries/${noRefId}/publish`);
    expect(blocked.status).toBe(409);
    expect(JSON.stringify(blocked.body)).toContain('بدون ارجاع منتشر نمی‌شود');
    // دو بار هم — انتشار بدون ارجاع در هیچ مسیری ممکن نمی‌شود
    const blockedAgain = await manager.post(`/api/library/entries/${noRefId}/publish`);
    expect(blockedAgain.status).toBe(409);
  });

  it('قفل نسخه: ویرایش منتشرشده → ۴۰۹ «قفل»؛ بازخورد روی منتشرشده → ۲۰۱', async () => {
    const editLocked = await manager.put(`/api/library/entries/${publishedId}`, { title: 'ویرایش روی نسخهٔ منتشرشده' });
    expect(editLocked.status).toBe(409);
    expect(JSON.stringify(editLocked.body)).toContain('قفل');

    const fb = await therapist.post(`/api/library/entries/${publishedId}/feedback`, {
      kind: 'helpful',
      body: 'در جلسهٔ امروز با سه دانش‌آموز استفاده شد؛ گام‌بندی کارت اول خیلی کار کرد.'
    });
    expect(fb.status).toBe(201);
    expect((fb.body as { data: { version: number | null } }).data.version).toBe(1);
  });

  it('ردّ بازخورد توسط درمانگر → ۴۰۳؛ بستن توسط مدیر → ۲۰۰ resolved؛ صندوق بازخورد فیلتر می‌شود', async () => {
    const open = await manager.get('/api/library/feedback?status=open');
    const items = (open.body as { data: { id: string; entryTitle: string }[] }).data;
    expect(items.length).toBeGreaterThan(0);

    const byTherapist = await therapist.post(`/api/library/feedback/${items[0].id}/resolve`, { resolution: 'خوانده شد' });
    expect(byTherapist.status).toBe(403);

    const resolved = await manager.post(`/api/library/feedback/${items[0].id}/resolve`, { resolution: 'در نسخهٔ بعد اعمال می‌شود' });
    expect(resolved.status).toBe(200);
    expect((resolved.body as { data: { status: string; resolution: string | null } }).data.status).toBe('resolved');

    const afterOpen = await manager.get('/api/library/feedback?status=open');
    expect((afterOpen.body as { data: { id: string }[] }).data.map((f) => f.id)).not.toContain(items[0].id);
  });
});

describe('کتابخانهٔ مداخلات: نسخه‌های تغییرناپذیر و چرخهٔ نسخهٔ دوم', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let maryam: Api;
  let entryId = '';
  let v1Sections = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    maryam = new Api(A, await loginToken(A, 'maryam'));
    const created = await manager.post('/api/library/entries', {
      title: 'مرجع حساب — چرخهٔ نسخه‌ها',
      target_key: 'dyscalculia',
      sections: SECTIONS_FULL,
      references: ['Butterworth & Varma (2013) — Dyscalculia, Nature Reviews Neuroscience'],
      skill_keys: ['number_sense', 'calc_facts']
    });
    entryId = (created.body as EntryBody).data.id;
    await manager.post(`/api/library/entries/${entryId}/submit`);
    await maryam.post(`/api/library/entries/${entryId}/review`, { decision: 'approved' });
    await manager.post(`/api/library/entries/${entryId}/publish`);
    v1Sections = JSON.stringify((await manager.get(`/api/library/entries/${entryId}/versions/1`)).body);
  });

  it('فهرست نسخه‌ها + snapshot نسخهٔ ۱: محتوا/ارجاع/مهارت در لحظهٔ انتشار منجمد است', async () => {
    const versions = await manager.get(`/api/library/entries/${entryId}/versions`);
    expect(versions.status).toBe(200);
    const list = (versions.body as { data: { version: number; publishedBy: string; reviewedBy: string | null }[] }).data;
    expect(list).toHaveLength(1);
    expect(list[0].version).toBe(1);
    expect(list[0].reviewedBy).toBeTruthy();

    const v1 = await manager.get(`/api/library/entries/${entryId}/versions/1`);
    expect(JSON.stringify(v1.body)).toBe(v1Sections); // عین snapshot انتشار
    expect(JSON.stringify(v1.body)).toContain('Butterworth');

    const missing = await manager.get(`/api/library/entries/${entryId}/versions/9`);
    expect(missing.status).toBe(404);
  });

  it('supersede → پیش‌نویس نسخهٔ ۲ با محتوای نسخهٔ منتشرشده؛ published_version ثابت می‌ماند', async () => {
    const reopened = await manager.post(`/api/library/entries/${entryId}/supersede`);
    expect(reopened.status).toBe(200);
    const entry = (reopened.body as EntryBody).data;
    expect(entry.status).toBe('draft');
    expect(entry.version).toBe(2);
    expect(entry.publishedVersion).toBe(1); // نسخهٔ ۱ همچنان منتشر و خواناست
    expect(entry.reviewDecision).toBeNull();

    // محتوای کپی‌شده از نسخهٔ منتشرشده مبنای ویرایش است
    expect(entry.sections.what).toContain('پیوند');
  });

  it('ویرایش نسخهٔ دوم → داوری → انتشار نسخهٔ ۲؛ نسخهٔ ۱ بدون تغییر می‌ماند (تغییرناپذیری)', async () => {
    const edited = await manager.put(`/api/library/entries/${entryId}`, {
      sections: { ...SECTIONS_FULL, how: 'گام‌بندی با خط عددی ملموس + حقایق پایهٔ حفظی روزانه.' },
      references: [
        'Butterworth & Varma (2013) — Dyscalculia, Nature Reviews Neuroscience',
        'Szucs & Goswami (2013) — Developmental dyscalculia, Developmental Science'
      ]
    });
    expect(edited.status).toBe(200);

    await manager.post(`/api/library/entries/${entryId}/submit`);
    await maryam.post(`/api/library/entries/${entryId}/review`, { decision: 'approved' });
    const published = await manager.post(`/api/library/entries/${entryId}/publish`);
    expect(published.status).toBe(200);
    expect((published.body as EntryBody).data.publishedVersion).toBe(2);

    // نسخهٔ ۱ عین snapshot اولیه — هیچ چیزش عوض نشده
    const v1 = await manager.get(`/api/library/entries/${entryId}/versions/1`);
    expect(JSON.stringify(v1.body)).toBe(v1Sections);
    // نسخهٔ ۲ محتوای ویرایش‌شده را دارد
    const v2 = await manager.get(`/api/library/entries/${entryId}/versions/2`);
    expect(JSON.stringify(v2.body)).toContain('خط عددی ملموس');
    expect(JSON.stringify(v2.body)).toContain('Szucs');

    // اثر ماندگار در audit_log
    const audits = A.sql.prepare(
      `SELECT COUNT(*) AS cnt FROM audit_log WHERE action = 'library.entry.published' AND resource_id = ?`
    ).get(entryId) as { cnt: number };
    expect(audits.cnt).toBe(2); // انتشار نسخهٔ ۱ + نسخهٔ ۲
  });
});

describe('کتابخانهٔ مداخلات: گیشان supersede — نسخهٔ تازه فقط توسط مؤلف یا مدیر', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let ali: Api; // مؤلف (درمانگر)
  let maryam: Api; // همکار غیرمؤلف (درمانگر دیگر — داور)
  let entry1 = ''; // صحنهٔ آزمون ۴۰۳ همکار + ۲۰۰ مدیر
  let entry2 = ''; // صحنهٔ آزمون ۲۰۰ مؤلف

  const publishBy = async (api: Api, author: Api, reviewer: Api, title: string): Promise<string> => {
    const created = await author.post('/api/library/entries', {
      title,
      target_key: 'dysgraphia',
      sections: SECTIONS_FULL,
      references: ['Graham & Harris (2019) — Explicit writing instruction, Reading & Writing']
    });
    const id = (created.body as EntryBody).data.id;
    await author.post(`/api/library/entries/${id}/submit`);
    await reviewer.post(`/api/library/entries/${id}/review`, { decision: 'approved' });
    const published = await api.post(`/api/library/entries/${id}/publish`);
    expect(published.status).toBe(200);
    return id;
  };

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager'); // مدیر غیرمؤلف
    ali = await asRole(A, 'therapist'); // مؤلف
    maryam = new Api(A, await loginToken(A, 'maryam')); // همکار غیرمؤلف
    entry1 = await publishBy(ali, ali, maryam, 'مرجع نگارش — گیشان نسخهٔ تازه (همکار/مدیر)');
    entry2 = await publishBy(ali, ali, maryam, 'مرجع نگارش — گیشان نسخهٔ تازه (مؤلف)');
  });

  it('همکارِ غیرمؤلف → ۴۰۳ «بازکردن نسخهٔ تازه فقط توسط مؤلف یا مدیر مجاز است» — مدخل منتشرشده می‌ماند', async () => {
    const denied = await maryam.post(`/api/library/entries/${entry1}/supersede`);
    expect(denied.status).toBe(403);
    expect(denied.body).toMatchObject({ error: 'FORBIDDEN' });
    expect(JSON.stringify(denied.body)).toContain('بازکردن نسخهٔ تازه فقط توسط مؤلف یا مدیر مجاز است');
    // نسخهٔ منتشرشده دست‌نخورده ماند — نه پیش‌نویسِ بی‌ویرایشگر ساخته شد
    const still = await manager.get(`/api/library/entries/${entry1}`);
    expect((still.body as EntryBody).data.status).toBe('published');
    expect((still.body as EntryBody).data.version).toBe(1);
  });

  it('مؤلف → ۲۰۰؛ پیش‌نویس نسخهٔ ۲ با محتوای نسخهٔ منتشرشده و قابل ویرایش توسط خودش', async () => {
    const reopened = await ali.post(`/api/library/entries/${entry2}/supersede`);
    expect(reopened.status).toBe(200);
    const entry = (reopened.body as EntryBody).data;
    expect(entry.status).toBe('draft');
    expect(entry.version).toBe(2);
    expect(entry.publishedVersion).toBe(1);

    // مؤلف همان نسخهٔ تازه را می‌تواند ویرایش کند — تلهٔ «نمی‌توانم ویرایش کنم» بسته شد
    const edited = await ali.put(`/api/library/entries/${entry2}`, { title: 'مرجع نگارش — ویرایش مؤلف روی نسخهٔ ۲' });
    expect(edited.status).toBe(200);
    expect((edited.body as EntryBody).data.title).toContain('مؤلف');
  });

  it('مدیرِ غیرمؤلف → ۲۰۰ (هم‌مجوزِ مؤلف در assertEditor)؛ ورود به audit_log', async () => {
    const reopened = await manager.post(`/api/library/entries/${entry1}/supersede`);
    expect(reopened.status).toBe(200);
    expect((reopened.body as EntryBody).data.status).toBe('draft');
    expect((reopened.body as EntryBody).data.version).toBe(2);

    const audits = A.sql.prepare(
      `SELECT COUNT(*) AS cnt FROM audit_log WHERE action = 'library.entry.superseded' AND resource_id = ?`
    ).get(entry1) as { cnt: number };
    expect(audits.cnt).toBe(1);
  });
});

describe('کتابخانهٔ مداخلات: پیشنهادگر و پشتوانهٔ علمی (فاز ۲ — مصرف در بالین)', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let maryam: Api;
  let oldId = '';
  let freshId = '';
  let draftId = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager'); // مؤلف
    maryam = new Api(A, await loginToken(A, 'maryam')); // داور

    const publish = async (title: string): Promise<string> => {
      const created = await manager.post('/api/library/entries', {
        title,
        target_key: 'dyscalculia',
        sections: SECTIONS_FULL,
        references: ['Butterworth & Varma (2011) — Dyscalculia: From brain to education, Science'],
        skill_keys: ['number_sense']
      });
      const id = (created.body as EntryBody).data.id;
      await manager.post(`/api/library/entries/${id}/submit`);
      await maryam.post(`/api/library/entries/${id}/review`, { decision: 'approved' });
      await manager.post(`/api/library/entries/${id}/publish`);
      return id;
    };
    oldId = await publish('مرجع قدیمی حساب — برای بج کهنگی');
    freshId = await publish('مرجع تازهٔ حساب — پیشنهاد اول');
    const draft = await manager.post('/api/library/entries', {
      title: 'پیش‌نویس حساب — نباید پیشنهاد شود',
      target_key: 'dyscalculia',
      sections: SECTIONS_FULL
    });
    draftId = (draft.body as EntryBody).data.id;

    // نسخهٔ مدخل قدیمی را ۲۰۰ روز قبل زمان‌نگاری می‌کنیم (اثبات بج کهنگی شش‌ماهه — آستانهٔ ۱۸۰)
    A.sql.exec(`UPDATE intervention_versions SET published_at = datetime('now', '-200 days') WHERE entry_id = '${oldId}'`);
  });

  it('پیشنهادگر: فقط منتشرشده‌های هدف، تازه‌ترین اول، بج کهنگی روی قدیمی؛ پیش‌نویس حذف', async () => {
    const res = await manager.get('/api/library/suggest?target_key=dyscalculia');
    expect(res.status).toBe(200);
    const items = (res.body as { data: { id: string; stale: boolean; ageDays: number; referencesCount: number; version: number }[] }).data;
    expect(items.map((i) => i.id)).toEqual([freshId, oldId]); // تازه‌ترین اول
    expect(items[0].stale).toBe(false);
    expect(items[0].version).toBe(1);
    expect(items[1].stale).toBe(true); // ۲۰۰ روز > ۱۸۰
    expect(items[1].ageDays).toBeGreaterThanOrEqual(199);
    for (const it of items) expect(it.referencesCount).toBeGreaterThanOrEqual(1);
    expect(items.map((i) => i.id)).not.toContain(draftId); // فقط منتشرشده
  });

  it('پیشنهادگر: limit و هدف ناشناخته', async () => {
    const one = await manager.get('/api/library/suggest?target_key=dyscalculia&limit=1');
    expect((one.body as { data: { id: string }[] }).data.map((i) => i.id)).toEqual([freshId]);
    const bad = await manager.get('/api/library/suggest?target_key=ghost_target');
    expect(bad.status).toBe(400);
    const noTarget = await manager.get('/api/library/suggest');
    expect(noTarget.status).toBe(400);
  });

  it('پشتوانهٔ علمی: ارجاع‌ها + داوری + بج کهنگی تازه؛ پیش‌نویس → ۴۰۹', async () => {
    const res = await manager.get(`/api/library/entries/${freshId}/provenance`);
    expect(res.status).toBe(200);
    const p = (res.body as { data: { stale: boolean; ageDays: number; staleAfterDays: number; references: string[]; reviewedBy: string | null; version: number; key: string } }).data;
    expect(p.stale).toBe(false);
    expect(p.ageDays).toBeLessThanOrEqual(1);
    expect(p.staleAfterDays).toBe(180);
    expect(p.references.length).toBeGreaterThanOrEqual(1);
    expect(p.reviewedBy).toBeTruthy();
    expect(p.version).toBe(1);
    expect(p.key).toMatch(/^lib-dyscalculia-/);

    const stale = await manager.get(`/api/library/entries/${oldId}/provenance`);
    expect((stale.body as { data: { stale: boolean; ageDays: number } }).data.stale).toBe(true);

    const blocked = await manager.get(`/api/library/entries/${draftId}/provenance`);
    expect(blocked.status).toBe(409);
    expect(JSON.stringify(blocked.body)).toContain('منتشر نشده');
  });
});
