/* فید خانواده (گام ۲) — قرارداد سمت‌خواندن برندهٔ مسابقهٔ سه‌طرحی: ستون A «مینیمال معتبر»
   + تجربهٔ C «روزمرهٔ خانواده». صفر جدول تازه، صفر مهاجرت، صفر اندپوینت:
   رویدادها از جدول‌های کسب‌وکار (appointments/appointment_students، exercise_batches،
   exercise_submissions، arcade_results، report_snapshots) مشتق می‌شوند و همین توابع خالص
   هم پیام خلاصهٔ خانواده و هم آینهٔ کارمند را می‌سازند — یک منبع حقیقت، بدون امکان ناهماهنگی.
   همهٔ توابع خالص‌اند و بدون D1 آزمون می‌شوند (الگوی resolveProfileTab/sessionRowModel). */

import {
  addDaysYmd,
  faDigits,
  jalaliFullLabel,
  TEHRAN_OFFSET_MINUTES,
  tehranDayRange,
  tehranTimeLabel,
  tehranTodayYmd
} from '@core/shared';
import {
  FAMILY_FEED_AFTER_MINUTE,
  FAMILY_FEED_SETTINGS_KEY,
  FAMILY_FEED_WINDOW_DAYS
} from '@core/shared';

export type FamilyFeedEventKind = 'session' | 'exercise_sent' | 'exercise_submitted' | 'game_result' | 'report_issued';

export interface FamilyFeedEvent {
  kind: FamilyFeedEventKind;
  /** UTC ISO — فقط برای مرتب‌سازی؛ نمایش با tehranTimeLabel */
  timeIso: string;
  /** خط فارسی آماده (بدون ساعت ابتدای خط) */
  line: string;
}

export interface FeedDayGroup {
  ymd: string;
  dateLabel: string;
  events: FamilyFeedEvent[];
}

const GROUP_SESSIONS = 'جلسه‌ها:';
const GROUP_PRACTICE = 'تمرین و بازی:';
const GROUP_REPORTS = 'گزارش‌ها:';

/** برچسب فارسی وضعیت حضور جلسه (مقادیر appointment_students.attendance) */
export function attendanceFeedLabel(attendance: string | null | undefined): string {
  if (attendance === 'present') return 'حضور ثبت شد';
  if (attendance === 'late') return 'با تأخیر حاضر شد';
  if (attendance === 'absent') return 'غایب بود';
  return 'در انتظار ثبت حضور';
}

/** برچسب فارسی وضعیت پایان بازی — همان نگاشت game_result_reported در session-send.ts */
export function gameEndStateFa(endState: string | null | undefined): string {
  return endState === 'completed' ? 'کامل شد' : 'نیمه‌کاره';
}

/** کلید dedup خلاصهٔ روزانه — به‌ازای هر چت و هر دانش‌آموز در هر روز تهران */
export function familyDigestDedupKey(ymd: string, chatId: string, studentId: string): string {
  return `ffd:${ymd}:${chatId}:${studentId}`;
}

/** آیا ساعت ارسال خلاصهٔ امروز (۲۰:۰۰ تهران) گذشته و برای این روز هنوز فرستاده نشده؟ */
export function shouldFireFamilyFeed(now: Date, lastYmd: string | null): boolean {
  const shifted = new Date(now.getTime() + TEHRAN_OFFSET_MINUTES * 60 * 1000);
  const minutesOfDay = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  if (minutesOfDay < FAMILY_FEED_AFTER_MINUTE) return false;
  return lastYmd !== tehranTodayYmd(now);
}

/** گروه‌بندی رویدادهای یک روز به ترتیب نمایش؛ داخل هر گروه تازه‌ترین اول */
export function groupFeedEvents(events: FamilyFeedEvent[]): { sessions: FamilyFeedEvent[]; practice: FamilyFeedEvent[]; reports: FamilyFeedEvent[] } {
  const byTimeDesc = (a: FamilyFeedEvent, b: FamilyFeedEvent): number => b.timeIso.localeCompare(a.timeIso);
  const sessions = events.filter((e) => e.kind === 'session').sort(byTimeDesc);
  const practice = events.filter((e) => e.kind === 'exercise_sent' || e.kind === 'exercise_submitted' || e.kind === 'game_result').sort(byTimeDesc);
  const reports = events.filter((e) => e.kind === 'report_issued').sort(byTimeDesc);
  return { sessions, practice, reports };
}

