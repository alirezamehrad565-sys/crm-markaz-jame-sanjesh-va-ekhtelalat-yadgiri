import type { DbClient } from '@core/db';
import { IN_PARAM_CHUNK, inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import type { ConflictWarning } from '@core/shared';
import { findOverlaps } from './engine';
import type { ExistingAppointment, ProposedWindow } from './engine';

export interface ConflictEngineDeps {
  db: DbClient;
}

export interface ConflictEngine {
  checkOverlap(proposed: ProposedWindow): Promise<ConflictWarning[]>;
  findConflicts(staffId: string, from: string, to: string): Promise<ConflictWarning[]>;
  // یک SELECT برای همهٔ درمانگرها به‌جای یک SELECT به‌ازای هر درمانگر (داشبورد روزانه)
  findConflictsMany(staffIds: string[], from: string, to: string): Promise<Map<string, ConflictWarning[]>>;
}

interface AppointmentRow {
  id: string;
  staff_id: string;
  start_at: string;
  end_at: string;
  status: string;
}

function rowToExisting(row: AppointmentRow): ExistingAppointment {
  return {
    id: row.id,
    staffId: row.staff_id,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status
  };
}

export function createConflictEngine(deps: ConflictEngineDeps): ConflictEngine {
  const { db } = deps;

  // الگوریتم یکسان برای یک یا چند درمانگر: قضاوت هم‌پوشانی در JS روی ردیف‌های همان درمانگر
  function warningsForStaff(staffId: string, rowsOfStaff: AppointmentRow[]): ConflictWarning[] {
    const existing = rowsOfStaff.map(rowToExisting);
    const warnings: ConflictWarning[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < existing.length; i++) {
      const proposed: ProposedWindow = {
        staffId,
        startAt: existing[i].startAt,
        endAt: existing[i].endAt,
        excludeId: existing[i].id
      };
      const found = findOverlaps(existing, proposed);
      for (const w of found) {
        const key = [existing[i].id, w.appointmentId].sort().join('|');
        if (!seen.has(key)) {
          seen.add(key);
          warnings.push(w);
        }
      }
    }
    return warnings;
  }

  return {
    async checkOverlap(proposed: ProposedWindow): Promise<ConflictWarning[]> {
      const rows = await db.query<AppointmentRow>(
        `SELECT id, staff_id, start_at, end_at, status
           FROM appointments
          WHERE staff_id = ?
            AND start_at < ?
            AND end_at > ?
            AND status != 'cancelled'`,
        [proposed.staffId, proposed.endAt, proposed.startAt]
      );
      const existing = rows.map(rowToExisting);
      return findOverlaps(existing, proposed);
    },

    async findConflicts(staffId: string, from: string, to: string): Promise<ConflictWarning[]> {
      const map = await this.findConflictsMany([staffId], from, to);
      return map.get(staffId) ?? [];
    },

    async findConflictsMany(staffIds: string[], from: string, to: string): Promise<Map<string, ConflictWarning[]>> {
      const out = new Map<string, ConflictWarning[]>();
      const unique = [...new Set(staffIds)].filter(Boolean);
      if (unique.length === 0) return out;
      // قرارداد رسمی تکه‌بندی IN مخزن: IN_PARAM_CHUNK (۹۰) زیر سقف سخت ۱۰۰ متغیر D1
      const byStaff = new Map<string, AppointmentRow[]>();
      for (const chunk of inParamChunks(unique, IN_PARAM_CHUNK)) {
        const rows = await db.query<AppointmentRow>(
          `SELECT id, staff_id, start_at, end_at, status
             FROM appointments
            WHERE staff_id IN (${inPlaceholders(chunk.length)})
              AND start_at >= ?
              AND start_at <= ?
              AND status != 'cancelled'
            ORDER BY start_at`,
          [...chunk, from, to]
        );
        for (const r of rows) {
          let list = byStaff.get(r.staff_id);
          if (!list) {
            list = [];
            byStaff.set(r.staff_id, list);
          }
          list.push(r);
        }
      }
      for (const [sid, rowsOfStaff] of byStaff) {
        out.set(sid, warningsForStaff(sid, rowsOfStaff));
      }
      return out;
    }
  };
}
