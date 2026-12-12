import type { AppHono } from '@core/shared';
import { UuidSchema, isRealGregorianYmd } from '@core/shared';
import { NotFoundError, ValidationError } from '@core/errors';
import { getAuthContext, requireRole } from '@core/auth';
import { z } from 'zod';
import { parseMultipartStream } from '@core/shared';
import type { FinanceService } from './types';


const EXT_MIME_FALLBACK: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

function guessMime(filename: string, declared: string): string {
  const t = (declared || '').toLowerCase();
  if (t && t !== 'application/octet-stream') return t;
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return EXT_MIME_FALLBACK[ext] ?? t ?? 'application/octet-stream';
}

function fileHeaders(filename: string, mimeType: string, inline: boolean): Record<string, string> {
  const asciiFallback = filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const type = mimeType.startsWith('text/') ? `${mimeType}; charset=utf-8` : mimeType;
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`
  };
  if (inline) headers['Content-Security-Policy'] = 'sandbox allow-scripts allow-popups';
  return headers;
}


// یافتهٔ ۶ دور ۶: regex کافی نیست — ماه/روز ناممکن (2024-13-45، 2024-02-30) باید همین‌جا ۴۰۰ بگیرد
const FinanceYmdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'تاریخ باید به قالب YYYY-MM-DD باشد')
  .refine(isRealGregorianYmd, 'تاریخ میلادی معتبر نیست — چنین ماه یا روزی وجود ندارد');

// مهر زمانی گارد رقابتی (یافتهٔ ۵ دور ۶) — همان قالبی که ستون updated_at با datetime('now') می‌نویسد
const ExpectedUpdatedAtSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, 'مقدار updated_at باید به قالب YYYY-MM-DD HH:MM:SS باشد');

// گارد حذف فینانس — بدنهٔ DELETE اختیاری است: بدون بدنه رفتار قدیمی (بدون گارد)، با updated_at گارد CAS
const DeleteGuardSchema = z.object({
  updated_at: ExpectedUpdatedAtSchema.optional()
});

async function optionalDeleteBody(c: { req: { json: <T = unknown>() => Promise<T> } }): Promise<{ updated_at?: string } | undefined> {
  const raw = await c.req.json<unknown>().catch(() => undefined);
  if (raw === undefined) return undefined;
  return DeleteGuardSchema.parse(raw);
}

const FinanceAmountSchema = z
  .number({ error: (iss) => (iss.input === undefined ? 'مبلغ الزامی است' : 'مبلغ باید عدد باشد') })
  .int('مبلغ باید عدد صحیح باشد')
  .positive('مبلغ باید بزرگ‌تر از صفر باشد');

const ShortText = (label: string) => z.string().trim().min(1, `${label} الزامی است`).max(200, `${label} حداکثر ۲۰۰ نویسه است`);

const BudgetCreateSchema = z.object({
  title: ShortText('عنوان بودجه'),
  amount: FinanceAmountSchema,
  period_from: FinanceYmdSchema.nullable().optional(),
  period_to: FinanceYmdSchema.nullable().optional(),
  notes: z.string().max(2000).optional().default('')
});

const BudgetUpdateSchema = z.object({
  title: ShortText('عنوان بودجه').optional(),
  amount: FinanceAmountSchema.optional(),
  period_from: FinanceYmdSchema.nullable().optional(),
  period_to: FinanceYmdSchema.nullable().optional(),
  notes: z.string().max(2000).optional(),
  updated_at: ExpectedUpdatedAtSchema.optional()
});

const InvoiceCreateSchema = z.object({
  title: ShortText('عنوان فاکتور'),
  amount: FinanceAmountSchema,
  invoice_date: FinanceYmdSchema,
  category: z.string().trim().max(120).optional().default(''),
  description: z.string().max(2000).optional().default('')
});

const InvoiceUpdateSchema = z.object({
  title: ShortText('عنوان فاکتور').optional(),
  amount: FinanceAmountSchema.optional(),
  invoice_date: FinanceYmdSchema.optional(),
  category: z.string().trim().max(120).optional(),
  description: z.string().max(2000).optional(),
  updated_at: ExpectedUpdatedAtSchema.optional()
});

const DonationCreateSchema = z.object({
  donor_name: ShortText('نام اهداکننده'),
  amount: FinanceAmountSchema,
  donation_date: FinanceYmdSchema,
  student_id: UuidSchema.nullish(),
  note: z.string().max(2000).optional().default('')
});

const DonationUpdateSchema = z.object({
  donor_name: ShortText('نام اهداکننده').optional(),
  amount: FinanceAmountSchema.optional(),
  donation_date: FinanceYmdSchema.optional(),
  student_id: UuidSchema.nullish(),
  note: z.string().max(2000).optional(),
  updated_at: ExpectedUpdatedAtSchema.optional()
});

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function optYmd(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  // یافتهٔ ۶ دور ۶ — بازه‌های کوئری هم تاریخ واقعی میلادی می‌خواهند، نه فقط قالب درست
  if (!YMD_RE.test(raw) || !isRealGregorianYmd(raw)) throw new ValidationError('بازه تاریخ نامعتبر است');
  return raw;
}

export function registerFinanceRoutes(app: AppHono, service: FinanceService): void {
  const manager = requireRole('manager');


  app.get('/api/finance/summary', manager, async (c) => {
    const q = c.req.query();
    const result = await service.summary({ from: optYmd(q.from), to: optYmd(q.to) });
    return c.json({ data: result }, 200);
  });


  app.get('/api/finance/budgets', manager, async (c) => {
    const items = await service.listBudgets();
    return c.json({ data: items }, 200);
  });

  app.post('/api/finance/budgets', manager, async (c) => {
    const actor = getAuthContext(c);
    const body = BudgetCreateSchema.parse(await c.req.json<unknown>());
    const result = await service.createBudget(
      {
        title: body.title,
        amount: body.amount,
        periodFrom: body.period_from ?? null,
        periodTo: body.period_to ?? null,
        notes: body.notes ?? ''
      },
      actor
    );
    return c.json({ data: result }, 201);
  });

  app.patch('/api/finance/budgets/:id', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const body = BudgetUpdateSchema.parse(await c.req.json<unknown>());
    const result = await service.updateBudget(
      id,
      {
        title: body.title,
        amount: body.amount,
        periodFrom: body.period_from,
        periodTo: body.period_to,
        notes: body.notes,
        expectedUpdatedAt: body.updated_at
      },
      actor
    );
    return c.json({ data: result }, 200);
  });

  app.delete('/api/finance/budgets/:id', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const body = await optionalDeleteBody(c);
    const result = await service.removeBudget(id, actor, body?.updated_at);
    return c.json({ data: result }, 200);
  });


  app.get('/api/finance/invoices', manager, async (c) => {
    const q = c.req.query();
    const result = await service.listInvoices({
      from: optYmd(q.from),
      to: optYmd(q.to),
      q: q.q || undefined
    });
    // یافتهٔ ۴ دور ۶: data فقط سطرهای صفحه (سقف ۵۰۰) است؛ meta جمع/تعداد کل دامنهٔ فیلترشده را جدا و
    // برچسب‌خورده می‌دهد تا گزارش چاپی جمعِ هم‌دامنه با خود فهرست داشته باشد نه جمعِ صفحهٔ ۵۰۰تایی
    return c.json(
      { data: result.items, meta: { totalAmount: result.totalAmount, totalCount: result.totalCount } },
      200
    );
  });

  app.post('/api/finance/invoices', manager, async (c) => {
    const actor = getAuthContext(c);
    const body = InvoiceCreateSchema.parse(await c.req.json<unknown>());
    const result = await service.createInvoice(
      {
        title: body.title,
        amount: body.amount,
        invoiceDate: body.invoice_date,
        category: body.category ?? '',
        description: body.description ?? ''
      },
      actor
    );
    return c.json({ data: result }, 201);
  });

  app.patch('/api/finance/invoices/:id', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const body = InvoiceUpdateSchema.parse(await c.req.json<unknown>());
    const result = await service.updateInvoice(
      id,
      {
        title: body.title,
        amount: body.amount,
        invoiceDate: body.invoice_date,
        category: body.category,
        description: body.description,
        expectedUpdatedAt: body.updated_at
      },
      actor
    );
    return c.json({ data: result }, 200);
  });

  app.delete('/api/finance/invoices/:id', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const body = await optionalDeleteBody(c);
    const result = await service.removeInvoice(id, actor, body?.updated_at);
    return c.json({ data: result }, 200);
  });

  app.post('/api/finance/invoices/:id/attachment', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const contentType = c.req.header('content-type') ?? '';
    const parsed = await parseMultipartStream(c.req.raw.body as ReadableStream<Uint8Array>, contentType);
    const file = parsed.files.find((f) => f.size > 0);
    if (!file) throw new ValidationError('فایل پیوست ارسال نشده است');
    const result = await service.setInvoiceAttachment(
      id,
      {
        filename: file.filename || 'file',
        mimeType: guessMime(file.filename ?? '', file.mimeType ?? ''),
        segments: file.segments,
        size: file.size
      },
      actor
    );
    return c.json({ data: result }, 201);
  });

  app.get('/api/finance/invoices/:id/attachment', manager, async (c) => {
    UuidSchema.parse(c.req.param('id'));
    const file = await service.getInvoiceAttachmentFile(c.req.param('id'));
    if (!file) throw new NotFoundError('پیوست فاکتور');
    const wantsInline = c.req.query('inline') === '1';
    const mime = file.mime.toLowerCase();
    const inlineable = mime.startsWith('image/') || mime === 'application/pdf';
    return new Response(file.bytes as unknown as BodyInit, {
      status: 200,
      headers: fileHeaders(file.filename, file.mime, wantsInline && inlineable)
    });
  });

  app.delete('/api/finance/invoices/:id/attachment', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const result = await service.removeInvoiceAttachment(id, actor);
    return c.json({ data: result }, 200);
  });


  app.get('/api/finance/donations', manager, async (c) => {
    const q = c.req.query();
    const result = await service.listDonations({
      from: optYmd(q.from),
      to: optYmd(q.to),
      q: q.q || undefined,
      studentId: q.student_id ? UuidSchema.parse(q.student_id) : undefined
    });
    // یافتهٔ ۴ دور ۶ — meta همان WHERE فهرست را جمع می‌زند و با data از یک کوئری مشترک می‌آید
    return c.json(
      { data: result.items, meta: { totalAmount: result.totalAmount, totalCount: result.totalCount } },
      200
    );
  });

  app.post('/api/finance/donations', manager, async (c) => {
    const actor = getAuthContext(c);
    const body = DonationCreateSchema.parse(await c.req.json<unknown>());
    const result = await service.createDonation(
      {
        donorName: body.donor_name,
        amount: body.amount,
        donationDate: body.donation_date,
        studentId: body.student_id ?? null,
        note: body.note ?? ''
      },
      actor
    );
    return c.json({ data: result }, 201);
  });

  app.patch('/api/finance/donations/:id', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const body = DonationUpdateSchema.parse(await c.req.json<unknown>());
    const result = await service.updateDonation(
      id,
      {
        donorName: body.donor_name,
        amount: body.amount,
        donationDate: body.donation_date,
        studentId: body.student_id,
        note: body.note,
        expectedUpdatedAt: body.updated_at
      },
      actor
    );
    return c.json({ data: result }, 200);
  });

  app.delete('/api/finance/donations/:id', manager, async (c) => {
    const actor = getAuthContext(c);
    const id = UuidSchema.parse(c.req.param('id'));
    const body = await optionalDeleteBody(c);
    const result = await service.removeDonation(id, actor, body?.updated_at);
    return c.json({ data: result }, 200);
  });
}
