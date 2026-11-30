// روت‌های کتابخانهٔ مداخلات — گردش تدوین ← داوری (داور ≠ مؤلف) ← انتشار + نسخه‌های تغییرناپذیر
// + بازخورد میدان + تجربهٔ میدان روی هر محتوا (0135). الگوی پاکت/نقش/خطا عین بانک تمرین.
import type { AppHono } from '@core/shared';
import { UuidSchema } from '@core/shared';
import { getAuthContext, requireRole } from '@core/auth';
import { NotFoundError } from '@core/errors';
import {
  ContentFeedbackSchema,
  FeedbackSchema,
  NewEntrySchema,
  ResolveFeedbackSchema,
  ReviewEntrySchema,
  UpdateEntrySchema
} from './schemas';
import type { ContentFeedbackRecord, EntryStatus, FeedbackStatus, InterventionLibraryService } from './types';

const ENTRY_STATUSES: Set<string> = new Set(['draft', 'in_review', 'published', 'archived']);
const FEEDBACK_STATUSES: Set<string> = new Set(['open', 'resolved']);

/** شکل سیم ردیف تجربهٔ میدان — قرارداد فرانت (library-feedback.js): snake_case با چهار فیلد ثابت */
function contentFeedbackToWire(r: ContentFeedbackRecord) {
  return { verdict: r.verdict, note: r.note, author_name: r.authorName, created_at: r.createdAt };
}

