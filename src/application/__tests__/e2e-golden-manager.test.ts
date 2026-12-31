import { describe, it, expect, beforeAll } from 'vitest';
import { createTestApp, Api, asRole, makeNationalId, loginToken } from '../../test/harness';

/* جریان طلایی مدیر (مرحله ۴ رودمپ) — فینانس با جمع متسق meta و گارد CAS حذف،
   ساخت کاربر با نقش و گاه نقش، و هشدار مدیریتی. رفتار فعلی مسیرها پین می‌شود. */

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface InvoiceView {
  id: string;
  title: string;
  amount: number;
  invoiceDate: string;
  updatedAt: string;
}

interface ListMeta { totalAmount: number; totalCount: number }

describe('جریان طلایی مدیر — فینانس با جمع متسق و گارد CAS', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;
  let inv1 = '';
  let inv2 = '';

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
  });

  it('دو تراکنش فاکتور — جمع meta با خود داده فهرست متسق است (موج ۱.۲۹.۱)', async () => {
    const r1 = await manager.post('/api/finance/invoices', {
      title: 'فاکتور طلایی یک', amount: 250000, invoice_date: '2025-01-10', category: 'هزینه‌های مرکز'
    });
    expect(r1.status).toBe(201);
    const r2 = await manager.post('/api/finance/invoices', {
      title: 'فاکتور طلایی دو', amount: 400000, invoice_date: '2025-01-20', category: 'هزینه‌های مرکز'
    });
    expect(r2.status).toBe(201);
    inv1 = dataOf<InvoiceView>(r1).id;
    inv2 = dataOf<InvoiceView>(r2).id;

    const res = await manager.get('/api/finance/invoices?from=2025-01-01&to=2025-01-31');
    expect(res.status).toBe(200);
    const body = res.body as { data: InvoiceView[]; meta: ListMeta };
    expect(body.data).toHaveLength(2);
    expect(body.data.map((i) => i.id).sort()).toEqual([inv1, inv2].sort());
    // meta همان دامنه فیلترشده را جمع می‌زند — نه فقط صفحه فعلی
    expect(body.meta.totalCount).toBe(2);
    expect(body.meta.totalAmount).toBe(650000);
    expect(body.data.reduce((n, i) => n + i.amount, 0)).toBe(body.meta.totalAmount);
  });

  it('DELETE بدون گارد — رفتار قدیمی ۲۰۰ و خروج از فهرست و از جمع meta', async () => {
    const del = await manager.delete(`/api/finance/invoices/${inv2}`);
    expect(del.status).toBe(200);

    const res = await manager.get('/api/finance/invoices?from=2025-01-01&to=2025-01-31');
    const body = res.body as { data: InvoiceView[]; meta: ListMeta };
    expect(body.data.map((i) => i.id)).toEqual([inv1]);
    expect(body.meta.totalCount).toBe(1);
    expect(body.meta.totalAmount).toBe(250000);
  });

  it('DELETE با گارد CAS — مهر کهنه ۴۰۹ و مهر تازه ۲۰۰؛ بدون مهر هم کار می‌کند', async () => {
    const r3 = await manager.post('/api/finance/invoices', {
      title: 'فاکتور طلایی سه', amount: 70000, invoice_date: '2025-01-15'
    });
    expect(r3.status).toBe(201);
    const inv3 = dataOf<InvoiceView>(r3);
    const staleStamp = inv3.updatedAt;

    // فاصله تا نوشتن بعدی تا مهرها با گام ثانیه‌ای جدا بمانند
    await sleep(1100);
    const patched = await manager.patch(`/api/finance/invoices/${inv3.id}`, { amount: 80000 });
    expect(patched.status).toBe(200);
    const freshStamp = dataOf<InvoiceView>(patched).updatedAt;

    // مهر کهنه (نسخه پیش از آخرین نوشتن) → تعارض ۴۰۹ و رکورد دست‌نخورده
    const staleDel = await manager.req('DELETE', `/api/finance/invoices/${inv3.id}`, { updated_at: staleStamp });
    expect(staleDel.status).toBe(409);
    const stillThere = await manager.get(`/api/finance/invoices?from=2025-01-01&to=2025-01-31`);
    expect((stillThere.body as { data: InvoiceView[] }).data.some((i) => i.id === inv3.id)).toBe(true);

    // مهر تازه همان رکورد → ۲۰۰ و حذف نرم
    const freshDel = await manager.req('DELETE', `/api/finance/invoices/${inv3.id}`, { updated_at: freshStamp });
    expect(freshDel.status).toBe(200);
    const after = await manager.get('/api/finance/invoices?from=2025-01-01&to=2025-01-31');
    expect((after.body as { data: InvoiceView[] }).data.some((i) => i.id === inv3.id)).toBe(false);

    // قالب مهر شکسته → ۴۰۰
    const broken = await manager.req('DELETE', `/api/finance/invoices/${inv3.id}`, { updated_at: 'not-a-stamp' });
    expect(broken.status).toBe(400);
  });
});

