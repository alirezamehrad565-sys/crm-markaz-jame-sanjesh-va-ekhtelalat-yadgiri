import type { AuthContext } from '@core/shared';
import { MAX_EXERCISE_UPLOAD_CHUNK_BYTES } from '@core/shared';
import { ConflictError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { ObjectStore } from '@core/storage';
import type { DbClient } from './client';

export interface AttachmentFileInput {
  filename: string;
  mimeType: string;
  segments: Uint8Array[];
  size: number;
}

export interface AttachmentPrepared {
  filename: string;
  mime: string;
  size: number;
  segments: Uint8Array[];
  extra?: unknown[];
  auditChanges?: Record<string, { from: unknown; to: unknown }>;
}

export interface AttachmentRow {
  id: string;
  file_key: string;
  file_name: string;
  file_mime: string | null;
  file_size: number;
  created_at: string;
  kind?: string;
  caption?: string | null;
}

export interface AttachmentPrimaryConfig {
  hasPrimary: (ownerRow: unknown) => boolean;
  promote: (tx: DbClient, ownerId: string, key: string, prepared: AttachmentPrepared) => Promise<void>;
}

export interface AttachmentSuiteConfig<TReturn> {
  db: DbClient;
  storage: ObjectStore;
  audit: AuditWriter;
  log: Logger;
  guard: (actor: AuthContext) => void;
  assertOwner: (id: string) => Promise<unknown>;
  ownerExists?: (id: string) => Promise<boolean>;
  reload: (id: string) => Promise<TReturn>;
  prefix: string;
  table: string;
  ownerTable: string;
  ownerColumn: string;
  selectColumns: string;
  ownerMissingMessage: string;
  fileMissingMessage: string;
  resourceType: string;
  actions: { add: string; begin: string; delete: string };
  events: { add: string; begin: string; complete: string; delete: string };
  perUploadMax: number;
  countMax: number;
  countNoun: string;
  formatCount: (n: number) => string;
  enforceCountOnAdd: boolean;
  prepare: (file: AttachmentFileInput) => AttachmentPrepared;
  insertExtra?: { columns: string; valuesOf: (prepared: AttachmentPrepared) => unknown[] };
  onAddTx?: (tx: DbClient, ownerId: string) => Promise<void>;
  primary?: AttachmentPrimaryConfig;
  materializeOnComplete?: boolean;
  planDelete?: (ownerId: string, att: AttachmentRow) => Promise<unknown>;
  onDeleteTx?: (ctx: { tx: DbClient; ownerId: string; att: AttachmentRow; ownerRow: unknown; plan: unknown }) => Promise<void>;
  onStorageDeleteError?: (err: unknown, key: string) => void;
}

function concatSegments(segments: Uint8Array[]): Uint8Array {
  if (segments.length === 1) return segments[0];
  const total = segments.reduce((n, s) => n + s.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const s of segments) {
    out.set(s, off);
    off += s.length;
  }
  return out;
}

function bytesToBase64Str(bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

export function createAttachmentSuite<TReturn>(config: AttachmentSuiteConfig<TReturn>) {
  const { db, storage, audit, log } = config;

  async function assertAttachment(ownerId: string, fileId: string): Promise<AttachmentRow> {
    const att = await db.queryOne<AttachmentRow>(
      `SELECT ${config.selectColumns} FROM ${config.table} WHERE id = ? AND ${config.ownerColumn} = ?`,
      [fileId, ownerId]
    );
    if (!att) throw new NotFoundError(config.fileMissingMessage);
    return att;
  }

  async function assertAttachmentCount(ownerId: string, adding: number): Promise<void> {
    const countRow = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${config.table} WHERE ${config.ownerColumn} = ?`,
      [ownerId]
    );
    if ((countRow?.n ?? 0) + adding > config.countMax) {
      throw new ValidationError(`حداکثر ${config.formatCount(config.countMax)} فایل برای هر ${config.countNoun}`);
    }
  }

  async function storeObject(key: string, prepared: AttachmentPrepared): Promise<void> {
    if (storage.putSegments) {
      await storage.putSegments(key, prepared.segments);
    } else {
      await storage.put(key, concatSegments(prepared.segments), prepared.mime);
    }
  }

  async function insertAttachmentRow(tx: DbClient, ownerId: string, attId: string, key: string, prepared: AttachmentPrepared, size: number): Promise<void> {
    const extra = config.insertExtra ? config.insertExtra.valuesOf(prepared) : [];
    const extraCols = config.insertExtra?.columns ?? '';
    const extraMarks = extra.map(() => ', ?').join('');
    await tx.execute(
      `INSERT INTO ${config.table} (id, ${config.ownerColumn}, file_key, file_name, file_mime, file_size${extraCols})
       VALUES (?, ?, ?, ?, ?, ?${extraMarks})`,
      [attId, ownerId, key, prepared.filename, prepared.mime, size, ...extra]
    );
  }

  async function deleteObject(key: string): Promise<void> {
    if (config.onStorageDeleteError) {
      await storage.delete(key).catch((err: unknown) => config.onStorageDeleteError!(err, key));
    } else {
      await storage.delete(key);
    }
  }

  return {
    async addFiles(id: string, files: AttachmentFileInput[], actor: AuthContext): Promise<TReturn> {
      config.guard(actor);
      const ownerRow = await config.assertOwner(id);
      if (!Array.isArray(files) || files.length === 0) throw new ValidationError('حداقل یک فایل لازم است');
      if (files.length > config.perUploadMax) {
        throw new ValidationError(`حداکثر ${config.formatCount(config.perUploadMax)} فایل در هر بار بارگذاری`);
      }
      if (config.enforceCountOnAdd) await assertAttachmentCount(id, files.length);
      const preparedList = files.map((f) => config.prepare(f));
      const hasPrimary = config.primary ? config.primary.hasPrimary(ownerRow) : false;
      let promotedPrimary = false;
      for (let i = 0; i < preparedList.length; i += 1) {
        const prepared = preparedList[i];
        const attId = crypto.randomUUID();
        const key = `${config.prefix}/${id}/${attId}`;
        await storeObject(key, prepared);
        const isFirst = i === 0;
        const promote = Boolean(config.primary && !hasPrimary && isFirst);
        await db.transaction(async (tx) => {
          await insertAttachmentRow(tx, id, attId, key, prepared, prepared.size);
          if (promote && config.primary) await config.primary.promote(tx, id, key, prepared);
          if (config.onAddTx) await config.onAddTx(tx, id);
          await audit.logInTransaction(tx, {
            actorId: actor.staffId,
            action: config.actions.add,
            resourceType: config.resourceType,
            resourceId: id,
            changes: prepared.auditChanges ?? {
              filename: { from: null, to: prepared.filename },
              sizeBytes: { from: null, to: prepared.size }
            }
          });
        });
        if (promote) promotedPrimary = true;
      }
      log.info(config.events.add, {
        id,
        count: preparedList.length,
        ...(config.primary ? { promotedPrimary } : {})
      });
      return config.reload(id);
    },

    async beginChunkedUpload(
      id: string,
      input: { filename: string; mimeType: string; size: number },
      actor: AuthContext
    ): Promise<{ fileId: string }> {
      config.guard(actor);
      // صرفاً بررسی وجود مالک؛ فایل تا لحظهٔ complete وجود خارجی ندارد و نباید primary شود — ارتقا در completeChunkedUpload انجام می‌شود.
      await config.assertOwner(id);
      const prepared = config.prepare({ filename: input.filename, mimeType: input.mimeType, segments: [], size: input.size });
      await assertAttachmentCount(id, 1);
      const attId = crypto.randomUUID();
      const key = `${config.prefix}/${id}/${attId}`;
      await db.transaction(async (tx) => {
        await insertAttachmentRow(tx, id, attId, key, prepared, input.size);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: config.actions.begin,
          resourceType: config.resourceType,
          resourceId: id,
          changes: { filename: { from: null, to: prepared.filename }, sizeBytes: { from: null, to: input.size } }
        });
      });
      log.info(config.events.begin, { id, fileId: attId, size: prepared.size });
      return { fileId: attId };
    },

    async putUploadChunk(id: string, fileId: string, seq: number, bytes: Uint8Array, actor: AuthContext): Promise<{ received: number }> {
      config.guard(actor);
      const att = await assertAttachment(id, fileId);
      if (!Number.isInteger(seq) || seq < 0 || seq > 1024) throw new ValidationError('شماره تکه نامعتبر است');
      if (bytes.length === 0) throw new ValidationError('تکه خالی');
      if (bytes.length > MAX_EXERCISE_UPLOAD_CHUNK_BYTES) {
        throw new ValidationError('حجم تکه بیش از حد مجاز است');
      }
      await db.execute(
        `INSERT INTO exercise_file_chunks (key, seq, content) VALUES (?, ?, ?)
         ON CONFLICT(key, seq) DO UPDATE SET content = excluded.content`,
        [att.file_key, seq, bytesToBase64Str(bytes)]
      );
      return { received: bytes.length };
    },

    async completeChunkedUpload(id: string, fileId: string, actor: AuthContext): Promise<TReturn> {
      config.guard(actor);
      const att = await assertAttachment(id, fileId);
      const stat = await db.queryOne<{ n: number; bl: number | null }>(
        `SELECT COUNT(*) AS n, SUM(length(content)) AS bl FROM exercise_file_chunks WHERE key = ?`,
        [att.file_key]
      );
      const b64Len = (n: number): number => Math.ceil(n / 3) * 4;
      const fullChunks = Math.floor(att.file_size / MAX_EXERCISE_UPLOAD_CHUNK_BYTES);
      const rest = att.file_size % MAX_EXERCISE_UPLOAD_CHUNK_BYTES;
      const expectedRows = rest === 0 ? fullChunks : fullChunks + 1;
      const expectedB64 = fullChunks * b64Len(MAX_EXERCISE_UPLOAD_CHUNK_BYTES) + (rest === 0 ? 0 : b64Len(rest));
      if (!stat || stat.n !== expectedRows || (stat.bl ?? 0) !== expectedB64) {
        throw new ConflictError('بارگذاری ناقص است — تکه‌ها با حجم اعلام‌شده هم‌خوان نیستند؛ دوباره تلاش کنید یا فایل را حذف کنید');
      }
      if (config.materializeOnComplete && storage.name === 'r2' && storage.putSegments) {
        const chunkRows = await db.query<{ seq: number; content: string }>(
          `SELECT seq, content FROM exercise_file_chunks WHERE key = ? ORDER BY seq`,
          [att.file_key]
        );
        const segments = chunkRows
          .sort((a, b) => a.seq - b.seq)
          .map((r) => {
            const bin = atob(r.content);
            const out = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
            return out;
          });
        await storage.putSegments(att.file_key, segments);
        await db.execute(`DELETE FROM exercise_file_chunks WHERE key = ?`, [att.file_key]);
      }
      // ارتقای primary اینجا (پس از سالم‌بودن تکه‌ها و ماده‌سازی شیء) انجام می‌شود، نه در begin —
      // تا کارت «فایل‌دار» پیش از تکمیل واقعی بارگذاری نشان داده نشود و دانلودش ۴۰۴ ندهد.
      const ownerRow = config.primary ? await config.assertOwner(id) : null;
      const promotedPrimary = Boolean(config.primary && ownerRow && !config.primary.hasPrimary(ownerRow));
      await db.transaction(async (tx) => {
        if (promotedPrimary && config.primary) {
          await config.primary.promote(tx, id, att.file_key, {
            filename: att.file_name,
            mime: att.file_mime ?? 'application/octet-stream',
            size: att.file_size,
            segments: []
          });
        }
        await tx.execute(`UPDATE ${config.ownerTable} SET updated_at = datetime('now') WHERE id = ?`, [id]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: config.actions.add,
          resourceType: config.resourceType,
          resourceId: id,
          changes: {
            filename: { from: null, to: att.file_name },
            sizeBytes: { from: null, to: att.file_size },
            mode: { from: null, to: 'chunked' }
          }
        });
      });
      log.info(config.events.complete, { id, fileId, size: att.file_size, ...(config.primary ? { promotedPrimary } : {}) });
      return config.reload(id);
    },

    async deleteAttachment(id: string, fileId: string, actor: AuthContext): Promise<TReturn> {
      config.guard(actor);
      const ownerRow = await config.assertOwner(id);
      const att = await assertAttachment(id, fileId);
      const plan = config.planDelete ? await config.planDelete(id, att) : undefined;
      await deleteObject(att.file_key);
      await db.transaction(async (tx) => {
        await tx.execute(`DELETE FROM ${config.table} WHERE id = ?`, [att.id]);
        if (config.onDeleteTx) await config.onDeleteTx({ tx, ownerId: id, att, ownerRow, plan });
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: config.actions.delete,
          resourceType: config.resourceType,
          resourceId: id,
          changes: { filename: { from: att.file_name, to: null }, sizeBytes: { from: att.file_size, to: null } }
        });
      });
      log.info(config.events.delete, { id, fileId });
      return config.reload(id);
    },

    async getAttachmentFile(id: string, fileId: string): Promise<{ bytes: Uint8Array; filename: string; mime: string } | null> {
      if (config.ownerExists && !(await config.ownerExists(id))) return null;
      const att = await db.queryOne<AttachmentRow>(
        `SELECT ${config.selectColumns} FROM ${config.table} WHERE id = ? AND ${config.ownerColumn} = ?`,
        [fileId, id]
      );
      if (!att) return null;
      const obj = await storage.get(att.file_key);
      if (!obj) return null;
      return { bytes: obj.bytes, filename: att.file_name, mime: att.file_mime ?? obj.mime };
    }
  };
}