/** بدنهٔ خلاصهٔ روزانه — گروه‌های خالی حذف می‌شوند؛ روز بی‌رویداد رشتهٔ تهی */
export function renderFamilyDigestBody(events: FamilyFeedEvent[]): string {
  const g = groupFeedEvents(events);
  const blocks: string[] = [];
  const bullet = (e: FamilyFeedEvent): string => `• ${faDigits(tehranTimeLabel(e.timeIso))} ${e.line}`;
  if (g.sessions.length > 0) {
    blocks.push([GROUP_SESSIONS, ...g.sessions.map(bullet)].join('\n'));
  }
  if (g.practice.length > 0) {
    blocks.push([GROUP_PRACTICE, ...g.practice.map(bullet)].join('\n'));
  }
  if (g.reports.length > 0) {
    blocks.push([GROUP_REPORTS, ...g.reports.map((e) => `• ${e.line}`)].join('\n'));
  }
  return blocks.join('\n\n');
}

/** پیام خلاصهٔ امروز برای خانواده — خروجی خالی یعنی این پیام اصلاً ساخته نشود */
export function renderDigestMessage(input: { studentName: string; ymd: string; clinicName: string; events: FamilyFeedEvent[] }): string {
  const body = renderFamilyDigestBody(input.events);
  if (body.length === 0) return '';
  const head = `خلاصهٔ امروز «${input.studentName}» — ${jalaliFullLabel(input.ymd)}`;
  return `${head}\n\n${body}\n\n— ${input.clinicName}`;
}

/** آرشیو «آخرین اخبار فرزند» برای فرمان بات — گروه‌بندی روزبه‌روز از تازه به کهن */
export function renderFeedArchive(input: { studentName: string; days: FeedDayGroup[]; clinicName: string }): string {
  const parts: string[] = [`آخرین اخبار «${input.studentName}» — ${faDigits(FAMILY_FEED_WINDOW_DAYS)} روز اخیر`];
  let added = 0;
  for (const day of input.days) {
    const body = renderFamilyDigestBody(day.events);
    if (body.length === 0) continue;
    parts.push('', `${day.dateLabel} —`, body);
    added += 1;
    if (added >= 7) break;
  }
  if (added === 0) {
    return `در ${faDigits(FAMILY_FEED_WINDOW_DAYS)} روز اخیر رویداد تازه‌ای برای «${input.studentName}» ثبت نشده است.\n\n— ${input.clinicName}`;
  }
  parts.push('', `— ${input.clinicName}`);
  return parts.join('\n');
}

/** بازهٔ UTC یک روز تهران — برای شرط‌های SQL (هم‌الگوی tehranRange ولی برای یک روز) */
export function feedDayBounds(ymd: string): { start: string; end: string } {
  return tehranDayRange(ymd);
}

/** روزهای پنجرهٔ آرشیو از کهن به تازه (برای پرس‌وجو) */
export function feedWindowYmds(todayYmd: string): string[] {
  const out: string[] = [];
  for (let i = FAMILY_FEED_WINDOW_DAYS - 1; i >= 0; i--) out.push(addDaysYmd(todayYmd, -i));
  return out;
}

/* خط‌های رویداد — جدا از پرس‌وجو تا با دادهٔ آزمون هم بی‌دیتابیس ساخته شوند */

export function sessionFeedLine(input: { staffName: string | null; attendance: string | null; deliveryMode: string | null }): string {
  const who = input.staffName && input.staffName.trim().length > 0 ? ` با ${input.staffName.trim()}` : '';
  const mode = input.deliveryMode === 'virtual' ? 'جلسهٔ مجازی' : 'جلسه';
  return `${mode}${who} — ${attendanceFeedLabel(input.attendance)}`;
}

export function exerciseSentFeedLine(title: string | null): string {
  return `تکلیف «${title && title.trim().length > 0 ? title.trim() : 'تمرین'}» ارسال شد`;
}

export function exerciseSubmittedFeedLine(title: string | null): string {
  return `تحویل تکلیف «${title && title.trim().length > 0 ? title.trim() : 'تمرین'}» ثبت شد`;
}

export function gameResultFeedLine(input: { gameTitle: string; endState: string | null; score: number | null }): string {
  const score = typeof input.score === 'number' && input.score > 0 ? ` — امتیاز ${faDigits(input.score)}` : '';
  return `بازی «${input.gameTitle}» ${gameEndStateFa(input.endState)}${score}`;
}

export function reportIssuedFeedLine(reportNo: string): string {
  return `گزارش دورهٔ مداخله صادر شد — شماره ${faDigits(reportNo)}`;
}

/* فید خانواده (گام ۲) — نرمال‌سازی ساعت ردیف‌های datetime اسکیولایت به ISO استاندارد (Date.parse امن؛
   رفتار وابسته به منطقهٔ زمانی میزبان شکسته می‌شود اگر رشتهٔ خام بماند) */
export function feedTimeIso(raw: string): string {
  if (raw.includes('T')) {
    return /[zZ]|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw}Z`;
  }
  return `${raw.replace(' ', 'T')}Z`;
}

/* قفل تنظیمات نگه‌دارندهٔ روزِ ارسال‌شده — کلید یکتا در جدول settings */
export const FEED_SETTINGS_KEY = FAMILY_FEED_SETTINGS_KEY;
