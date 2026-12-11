import type { DbClient } from '@core/db';
import { ForbiddenError, NotFoundError } from '@core/errors';
import type { AuthContext } from './types';

export async function assertStudentScope(db: DbClient, actor: AuthContext, studentId: string): Promise<void> {
  if (actor.role === 'manager' || actor.role === 'secretary') return;
  const row = await db.queryOne<{ owner_staff_id: string | null }>(
    `SELECT owner_staff_id FROM students WHERE id = ?`,
    [studentId]
  );
  if (!row) throw new NotFoundError('دانش‌آموز');
  if (actor.role === 'therapist' && row.owner_staff_id === actor.staffId) return;
  const linked = await db.queryOne<{ student_id: string }>(
    `SELECT sas.student_id
       FROM appointments sa
       JOIN appointment_students sas ON sas.appointment_id = sa.id
      WHERE sa.staff_id = ? AND sas.student_id = ?`,
    [actor.staffId, studentId]
  );
  if (!linked) {
    throw new ForbiddenError('دسترسی به این دانش‌آموز فقط برای مدیر، منشی یا درمانگرِ مسئول پرونده مجاز است');
  }
}
