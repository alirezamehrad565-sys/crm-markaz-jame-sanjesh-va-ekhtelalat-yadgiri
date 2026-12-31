import { z, ZodError } from 'zod';
import type { AppHono } from '@core/shared';
import { getAuthContext, requireRole } from '@core/auth';
import { AppError, ValidationError } from '@core/errors';
import { EMBEDDABLE_ACTIVITY_PAGE_CSP } from '@core/shared/csp';
import { createDb } from '@core/db';
import { assertStudentScope } from '@core/shared/student-scope';
import type { ArcadeResultReportPayload, ArcadeResultRow, GamesService } from './types';
import type { QualityVerdict } from './quality';
import { renderGamesPage, renderPreviewPage } from './page';
import { reportToCsv, arcadeHtmlSection } from './report';
import { PURPOSE_FA, QUALITY_FA, TERM_FA, VALIDITY_FA } from './glossary';
import { stageCatalogOf, STAGE_ID_PATTERN } from './stages';
import { sanitizeLastQueueRefs } from './session-engine';
import { faDigits, jalaliLabel, tehranYmdOf } from '@core/shared';

const MetricSchema = z.object({
  id: z.string().trim().min(3).max(64),
  title_fa: z.string().trim().min(1).max(120),
  unit: z.enum(['percent', 'count', 'ms', 'score']),
  higher_is_better: z.boolean(),
  source: z.enum(['auto', 'human']),
  formula: z.enum([
    'accuracy', 'numline_error', 'median_rt', 'commission', 'omission',
    'correct_go_pct', 'correct_nogo_pct', 'commission_pct', 'omission_pct', 'none'
  ])
});

const GoalSchema = z.object({
  id: z.string().trim().min(3).max(64),
  title_fa: z.string().trim().min(1).max(120),
  package_id: z.string().trim().min(2).max(64),
  metric_id: z.string().trim().min(3).max(64),
  age_min: z.number().int().min(2).max(25).nullable().optional(),
  age_max: z.number().int().min(2).max(25).nullable().optional()
});

const PackageSchema = z.object({
  package_id: z.string().trim().min(2).max(64),
  version: z.string().trim().regex(/^\d+\.\d+\.\d+$/, 'نسخه semver'),
  title_fa: z.string().trim().min(1).max(160),
  evidence_level: z.enum(['A', 'B', 'C']),
  dose: z.object({
    days_per_week: z.number().int().min(1).max(7),
    minutes: z.number().int().min(1).max(120),
    max_missions_per_day: z.number().int().min(1).max(10),
    min_weeks: z.number().int().min(1).max(52)
  }),
  body: z.record(z.string(), z.unknown())
});

const PrescriptionSchema = z.object({
  child_id: z.string().min(1),
  package_id: z.string().trim().min(2).max(64),
  package_version: z.string().trim().regex(/^\d+\.\d+\.\d+$/),
  goal_id: z.string().trim().min(3).max(64),
  pathway_id: z.string().nullable().optional(),
  dose_override: z.record(z.string(), z.unknown()).nullable().optional(),
  suggested_by: z.enum(['recommender', 'therapist']).optional()
});

const PrescriptionStatusSchema = z.object({ action: z.enum(['pause', 'resume', 'stop', 'complete']) });

const MissionSchema = z.object({
  prescription_id: z.string().min(1),
  mission_ref: z.string().trim().min(1).max(64),
  scheduled_for: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاریخ YYYY-MM-DD')
});

const PublishSchema = z.object({ reviewed_by: z.string().nullable().optional() });

const FinishSchema = z.object({
  session_evidence: z.object({
    pause_count: z.number().min(0).max(1000).nullable().optional(),
    pause_total_ms: z.number().min(0).max(3_600_000).nullable().optional()
  }).nullable().optional()
});

type FinishContextLike = { executionCtx: { waitUntil: (task: Promise<unknown>) => void } };

function waitUntilOf(c: FinishContextLike): ((task: Promise<unknown>) => void) | null {
  try {
    const ec = c.executionCtx;
    return (task) => ec.waitUntil(task);
  } catch {
    return null;
  }
}

const AttemptSchema = z.object({
  item_id: z.string().trim().min(1).max(64),
  response: z.unknown().optional(),
  rt_ms: z.number().min(0).max(120000).nullable().optional(),
  idem_key: z.string().trim().min(8).max(100)
});

const PreviewSchema = z.object({
  package_id: z.string().trim().min(2).max(64),
  version: z.string().trim().min(1).max(40)
});

