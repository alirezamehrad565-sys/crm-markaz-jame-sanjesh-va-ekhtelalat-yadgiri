import type { AuthContext } from '@core/shared';
import {
  ALLOWED_FILE_MIME_TYPES,
  MAX_EXERCISE_PANEL_FILE_BYTES,
  faDigits
} from '@core/shared';
import { ForbiddenError, NotFoundError, ValidationError } from '@core/errors';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { createAttachmentSuite } from '@core/db/attachment-suite';
import type { DocsDeps, DocCategory, DocFileBytesInput, DocFileMeta, DocListOpts, DocRecord, DocsService, NewDocInput, UpdateDocInput } from './types';
import { DOC_CATEGORIES } from './types';


const DOCS_FILES_PER_UPLOAD_MAX = 10;
const DOCS_FILES_PER_DOC_MAX = 30;
const TITLE_MAX = 150;
const DESCRIPTION_MAX = 4000;
const TAG_MAX = 40;
const TAGS_PER_DOC_MAX = 8;

interface DocRow {
  id: string;
  title: string;
  category: string;
  description: string;
  tags: string;
  created_by: string;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface FileRow {
  id: string;
  doc_id: string;
  file_key: string;
  file_name: string;
  file_mime: string;
  file_size: number;
  created_at: string;
}

const DOC_COLS = `d.id, d.title, d.category, d.description, d.tags, d.created_by,
       s.full_name AS created_by_name, d.created_at, d.updated_at, d.deleted_at`;


function normalizeTag(raw: string): string {
  return String(raw ?? '')
    .replace(/[\u200c\u200f\u200e]/g, '\u200c')
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const norm = normalizeTag(t);
    if (norm.length < 2) continue;
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out.slice(0, TAGS_PER_DOC_MAX);
}

function escapeLike(raw: string): string {
  return String(raw ?? '').replace(/[%_\\]/g, (ch) => `\\${ch}`);
}

function sanitizeFilename(raw: string): string {
  const base = String(raw ?? '').split(/[/\\]/).pop() ?? '';
  return base.replace(/\s+/g, ' ').trim().slice(0, 200);
}

function sizeLimitMessage(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  const label = mb >= 1 ? `${faDigits(String(Math.round(mb)))} مگابایت` : `${faDigits(String(Math.round(bytes / 1024)))} کیلوبایت`;
  return `حجم فایل بیش از ${label} است`;
}

function parseTagsColumn(raw: string): string[] {
  try {
    const arr = JSON.parse(raw ?? '[]');
    return Array.isArray(arr) ? arr.map((t) => String(t)).filter((t) => t.length > 0) : [];
  } catch {
    return [];
  }
}

export function createDocsService(deps: DocsDeps): DocsService {
  const { db, audit, logger, storage } = deps;
  const log = logger.child('docs');

  function assertOffice(actor: AuthContext): void {
    if (actor.role !== 'manager' && actor.role !== 'secretary') {
      throw new ForbiddenError('نمون‌برگ‌ها و اسناد خام فقط برای دفتر مرکز (مدیر/منشی) فعال است');
    }
  }


  function rowToRecord(row: DocRow, files: DocFileMeta[]): DocRecord {
    return {
      id: row.id,
      title: row.title,
      category: (DOC_CATEGORIES as readonly string[]).includes(row.category) ? (row.category as DocCategory) : 'other',
      description: row.description ?? '',
      tags: parseTagsColumn(row.tags),
      files,
      createdBy: row.created_by,
      createdByName: row.created_by_name ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async function filesOfDocs(docIds: string[]): Promise<Map<string, DocFileMeta[]>> {
    const map = new Map<string, DocFileMeta[]>();
    if (docIds.length === 0) return map;
    const rows: FileRow[] = [];
    for (const chunk of inParamChunks(docIds)) {
      rows.push(...await db.query<FileRow>(
        `SELECT id, doc_id, file_key, file_name, file_mime, file_size, created_at
         FROM docs_files WHERE doc_id IN (${inPlaceholders(chunk.length)}) ORDER BY created_at DESC, rowid DESC`,
        chunk
      ));
    }
    for (const r of rows) {
      const list = map.get(r.doc_id) ?? [];
      list.push({ id: r.id, filename: r.file_name, mime: r.file_mime, size: r.file_size, uploadedAt: r.created_at });
      map.set(r.doc_id, list);
    }
    return map;
  }

  async function getDocRow(id: string): Promise<DocRow | null> {
    return db.queryOne<DocRow>(
      `SELECT ${DOC_COLS} FROM docs d JOIN staff s ON s.id = d.created_by
        WHERE d.id = ? AND d.deleted_at IS NULL`,
      [id]
    );
  }

  async function getDocRecord(id: string): Promise<DocRecord | null> {
    const row = await getDocRow(id);
    if (!row) return null;
    const fileMap = await filesOfDocs([id]);
    return rowToRecord(row, fileMap.get(id) ?? []);
  }

  async function assertDocExists(id: string): Promise<DocRow> {
    const row = await getDocRow(id);
    if (!row) throw new NotFoundError('سند');
    return row;
  }

  function validateTitle(title: string): string {
    const t = String(title ?? '').replace(/\s+/g, ' ').trim();
    if (t.length < 2) throw new ValidationError('عنوان سند حداقل ۲ نویسه است');
    if (t.length > TITLE_MAX) throw new ValidationError(`عنوان سند حداکثر ${faDigits(TITLE_MAX)} نویسه است`);
    return t;
  }

  function validateCategory(category: string): DocCategory {
    if (!(DOC_CATEGORIES as readonly string[]).includes(category)) {
      throw new ValidationError('دستهٔ سند نامعتبر است');
    }
    return category as DocCategory;
  }

  function validateDescription(description: string): string {
    const d = String(description ?? '');
    if (d.length > DESCRIPTION_MAX) throw new ValidationError(`توضیح سند حداکثر ${faDigits(DESCRIPTION_MAX)} نویسه است`);
    return d;
  }

  function validatePrepared(file: { filename: string; mimeType: string; size: number }): { filename: string; mime: string } {
    const mime = String(file.mimeType ?? '').toLowerCase();
    if (!(ALLOWED_FILE_MIME_TYPES as readonly string[]).includes(mime)) {
      throw new ValidationError('نوع فایل مجاز نیست — فقط سند (PDF/Word/Excel/متن) و تصویر (JPG/PNG/WebP)');
    }
    const filename = sanitizeFilename(file.filename);
    if (!filename) throw new ValidationError('نام فایل نامعتبر است');
    if (!Number.isFinite(file.size) || file.size <= 0) throw new ValidationError('محتوای فایل خالی است');
    if (file.size > Math.min(storage.maxObjectBytes, MAX_EXERCISE_PANEL_FILE_BYTES)) {
      throw new ValidationError(sizeLimitMessage(MAX_EXERCISE_PANEL_FILE_BYTES));
    }
    return { filename, mime };
  }

  const attachments = createAttachmentSuite<DocRecord>({
    db,
    storage,
    audit,
    log,
    guard: assertOffice,
    assertOwner: async (id) => {
      const row = await getDocRow(id);
      if (!row) throw new NotFoundError('سند');
      return row;
    },
    ownerExists: async (id) => {
      const row = await db.queryOne<{ id: string }>(`SELECT id FROM docs WHERE id = ? AND deleted_at IS NULL`, [id]);
      return row !== null;
    },
    reload: async (id) => (await getDocRecord(id)) as DocRecord,
    prefix: 'docs',
    table: 'docs_files',
    ownerTable: 'docs',
    ownerColumn: 'doc_id',
    selectColumns: 'id, doc_id, file_key, file_name, file_mime, file_size, created_at',
    ownerMissingMessage: 'سند',
    fileMissingMessage: 'فایل سند',
    resourceType: 'doc',
    actions: { add: 'docs.file.add', begin: 'docs.file.upload.began', delete: 'docs.file.delete' },
    events: { add: 'docs.files.added', begin: 'docs.file.upload.began', complete: 'docs.files.chunked.completed', delete: 'docs.file.deleted' },
    perUploadMax: DOCS_FILES_PER_UPLOAD_MAX,
    countMax: DOCS_FILES_PER_DOC_MAX,
    countNoun: 'سند',
    formatCount: (n) => faDigits(String(n)),
    enforceCountOnAdd: true,
    prepare: (f) => {
      const v = validatePrepared(f);
      return { filename: v.filename, mime: v.mime, size: f.size, segments: f.segments };
    },
    onAddTx: async (tx, ownerId) => {
      await tx.execute(`UPDATE docs SET updated_at = ? WHERE id = ?`, [new Date().toISOString(), ownerId]);
    },
    materializeOnComplete: true,
    onDeleteTx: async ({ tx, ownerId }) => {
      await tx.execute(`UPDATE docs SET updated_at = ? WHERE id = ?`, [new Date().toISOString(), ownerId]);
    },
    onStorageDeleteError: (err, key) => {
      log.warn('docs.file.storage.delete.failed', { key, error: err instanceof Error ? err.message : String(err) });
    }
  });

  return {

    async list(opts: DocListOpts) {
      const limit = Math.min(Math.max(1, opts.limit || 100), 200);
      const where: string[] = ['d.deleted_at IS NULL'];
      const params: unknown[] = [];
      if (opts.category) {
        where.push('d.category = ?');
        params.push(validateCategory(opts.category));
      }
      if (opts.q) {
        const like = `%${escapeLike(opts.q)}%`;
        where.push(`(d.title LIKE ? ESCAPE '\\' OR d.description LIKE ? ESCAPE '\\' OR d.tags LIKE ? ESCAPE '\\')`);
        params.push(like, like, like);
      }
      const rows = await db.query<DocRow>(
        `SELECT ${DOC_COLS} FROM docs d JOIN staff s ON s.id = d.created_by
          WHERE ${where.join(' AND ')}
          ORDER BY d.created_at DESC, d.rowid DESC
          LIMIT ${limit + 1} OFFSET ${Math.max(0, opts.offset)}`,
        params
      );
      const hasMore = rows.length > limit;
      const page = rows.slice(0, limit);
      const fileMap = await filesOfDocs(page.map((r) => r.id));
      return {
        items: page.map((r) => rowToRecord(r, fileMap.get(r.id) ?? [])),
        hasMore
      };
    },

    async get(id: string) {
      return getDocRecord(id);
    },

    async create(input: NewDocInput, actor: AuthContext) {
      assertOffice(actor);
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const title = validateTitle(input.title);
      const category = validateCategory(input.category);
      const description = validateDescription(input.description);
      const tags = dedupeTags(input.tags ?? []);
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO docs (id, title, category, description, tags, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, title, category, description, JSON.stringify(tags), actor.staffId, nowIso, nowIso]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'docs.create',
          resourceType: 'doc',
          resourceId: id,
          changes: {
            title: { from: null, to: title },
            category: { from: null, to: category },
            tags: { from: null, to: tags.length }
          }
        });
      });
      log.info('docs.created', { id });
      return (await getDocRecord(id)) as DocRecord;
    },

