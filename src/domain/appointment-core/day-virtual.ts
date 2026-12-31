/* روز تعطیلی حضوری (۱.۳۰.۲۳ — طرح C برندهٔ مسابقهٔ سه‌طرحی): توابع خالص تبدیل گروهی
   نوبت‌های یک روز به مجازی/حضوری + ledger بازگشت در جدول settings (صفر مهاجرت، صفر کرون).
   همهٔ تصمیم‌ها بدون دیتابیس آزمون‌پذیرند — هم‌الگوی family-feed/pure.ts */

import type { DeliveryModeKey } from '@core/shared';

export interface DayDeliveryRow {
  id: string;
  status: string;
  deliveryMode: string | null;
}

export interface DayDeliveryPlan {
  total: number;
  toConvert: number;
  alreadyInTarget: number;
  cancelled: number;
  convertedIds: string[];
}

/* برنامهٔ تبدیل: لغوشده‌ها همیشه اسکیپ؛ از-قبل-هم‌حالت شمرده می‌شوند نه تبدیل */
export function planDayDelivery(rows: readonly DayDeliveryRow[], mode: DeliveryModeKey): DayDeliveryPlan {
  let toConvert = 0;
  let alreadyInTarget = 0;
  let cancelled = 0;
  const convertedIds: string[] = [];
  for (const r of rows) {
    if (r.status === 'cancelled') {
      cancelled += 1;
      continue;
    }
    if ((r.deliveryMode ?? 'in_person') === mode) {
      alreadyInTarget += 1;
      continue;
    }
    toConvert += 1;
    convertedIds.push(r.id);
  }
  return { total: rows.length, toConvert, alreadyInTarget, cancelled, convertedIds };
}

/* ledger روز در جدول settings — کلید واحد بر روز تهران؛ حالت معکوس هم ثبت می‌شود
   تا بازگشتِ بازگشت ممکن باشد (merge بر حالت یکسان، جایگزینی بر تغییر حالت) */
export const DAY_VIRTUAL_FLAG_PREFIX = 'virtual_day:';

export function dayVirtualFlagKey(ymd: string): string {
  return `${DAY_VIRTUAL_FLAG_PREFIX}${ymd}`;
}

export interface DayVirtualFlag {
  mode: DeliveryModeKey;
  ids: string[];
  staffId: string | null;
  notify: boolean;
  at: string;
  by: string;
}

export function parseDayVirtualFlag(raw: unknown): DayVirtualFlag | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object') return null;
  const rec = obj as Record<string, unknown>;
  if (rec.mode !== 'virtual' && rec.mode !== 'in_person') return null;
  if (!Array.isArray(rec.ids)) return null;
  const ids = [...new Set(rec.ids.filter((v): v is string => typeof v === 'string' && v.length > 0))];
  if (rec.staffId !== null && rec.staffId !== undefined && typeof rec.staffId !== 'string') return null;
  return {
    mode: rec.mode,
    ids,
    staffId: typeof rec.staffId === 'string' ? rec.staffId : null,
    notify: rec.notify === undefined ? true : rec.notify === true,
    at: typeof rec.at === 'string' ? rec.at : '',
    by: typeof rec.by === 'string' ? rec.by : ''
  };
}

export function mergeDayVirtualFlag(existing: DayVirtualFlag | null, next: DayVirtualFlag): DayVirtualFlag {
  if (!existing || existing.mode !== next.mode) return next;
  const ids = [...new Set([...existing.ids, ...next.ids])];
  return {
    mode: next.mode,
    ids,
    /* دامنهٔ ادغام‌شده: اگر هر دو نوبتِ یک درمانگر بود همان درمانگر، وگرنه کل مرکز */
    staffId: existing.staffId !== null && existing.staffId === next.staffId ? existing.staffId : null,
    notify: existing.notify || next.notify,
    at: next.at,
    by: next.by
  };
}

/* کلید dedup پایدار اعلان خانواده — اجرای دوبارهٔ همان روز پیام تکراری نمی‌سازد */
export function dayDeliveryDedupKey(kind: 'conv' | 'rev', ymd: string, chatId: string): string {
  return `vd:${kind}:${ymd}:${chatId}`;
}

export function isPastYmd(ymd: string, todayYmd: string): boolean {
  return ymd < todayYmd;
}

/* گارد بازگشت: فلگ کل‌مرکز فقط با دفتر باز می‌شود؛ فلگ درمانگر با خودش یا دفتر */
export function flagScopeAllowsUndo(
  flagStaffId: string | null,
  actorRole: string,
  actorStaffId: string
): boolean {
  if (actorRole === 'manager' || actorRole === 'secretary') return true;
  if (actorRole === 'therapist') return flagStaffId !== null && flagStaffId === actorStaffId;
  return false;
}