const PreviewFeedbackSchema = z.object({
  item_id: z.string().trim().min(1).max(64),
  response: z.unknown().optional(),
  rt_ms: z.number().min(0).max(120000).nullable().optional()
});

const SessionSummaryRequestSchema = z.object({
  // موج ۱.۲۷.۱۷۵ — سقف خلاصه هم با سقف نرم شش نشست هم‌موج شد
  session_ids: z.array(z.string().trim().min(1).max(64)).min(1).max(6)
    .refine((ids) => new Set(ids).size === ids.length, 'شناسه جلسه تکراری است'),
  persist: z.boolean().optional()
});

export const SESSION_SLOT_INDEX: Record<string, number> = { warmup: 0, main: 1, closing: 2, closer: 2, close: 2 };

export const SessionSlotSchema = z
  .union([z.number().int().min(0).max(2), z.enum(['warmup', 'main', 'closing', 'closer', 'close'])])
  .transform((v) => (typeof v === 'number' ? v : SESSION_SLOT_INDEX[v]));

export const SessionRefSchema = z.string().trim().min(1).max(64);

export const SessionLinkItemSchema = z.object({
  // nullish: UI می‌تواند mission_ref را صریح null بفرستد (فعالیت بدون مأموریت تکی) — هم‌تراز با نرمال‌ساز دو-سر
  ref: SessionRefSchema.nullish(),
  mission_ref: SessionRefSchema.nullish(),
  slot: SessionSlotSchema,
  // موج ۱.۲۷.۱۷۵ — حکم دور ۴: ترتیب ۰ تا ۵ و پله اختیاری s1..s6 (فقط kind/pkg معنا دارد؛ arcade پله ندارد)
  order: z.number().int().min(0).max(5),
  stage_id: z.string().trim().regex(STAGE_ID_PATTERN, 'پله فعالیت باید s1 تا s6 باشد').nullish()
});

export function sessionItemRefOf(v: { ref?: string | null; mission_ref?: string | null }): string {
  return (v.ref ?? v.mission_ref ?? '').trim();
}

export const SessionQueueItemSchema = SessionLinkItemSchema
  .extend({ type: z.enum(['arcade', 'pkg', 'kind']).optional() })
  .transform((v) => ({ ref: sessionItemRefOf(v), slot: v.slot, order: v.order, type: v.type, stage_id: v.stage_id ?? undefined }));

/* موج ۱.۲۷.۱۷۵ — حکم دور ۴: سقف نرم شش (گرم‌کننده + سه پله اصلی + خاتمه)؛ حداقل یک از موج ۱.۲۷.۱۴۹ پابرجاست */
export const SessionQueueSchema = z.array(SessionQueueItemSchema).min(1).max(6);

import { ArcadeResultReportSchema, sanitizeRtOutliers, stripServerOwnedMetrics } from './arcade-schema';
export { ArcadeResultReportSchema } from './arcade-schema';

const SessionLinkCreateSchema = z.object({
  child_id: z.string().trim().min(1).max(64),
  /* موج D-4 «ارسال بازی به دانش‌آموز» — پیوند اختیاری به هدف درمانی و نوبت؛ خالی/تهی همان بدون‌پیوند */
  goal_id: z.string().trim().min(3).max(64).nullable().optional(),
  appointment_id: z.string().trim().min(1).max(64).nullable().optional(),
  // موج ۱.۲۷.۱۴۹ — حداقل ۱: ارسال تک‌تمرین مستقل برای خانواده (ارسال به دانش‌آموز)
  // موج ۱.۲۷.۱۷۵ — سقف نرم شش حکم دور ۴: سدهای «حداقل دو فعالیت» و «بلوک اصلی اجباری» UI لغو شدند و اینجا هم با سقف شش هم‌موج
  items: z.array(SessionLinkItemSchema).min(1).max(6)
    .transform((items) => items.map((it) => ({ ref: sessionItemRefOf(it), slot: it.slot, order: it.order, stage_id: it.stage_id ?? null })))
});

/* موج D-4 — بدنه اختیاری ارسال: یادداشت درمانگر در پیام خانواده می‌آید (الگوی SendBatchNoteSchema بانک تمرین) */
const SESSION_LINK_NOTE_MAX = 500;
const SessionLinkSendSchema = z.object({
  note: z.string().trim().max(SESSION_LINK_NOTE_MAX, `یادداشت بیش از ${faDigits(String(SESSION_LINK_NOTE_MAX))} نویسه است`).nullish()
});

type ZodIssueLike = { code: string; path: PropertyKey[]; message: string; origin?: string; maximum?: unknown; minimum?: unknown };