    async update(id: string, input: UpdateDocInput, actor: AuthContext) {
      assertOffice(actor);
      const existingRow = await assertDocExists(id);
      const existing = (await getDocRecord(id)) as DocRecord;
      const next = {
        title: input.title !== undefined ? validateTitle(input.title) : existing.title,
        category: input.category !== undefined ? validateCategory(input.category) : existing.category,
        description: input.description !== undefined ? validateDescription(input.description) : existing.description,
        tags: input.tags !== undefined ? dedupeTags(input.tags) : existing.tags
      };
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE docs SET title = ?, category = ?, description = ?, tags = ?, updated_at = ?
           WHERE id = ? AND deleted_at IS NULL`,
          [next.title, next.category, next.description, JSON.stringify(next.tags), new Date().toISOString(), id]
        );
        const changes: Record<string, { from: unknown; to: unknown }> = {
          title: { from: existing.title, to: next.title },
          category: { from: existing.category, to: next.category }
        };
        if (input.tags !== undefined) changes.tags = { from: existing.tags.length, to: next.tags.length };
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'docs.update',
          resourceType: 'doc',
          resourceId: id,
          changes
        });
      });
      log.info('docs.updated', { id });
      void existingRow;
      return (await getDocRecord(id)) as DocRecord;
    },

    async remove(id: string, actor: AuthContext) {
      assertOffice(actor);
      const existingRow = await assertDocExists(id);
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE docs SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
          [new Date().toISOString(), new Date().toISOString(), id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'docs.delete',
          resourceType: 'doc',
          resourceId: id,
          changes: { title: { from: existingRow.title, to: null } }
        });
      });
      log.info('docs.deleted', { id, soft: true });
      return { id };
    },


    addFiles: attachments.addFiles,

    beginChunkedUpload: attachments.beginChunkedUpload,

    putUploadChunk: attachments.putUploadChunk,

    completeChunkedUpload: attachments.completeChunkedUpload,

    deleteFile: attachments.deleteAttachment,

    getFile: attachments.getAttachmentFile
  };
}
