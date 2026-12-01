import type { AppHono } from '@core/shared';
import { AssessmentBlockCreateSchema, AssessmentBlockPatchSchema } from '@core/shared';
import { getAuthContext, requireRole } from '@core/auth';
import type { AssessmentBlockService } from './types';

export function registerAssessmentBlockRoutes(app: AppHono, service: AssessmentBlockService): void {
  app.get('/api/assessment-blocks', async (c) => {
    getAuthContext(c);
    const items = await service.list(c.req.query('from') || undefined, c.req.query('to') || undefined);
    return c.json({ data: items }, 200);
  });

  app.post('/api/assessment-blocks', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = AssessmentBlockCreateSchema.parse(await c.req.json<unknown>());
    const blocks = await service.create(
      {
        date: body.date,
        startMinute: body.start_minute,
        endMinute: body.end_minute,
        therapistIds: body.therapist_ids,
        note: body.note ?? null
      },
      actor
    );
    return c.json({ data: blocks }, 201);
  });

  app.patch('/api/assessment-blocks/:id', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = AssessmentBlockPatchSchema.parse(await c.req.json<unknown>());
    const block = await service.update(
      c.req.param('id'),
      {
        date: body.date,
        startMinute: body.start_minute,
        endMinute: body.end_minute,
        staffId: body.staff_id,
        note: body.note === undefined ? undefined : (body.note ?? null),
        version: body.version
      },
      actor
    );
    return c.json({ data: block }, 200);
  });

  app.delete('/api/assessment-blocks/:id', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    await service.remove(c.req.param('id'), actor);
    return c.body(null, 204);
  });
}