/* ارقام فارسی برای پیام اعتبارسنجی — الگوی faNum گزارش؛ مقدار کران در پیام فارسی می‌آید */
const FA_DIGITS_MSG = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function faDigitsMsg(v: unknown): string {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS_MSG[Number(d)]);
}
function boundNumber(issue: ZodIssueLike, key: 'maximum' | 'minimum'): string | null {
  const n = Number(issue[key]);
  return Number.isFinite(n) ? faDigitsMsg(n) : null;
}

export function faZodIssueMessage(issue: ZodIssueLike): string {
  const leaf = issue.path.length ? String(issue.path[issue.path.length - 1]) : '';
  if (issue.code === 'custom') return issue.message;
  if (issue.code === 'too_big' || issue.code === 'too_small') {
    if (issue.origin === 'array') {
      if (leaf === 'items') {
        return issue.code === 'too_big' ? 'حداکثر شش فعالیت در یک نشست مجاز است' : 'نشست با دست‌کم یک فعالیت ساخته می‌شود';
      }
      if (leaf === 'session_ids') {
        return issue.code === 'too_big' ? 'حداکثر شش جلسه برای خلاصه مجاز است' : 'حداقل یک جلسه برای خلاصه لازم است';
      }
      if (leaf === 'queue') {
        return issue.code === 'too_big' ? 'حداکثر شش آیتم در صف مجاز است' : 'صف نمی‌تواند خالی باشد';
      }
      return issue.code === 'too_big' ? 'تعداد موارد بیش از حد مجاز است' : 'تعداد موارد کمتر از حد مجاز است';
    }
    if (leaf === 'slot') return 'اسلات فعالیت باید ۰ تا ۲ یا warmup/main/closing باشد';
    if (leaf === 'order') return 'ترتیب فعالیت باید ۰ تا ۵ باشد';
    if (leaf === 'stage_id') return 'پله فعالیت باید s1 تا s6 باشد';
    /* موج ۱.۲۷.۱۶۵ — پیام پیش‌فرض انگلیسی zod به فارسی: کران عددی/متن‌ای با رقم فارسی */
    if (issue.origin === 'number') {
      const bound = boundNumber(issue, issue.code === 'too_big' ? 'maximum' : 'minimum');
      if (bound !== null) return issue.code === 'too_big' ? `مقدار باید حداکثر ${bound} باشد` : `مقدار باید دست‌کم ${bound} باشد`;
    }
    if (issue.origin === 'string') {
      const bound = boundNumber(issue, issue.code === 'too_big' ? 'maximum' : 'minimum');
      if (bound !== null) return issue.code === 'too_big' ? `متن باید حداکثر ${bound} نویسه باشد` : `متن باید دست‌کم ${bound} نویسه باشد`;
    }
    return 'مقدار خارج از محدوده مجاز است';
  }
  if ((issue.code === 'invalid_union' || issue.code === 'invalid_value') && leaf === 'slot') {
    return 'اسلات فعالیت باید ۰ تا ۲ یا warmup/main/closing باشد';
  }
  if (issue.code === 'invalid_type') return 'نوع مقدار نادرست است';
  return issue.message;
}

function sessionValidationError(
  c: { get: (key: string) => unknown; json: (body: unknown, status: number, headers?: Record<string, string>) => Response },
  err: unknown
): Response {
  if (!(err instanceof ZodError)) throw err;
  const requestId = c.get('requestId') as string | undefined;
  const body: Record<string, unknown> = {
    error: 'VALIDATION_ERROR',
    message: 'ورودی نامعتبر است',
    details: err.issues.map((i) => ({ path: i.path.join('.'), message: faZodIssueMessage(i) }))
  };
  return c.json(requestId ? { ...body, request_id: requestId } : body, 400, { 'Cache-Control': 'no-store' });
}

/* ارقام فارسی متن چاپی گزارش — هم‌آوا با arcade-report.js؛ ستون‌های عددی CSV لاتین می‌مانند */
const REPORT_FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function faNumHtml(v: unknown): string {
  return String(v ?? '').replace(/[0-9]/g, (d) => REPORT_FA_DIGITS[Number(d)]);
}

