import { ConflictError, NotFoundError, ValidationError } from '@core/errors';
import { tehranMinuteWindow, tehranYmdOf, minuteToLabel } from '@core/shared';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import type { AuthContext } from '@core/shared';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { DbClient } from '@core/db';
import type { AssessmentBlock, AssessmentBlockCreateInput, AssessmentBlockDeps, AssessmentBlockPatchInput } from './types';

const newId = (): string => crypto.randomUUID();

interface BlockRow {
  id: string;
  block_date: string;
  start_minute: number;
  end_minute: number;
  therapist_ids: string;
  note: string | null;
  version: number;
  deleted_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function rowToBlock(r: BlockRow): AssessmentBlock {
  let therapistIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(r.therapist_ids ?? '[]');
    if (Array.isArray(parsed)) therapistIds = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    therapistIds = [];
  }
  return {
    id: r.id,
    date: r.block_date,
    startMinute: r.start_minute,
    endMinute: r.end_minute,
    therapistIds,
    note: r.note ?? null,
    version: r.version,
    createdBy: r.created_by ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

function tehranYmdsSpanned(startAt: string, endAt: string): string[] {
  const out = new Set<string>();
  out.add(tehranYmdOf(startAt));
  const innerEnd = new Date(Math.max(Date.parse(endAt) - 1, Date.parse(startAt))).toISOString();
  out.add(tehranYmdOf(innerEnd));
  return [...out];
}

export type AssessmentBlockConflictHit = { block: AssessmentBlock; kind: 'involved' | 'time_only' };

export async function findAssessmentBlockConflict(
  db: DbClient,
  window: { startAt: string; endAt: string },
  targetStaffId?: string
): Promise<AssessmentBlockConflictHit | null> {
  const startMs = Date.parse(window.startAt);
  const endMs = Date.parse(window.endAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
  for (const ymd of tehranYmdsSpanned(window.startAt, window.endAt)) {
    const rows = await db.query<BlockRow>(
      'SELECT * FROM assessment_blocks WHERE block_date = ? AND deleted_at IS NULL',
      [ymd]
    );
    for (const row of rows) {
      const blockWin = tehranMinuteWindow(ymd, row.start_minute, row.end_minute);
      const blockStart = Date.parse(blockWin.start);
      const blockEnd = Date.parse(blockWin.end);
      if (blockStart >= endMs || blockEnd <= startMs) continue;
      const block = rowToBlock(row);
      if (block.therapistIds.length > 0) {
        if (targetStaffId && block.therapistIds.includes(targetStaffId)) {
          return { block, kind: 'involved' };
        }
        continue;
      }
      return { block, kind: 'time_only' };
    }
  }
  return null;
}

export async function assertNoAssessmentBlockInRange(
  db: DbClient,
  window: { startAt: string; endAt: string },
  actor: AuthContext,
  targetStaffId?: string
): Promise<void> {
  const hit = await findAssessmentBlockConflict(db, window, targetStaffId);
  if (!hit) return;
  const when = `(${minuteToLabel(hit.block.startMinute)} تا ${minuteToLabel(hit.block.endMinute)})`;
  if (hit.kind === 'involved') {
    throw new ValidationError(
      `این بازه برای «سنجش» رزرو شده است ${when} — نوبت‌گیریِ درمانگرِ درگیر در این زمان ممکن نیست.`
    );
  }
  if (actor.role === 'manager' || actor.role === 'supervisor') return;
  throw new ValidationError(
    `این بازه برای «سنجش» رزرو شده است ${when} — ثبت یا جابه‌جایی نوبت در این زمان ممکن نیست؛ با مدیر هماهنگ کنید.`
  );
}

export function createAssessmentBlockService(deps: AssessmentBlockDeps) {
  const { db, audit, logger } = deps;

  const service = {
    async create(
      input: AssessmentBlockCreateInput,
      actor: AuthContext
    ): Promise<AssessmentBlock[]> {
      if (input.endMinute <= input.startMinute) {
        throw new ValidationError('پایان بازهٔ سنجش باید بعد از شروع آن باشد');
      }
      const therapistIds = [...new Set(input.therapistIds)];
      if (therapistIds.length > 0) {
        let knownCount = 0;
        for (const chunk of inParamChunks(therapistIds)) {
          const known = await db.query<{ id: string }>(
            `SELECT id FROM staff WHERE id IN (${inPlaceholders(chunk.length)})`,
            chunk
          );
          knownCount += known.length;
        }
        if (knownCount !== therapistIds.length) {
          throw new ValidationError('یک یا چند درمانگرِ درگیر در فهرست همکاران نیست');
        }
      }
      const now = new Date().toISOString();
      const created: AssessmentBlock[] = [];
      const perTherapistRows: string[][] = therapistIds.length > 0 ? therapistIds.map((t) => [t]) : [[]];
      await db.transaction(async (tx) => {
        for (const single of perTherapistRows) {
          const id = newId();
          await tx.execute(
            `INSERT INTO assessment_blocks (id, block_date, start_minute, end_minute, therapist_ids, note, version, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
            [id, input.date, input.startMinute, input.endMinute, JSON.stringify(single), input.note ?? null, actor.staffId, now, now]
          );
          await audit.logInTransaction(tx, {
            actorId: actor.staffId,
            action: 'assessment_block.create',
            resourceType: 'assessment_block',
            resourceId: id,
            changes: {
              date: { from: null, to: input.date },
              window: { from: null, to: `${minuteToLabel(input.startMinute)}-${minuteToLabel(input.endMinute)}` },
              therapist_ids: { from: null, to: single }
            }
          });
          created.push({
            id,
            date: input.date,
            startMinute: input.startMinute,
            endMinute: input.endMinute,
            therapistIds: single,
            note: input.note ?? null,
            version: 1,
            createdBy: actor.staffId,
            createdAt: now,
            updatedAt: now
          });
        }
      });
      logger.child('assessment-blocks').info('block.created', { date: input.date, cards: created.length });
      return created;
    },

    async update(
      id: string,
      patch: AssessmentBlockPatchInput,
      actor: AuthContext
    ): Promise<AssessmentBlock> {
      const row = await db.queryOne<BlockRow>(
        'SELECT * FROM assessment_blocks WHERE id = ? AND deleted_at IS NULL',
        [id]
      );
      if (!row) throw new NotFoundError('بلوک سنجش');
      if (row.version !== patch.version) {
        throw new ConflictError('این بازهٔ سنجش همین الان توسط کاربر دیگری تغییر کرد.', row.version);
      }

      const date = patch.date ?? row.block_date;
      const startMinute = patch.startMinute ?? row.start_minute;
      const endMinute = patch.endMinute ?? row.end_minute;
      if (endMinute <= startMinute) {
        throw new ValidationError('پایان بازهٔ سنجش باید بعد از شروع آن باشد');
      }
      const prevIds = rowToBlock(row).therapistIds;
      const therapistIds = patch.staffId !== undefined ? [patch.staffId] : prevIds;
      if (patch.staffId !== undefined) {
        const known = await db.queryOne<{ id: string }>('SELECT id FROM staff WHERE id = ?', [patch.staffId]);
        if (!known) throw new ValidationError('درمانگرِ مقصد در فهرست همکاران نیست');
      }
      const note =
        patch.note === undefined
          ? (row.note ?? null)
          : (patch.note ?? '').trim().length > 0
            ? (patch.note as string).trim()
            : null;
      const now = new Date().toISOString();

      const gate = await db.execute(
        `UPDATE assessment_blocks
           SET block_date = ?, start_minute = ?, end_minute = ?, therapist_ids = ?, note = ?, version = version + 1, updated_at = ?
         WHERE id = ? AND version = ? AND deleted_at IS NULL`,
        [date, startMinute, endMinute, JSON.stringify(therapistIds), note, now, id, patch.version]
      );
      const changes = gate?.meta?.changes;
      if ((typeof changes === 'number' ? changes : Number(changes ?? 0)) !== 1) {
        const fresh = await db.queryOne<{ version: number }>(
          'SELECT version FROM assessment_blocks WHERE id = ? AND deleted_at IS NULL',
          [id]
        );
        if (!fresh) throw new NotFoundError('بلوک سنجش');
        throw new ConflictError('این بازهٔ سنجش همین الان توسط کاربر دیگری تغییر کرد.', fresh.version);
      }
      await audit.log({
        actorId: actor.staffId,
        action: 'assessment_block.update',
        resourceType: 'assessment_block',
        resourceId: id,
        changes: {
          date: { from: row.block_date, to: date },
          window: {
            from: `${minuteToLabel(row.start_minute)}-${minuteToLabel(row.end_minute)}`,
            to: `${minuteToLabel(startMinute)}-${minuteToLabel(endMinute)}`
          },
          therapist_ids: { from: prevIds, to: therapistIds },
          note: { from: row.note, to: note }
        }
      });

      logger.child('assessment-blocks').info('block.updated', { id, movedDay: date !== row.block_date });
      const fresh = await db.queryOne<BlockRow>('SELECT * FROM assessment_blocks WHERE id = ?', [id]);
      return rowToBlock(fresh!);
    },

    async list(from?: string, to?: string): Promise<AssessmentBlock[]> {
      const rows = await db.query<BlockRow>(
        'SELECT * FROM assessment_blocks WHERE deleted_at IS NULL AND block_date >= ? AND block_date <= ? ORDER BY block_date, start_minute',
        [from ?? '0000-01-01', to ?? '9999-12-31']
      );
      return rows.map(rowToBlock);
    },

    async remove(id: string, actor: AuthContext): Promise<void> {
      const row = await db.queryOne<BlockRow>('SELECT * FROM assessment_blocks WHERE id = ? AND deleted_at IS NULL', [id]);
      if (!row) throw new NotFoundError('بلوک سنجش');
      const now = new Date().toISOString();
      await db.execute(
        `UPDATE assessment_blocks SET deleted_at = ?, updated_at = ?, version = version + 1 WHERE id = ?`,
        [now, now, id]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'assessment_block.remove',
        resourceType: 'assessment_block',
        resourceId: id,
        changes: {
          date: { from: row.block_date, to: row.block_date }
        }
      });
    }
  };
  return service;
}

export type { AssessmentBlockService } from './types';