export function registerInterventionLibraryRoutes(app: AppHono, service: InterventionLibraryService): void {
  // ─── پیشنهادگر (فاز ۲ گام ۷): مدخل‌های منتشرشدهٔ یک هدف — خوراک «ساخت مسیر بر اساس هدف» ───
  app.get('/api/library/suggest', async (c) => {
    const targetKey = c.req.query('target_key') || '';
    const limit = c.req.query('limit') ? Number(c.req.query('limit')) : undefined;
    const items = await service.suggestByTarget(targetKey, limit);
    return c.json({ data: items }, 200);
  });

  // ─── فهرست و ساخت مدخل ───
  app.get('/api/library/entries', async (c) => {
    const actor = getAuthContext(c);
    const status = c.req.query('status') || undefined;
    const skillKeys = (c.req.query('skill') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const result = await service.list(
      {
        status: status && ENTRY_STATUSES.has(status) ? (status as EntryStatus) : undefined,
        targetKey: c.req.query('target_key') || undefined,
        skills: skillKeys.length > 0 ? skillKeys : undefined,
        q: c.req.query('q') || undefined,
        page: c.req.query('page') ? Number(c.req.query('page')) : undefined,
        pageSize: c.req.query('page_size') ? Number(c.req.query('page_size')) : undefined
      },
      actor
    );
    return c.json({ data: result }, 200);
  });

  app.post('/api/library/entries', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = NewEntrySchema.parse(await c.req.json<unknown>());
    const created = await service.create(
      {
        title: body.title,
        targetKey: body.target_key,
        sections: body.sections,
        references: body.references,
        skillKeys: body.skill_keys
      },
      actor
    );
    return c.json({ data: created }, 201);
  });

  // جستجو با کلید پایدار — خوراک اکشن «ثبت بازخورد» روی کارت‌های پیونددار (فاز ۲)؛ پیش از روت :id
  app.get('/api/library/entries/by-key/:key', async (c) => {
    const entry = await service.getByKey(c.req.param('key'));
    if (!entry) throw new NotFoundError('مدخل');
    return c.json({ data: entry }, 200);
  });

  app.get('/api/library/entries/:id', async (c) => {
    const entry = await service.getById(UuidSchema.parse(c.req.param('id')));
    if (!entry) throw new NotFoundError('مدخل');
    return c.json({ data: entry }, 200);
  });

  app.put('/api/library/entries/:id', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = UpdateEntrySchema.parse(await c.req.json<unknown>());
    const updated = await service.update(
      UuidSchema.parse(c.req.param('id')),
      {
        title: body.title,
        sections: body.sections,
        references: body.references,
        skillKeys: body.skill_keys
      },
      actor
    );
    return c.json({ data: updated }, 200);
  });

  // ─── گردش داوری و انتشار ───
  app.post('/api/library/entries/:id/submit', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const submitted = await service.submit(UuidSchema.parse(c.req.param('id')), actor);
    return c.json({ data: submitted }, 200);
  });

  app.post('/api/library/entries/:id/review', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = ReviewEntrySchema.parse(await c.req.json<unknown>());
    const reviewed = await service.review(
      UuidSchema.parse(c.req.param('id')),
      { decision: body.decision, note: body.note ?? null },
      actor
    );
    return c.json({ data: reviewed }, 200);
  });

  app.post('/api/library/entries/:id/publish', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const published = await service.publish(UuidSchema.parse(c.req.param('id')), actor);
    return c.json({ data: published }, 200);
  });

  app.post('/api/library/entries/:id/supersede', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const reopened = await service.supersede(UuidSchema.parse(c.req.param('id')), actor);
    return c.json({ data: reopened }, 200);
  });

  // ─── نسخه‌های تغییرناپذیر ───
  app.get('/api/library/entries/:id/versions', async (c) => {
    const versions = await service.listVersions(UuidSchema.parse(c.req.param('id')));
    return c.json({ data: versions }, 200);
  });

  app.get('/api/library/entries/:id/versions/:version', async (c) => {
    const id = UuidSchema.parse(c.req.param('id'));
    const version = Number(c.req.param('version'));
    const snapshot = await service.getVersion(id, version);
    if (!snapshot) throw new NotFoundError('نسخهٔ مدخل');
    return c.json({ data: snapshot }, 200);
  });

  // ─── پشتوانهٔ علمی در نقطهٔ تصمیم (فاز ۲ گام ۸) — ارجاع‌ها + بج کهنگی شش‌ماهه ───
  app.get('/api/library/entries/:id/provenance', async (c) => {
    const provenance = await service.getProvenance(UuidSchema.parse(c.req.param('id')));
    if (!provenance) throw new NotFoundError('مدخل');
    return c.json({ data: provenance }, 200);
  });

  // صف بازخورد میدانی — مدخل‌های به‌کاررفته در جلسات انجام‌شدهٔ اخیر بدون بازخورد (فاز ۲ گام ۸)
  app.get('/api/library/feedback-due', async (c) => {
    const days = c.req.query('days') ? Number(c.req.query('days')) : undefined;
    const items = await service.feedbackDue(days);
    return c.json({ data: items }, 200);
  });

  // ─── بازخورد میدان ───
  app.post('/api/library/entries/:id/feedback', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = FeedbackSchema.parse(await c.req.json<unknown>());
    const feedback = await service.addFeedback(
      UuidSchema.parse(c.req.param('id')),
      { kind: body.kind, body: body.body, version: body.version ?? null },
      actor
    );
    return c.json({ data: feedback }, 201);
  });

  app.get('/api/library/feedback', async (c) => {
    const status = c.req.query('status') || undefined;
    const entryId = c.req.query('entry_id') || undefined;
    const items = await service.listFeedback({
      status: status && FEEDBACK_STATUSES.has(status) ? (status as FeedbackStatus) : undefined,
      entryId: entryId || undefined,
      limit: c.req.query('limit') ? Number(c.req.query('limit')) : undefined
    });
    return c.json({ data: items }, 200);
  });

  app.post('/api/library/feedback/:id/resolve', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = ResolveFeedbackSchema.parse(await c.req.json<unknown>());
    const resolved = await service.resolveFeedback(UuidSchema.parse(c.req.param('id')), { resolution: body.resolution ?? null }, actor);
    return c.json({ data: resolved }, 200);
  });

  // ─── تجربهٔ میدان روی هر محتوای کتابخانه (0135) — فعالیت/تمرین/بازی/مطلب خانواده/مهارت ───
  app.post('/api/library/content-feedback', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = ContentFeedbackSchema.parse(await c.req.json<unknown>());
    const created = await service.addContentFeedback(
      { contentKind: body.content_kind, contentKey: body.content_key, verdict: body.verdict, note: body.note ?? null },
      actor
    );
    return c.json({ data: contentFeedbackToWire(created) }, 201);
  });

  app.get('/api/library/content-feedback', requireRole('manager', 'therapist'), async (c) => {
    const result = await service.listContentFeedback(c.req.query('content_kind') || '', c.req.query('content_key') || '');
    return c.json(
      {
        data: {
          items: result.items.map(contentFeedbackToWire),
          counts: result.counts,
          total: result.total
        }
      },
      200
    );
  });
}
