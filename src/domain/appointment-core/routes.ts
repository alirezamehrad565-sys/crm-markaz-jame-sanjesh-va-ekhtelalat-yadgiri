import {
  AppointmentStudentRefSchema,
  CancelAppointmentSchema,
  CopyWeekSchema,
  DayDeliverySchema,
  MoveAppointmentSchema,
  NewAppointmentSchema,
  ReportQuerySchema,
  ResizeAppointmentSchema,
  TehranYmdSchema,
  UpdateAppointmentSchema,
  UuidSchema
} from '@core/shared';
import type { AppHono, CopyWeekInput } from '@core/shared';
import { getAuthContext, requireRole } from '@core/auth';
import { ForbiddenError, NotFoundError } from '@core/errors';
import type { AppointmentService } from './types';

export function registerRoutes(app: AppHono, service: AppointmentService): void {
  app.post('/api/appointments/copy-week', async (c) => {
    const actor = getAuthContext(c);
    const body = CopyWeekSchema.parse(await c.req.json<unknown>());
    const input: CopyWeekInput = {
      sourceWeekStart: body.source_week_start,
      targetWeekStart: body.target_week_start,
      staffId: body.staff_id,
      dryRun: body.dry_run
    };
    const result = await service.copyWeek(input, actor);
    return c.json({ data: result }, 200);
  });

  app.post('/api/appointments/copy-week/:batchId/undo', async (c) => {
    const actor = getAuthContext(c);
    const result = await service.undoCopyWeek(c.req.param('batchId'), actor);
    return c.json({ data: result }, 200);
  });

  app.get('/api/appointments/my-students', async (c) => {
    const actor = getAuthContext(c);
    const items = await service.listMyStudents(actor);
    return c.json({ data: items }, 200);
  });

  app.post('/api/appointments', async (c) => {
    const actor = getAuthContext(c);
    const body = NewAppointmentSchema.parse(await c.req.json<unknown>());
    const input = {
      staffId: body.staff_id,
      startAt: body.start_at,
      endAt: body.end_at,
      students: body.students.map((s) => ({ studentId: s.student_id, facetId: s.facet_id })),
      note: body.note,
      sessionType: body.session_type ?? null,
      deliveryMode: body.delivery_mode ?? null
    };
    const { appointment, warnings } = await service.create(input, actor);
    return c.json({ data: appointment, warnings }, 201);
  });

  app.get('/api/appointments', async (c) => {
    const actor = getAuthContext(c);
    const id = c.req.query('id');
    if (id) {
      const appointment = await service.getById(id);
      if (!appointment) throw new NotFoundError('نوبت');
      if (actor.role === 'therapist' && appointment.staffId !== actor.staffId) {
        throw new ForbiddenError('شما فقط به نوبت‌های خودتان دسترسی دارید');
      }
      return c.json({ data: appointment }, 200);
    }
    let staffId = c.req.query('staff_id') || undefined;
    if (actor.role === 'therapist') {
      if (staffId && staffId !== actor.staffId) {
        throw new ForbiddenError('شما فقط به نوبت‌های خودتان دسترسی دارید');
      }
      staffId = actor.staffId;
    }
    const items = await service.list({
      staffId,
      from: c.req.query('from'),
      to: c.req.query('to')
    });
    return c.json({ data: items }, 200);
  });

  /* روز تعطیلی حضوری (۱.۳۰.۲۳ — طرح C): تبدیل گروهی نوبت‌های یک روز به مجازی/حضوری.
     مدیر/منشی کل مرکز (staff_id اختیاری)؛ درمانگر فقط نوبت‌های خودش (staff_id همکار = ۴۰۳) */
  app.post('/api/appointments/day-delivery', requireRole('manager', 'secretary', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = DayDeliverySchema.parse(await c.req.json<unknown>());
    const result = await service.convertDay(
      {
        dateYmd: body.date_ymd,
        mode: body.mode,
        dryRun: body.dry_run,
        notify: body.notify,
        staffId: body.staff_id
      },
      actor
    );
    return c.json({ data: result }, 200);
  });

  /* بازگشت دقیق ledger یک روز با اعلان معکوس — هم‌الگوی copy-week undo */
  app.post('/api/appointments/day-delivery/:ymd/undo', requireRole('manager', 'secretary', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const ymd = TehranYmdSchema.parse(c.req.param('ymd'));
    const result = await service.undoDayDelivery(ymd, actor);
    return c.json({ data: result }, 200);
  });

  app.get('/api/my/virtual-stats', requireRole('manager', 'secretary', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const query = ReportQuerySchema.parse({ from: c.req.query('from') || '', to: c.req.query('to') || '' });
    let staffId = actor.staffId;
    if (actor.role === 'therapist') {
      /* درمانگر فقط آمار خودش — حتی اگر staff_id دیگری بفرستد */
      if (c.req.query('staff_id') && c.req.query('staff_id') !== actor.staffId) {
        throw new ForbiddenError('شما فقط آمار جلسات خودتان را می‌بینید');
      }
      staffId = actor.staffId;
    } else if (c.req.query('staff_id')) {
      staffId = UuidSchema.parse(c.req.query('staff_id'));
    }
    const data = await service.virtualStats({ staffId, from: query.from, to: query.to });
    return c.json({ data }, 200);
  });

  app.patch('/api/appointments/:id', async (c) => {
    const actor = getAuthContext(c);
    const body = UpdateAppointmentSchema.parse(await c.req.json<unknown>());
    const appointment = await service.update(c.req.param('id'), { note: body.note, deliveryMode: body.delivery_mode }, body.version, actor);
    return c.json({ data: appointment }, 200);
  });

  app.patch('/api/appointments/:id/move', async (c) => {
    const actor = getAuthContext(c);
    const body = MoveAppointmentSchema.parse(await c.req.json<unknown>());
    const { appointment, warnings } = await service.move(c.req.param('id'), body.start_at, body.version, actor);
    return c.json({ data: appointment, warnings }, 200);
  });

  app.patch('/api/appointments/:id/resize', async (c) => {
    const actor = getAuthContext(c);
    const body = ResizeAppointmentSchema.parse(await c.req.json<unknown>());
    const { appointment, warnings } = await service.resize(c.req.param('id'), body.end_at, body.version, actor);
    return c.json({ data: appointment, warnings }, 200);
  });

  app.post('/api/appointments/:id/cancel', async (c) => {
    const actor = getAuthContext(c);
    const body = CancelAppointmentSchema.parse(await c.req.json<unknown>());
    const appointment = await service.cancel(c.req.param('id'), body.version, actor);
    return c.json({ data: appointment }, 200);
  });

  app.post('/api/appointments/:id/restore', async (c) => {
    const actor = getAuthContext(c);
    const body = CancelAppointmentSchema.parse(await c.req.json<unknown>());
    const appointment = await service.restore(c.req.param('id'), body.version, actor);
    return c.json({ data: appointment }, 200);
  });

  app.delete('/api/appointments/:id', async (c) => {
    const actor = getAuthContext(c);
    await service.remove(c.req.param('id'), actor);
    return c.body(null, 204);
  });

  app.post('/api/appointments/:id/students', async (c) => {
    const actor = getAuthContext(c);
    const body = AppointmentStudentRefSchema.parse(await c.req.json<unknown>());
    await service.addStudent(c.req.param('id'), body.student_id, body.facet_id, actor);
    return c.body(null, 204);
  });

  app.delete('/api/appointments/:id/students/:studentId', async (c) => {
    const actor = getAuthContext(c);
    await service.removeStudent(c.req.param('id'), c.req.param('studentId'), actor);
    return c.body(null, 204);
  });
}
