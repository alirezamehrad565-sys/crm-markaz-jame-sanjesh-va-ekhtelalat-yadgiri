import type { AuthContext, KnowledgeCategory, KnowledgeFileMeta, KnowledgeRecord } from '@core/shared';
import { MAX_EXERCISE_ATTACHMENT_COUNT, MAX_EXERCISE_FILES_PER_UPLOAD } from '@core/shared';
import { ForbiddenError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { DbClient } from '@core/db';
import type { ObjectStore } from '@core/storage';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { createAttachmentSuite } from '@core/db/attachment-suite';
import { sanitizeFilename, validateExerciseFileBytes } from '@core/shared';
import type { KnowledgeService, NewKnowledgeInput, UpdateKnowledgeInput } from './types';

interface KnowledgeRow {
  id: string;
  title: string;
  body: string;
  category: string;
  pinned: number;
  published: number;
  created_by: string;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

interface AttachmentRow {
  id: string;
  knowledge_id: string;
  file_key: string;
  file_name: string;
  file_mime: string;
  file_size: number;
  created_at: string;
}

function rowToRecord(row: KnowledgeRow, attachments: KnowledgeFileMeta[]): KnowledgeRecord {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: row.category as KnowledgeCategory,
    pinned: row.pinned === 1,
    published: row.published === 1,
    attachments,
    createdBy: row.created_by,
    createdByName: row.created_by_name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const SELECT_COLS = `k.id, k.title, k.body, k.category, k.pinned, k.published,
       k.created_by, s.full_name AS created_by_name, k.created_at, k.updated_at`;

export interface KnowledgeDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  storage: ObjectStore;
}

export function createKnowledgeService(deps: KnowledgeDeps): KnowledgeService {
  const { db, audit, logger, storage } = deps;
  const log = logger.child('knowledge');

  function assertWriter(actor: AuthContext): void {
    if (actor.role !== 'manager' && actor.role !== 'secretary') {
      throw new ForbiddenError('مدیریت دانش‌افزایی فقط برای دفتر (مدیر/منشی) مجاز است');
    }
  }

  async function getById(id: string): Promise<KnowledgeRecord | null> {
    const row = await db.queryOne<KnowledgeRow>(
      `SELECT ${SELECT_COLS} FROM knowledge_items k JOIN staff s ON s.id = k.created_by WHERE k.id = ?`,
      [id]
    );
    if (!row) return null;
    return rowToRecord(row, await attachmentsOf(id));
  }

  async function attachmentsOf(itemId: string): Promise<KnowledgeFileMeta[]> {
    const rows = await db.query<AttachmentRow>(
      `SELECT id, knowledge_id, file_key, file_name, file_mime, file_size, created_at
         FROM knowledge_attachments WHERE knowledge_id = ? ORDER BY created_at, rowid`,
      [itemId]
    );
    return rows.map((r) => ({ id: r.id, filename: r.file_name, mime: r.file_mime, size: r.file_size }));
  }

  async function attachmentsForItems(itemIds: string[]): Promise<Map<string, KnowledgeFileMeta[]>> {
    const map = new Map<string, KnowledgeFileMeta[]>();
    if (itemIds.length === 0) return map;
    const rows: AttachmentRow[] = [];
    for (const chunk of inParamChunks(itemIds)) {
      rows.push(...await db.query<AttachmentRow>(
        `SELECT id, knowledge_id, file_key, file_name, file_mime, file_size, created_at
           FROM knowledge_attachments
        WHERE knowledge_id IN (${inPlaceholders(chunk.length)})
        ORDER BY created_at, rowid`,
        chunk
      ));
    }
    for (const r of rows) {
      const list = map.get(r.knowledge_id) ?? [];
      list.push({ id: r.id, filename: r.file_name, mime: r.file_mime, size: r.file_size });
      map.set(r.knowledge_id, list);
    }
    return map;
  }

  function validatePrepared(file: { filename: string; mimeType: string; size: number }): { filename: string; mime: string } {
    const verdict = validateExerciseFileBytes(file, storage.maxObjectBytes);
    if (!verdict.ok) throw new ValidationError(verdict.reason);
    return { filename: sanitizeFilename(file.filename), mime: file.mimeType.toLowerCase() };
  }

  const attachments = createAttachmentSuite<KnowledgeRecord>({
    db,
    storage,
    audit,
    log,
    guard: assertWriter,
    assertOwner: async (id) => {
      const existing = await getById(id);
      if (!existing) throw new NotFoundError('مقالهٔ دانش');
      return existing;
    },
    ownerExists: async (id) => {
      const row = await db.queryOne<{ id: string }>(`SELECT id FROM knowledge_items WHERE id = ?`, [id]);
      return row !== null;
    },
    reload: async (id) => (await getById(id)) as KnowledgeRecord,
    prefix: 'knowledge',
    table: 'knowledge_attachments',
    ownerTable: 'knowledge_items',
    ownerColumn: 'knowledge_id',
    selectColumns: 'id, knowledge_id, file_key, file_name, file_mime, file_size, created_at',
    ownerMissingMessage: 'مقالهٔ دانش',
    fileMissingMessage: 'فایل مقاله',
    resourceType: 'knowledge',
    actions: { add: 'knowledge.files.added', begin: 'knowledge.file.upload.began', delete: 'knowledge.file.deleted' },
    events: { add: 'knowledge.files.added', begin: 'knowledge.file.upload.began', complete: 'knowledge.files.chunked.completed', delete: 'knowledge.file.deleted' },
    perUploadMax: MAX_EXERCISE_FILES_PER_UPLOAD,
    countMax: MAX_EXERCISE_ATTACHMENT_COUNT,
    countNoun: 'مقاله',
    formatCount: String,
    enforceCountOnAdd: true,
    prepare: (f) => {
      const v = validatePrepared(f);
      return { filename: v.filename, mime: v.mime, size: f.size, segments: f.segments };
    }
  });

  return {
    async listPublished() {
      const rows = await db.query<KnowledgeRow>(
        `SELECT ${SELECT_COLS} FROM knowledge_items k JOIN staff s ON s.id = k.created_by
          WHERE k.published = 1
          ORDER BY k.pinned DESC, k.created_at DESC
          LIMIT 30`
      );
      const attMap = await attachmentsForItems(rows.map((r) => r.id));
      return rows.map((r) => rowToRecord(r, attMap.get(r.id) ?? []));
    },

    async listAll() {
      const rows = await db.query<KnowledgeRow>(
        `SELECT ${SELECT_COLS} FROM knowledge_items k JOIN staff s ON s.id = k.created_by
          ORDER BY k.pinned DESC, k.created_at DESC
          LIMIT 200`
      );
      const attMap = await attachmentsForItems(rows.map((r) => r.id));
      return rows.map((r) => rowToRecord(r, attMap.get(r.id) ?? []));
    },

    async create(input, actor) {
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO knowledge_items (id, title, body, category, pinned, published, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, input.title, input.body, input.category, input.pinned ? 1 : 0, input.published ? 1 : 0, actor.staffId, nowIso, nowIso]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'knowledge.create',
          resourceType: 'knowledge',
          resourceId: id,
          changes: {
            title: { from: null, to: input.title },
            category: { from: null, to: input.category },
            published: { from: null, to: input.published ? 1 : 0 }
          }
        });
      });
      log.info('knowledge.created', { id });
      return (await getById(id)) as KnowledgeRecord;
    },

    async update(id, input, actor) {
      const existing = await getById(id);
      if (!existing) throw new NotFoundError('مقالهٔ دانش');

      const next = {
        title: input.title ?? existing.title,
        body: input.body ?? existing.body,
        category: input.category ?? existing.category,
        pinned: input.pinned ?? existing.pinned,
        published: input.published ?? existing.published
      };

      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE knowledge_items
              SET title = ?, body = ?, category = ?, pinned = ?, published = ?, updated_at = ?
            WHERE id = ?`,
          [next.title, next.body, next.category, next.pinned ? 1 : 0, next.published ? 1 : 0, new Date().toISOString(), id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'knowledge.update',
          resourceType: 'knowledge',
          resourceId: id,
          changes: {
            title: { from: existing.title, to: next.title },
            published: { from: existing.published ? 1 : 0, to: next.published ? 1 : 0 },
            pinned: { from: existing.pinned ? 1 : 0, to: next.pinned ? 1 : 0 }
          }
        });
      });
      log.info('knowledge.updated', { id });
      return (await getById(id)) as KnowledgeRecord;
    },

    async remove(id, actor) {
      const existing = await getById(id);
      if (!existing) throw new NotFoundError('مقالهٔ دانش');
      const attRows = await db.query<{ file_key: string }>(
        `SELECT file_key FROM knowledge_attachments WHERE knowledge_id = ?`,
        [id]
      );
      await db.transaction(async (tx) => {
        await tx.execute(`DELETE FROM knowledge_attachments WHERE knowledge_id = ?`, [id]);
        await tx.execute(`DELETE FROM knowledge_items WHERE id = ?`, [id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'knowledge.delete',
          resourceType: 'knowledge',
          resourceId: id,
          changes: { title: { from: existing.title, to: null } }
        });
      });
      for (const k of attRows) {
        await storage.delete(k.file_key).catch((err: unknown) => {
          log.warn('knowledge.attachment.storage.delete.failed', { key: k.file_key, error: err instanceof Error ? err.message : String(err) });
        });
      }
      log.info('knowledge.deleted', { id, attachments: attRows.length });
      return { id };
    },

    addFiles: attachments.addFiles,

    beginChunkedUpload: attachments.beginChunkedUpload,

    putUploadChunk: attachments.putUploadChunk,

    completeChunkedUpload: attachments.completeChunkedUpload,

    deleteAttachment: attachments.deleteAttachment,

    getAttachmentFile: attachments.getAttachmentFile
  };
}
