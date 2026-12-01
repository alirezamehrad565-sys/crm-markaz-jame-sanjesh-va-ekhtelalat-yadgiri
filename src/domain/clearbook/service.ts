import type { AuthContext, ClearbookPlanStatus } from '@core/shared';
import {
  ALLOWED_FILE_MIME_TYPES,
  CLEARBOOK_ATTACHMENTS_PER_ENTRY_MAX,
  CLEARBOOK_ENTRY_PAGE_MAX,
  CLEARBOOK_ENTRY_PAGE_SIZE,
  CLEARBOOK_FILES_PER_UPLOAD_MAX,
  MAX_EXERCISE_PANEL_FILE_BYTES,
  faDigits
} from '@core/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { DbClient } from '@core/db';
import type { ObjectStore } from '@core/storage';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { createAttachmentSuite } from '@core/db/attachment-suite';
import { sanitizeFilename } from '@core/shared';
import {
  buildSeedPlans,
  dedupeTags,
  escapeLike,
  schoolYearOfYmd,
  normalizeTag,
  shiftYmdByJalaliYears
} from './pure';
import type {
  ClearbookAttachmentMeta,
  ClearbookEntryRecord,
  ClearbookEntryListOpts,
  ClearbookFileBytesInput,
  ClearbookNewEntryInput,
  ClearbookNewPlanInput,
  ClearbookPlanRecord,
  ClearbookService,
  ClearbookUpdateEntryInput,
  ClearbookUpdatePlanInput
} from './types';


