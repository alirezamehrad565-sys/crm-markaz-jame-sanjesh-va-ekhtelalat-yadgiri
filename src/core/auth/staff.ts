import type { DbClient } from '@core/db';
import type { StaffRole } from '@core/shared';

export interface StaffRow {
  id: string;
  email: string;
  full_name: string;
  role: StaffRole;
  active: number;
}

const STAFF_COLS = 'id, email, full_name, COALESCE(role_ext, role) AS role, active';

// کش isolate برای lookup کارمند در authMiddleware: هر درخواست احرازشده یک بار staff را می‌خواند؛
// ردیف staff به‌ندرت تغییر می‌کند (ویرایش پروفایل/نقش/غیرفعال‌سازی فقط با اقدام مدیر) پس با TTL ۶۰ثانیه
// یک خواندن D1 از «هر درخواست» به «حداکثر هر دقیقه برای هر کارمند در هر ایزوله» می‌رسد.
// تباهی کش ≤۶۰ثانیه: تغییر نقش یا غیرفعال‌سازی کارمند حداکثر یک دقیقه دیرتر اعمال می‌شود — پذیرفته‌شده.
const STAFF_CACHE_TTL_MS = 60_000;
const staffByIdCache = new WeakMap<object, Map<string, { row: StaffRow | null; at: number }>>();
const staffByEmailCache = new WeakMap<object, Map<string, { row: StaffRow | null; at: number }>>();

function cachedStaff(
  cache: WeakMap<object, Map<string, { row: StaffRow | null; at: number }>>,
  db: D1Database,
  key: string,
  load: () => Promise<StaffRow | null>
): Promise<StaffRow | null> {
  let byKey = cache.get(db);
  if (!byKey) {
    byKey = new Map();
    cache.set(db, byKey);
  }
  const hit = byKey.get(key);
  const now = Date.now();
  if (hit && now - hit.at < STAFF_CACHE_TTL_MS) return Promise.resolve(hit.row);
  return load().then((row) => {
    byKey!.set(key, { row, at: now });
    return row;
  });
}

export function resolveStaffByEmail(db: D1Database, email: string): Promise<StaffRow | null> {
  return cachedStaff(staffByEmailCache, db, email, () =>
    db.prepare(`SELECT ${STAFF_COLS} FROM staff WHERE email = ? LIMIT 1`).bind(email).first<StaffRow>()
  );
}

export function getStaffById(db: D1Database, staffId: string): Promise<StaffRow | null> {
  return cachedStaff(staffByIdCache, db, staffId, () =>
    db.prepare(`SELECT ${STAFF_COLS} FROM staff WHERE id = ? LIMIT 1`).bind(staffId).first<StaffRow>()
  );
}

export function listStaff(db: DbClient, onlyActive = true): Promise<StaffRow[]> {
  const sql = onlyActive
    ? `SELECT ${STAFF_COLS} FROM staff WHERE active = 1 ORDER BY full_name`
    : `SELECT ${STAFF_COLS} FROM staff ORDER BY full_name`;
  return db.query<StaffRow>(sql, []);
}
