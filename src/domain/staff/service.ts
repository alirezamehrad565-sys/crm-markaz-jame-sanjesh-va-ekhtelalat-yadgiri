import type { AuthContext, StaffRole } from '@core/shared';
import { hashPassword } from '@core/auth';
import { ConflictError, NotFoundError } from '@core/errors';
import type { StaffDeps, StaffMember, NewStaffInput, UpdateStaffInput, StaffService } from './types';

interface StaffRow {
  id: string;
  email: string;
  full_name: string;
  role: StaffRole;
  role_ext: string | null;
  active: number;
  notify_enabled: number;
  phone: string | null;
  national_id: string | null;
  username: string | null;
  created_at: string;
}

const STAFF_COLS =
  'id, email, full_name, COALESCE(role_ext, role) AS role, active, notify_enabled, phone, national_id, username, role_ext, created_at';

function roleToColumns(role: StaffRole): { role: string; roleExt: string | null } {
  return role === 'supervisor'
    ? { role: 'secretary', roleExt: 'supervisor' }
    : { role, roleExt: null };
}

function rowToMember(row: StaffRow): StaffMember {
  return {
    id: row.id,
    fullName: row.full_name,
    role: row.role,
    active: row.active === 1,
    notifyEnabled: row.notify_enabled === 1,
    phone: row.phone,
    nationalId: row.national_id,
    username: row.username,
    email: row.email,
    createdAt: row.created_at
  };
}

function syntheticEmail(): string {
  const rnd = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `auto-${rnd}@local`;
}