describe('جریان طلایی مدیر — کاربران و نقش‌ها', () => {
  let A: ReturnType<typeof createTestApp>;
  let manager: Api;

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
  });

  it('ایجاد کارمند منشی با نقش — ۲۰۱ و ورود با رمز تازه', async () => {
    const res = await manager.post('/api/staff', {
      full_name: 'منشی جریان طلایی',
      username: 'golden_secretary',
      password: 'golden-pass-1',
      role: 'secretary',
      phone: '09121117000',
      national_id: makeNationalId()
    });
    expect(res.status).toBe(201);
    const member = dataOf<{ id: string; role: string; active: boolean }>(res);
    expect(member.role).toBe('secretary');
    expect(member.active).toBe(true);

    const token = await loginToken(A, 'golden_secretary', 'golden-pass-1');
    const asSecretary = new Api(A, token);
    // گاه نقش: منشی به خلاصه فینانس راه ندارد
    expect((await asSecretary.get('/api/finance/summary')).status).toBe(403);
    // اما فهرست کارکنان را می‌بیند (نمای عمومی)
    expect((await asSecretary.get('/api/staff')).status).toBe(200);
  });

  it('نام کاربری تکراری — ۴۰۹', async () => {
    const dup = await manager.post('/api/staff', {
      full_name: 'منشی دوم', username: 'golden_secretary', role: 'secretary', phone: '09121117001', national_id: makeNationalId()
    });
    expect(dup.status).toBe(409);
  });

  it('ایجاد کارمند درمانگر — نقش ذخیره می‌شود و در فهرست کارکنان می‌آید', async () => {
    const res = await manager.post('/api/staff', {
      full_name: 'درمانگر جریان طلایی',
      username: 'golden_therapist',
      password: 'golden-pass-2',
      role: 'therapist',
      phone: '09121117002',
      national_id: makeNationalId()
    });
    expect(res.status).toBe(201);
    const member = dataOf<{ id: string; role: string }>(res);
    expect(member.role).toBe('therapist');
    const list = dataOf<Array<{ id: string; role: string }>>(await manager.get('/api/staff'));
    expect(list.some((s) => s.id === member.id && s.role === 'therapist')).toBe(true);
  });
});

describe('جریان طلایی مدیر — هشدار مدیریتی', () => {
  let A: ReturnType<typeof createTestApp>;

  beforeAll(() => {
    A = createTestApp();
  });

  it('پنل توجه امروز — شکل قراردادی با شمارنده‌های عددی و فهرست یادداشت‌های جاافتاده', async () => {
    const mgr = await asRole(A, 'manager');
    const res = await mgr.get('/api/dashboard/attention');
    expect(res.status).toBe(200);
    const d = dataOf<{ missingReports: number; missingReportItems: unknown[]; pendingSurveys: number }>(res);
    expect(typeof d.missingReports).toBe('number');
    expect(Array.isArray(d.missingReportItems)).toBe(true);
    expect(typeof d.pendingSurveys).toBe('number');
    // بی‌احراز بسته است
    expect((await new Api(A).get('/api/dashboard/attention')).status).toBe(401);
  });
});
