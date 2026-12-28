import { DashboardSummaryQuerySchema, DashboardTodayQuerySchema } from '@core/shared';
import type { AppBindings, AuthContext } from '@core/shared';
import { scoringBoardForEnv } from '@core/scoring/scoring.js';
import type { DashboardService } from './service';
import type { KnowledgeService } from '@domain/knowledge';
import type { AnnouncementService } from '@domain/announcements';
import type { WaitlistService } from '@domain/waitlist';
import type { AppointmentService } from '@domain/appointment-core';
import type { FollowUpsService } from '@domain/followups';

export interface DashboardKpiDeps {
  dashboard: DashboardService;
  knowledge: KnowledgeService;
  announcements: AnnouncementService;
  waitlist: WaitlistService;
  appointments: AppointmentService;
  followups: FollowUpsService;
}

export interface DashboardKpiQuery {
  date?: string;
  from: string;
  to: string;
  apptFrom?: string;
  apptTo?: string;
}

export interface DashboardKpiCall {
  url: string;
  headers: Headers;
  env: AppBindings;
}

export interface DashboardKpiService {
  getKpis(
    actor: AuthContext,
    query: DashboardKpiQuery,
    call: DashboardKpiCall
  ): Promise<{
    today: unknown;
    summary: unknown;
    goal: unknown;
    scoring: unknown;
    me: unknown;
    knowledge: unknown;
    announcements: unknown;
    waitlist: unknown;
    dayAppts: unknown;
    followups: unknown;
  }>;
}

export function createDashboardKpiService(deps: DashboardKpiDeps): DashboardKpiService {
  const { dashboard } = deps;

  async function getKpis(
    actor: AuthContext,
    query: DashboardKpiQuery,
    call: DashboardKpiCall
  ): Promise<{
    today: unknown;
    summary: unknown;
    goal: unknown;
    scoring: unknown;
    me: unknown;
    knowledge: unknown;
    announcements: unknown;
    waitlist: unknown;
    dayAppts: unknown;
    followups: unknown;
  }> {
    const role = actor.role;
    const isTherapist = role === 'therapist';
    const isOffice = role === 'manager' || role === 'secretary';

    const date = DashboardTodayQuerySchema.parse({ date: query.date || undefined }).date;
    const range = DashboardSummaryQuerySchema.parse({
      from: query.from || '',
      to: query.to || ''
    });

    const part = <T>(p: Promise<T>): Promise<T | null> => p.catch(() => null);

    const scoringP = part(scoringBoardForEnv(call.env as unknown as { DB: unknown }, 'month'));

    // داشبورد اعتبارسنجی (~۶ کوئری سنگین شامل اسکن ۵۰۰۰ پراپ) از بردار KPI جدا شد —
    // کلاینت آن را تنبل و مستقل از /api/validation-kpis و /api/case-audits می‌گیرد
    // (فقط مدیر، بعد از نقاشی داشبورد). بردار سریع می‌ماند و CPU/خواندن هر بار شدن نصف می‌شود.
    const [today, summary, goal, scoring, me, knowledge, announcements, waitlist, dayAppts, followups] =
      await Promise.all([
        isTherapist ? Promise.resolve(null) : part(dashboard.getTodayCards(date)),
        isTherapist ? Promise.resolve(null) : part(dashboard.getPeriodSummary(range.from, range.to)),
        isOffice ? part(dashboard.getScreeningGoal()) : Promise.resolve(null),
        scoringP,
        isTherapist && actor.staffId ? part(dashboard.getMyStats(actor.staffId)) : Promise.resolve(null),
        part(deps.knowledge.listPublished()),
        part(deps.announcements.listPanel()),
        isOffice ? part(deps.waitlist.list({})) : Promise.resolve(null),
        isOffice
          ? part(deps.appointments.list({ from: query.apptFrom || undefined, to: query.apptTo || undefined }))
          : Promise.resolve(null),
        isOffice ? part(deps.followups.list({ group: 'open' }, actor)) : Promise.resolve(null)
      ]);

    return { today, summary, goal, scoring, me, knowledge, announcements, waitlist, dayAppts, followups };
  }

  return { getKpis };
}