export function createStaffService(deps: StaffDeps): StaffService {
  const { db, audit, logger } = deps;

  return {
    async list(filters: { active?: boolean }): Promise<StaffMember[]> {
      const where = filters.active === undefined ? '' : filters.active ? 'WHERE active = 1' : 'WHERE active = 0';
      const rows = await db.query<StaffRow>(
        `SELECT ${STAFF_COLS} FROM staff ${where} ORDER BY full_name`,
        []
      );
      return rows.map(rowToMember);
    },

    async getById(id: string): Promise<StaffMember | null> {
      const row = await db.queryOne<StaffRow>(`SELECT ${STAFF_COLS} FROM staff WHERE id = ?`, [id]);
      return row ? rowToMember(row) : null;
    },

    async create(input: NewStaffInput, actor: AuthContext): Promise<StaffMember> {
      const username = input.username.trim();
      const nationalId = (input.nationalId ?? '').trim() || null;
      const phone = (input.phone ?? '').trim() || null;

      const dupUser = await db.queryOne<{ id: string }>(
        `SELECT id FROM staff WHERE lower(trim(username)) = lower(?)`,
        [username]
      );
      if (dupUser) throw new ConflictError('این نام کاربری قبلاً گرفته شده است');

      if (nationalId) {
        const dupNid = await db.queryOne<{ id: string }>(
          `SELECT id FROM staff WHERE national_id = ?`,
          [nationalId]
        );
        if (dupNid) throw new ConflictError('این کد ملی قبلاً ثبت شده است');
      }

      const passwordHash = await hashPassword(
        input.password?.trim() ? input.password.trim() : crypto.randomUUID() + crypto.randomUUID()
      );
      const id = crypto.randomUUID();
      const email = syntheticEmail();

      await db.transaction(async (tx) => {
        const roleCols = roleToColumns(input.role);
        await tx.execute(
          `INSERT INTO staff (id, email, full_name, role, role_ext, phone, national_id, username, password_hash)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, email, input.fullName.trim(), roleCols.role, roleCols.roleExt, phone, nationalId, username, passwordHash]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'staff.create',
          resourceType: 'staff',
          resourceId: id,
          changes: {
            full_name: { from: null, to: input.fullName.trim() },
            username: { from: null, to: username },
            phone: { from: null, to: phone },
            role: { from: null, to: input.role }
          }
        });
      });
      logger.child('staff').info('staff.created', { role: input.role });
      const created = await this.getById(id);
      return created as StaffMember;
    },

    async update(id: string, patch: UpdateStaffInput, actor: AuthContext): Promise<StaffMember> {
      return db.transaction(async (tx) => {
        const row = await tx.queryOne<StaffRow>(`SELECT ${STAFF_COLS} FROM staff WHERE id = ?`, [id]);
        if (!row) throw new NotFoundError('کارمند');
        if (patch.role !== undefined && patch.role !== row.role && id === actor.staffId) {
          throw new ConflictError('تغییر نقش خودتان از این صفحه مجاز نیست — با حساب مدیر دیگری انجام دهید');
        }
        if (patch.role !== undefined && row.role === 'manager' && patch.role !== 'manager') {
          const others = await tx.queryOne<{ n: number }>(
            `SELECT COUNT(*) AS n FROM staff WHERE role = 'manager' AND active = 1 AND id != ?`,
            [id]
          );
          if (!others || others.n === 0) throw new ConflictError('آخرین مدیر فعال مرکز را نمی‌توان از مدیریت تنزل داد');
        }

        const changes: Record<string, { from: unknown; to: unknown }> = {};
        const setMap: [string, unknown, unknown][] = [];
        let roleOverride: StaffRole | null = null;

        if (patch.username !== undefined && patch.username.trim().toLowerCase() !== (row.username ?? '').toLowerCase()) {
          const username = patch.username.trim();
          const dup = await tx.queryOne<{ id: string }>(
            `SELECT id FROM staff WHERE lower(trim(username)) = lower(?) AND id != ?`,
            [username, id]
          );
          if (dup) throw new ConflictError('این نام کاربری قبلاً گرفته شده است');
          setMap.push(['username', username, row.username]);
        }
        if (patch.nationalId !== undefined) {
          const nationalId = patch.nationalId.trim() || null;
          if (nationalId !== (row.national_id ?? null)) {
            if (nationalId) {
              const dup = await tx.queryOne<{ id: string }>(
                `SELECT id FROM staff WHERE national_id = ? AND id != ?`,
                [nationalId, id]
              );
              if (dup) throw new ConflictError('این کد ملی قبلاً ثبت شده است');
            }
            setMap.push(['national_id', nationalId, row.national_id]);
          }
        }
        if (patch.phone !== undefined) {
          const phone = patch.phone.trim() || null;
          if (phone !== (row.phone ?? null)) {
            setMap.push(['phone', phone, row.phone]);
          }
        }
        if (patch.fullName !== undefined && patch.fullName.trim() !== row.full_name) {
          setMap.push(['full_name', patch.fullName.trim(), row.full_name]);
        }
        if (patch.role !== undefined && patch.role !== row.role) {
          const roleCols = roleToColumns(patch.role);
          setMap.push(['role', roleCols.role, row.role]);
          setMap.push(['role_ext', roleCols.roleExt, row.role_ext]);
          roleOverride = patch.role;
        }
        if (patch.notifyEnabled !== undefined && patch.notifyEnabled !== (row.notify_enabled === 1)) {
          setMap.push(['notify_enabled', patch.notifyEnabled ? 1 : 0, row.notify_enabled]);
        }

        if (patch.password !== undefined && patch.password.trim() !== '') {
          const passwordHash = await hashPassword(patch.password.trim());
          await tx.execute(`UPDATE staff SET password_hash = ? WHERE id = ?`, [passwordHash, id]);
          await tx.execute(
            `UPDATE auth_sessions SET revoked_at = ? WHERE staff_id = ? AND revoked_at IS NULL`,
            [new Date().toISOString(), id]
          );
          changes.password = { from: '••••', to: '••••' };
        }

        if (setMap.length > 0) {
          const sets = setMap.map(([col]) => `${col} = ?`).join(', ');
          await tx.execute(`UPDATE staff SET ${sets} WHERE id = ?`, [...setMap.map(([, v]) => v), id]);
          for (const [col, to, from] of setMap) changes[col] = { from, to };
        }

        if (Object.keys(changes).length > 0) {
          await audit.logInTransaction(tx, {
            actorId: actor.staffId,
            action: 'staff.update',
            resourceType: 'staff',
            resourceId: id,
            changes
          });
        }

        const merged: StaffRow = { ...row };
        for (const [col, to] of setMap) (merged as unknown as Record<string, unknown>)[col] = to;
        if (roleOverride) merged.role = roleOverride;
        return rowToMember(merged);
      });
    },

    async setActive(id: string, active: boolean, actor: AuthContext): Promise<StaffMember> {
      return db.transaction(async (tx) => {
        const row = await tx.queryOne<StaffRow>(`SELECT ${STAFF_COLS} FROM staff WHERE id = ?`, [id]);
        if (!row) throw new NotFoundError('کارمند');
        if (row.active === (active ? 1 : 0)) {
          throw new ConflictError(active ? 'کارمند قبلاً فعال است' : 'کارمند قبلاً غیرفعال شده است');
        }
        if (!active && row.id === actor.staffId) {
          throw new ConflictError('غیرفعال کردن کاربر جاری مجاز نیست');
        }

        await tx.execute(`UPDATE staff SET active = ? WHERE id = ?`, [active ? 1 : 0, id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: active ? 'staff.activate' : 'staff.deactivate',
          resourceType: 'staff',
          resourceId: id,
          changes: { active: { from: row.active, to: active ? 1 : 0 } }
        });
        logger.child('staff').info(active ? 'staff.activated' : 'staff.deactivated');
        return rowToMember({ ...row, active: active ? 1 : 0 });
      });
    },

    async remove(id: string, actor: AuthContext): Promise<void> {
      await db.transaction(async (tx) => {
        const row = await tx.queryOne<StaffRow>(`SELECT ${STAFF_COLS} FROM staff WHERE id = ?`, [id]);
        if (!row) throw new NotFoundError('کارمند');
        if (id === actor.staffId) {
          throw new ConflictError('حذف حساب خودتان ممکن نیست — از مدیر دیگر بخواهید');
        }

        if (row.role === 'manager' && row.active === 1) {
          const managers = await tx.queryOne<{ cnt: number }>(
            `SELECT COUNT(*) AS cnt FROM staff WHERE role = 'manager' AND active = 1`,
            []
          );
          if ((managers?.cnt ?? 0) <= 1) {
            throw new ConflictError('آخرین مدیر فعال مرکز حذف نمی‌شود — ابتدا مدیر دیگری تعیین کنید');
          }
        }

        const refs: Array<[string, string, number]> = [
          ['نوبت', `SELECT COUNT(*) AS cnt FROM appointments WHERE staff_id = ?`, 1],
          ['بازهٔ کاری', `SELECT COUNT(*) AS cnt FROM working_hours WHERE staff_id = ?`, 1],
          ['حضور همکار', `SELECT COUNT(*) AS cnt FROM staff_attendance WHERE staff_id = ?`, 1],
          ['مسئول پرونده', `SELECT COUNT(*) AS cnt FROM students WHERE owner_staff_id = ?`, 1],
          ['کار روزانه', `SELECT COUNT(*) AS cnt FROM todos WHERE assigner_id = ? OR assignee_id = ?`, 2],
          ['پیگیری', `SELECT COUNT(*) AS cnt FROM followups WHERE assignee_id = ? OR created_by = ?`, 2],
          ['متقاضی ثبت‌شده', `SELECT COUNT(*) AS cnt FROM waitlist WHERE created_by = ? AND deleted_at IS NULL`, 1],
          ['رویداد پرونده', `SELECT COUNT(*) AS cnt FROM case_events WHERE staff_id = ?`, 1],
          ['اعلان', `SELECT COUNT(*) AS cnt FROM announcements WHERE created_by = ?`, 1],
          ['تمرین', `SELECT COUNT(*) AS cnt FROM exercises WHERE created_by = ?`, 1],
          ['کلید API', `SELECT COUNT(*) AS cnt FROM api_keys WHERE created_by = ?`, 1],
          ['توضیح روز کاری', `SELECT COUNT(*) AS cnt FROM day_notes WHERE created_by = ?`, 1]
        ];
        for (const [label, sql, paramCount] of refs) {
          const hit = await tx.queryOne<{ cnt: number }>(sql, Array(paramCount).fill(id));
          if ((hit?.cnt ?? 0) > 0) {
            throw new ConflictError(`«${row.full_name}» سابقهٔ ${label} دارد و حذف نمی‌شود — از «غیرفعال‌سازی» استفاده کنید`);
          }
        }

        await tx.execute(`DELETE FROM staff WHERE id = ?`, [id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'staff.delete',
          resourceType: 'staff',
          resourceId: id,
          changes: { full_name: { from: row.full_name, to: null }, role: { from: row.role, to: null } }
        });
      });
      logger.child('staff').info('staff.deleted', { id });
    }
  };
}