function renderReportHtml(report: import('./report').ChildGameReport, childId: string, arcadeRows: ArcadeResultRow[] = []): string {
  const esc = (s: unknown): string =>
    String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const dateFa = (iso: string | null): string => {
    if (!iso) return '—';
    try {
      return jalaliLabel(tehranYmdOf(iso));
    } catch {
      return esc(iso);
    }
  };
  const sessionRows = report.sessions.map((s) => {
    const sum = (s.computed?.summary ?? {}) as { totals?: Record<string, number>; pct?: Record<string, number | null>; rt?: { median?: number | null }; stage?: { title_fa?: string; stars?: number; passed?: boolean }; calibration?: { title_fa?: string; stage_index?: number } };
    const attemptCount = s.raw.attempt_count;
    const st = sum.stage;
    const stageCell = st && typeof st.stars === 'number'
      ? esc(st.title_fa ?? '') + (st.passed ? ' · ستاره‌ها: ' + faNumHtml(st.stars) : ' · ناتمام')
      : '—';
    const cal = sum.calibration;
    const calCell = cal && typeof cal.title_fa === 'string' && cal.title_fa !== ''
      ? esc(cal.title_fa) + (typeof cal.stage_index === 'number' ? ' · پله ' + faNumHtml(cal.stage_index) : '')
      : '—';
    const validity = s.computed?.validity;
    const quality = s.computed?.quality_verdict;
    const qualityFa = quality && quality in QUALITY_FA ? QUALITY_FA[quality as QualityVerdict] : quality;
    return `<tr><td>${esc(s.mission_title || s.mission_ref || '—')}</td><td>${dateFa(s.started_at)}</td><td>${esc(PURPOSE_FA[s.purpose] ?? s.purpose)}</td>` +
      `<td>${esc(validity ? VALIDITY_FA[validity] ?? validity : '')}</td>` +
      `<td>${esc(qualityFa)}</td><td>${esc(faNumHtml(sum.totals?.total ?? '—'))}</td>` +
      `<td>${esc(sum.pct?.correct_go == null ? '—' : faNumHtml(sum.pct.correct_go))}</td><td>${esc(sum.pct?.correct_nogo == null ? '—' : faNumHtml(sum.pct.correct_nogo))}</td>` +
      `<td>${esc(sum.pct?.commission == null ? '—' : faNumHtml(sum.pct.commission))}</td><td>${esc(sum.pct?.omission == null ? '—' : faNumHtml(sum.pct.omission))}</td>` +
      `<td>${stageCell}</td><td>${calCell}</td><td>${esc(faNumHtml(attemptCount))}</td></tr>`;
  }).join('');
  const compareRows = report.comparison.by_metric.map((m) =>
    `<tr><td>${esc(TERM_FA[m.metric_id] ?? m.metric_id)}</td><td>${esc(m.unit)}</td><td>${m.points.map((p) => esc(faNumHtml(p.value))).join(' → ') || '—'}</td></tr>`
  ).join('');
  /* قاعده بازنگری تجویز (G2) — فقط وقتی ردیفی هست بخش ساخته می‌شود؛ برچسب «آموزشی، نه بالینی» اجباری است. */
  const reviewSection = (report.review ?? []).length > 0
    ? `<h2>پیشنهاد بازنگری تجویز (قاعده آموزشی)</h2>
<table><thead><tr><th>تمرین</th><th>پله</th><th>دنباله ناکامی</th><th>پیام</th></tr></thead>
<tbody>${(report.review ?? []).map((r) =>
      `<tr><td>${esc(r.mission_ref)}</td><td>${esc(r.stage_title ?? r.stage_id ?? '—')}</td><td>${esc(faNumHtml(r.failing_sessions))}</td><td>${esc(r.message_fa)}</td></tr>`
    ).join('')}</tbody></table>
<p class="muted">قاعده: دو جلسه پیاپیِ کاملِ آخر زیر ملاک گذارِ همان پله؛ نخستین جلسه هر تمرین (کالیبراسیون) شمرده نمی‌شود — نسخه قاعده ${esc(report.review_rules?.version ?? '')}، نسخه گیت پله‌ها ${esc(report.review_rules?.stage_rules_version ?? '')}.</p>`
    : '';
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="robots" content="noindex, nofollow" />
<title>گزارش تمرین — کودک ${esc(childId.slice(0, 8))}</title>
<style>
  body { font-family: Tahoma, sans-serif; background: #F5F0E5; color: #153E50; margin: 0; padding: 24px; }
  h1 { font-size: 20px; } h2 { font-size: 16px; margin-top: 28px; }
  table { border-collapse: collapse; width: 100%; background: #fff; border-radius: 10px; overflow: hidden; }
  th, td { border: 1px solid #E3DCC9; padding: 8px 10px; font-size: 13px; text-align: center; }
  th { background: #153E50; color: #fff; }
  .muted { color: #6E7B76; font-size: 12px; }
</style></head><body>
<h1>گزارش جلسه‌های تمرین — کودک ${esc(childId.slice(0, 8))}</h1>
<p class="muted">${esc(faNumHtml(report.session_count))} جلسه · تولید ${dateFa(report.generated_at)} · این گزارش هیچ تفسیر بالینی تولید نمی‌کند — تفسیر با درمانگر است.</p>
<h2>خلاصه محاسبه‌شده جلسه‌ها</h2>
<table><thead><tr><th>مأموریت</th><th>تاریخ</th><th>حالت</th><th>اعتبار</th><th>کیفیت</th><th>آزمون</th><th>گو درست٪</th><th>نوگو درست٪</th><th>خطای پاسخ به غیرهدف (کمیسیون)٪</th><th>خطای حذف (اومیشن)٪</th><th>مرحله</th><th>پله کالیبراسیون</th><th>پاسخ خام</th></tr></thead>
<tbody>${sessionRows || '<tr><td colspan="13">جلسه‌ای ثبت نشده</td></tr>'}</tbody></table>
<h2>مقایسه جلسه‌ها (قدیمی → جدید)</h2>
<table><thead><tr><th>سنجه</th><th>واحد</th><th>سری زمانی</th></tr></thead>
<tbody>${compareRows || '<tr><td colspan="3">سنجه‌ای ثبت نشده</td></tr>'}</tbody></table>
${reviewSection}
${arcadeHtmlSection(arcadeRows)}
<h2>لایه خام</h2>
<p class="muted">${esc(faNumHtml(report.sessions.reduce((a, s) => a + s.raw.attempts.length, 0)))} پاسخ خام با شواهد نمایش (مُهر زمان/افت فریم/لمس‌ها) در خروجی JSON همین مسیر در دسترس است — تفکیک خام/محاسبه‌شده حفظ شده.</p>
</body></html>`;
}

export function registerGamesRoutes(app: AppHono, service: GamesService): void {
  app.get('/api/games/metrics', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: await service.listMetrics() }, 200);
  });

  app.post('/api/games/metrics', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = MetricSchema.parse(await c.req.json<unknown>());
    const created = await service.upsertMetric({
      id: body.id, titleFa: body.title_fa, unit: body.unit,
      higherIsBetter: body.higher_is_better, source: body.source, formula: body.formula
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/goals', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: await service.listGoals() }, 200);
  });

  /* موج ۱.۲۷.۱۷۵ — کاتالوگ پله‌ها برای انتخابگر مرحله بسته‌ساز (حکم دور ۴، مدل A):
     فقط‌خواندنی از منبع یگانه registry — هر kind با نردبان هر دو باند سنی؛ کلاینت چیپ‌های
     «پله واقعی» را از همین می‌سازد تا نردبان هرگز بین دو سر دوگانه نشود. */
  app.get('/api/games/stages', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: stageCatalogOf() }, 200);
  });

  app.post('/api/games/goals', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = GoalSchema.parse(await c.req.json<unknown>());
    const created = await service.upsertGoal({
      id: body.id, titleFa: body.title_fa, packageId: body.package_id, metricId: body.metric_id,
      ageMin: body.age_min ?? null, ageMax: body.age_max ?? null
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/packages', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const status = c.req.query('status');
    return c.json({ data: await service.listPackages((status || undefined) as Parameters<typeof service.listPackages>[0]) }, 200);
  });

  app.post('/api/games/packages', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PackageSchema.parse(await c.req.json<unknown>());
    const created = await service.upsertPackage({
      packageId: body.package_id, version: body.version, titleFa: body.title_fa,
      evidenceLevel: body.evidence_level, dose: body.dose, body: body.body as never
    }, actor);
    return c.json({ data: { id: created.id, version: created.version, status: created.status } }, 201);
  });

  app.post('/api/games/packages/:id/:version/publish', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PublishSchema.parse((await c.req.json<unknown>().catch(() => ({}))) ?? {});
    const published = await service.publishPackage(c.req.param('id'), c.req.param('version'), body.reviewed_by ?? null, actor);
    return c.json({ data: { id: published.id, version: published.version, status: published.status, reviewedBy: published.reviewedBy } }, 200);
  });

  app.post('/api/games/packages/:id/:version/retire', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const retired = await service.retirePackage(c.req.param('id'), c.req.param('version'), actor);
    return c.json({ data: { id: retired.id, version: retired.version, status: retired.status } }, 200);
  });

  app.post('/api/games/prescriptions', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PrescriptionSchema.parse(await c.req.json<unknown>());
    const created = await service.createPrescription({
      childId: body.child_id, packageId: body.package_id, packageVersion: body.package_version,
      goalId: body.goal_id, pathwayId: body.pathway_id ?? null,
      doseOverride: (body.dose_override as never) ?? null, suggestedBy: body.suggested_by
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/prescriptions', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const childId = c.req.query('child_id');
    const status = c.req.query('status');
    const limitRaw = c.req.query('limit');
    const offsetRaw = c.req.query('offset');
    const limit = limitRaw != null && /^\d+$/.test(limitRaw) ? Number(limitRaw) : undefined;
    const offset = offsetRaw != null && /^\d+$/.test(offsetRaw) ? Number(offsetRaw) : undefined;
    return c.json({ data: await service.listPrescriptions({ childId: childId || undefined, status: status || undefined, limit, offset }) }, 200);
  });

  app.get('/api/games/followups', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: await service.listFollowups() }, 200);
  });

  app.post('/api/games/prescriptions/:id/status', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PrescriptionStatusSchema.parse(await c.req.json<unknown>());
    return c.json({ data: await service.setPrescriptionStatus(c.req.param('id'), body.action, actor) }, 200);
  });

  app.post('/api/games/missions', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = MissionSchema.parse(await c.req.json<unknown>());
    const created = await service.scheduleMission({
      prescriptionId: body.prescription_id, missionRef: body.mission_ref, scheduledFor: body.scheduled_for
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/missions', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const prescriptionId = c.req.query('prescription_id');
    if (!prescriptionId) return c.json({ error: { code: 'VALIDATION', message: 'prescription_id لازم است' } }, 400);
    await service.assertPrescriptionAccess(getAuthContext(c), prescriptionId);
    return c.json({ data: await service.listMissions(prescriptionId) }, 200);
  });

  app.post('/api/games/missions/:id/link', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    return c.json({ data: await service.issueLink(c.req.param('id'), actor) }, 201);
  });

  app.post('/api/games/links/:jti/revoke', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    return c.json({ data: await service.revokeLink(c.req.param('jti'), actor) }, 200);
  });

  app.get('/api/games/missions/:id/sessions', requireRole('manager', 'therapist'), async (c) => {
    return c.json({ data: await service.getSessionDetail(c.req.param('id')) }, 200);
  });

  app.post('/api/games/session-links', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    let body;
    try {
      body = SessionLinkCreateSchema.parse(await c.req.json<unknown>());
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.createSessionGroup({ childId: body.child_id, items: body.items, goalId: body.goal_id ?? null, appointmentId: body.appointment_id ?? null }, actor);
    return c.json({ data }, 201, { 'Cache-Control': 'no-store' });
  });

  /* موج D-4 «ارسال بازی به دانش‌آموز» — ارسال پیام به چت‌های ولیّ؛ بدون چت متصل { sent:false, targets:0 } با کد ۲۰۰
     (هشدار UI + لینک کپی‌شدنی)؛ گارد دسترسی عین ساخت لینک: نقش manager/therapist + محدودهٔ درمانگر */
  app.post('/api/games/session-links/:sessionId/send', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    let body: z.infer<typeof SessionLinkSendSchema>;
    try {
      body = SessionLinkSendSchema.parse((await c.req.json<unknown>().catch(() => ({}))) ?? {});
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.sendSessionLink(c.req.param('sessionId'), { note: body.note ?? null }, actor);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.get('/api/games/session-links/:sessionId/results', requireRole('manager', 'therapist'), async (c) => {
    const queueRaw = c.req.query('queue');
    let queue;
    try {
      queue = queueRaw && queueRaw.trim() !== '' ? SessionQueueSchema.parse(JSON.parse(queueRaw)) : undefined;
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.sessionGroupResults(c.req.param('sessionId'), queue);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.post('/api/games/session-links/:sessionId/revoke', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const data = await service.revokeSessionGroup(c.req.param('sessionId'), actor);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.post('/api/games/sessions/summary', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    let body;
    try {
      body = SessionSummaryRequestSchema.parse(await c.req.json<unknown>());
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.computeSessionSummary({ sessionIds: body.session_ids, persist: body.persist ?? true }, actor);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.post('/api/games/preview', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PreviewSchema.parse(await c.req.json<unknown>());
    return c.json({ data: await service.issuePreview(body.package_id, body.version, actor) }, 201);
  });

  app.get('/api/games/children/:childId/report', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const format = c.req.query('format') ?? 'json';
    await service.assertChildAccess(actor, c.req.param('childId'));
    await service.auditReportExport(c.req.param('childId'), format, actor);
    const report = await service.getChildReport(c.req.param('childId'));
    /* تمرین‌های مستقل تنها به خروجی html و csv می‌آیند؛ قالب JSON دست‌نخورده می‌ماند.
       شکست خواندن arcade بخش را خالی می‌کند و گزارش نشست‌ها را نمی‌شکند. */
    const arcadeRows = format === 'html' || format === 'csv'
      ? await service.arcadeResultsOfChildReport(c.req.param('childId')).catch(() => [] as ArcadeResultRow[])
      : [];
    if (c.req.query('format') === 'html') {
      return new Response(renderReportHtml(report, c.req.param('childId'), arcadeRows), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      });
    }
    if (c.req.query('format') === 'csv') {
      return new Response(reportToCsv(report, arcadeRows), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="games-report-${c.req.param('childId').slice(0, 8)}.csv"`,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow'
        }
      });
    }
    return c.json({ data: report }, 200);
  });

  app.get('/api/games/children/:childId/arcade-results', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    await service.assertChildAccess(getAuthContext(c), c.req.param('childId'));
    const rows = await service.arcadeResultsOfChild(c.req.param('childId'));
    return c.json({ data: rows }, 200, { 'Cache-Control': 'no-store' });
  });

  /* موج ۱۹ — گزارش پیشرفت و توصیه‌گر (§۴؛ نقش therapist/manager مثل مسیرهای همسایه) */

  app.get('/api/games/children/:childId/progress', requireRole('manager', 'therapist'), async (c) => {
    await service.assertChildAccess(getAuthContext(c), c.req.param('childId'));
    const rawWeeks = c.req.query('weeks');
    let weeks = 12;
    if (rawWeeks !== undefined && rawWeeks !== '') {
      const parsed = Number.parseInt(rawWeeks, 10);
      if (Number.isFinite(parsed)) weeks = parsed;
    }
    weeks = Math.min(26, Math.max(1, weeks));
    const data = await service.childProgressReport(c.req.param('childId'), weeks);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.get('/api/games/children/:childId/recommendations', requireRole('manager', 'therapist'), async (c) => {
    await service.assertChildAccess(getAuthContext(c), c.req.param('childId'));
    const data = await service.childRecommendations(c.req.param('childId'));
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  /* موتور جلسه درمانی — پیش‌نویس ترکیب جلسه با چرخش ماژول و پیوستگی پله.
     بدنه اختیاری: last_queue_refs (حداکثر ۶ شناسه جلسه پیش از حافظه کلاینت). صفر نوشتن در DB. */
  app.post('/api/games/children/:childId/session-engine', requireRole('manager', 'therapist'), async (c) => {
    await service.assertChildAccess(getAuthContext(c), c.req.param('childId'));
    let body: unknown = undefined;
    try {
      body = await c.req.json<unknown>();
    } catch {
      body = undefined;
    }
    const rawRefs = (body && typeof body === 'object' && !Array.isArray(body) && (body as { last_queue_refs?: unknown }).last_queue_refs) ?? [];
    const refs = sanitizeLastQueueRefs(rawRefs);
    const data = await service.childSessionEngine(c.req.param('childId'), refs);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.get('/api/students/:id/game-evidence', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    await assertStudentScope(createDb(c.env.DB), actor, c.req.param('id'));
    const data = await service.gameEvidenceOfChild(c.req.param('id'));
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });
}

export function registerGamesPublicRoutes(app: AppHono, service: GamesService): void {
  app.get('/m/:token', async (c) => {
    let model;
    try {
      model = await service.getState(c.req.param('token'));
    } catch {
      model = { state: 'expired' as const, missionRef: '', missionTitle: '', packageTitle: '', expiresAt: '' };
    }
    return new Response(renderGamesPage(model, c.req.param('token')), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': EMBEDDABLE_ACTIVITY_PAGE_CSP
      }
    });
  });

  const jsonHeaders = { 'Cache-Control': 'no-store' } as const;

  app.get('/play/preview/:token', async (c) => {
    const state = await service.previewState(c.req.param('token')).catch(() => null);
    const html = renderPreviewPage(state, state ? c.req.param('token') : '');
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': EMBEDDABLE_ACTIVITY_PAGE_CSP
      }
    });
  });

  app.get('/api/play/preview/:token/item/:n', async (c) => {
    try {
      const n = Number(c.req.param('n'));
      if (!Number.isInteger(n) || n < 0 || n > 1000) throw new ValidationError('موقعیت نامعتبر');
      return c.json({ data: await service.previewItem(c.req.param('token'), n) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/play/preview/:token/feedback', async (c) => {
    try {
      const body = PreviewFeedbackSchema.parse(await c.req.json<unknown>());
      return c.json({ data: await service.previewFeedback(c.req.param('token'), body.item_id, body.response ?? {}, body.rt_ms ?? null) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.get('/api/m/:token/state', async (c) => {
    try {
      return c.json({ data: await service.getState(c.req.param('token')) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/start', async (c) => {
    try {
      const body = await c.req.json<{ session_group_id?: unknown }>().catch(() => ({}) as { session_group_id?: unknown });
      const group = typeof body?.session_group_id === 'string' && body.session_group_id.trim() !== ''
        ? body.session_group_id.trim()
        : undefined;
      return c.json({ data: await service.start(c.req.param('token'), group) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.get('/api/m/:token/next-item', async (c) => {
    try {
      return c.json({ data: await service.nextItem(c.req.param('token')) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/attempts', async (c) => {
    try {
      const body = AttemptSchema.parse(await c.req.json<unknown>());
      return c.json({ data: await service.submitAttempt(c.req.param('token'), { ...body, response: body.response ?? {} }) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/finish', async (c) => {
    try {
      const body = FinishSchema.parse((await c.req.json<unknown>().catch(() => ({}))) ?? {});
      const data = await service.finish(c.req.param('token'), body.session_evidence ?? undefined, { waitUntil: waitUntilOf(c) });
      return c.json({ data }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/parent-gate', async (c) => {
    try {
      const body = await c.req.json<{ solve?: boolean }>().catch(() => ({}) as { solve?: boolean });
      return c.json({ data: await service.parentGate(c.req.param('token'), body?.solve === true) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/confirm', async (c) => {
    try {
      return c.json({ data: await service.confirm(c.req.param('token')) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/arcade/:token/results', async (c) => {
    try {
      const raw = await c.req.json<unknown>();
      /* موج ۱.۲۷.۱۷۹ — مُهرهای لایه زمان سروری و نگهبان RT فقط سمت سرور نوشته می‌شوند؛ هرچه کلاینت
         فرستاده باشد پیش از پارس کنار گذاشته می‌شود (حقیقت سرور، صفر اعتماد به مُهر کلاینت). */
      stripServerOwnedMetrics(raw);
      /* موج ۱.۲۷.۱۷۹ — RT نگهبان: سنجه زمانی بیرون بازه امن نال + مُهر ctx_rt_flag می‌شود
         و بارنامه کامل نشست می‌ماند؛ نگهبان کاری نداشت یا نال‌سازی پارس را نجات نداد →
         پارس اصلی با همان خطا (رفتار قبلی، fail-closed بی‌تغییر). */
      const guarded = sanitizeRtOutliers(raw);
      let body: ArcadeResultReportPayload;
      if (guarded) {
        body = guarded.payload as ArcadeResultReportPayload;
        if (guarded.flags.length > 0) {
          const flagKey = body.game_slug.startsWith('sd-') ? 'sd_ctx_rt_flag' : 'ctx_rt_flag';
          body = { ...body, metrics: { ...body.metrics, [flagKey]: guarded.flags.join(',') } as ArcadeResultReportPayload['metrics'] };
        }
      } else {
        body = ArcadeResultReportSchema.parse(raw) as ArcadeResultReportPayload;
      }
      // شاخه abandoned حداقلی است؛ سرویس metrics را فقط serialize می‌کند و ستون‌های جدول nullable هستند
      return c.json({ data: await service.arcadeResultReport(c.req.param('token'), body as ArcadeResultReportPayload) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });
}

function publicError(c: { json: (body: unknown, status: number, headers?: Record<string, string>) => Response }, err: unknown): Response {
  if (err instanceof AppError) {
    return c.json({ error: err.code, message: err.message }, err.status as 400 | 404 | 409, { 'Cache-Control': 'no-store' });
  }
  if (err instanceof ZodError) {
    return c.json(
      { error: 'VALIDATION_ERROR', message: 'ورودی نامعتبر است', details: err.issues.map((i) => ({ path: i.path.join('.'), message: faZodIssueMessage(i) })) },
      400,
      { 'Cache-Control': 'no-store' }
    );
  }
  if (err instanceof SyntaxError) {
    return c.json({ error: 'INVALID_JSON', message: 'بدنه درخواست JSON معتبر نیست' }, 400, { 'Cache-Control': 'no-store' });
  }
  return c.json({ error: 'INTERNAL_ERROR', message: 'خطای غیرمنتظره؛ لطفاً کمی بعد دوباره تلاش کنید' }, 500, { 'Cache-Control': 'no-store' });
}