interface EntryRow {
  id: string;
  plan_id: string | null;
  title: string;
  body: string;
  event_date: string;
  created_by: string;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

interface AttachmentRow {
  id: string;
  entry_id: string;
  file_key: string;
  file_name: string;
  file_mime: string;
  file_size: number;
  kind: 'image' | 'doc';
  caption: string | null;
  created_at: string;
}

interface PlanRow {
  id: string;
  title: string;
  admin_actions: string;
  center_actions: string;
  from_date: string;
  to_date: string | null;
  status: string;
  tag: string | null;
  sort_order: number;
  created_by: string;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

const ENTRY_COLS = `e.id, e.plan_id, e.title, e.body, e.event_date, e.created_by,
       s.full_name AS created_by_name, e.created_at, e.updated_at`;

const PLAN_COLS = `p.id, p.title, p.admin_actions, p.center_actions, p.from_date, p.to_date,
       p.status, p.tag, p.sort_order, p.created_by, s.full_name AS created_by_name,
       p.created_at, p.updated_at`;

function sizeLimitMessage(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  const label = mb >= 1 ? `${faDigits(String(Math.round(mb)))} مگابایت` : `${faDigits(String(Math.round(bytes / 1024)))} کیلوبایت`;
  return `حجم فایل بیش از ${label} است`;
}

export interface ClearbookDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  storage: ObjectStore;
}

export function createClearbookService(deps: ClearbookDeps): ClearbookService {
  const { db, audit, logger, storage } = deps;
  const log = logger.child('clearbook');

  function assertOffice(actor: AuthContext): void {
    if (actor.role !== 'manager' && actor.role !== 'secretary') {
      throw new ForbiddenError('کلر بوک فقط برای دفتر مرکز (مدیر/منشی) فعال است');
    }
  }


  function rowToEntry(row: EntryRow, tags: string[], attachments: ClearbookAttachmentMeta[]): ClearbookEntryRecord {
    return {
      id: row.id,
      planId: row.plan_id,
      title: row.title,
      body: row.body ?? '',
      eventDate: row.event_date,
      tags,
      attachments,
      createdByName: row.created_by_name ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  function rowToPlan(row: PlanRow, evidence: ClearbookPlanRecord['evidence']): ClearbookPlanRecord {
    return {
      id: row.id,
      title: row.title,
      adminActions: row.admin_actions ?? '',
      centerActions: row.center_actions ?? '',
      fromDate: row.from_date,
      toDate: row.to_date,
      status: (row.status as ClearbookPlanStatus) ?? 'planned',
      tag: row.tag,
      sortOrder: row.sort_order,
      evidence,
      createdByName: row.created_by_name ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async function tagsOfEntries(entryIds: string[]): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (entryIds.length === 0) return map;
    const rows: { entry_id: string; tag: string }[] = [];
    for (const chunk of inParamChunks(entryIds)) {
      rows.push(...await db.query<{ entry_id: string; tag: string }>(
        `SELECT entry_id, tag FROM clearbook_entry_tags WHERE entry_id IN (${inPlaceholders(chunk.length)}) ORDER BY rowid`,
        chunk
      ));
    }
    for (const r of rows) {
      const list = map.get(r.entry_id) ?? [];
      list.push(r.tag);
      map.set(r.entry_id, list);
    }
    return map;
  }

  async function attachmentsOfEntries(entryIds: string[]): Promise<Map<string, ClearbookAttachmentMeta[]>> {
    const map = new Map<string, ClearbookAttachmentMeta[]>();
    if (entryIds.length === 0) return map;
    const rows: AttachmentRow[] = [];
    for (const chunk of inParamChunks(entryIds)) {
      rows.push(...await db.query<AttachmentRow>(
        `SELECT id, entry_id, file_key, file_name, file_mime, file_size, kind, caption, created_at
           FROM clearbook_attachments WHERE entry_id IN (${inPlaceholders(chunk.length)}) ORDER BY created_at, rowid`,
        chunk
      ));
    }
    for (const r of rows) {
      const list = map.get(r.entry_id) ?? [];
      list.push({ id: r.id, filename: r.file_name, mime: r.file_mime, size: r.file_size, kind: r.kind, caption: r.caption });
      map.set(r.entry_id, list);
    }
    return map;
  }

  async function getEntryRow(id: string): Promise<EntryRow | null> {
    return db.queryOne<EntryRow>(
      `SELECT ${ENTRY_COLS} FROM clearbook_entries e JOIN staff s ON s.id = e.created_by WHERE e.id = ?`,
      [id]
    );
  }

  async function getPlanRow(id: string): Promise<PlanRow | null> {
    return db.queryOne<PlanRow>(
      `SELECT ${PLAN_COLS} FROM clearbook_plans p JOIN staff s ON s.id = p.created_by WHERE p.id = ?`,
      [id]
    );
  }

  async function getEntryRecord(id: string): Promise<ClearbookEntryRecord | null> {
    const row = await getEntryRow(id);
    if (!row) return null;
    const [tags, atts] = await Promise.all([tagsOfEntries([id]), attachmentsOfEntries([id])]);
    return rowToEntry(row, tags.get(id) ?? [], atts.get(id) ?? []);
  }

  async function getPlanRecord(row: PlanRow): Promise<ClearbookPlanRecord> {
    const countRow = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM clearbook_entries WHERE plan_id = ?`,
      [row.id]
    );
    const thumbRows = await db.query<{ file_id: string; entry_id: string }>(
      `SELECT a.id AS file_id, a2.id AS entry_id
         FROM clearbook_attachments a
         JOIN clearbook_entries a2 ON a2.id = a.entry_id
        WHERE a2.plan_id = ? AND a.kind = 'image'
        ORDER BY a.created_at DESC, a.rowid DESC
        LIMIT 3`,
      [row.id]
    );
    return rowToPlan(row, { count: countRow?.n ?? 0, thumbs: thumbRows.map((t) => ({ entryId: t.entry_id, fileId: t.file_id })) });
  }


  function validatePrepared(file: { filename: string; mimeType: string; size: number }): { filename: string; mime: string; kind: 'image' | 'doc' } {
    const mime = String(file.mimeType ?? '').toLowerCase();
    if (!(ALLOWED_FILE_MIME_TYPES as readonly string[]).includes(mime)) {
      throw new ValidationError('نوع فایل مجاز نیست — فقط تصویر (JPG/PNG/WebP) و سند (PDF/Word/Excel/متن)');
    }
    const filename = sanitizeFilename(file.filename);
    if (!filename) throw new ValidationError('نام فایل نامعتبر است');
    if (!Number.isFinite(file.size) || file.size <= 0) throw new ValidationError('محتوای فایل خالی است');
    if (file.size > Math.min(storage.maxObjectBytes, MAX_EXERCISE_PANEL_FILE_BYTES)) {
      throw new ValidationError(sizeLimitMessage(MAX_EXERCISE_PANEL_FILE_BYTES));
    }
    return { filename, mime, kind: mime.startsWith('image/') ? 'image' : 'doc' };
  }

  async function assertEntryExists(id: string): Promise<EntryRow> {
    const row = await getEntryRow(id);
    if (!row) throw new NotFoundError('رویداد کلر بوک');
    return row;
  }

  async function assertAttachment(entryId: string, fileId: string): Promise<AttachmentRow> {
    const att = await db.queryOne<AttachmentRow>(
      `SELECT id, entry_id, file_key, file_name, file_mime, file_size, kind, caption, created_at
         FROM clearbook_attachments WHERE id = ? AND entry_id = ?`,
      [fileId, entryId]
    );
    if (!att) throw new NotFoundError('فایل رویداد');
    return att;
  }

  function assertPlanRange(fromDate: string, toDate: string | null): void {
    if (toDate && toDate < fromDate) throw new ValidationError('بازهٔ زمانی فاز نامعتبر است — «تا» نباید قبل از «از» باشد');
  }

  const attachments = createAttachmentSuite<ClearbookEntryRecord>({
    db,
    storage,
    audit,
    log,
    guard: assertOffice,
    assertOwner: async (id) => {
      const row = await getEntryRow(id);
      if (!row) throw new NotFoundError('رویداد کلر بوک');
      return row;
    },
    reload: async (id) => (await getEntryRecord(id)) as ClearbookEntryRecord,
    prefix: 'clearbook',
    table: 'clearbook_attachments',
    ownerTable: 'clearbook_entries',
    ownerColumn: 'entry_id',
    selectColumns: 'id, entry_id, file_key, file_name, file_mime, file_size, kind, caption, created_at',
    ownerMissingMessage: 'رویداد کلر بوک',
    fileMissingMessage: 'فایل رویداد',
    resourceType: 'clearbook_entry',
    actions: { add: 'clearbook.entry.files.added', begin: 'clearbook.entry.file.upload.began', delete: 'clearbook.entry.file.deleted' },
    events: { add: 'clearbook.entry.files.added', begin: 'clearbook.entry.file.upload.began', complete: 'clearbook.entry.files.chunked.completed', delete: 'clearbook.entry.file.deleted' },
    perUploadMax: CLEARBOOK_FILES_PER_UPLOAD_MAX,
    countMax: CLEARBOOK_ATTACHMENTS_PER_ENTRY_MAX,
    countNoun: 'رویداد',
    formatCount: String,
    enforceCountOnAdd: true,
    prepare: (f) => {
      const v = validatePrepared(f);
      return {
        filename: v.filename,
        mime: v.mime,
        size: f.size,
        segments: f.segments,
        extra: [v.kind],
        auditChanges: {
          filename: { from: null, to: v.filename },
          kind: { from: null, to: v.kind },
          sizeBytes: { from: null, to: f.size }
        }
      };
    },
    insertExtra: { columns: ', kind', valuesOf: (p) => p.extra ?? [] },
    onStorageDeleteError: (err, key) => {
      log.warn('clearbook.attachment.storage.delete.failed', { key, error: err instanceof Error ? err.message : String(err) });
    }
  });

  return {

    async listEntries(opts) {
      const limit = Math.min(Math.max(1, opts.limit || CLEARBOOK_ENTRY_PAGE_SIZE), CLEARBOOK_ENTRY_PAGE_MAX);
      const where: string[] = [];
      const params: unknown[] = [];
      if (opts.from) { where.push('e.event_date >= ?'); params.push(opts.from); }
      if (opts.to) { where.push('e.event_date <= ?'); params.push(opts.to); }
      if (opts.planId) { where.push('e.plan_id = ?'); params.push(opts.planId); }
      if (opts.tag) {
        where.push(`EXISTS (SELECT 1 FROM clearbook_entry_tags t WHERE t.entry_id = e.id AND t.tag = ?)`);
        params.push(normalizeTag(opts.tag));
      }
      if (opts.q) {
        const like = `%${escapeLike(opts.q)}%`;
        where.push(`(e.title LIKE ? ESCAPE '\\' OR e.body LIKE ? ESCAPE '\\')`);
        params.push(like, like);
      }
      const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
      const rows = await db.query<EntryRow>(
        `SELECT ${ENTRY_COLS} FROM clearbook_entries e JOIN staff s ON s.id = e.created_by
          ${whereSql}
          ORDER BY e.event_date ASC, e.created_at ASC, e.id ASC
          LIMIT ${limit + 1} OFFSET ${Math.max(0, opts.offset)}`,
        params
      );
      const hasMore = rows.length > limit;
      const page = rows.slice(0, limit);
      const ids = page.map((r) => r.id);
      const [tagMap, attMap] = await Promise.all([tagsOfEntries(ids), attachmentsOfEntries(ids)]);
      return {
        items: page.map((r) => rowToEntry(r, tagMap.get(r.id) ?? [], attMap.get(r.id) ?? [])),
        hasMore
      };
    },

    async getEntry(id) {
      return getEntryRecord(id);
    },

    async createEntry(input, actor) {
      assertOffice(actor);
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const tags = dedupeTags(input.tags ?? []);
      if (input.planId) await assertPlanExists(input.planId);
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO clearbook_entries (id, plan_id, title, body, event_date, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, input.planId, input.title, input.body ?? '', input.eventDate, actor.staffId, nowIso, nowIso]
        );
        for (const tag of tags) {
          await tx.execute(`INSERT INTO clearbook_entry_tags (entry_id, tag) VALUES (?, ?)`, [id, tag]);
        }
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.entry.create',
          resourceType: 'clearbook_entry',
          resourceId: id,
          changes: {
            title: { from: null, to: input.title },
            event_date: { from: null, to: input.eventDate },
            plan_id: { from: null, to: input.planId },
            tags: { from: null, to: tags.length }
          }
        });
      });
      log.info('clearbook.entry.created', { id });
      return (await getEntryRecord(id)) as ClearbookEntryRecord;
    },

    async updateEntry(id, input, actor) {
      assertOffice(actor);
      const existingRow = await assertEntryExists(id);
      const existing = (await getEntryRecord(id)) as ClearbookEntryRecord;
      const next = {
        title: input.title ?? existing.title,
        body: input.body ?? existing.body,
        eventDate: input.eventDate ?? existing.eventDate,
        planId: input.planId !== undefined ? input.planId : existing.planId
      };
      if (next.planId) await assertPlanExists(next.planId);
      const tags = input.tags !== undefined ? dedupeTags(input.tags) : null;
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE clearbook_entries SET title = ?, body = ?, event_date = ?, plan_id = ?, updated_at = ? WHERE id = ?`,
          [next.title, next.body, next.eventDate, next.planId, new Date().toISOString(), id]
        );
        if (tags) {
          await tx.execute(`DELETE FROM clearbook_entry_tags WHERE entry_id = ?`, [id]);
          for (const tag of tags) {
            await tx.execute(`INSERT INTO clearbook_entry_tags (entry_id, tag) VALUES (?, ?)`, [id, tag]);
          }
        }
        const changes: Record<string, { from: unknown; to: unknown }> = {
          title: { from: existing.title, to: next.title },
          event_date: { from: existing.eventDate, to: next.eventDate },
          plan_id: { from: existing.planId, to: next.planId }
        };
        if (tags) changes.tags = { from: existing.tags.length, to: tags.length };
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.entry.update',
          resourceType: 'clearbook_entry',
          resourceId: id,
          changes
        });
      });
      log.info('clearbook.entry.updated', { id });
      return (await getEntryRecord(id)) as ClearbookEntryRecord;
    },

    async removeEntry(id, actor) {
      assertOffice(actor);
      const existing = (await assertEntryExists(id)) as EntryRow;
      const attRows = await db.query<{ file_key: string }>(
        `SELECT file_key FROM clearbook_attachments WHERE entry_id = ?`,
        [id]
      );
      await db.transaction(async (tx) => {
        await tx.execute(`DELETE FROM clearbook_entry_tags WHERE entry_id = ?`, [id]);
        await tx.execute(`DELETE FROM clearbook_attachments WHERE entry_id = ?`, [id]);
        await tx.execute(`DELETE FROM clearbook_entries WHERE id = ?`, [id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.entry.delete',
          resourceType: 'clearbook_entry',
          resourceId: id,
          changes: { title: { from: existing.title, to: null } }
        });
      });
      for (const k of attRows) {
        await storage.delete(k.file_key).catch((err: unknown) => {
          log.warn('clearbook.attachment.storage.delete.failed', { key: k.file_key, error: err instanceof Error ? err.message : String(err) });
        });
      }
      log.info('clearbook.entry.deleted', { id, attachments: attRows.length });
      return { id };
    },


    addFiles: attachments.addFiles,

    beginChunkedUpload: attachments.beginChunkedUpload,

    putUploadChunk: attachments.putUploadChunk,

    completeChunkedUpload: attachments.completeChunkedUpload,


    async updateAttachmentCaption(id, fileId, caption, actor) {
      assertOffice(actor);
      await assertEntryExists(id);
      const att = await assertAttachment(id, fileId);
      await db.transaction(async (tx) => {
        await tx.execute(`UPDATE clearbook_attachments SET caption = ? WHERE id = ?`, [caption, att.id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.entry.file.caption',
          resourceType: 'clearbook_entry',
          resourceId: id,
          changes: { caption: { from: att.caption, to: caption } }
        });
      });
      log.info('clearbook.entry.file.caption', { id, fileId });
      return (await getEntryRecord(id)) as ClearbookEntryRecord;
    },

    deleteAttachment: attachments.deleteAttachment,


    async getAttachmentFile(id, fileId) {
      const att = await assertAttachment(id, fileId);
      const obj = await storage.get(att.file_key);
      if (!obj) return null;
      return { bytes: obj.bytes, filename: att.file_name, mime: att.file_mime ?? obj.mime, kind: att.kind };
    },


    async listPlans() {
      const rows = await db.query<PlanRow>(
        `SELECT ${PLAN_COLS} FROM clearbook_plans p JOIN staff s ON s.id = p.created_by
          ORDER BY p.from_date ASC, p.sort_order ASC, p.created_at ASC`
      );
      return Promise.all(rows.map((r) => getPlanRecord(r)));
    },

    async createPlan(input, actor) {
      assertOffice(actor);
      assertPlanRange(input.fromDate, input.toDate);
      const id = crypto.randomUUID();
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO clearbook_plans (id, title, admin_actions, center_actions, from_date, to_date, status, tag, sort_order, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT MAX(sort_order) + 1 FROM clearbook_plans), 0), ?, datetime('now'), datetime('now'))`,
          [id, input.title, input.adminActions ?? '', input.centerActions ?? '', input.fromDate, input.toDate, input.status, input.tag, actor.staffId]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.plan.create',
          resourceType: 'clearbook_plan',
          resourceId: id,
          changes: {
            title: { from: null, to: input.title },
            from_date: { from: null, to: input.fromDate },
            status: { from: null, to: input.status }
          }
        });
      });
      log.info('clearbook.plan.created', { id });
      const row = await getPlanRow(id);
      return getPlanRecord(row as PlanRow);
    },

    async updatePlan(id, input, actor) {
      assertOffice(actor);
      const existingRow = await getPlanRow(id);
      if (!existingRow) throw new NotFoundError('فاز تقویم اجرایی');
      const next = {
        title: input.title ?? existingRow.title,
        adminActions: input.adminActions ?? existingRow.admin_actions,
        centerActions: input.centerActions ?? existingRow.center_actions,
        fromDate: input.fromDate ?? existingRow.from_date,
        toDate: input.toDate !== undefined ? input.toDate : existingRow.to_date,
        status: input.status ?? existingRow.status,
        tag: input.tag !== undefined ? input.tag : existingRow.tag
      };
      assertPlanRange(next.fromDate, next.toDate);
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE clearbook_plans SET title = ?, admin_actions = ?, center_actions = ?, from_date = ?, to_date = ?, status = ?, tag = ?, updated_at = datetime('now')
           WHERE id = ?`,
          [next.title, next.adminActions, next.centerActions, next.fromDate, next.toDate, next.status, next.tag, id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.plan.update',
          resourceType: 'clearbook_plan',
          resourceId: id,
          changes: {
            title: { from: existingRow.title, to: next.title },
            status: { from: existingRow.status, to: next.status },
            from_date: { from: existingRow.from_date, to: next.fromDate }
          }
        });
      });
      log.info('clearbook.plan.updated', { id });
      const row = await getPlanRow(id);
      return getPlanRecord(row as PlanRow);
    },

    async removePlan(id, actor) {
      assertOffice(actor);
      const existingRow = await getPlanRow(id);
      if (!existingRow) throw new NotFoundError('فاز تقویم اجرایی');
      await db.transaction(async (tx) => {
        await tx.execute(`UPDATE clearbook_entries SET plan_id = NULL WHERE plan_id = ?`, [id]);
        await tx.execute(`DELETE FROM clearbook_plans WHERE id = ?`, [id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.plan.delete',
          resourceType: 'clearbook_plan',
          resourceId: id,
          changes: { title: { from: existingRow.title, to: null } }
        });
      });
      log.info('clearbook.plan.deleted', { id });
      return { id };
    },

    async reorderPlans(ids, actor) {
      assertOffice(actor);
      await db.transaction(async (tx) => {
        for (let i = 0; i < ids.length; i += 1) {
          await tx.execute(`UPDATE clearbook_plans SET sort_order = ?, updated_at = datetime('now') WHERE id = ?`, [i, ids[i]]);
        }
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.plan.reorder',
          resourceType: 'clearbook_plan',
          resourceId: ids[0],
          changes: { count: { from: null, to: ids.length } }
        });
      });
      log.info('clearbook.plan.reordered', { count: ids.length });
      return { count: ids.length };
    },

    async seedTemplate(startYear, actor) {
      assertOffice(actor);
      const seeds = buildSeedPlans(startYear);
      const windowFrom = seeds.reduce((min, s) => (s.from_date < min ? s.from_date : min), seeds[0].from_date);
      const windowTo = seeds.reduce((max, s) => (s.to_date && s.to_date > max ? s.to_date : max), seeds[0].from_date);
      const overlap = await db.queryOne<{ n: number }>(
        `SELECT COUNT(*) AS n FROM clearbook_plans WHERE from_date <= ? AND COALESCE(to_date, from_date) >= ?`,
        [windowTo, windowFrom]
      );
      if ((overlap?.n ?? 0) > 0) {
        throw new ConflictError('برای این بازه قبلاً تقویم اجرایی ثبت شده است — ابتدا فازهای همان بازه را حذف کنید');
      }
      await db.transaction(async (tx) => {
        for (const seed of seeds) {
          const id = crypto.randomUUID();
          await tx.execute(
            `INSERT INTO clearbook_plans (id, title, admin_actions, center_actions, from_date, to_date, status, tag, sort_order, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'planned', ?, ?, ?, datetime('now'), datetime('now'))`,
            [id, seed.title, seed.admin_actions, seed.center_actions, seed.from_date, seed.to_date, seed.tag, seed.sort_order, actor.staffId]
          );
        }
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.plan.seed',
          resourceType: 'clearbook_plan',
          resourceId: windowFrom,
          changes: { start_year: { from: null, to: startYear }, count: { from: null, to: seeds.length } }
        });
      });
      log.info('clearbook.plan.seeded', { startYear, count: seeds.length });
      return { count: seeds.length };
    },

    async copyYear(fromYear, toYear, actor) {
      assertOffice(actor);
      const all = await db.query<PlanRow>(`SELECT id, from_date FROM clearbook_plans`);
      const source = all.filter((r) => schoolYearOfYmd(r.from_date) === fromYear);
      if (source.length === 0) throw new ValidationError('برای سال تحصیلی مبدأ فازی ثبت نشده است');
      const targetExists = all.some((r) => schoolYearOfYmd(r.from_date) === toYear);
      if (targetExists) throw new ConflictError('سال مقصد از قبل تقویم دارد — ابتدا فازهای آن سال را حذف کنید');
      const shift = toYear - fromYear;
      const sourceIds = source.map((r) => r.id);
      const rows: PlanRow[] = [];
      for (const chunk of inParamChunks(sourceIds)) {
        rows.push(...await db.query<PlanRow>(
          `SELECT ${PLAN_COLS} FROM clearbook_plans p JOIN staff s ON s.id = p.created_by WHERE p.id IN (${inPlaceholders(chunk.length)})`,
          chunk
        ));
      }
      await db.transaction(async (tx) => {
        for (const row of rows) {
          const id = crypto.randomUUID();
          await tx.execute(
            `INSERT INTO clearbook_plans (id, title, admin_actions, center_actions, from_date, to_date, status, tag, sort_order, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'planned', ?, ?, ?, datetime('now'), datetime('now'))`,
            [
              id,
              row.title,
              row.admin_actions,
              row.center_actions,
              shiftYmdByJalaliYears(row.from_date, shift),
              row.to_date ? shiftYmdByJalaliYears(row.to_date, shift) : null,
              row.tag,
              row.sort_order,
              actor.staffId
            ]
          );
        }
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'clearbook.plan.copy',
          resourceType: 'clearbook_plan',
          resourceId: rows[0].id,
          changes: { from_year: { from: null, to: fromYear }, to_year: { from: null, to: toYear }, count: { from: null, to: rows.length } }
        });
      });
      log.info('clearbook.plan.copied', { fromYear, toYear, count: rows.length });
      return { count: rows.length };
    },


    async listTags() {
      const rows = await db.query<{ tag: string; n: number }>(
        `SELECT tag, COUNT(*) AS n FROM clearbook_entry_tags GROUP BY tag ORDER BY n DESC, tag ASC LIMIT 60`
      );
      return rows.map((r) => ({ tag: r.tag, count: r.n }));
    },

    async listYears() {
      const rows = await db.query<{ d: string }>(
        `SELECT event_date AS d FROM clearbook_entries UNION SELECT from_date AS d FROM clearbook_plans`
      );
      const years = new Set<number>();
      for (const r of rows) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(r.d)) years.add(schoolYearOfYmd(r.d));
      }
      return [...years].sort((a, b) => b - a);
    }
  };

  async function assertPlanExists(planId: string): Promise<void> {
    const row = await db.queryOne<{ id: string }>(`SELECT id FROM clearbook_plans WHERE id = ?`, [planId]);
    if (!row) throw new NotFoundError('فاز تقویم اجرایی');
  }
}
