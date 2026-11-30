// سرویس کتابخانهٔ مداخلات — گردش draft → in_review → published با داور ≠ مؤلف، گیت «بدون ارجاع منتشر
// نمی‌شود»، نسخهٔ INSERT-only و قفل نسخهٔ منتشرشده. الگوها هم‌قرارداد بانک تمرین (تراکنش + audit + خطای دامنه).
import type { AuthContext } from '@core/shared';
import { faHaystackExpr, likePattern, sanitizeFaQuery } from '@core/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import { clampPage, pageWindow } from '../exercise-bank/pure';
import { IN_PARAM_CHUNK, inParamChunks, inPlaceholders } from '@core/db/in-chunks'; // دروازهٔ گیت IN-list (ف۶ ⑧)
import { allSkillKeys, sortFocusKeys } from '../exercise-bank/focus';
import { targetOf } from '../clinical-engine/targets';
import {
  LIBRARY_SECTION_KEYS,
  LIBRARY_STALE_AFTER_DAYS,
  type ContentFeedbackInput,
  type ContentFeedbackKind,
  type ContentFeedbackRecord,
  type ContentFeedbackSummary,
  type ContentFeedbackVerdict,
  type EntryProvenance,
  type EntryRecord,
  type EntrySuggestion,
  type FeedbackDueRecord,
  type FeedbackInput,
  type FeedbackRecord,
  type LibraryDeps,
  type LibraryListResult,
  type LibrarySections,
  type ListEntriesFilters,
  type ListFeedbackFilters,
  type NewEntryInput,
  type ReviewEntryInput,
  type UpdateEntryInput,
  type VersionRecord
} from './types';

interface EntryRow {
  id: string;
  key: string;
  title: string;
  target_key: string;
  sections_json: string;
  references_json: string;
  status: string;
  version: number;
  published_version: number | null;
  review_decision: string | null;
  review_note: string | null;
  reviewed_by: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

interface VersionRow {
  id: string;
  entry_id: string;
  version: number;
  title: string;
  sections_json: string;
  references_json: string;
  skill_keys_json: string;
  published_by: string;
  reviewed_by: string | null;
  published_at: string;
}

interface FeedbackRow {
  id: string;
  entry_id: string;
  entry_title?: string;
  version: number | null;
  staff_id: string;
  kind: string;
  body: string;
  status: string;
  resolution: string | null;
  created_at: string;
  resolved_at: string | null;
}

interface SkillRow {
  entry_id: string;
  skill_key: string;
}

interface ContentFeedbackRow {
  id: string;
  content_kind: string;
  content_key: string;
  verdict: string;
  note: string | null;
  staff_id: string;
  author_name: string;
  created_at: string;
}

interface SuggestionRow {
  id: string;
  key: string;
  title: string;
  target_key: string;
  published_version: number;
  references_json: string;
  published_at: string;
}

const SKILL_KEYS = new Set(allSkillKeys());
const STATUSES = new Set(['draft', 'in_review', 'published', 'archived']);

// تجربهٔ میدان روی هر محتوای کتابخانه (0135) — kind پنج‌گانهٔ محتوا، حکم سه‌حکمی، سقف یادداشت
const CONTENT_FEEDBACK_KINDS = new Set(['entry', 'exercise', 'game', 'family', 'skill']);
const CONTENT_FEEDBACK_VERDICTS = new Set(['worked', 'adjusted', 'weak']);
const CONTENT_FEEDBACK_NOTE_MAX = 500;
const CONTENT_FEEDBACK_LIST_LIMIT = 20;

function assertAuthorRole(actor: AuthContext): void {
  if (actor.role !== 'manager' && actor.role !== 'therapist') {
    throw new ForbiddenError('تدوین و داوری کتابخانهٔ مداخلات فقط برای درمانگر و مدیر مجاز است');
  }
}

function assertManager(actor: AuthContext): void {
  if (actor.role !== 'manager') {
    throw new ForbiddenError('بستن بازخورد فقط توسط مدیر مجاز است');
  }
}

/** ویرایش/بازکردن نسخهٔ تازه = مؤلف خودش یا مدیر (داور و بقیه ممنوع)؛ پیام بر اساس عمل قابل بازنویسی است */
function assertEditor(actor: AuthContext, entry: EntryRow, message = 'ویرایش مدخل فقط توسط مؤلف یا مدیر مجاز است'): void {
  if (actor.role !== 'manager' && actor.staffId !== entry.created_by) {
    throw new ForbiddenError(message);
  }
}

/** کلیدهای شش‌بخشی شناخته‌شده، trim و حذف بخش‌های خالی */
function normalizeSections(raw: LibrarySections | undefined): LibrarySections {
  const out: LibrarySections = {};
  if (!raw) return out;
  for (const k of LIBRARY_SECTION_KEYS) {
    const v = raw[k];
    if (typeof v === 'string' && v.trim().length > 0) out[k] = v.trim();
  }
  return out;
}

function normalizeReferences(raw: string[] | undefined): string[] {
  if (!raw) return [];
  return raw.map((r) => String(r ?? '').trim()).filter((r) => r.length > 0);
}

/** اعتبار پیوند مهارت: فقط برگ‌های درخت اسکیل v2 — پیوند بیرون از درخت کل گردش را می‌شکند */
function validateSkillKeys(raw: string[] | undefined): string[] {
  if (!raw || raw.length === 0) return [];
  const unique = [...new Set(raw.map((k) => String(k ?? '').trim()).filter(Boolean))];
  for (const k of unique) {
    if (!SKILL_KEYS.has(k)) {
      throw new ValidationError(`کلید مهارت «${k}» در درخت اسکیل نیست — پیوند فقط به برگ‌های درخت مجاز است`);
    }
  }
  return sortFocusKeys(unique); // ترتیب درختی برای پایداری ذخیره و خواندن
}

/** گیت داوری: هر شش بخش باید پر باشد — پیش‌نویس نیم‌بند به داوری نمی‌رود */
function requireCompleteSections(sections: LibrarySections): void {
  const missing = LIBRARY_SECTION_KEYS.filter((k) => !(typeof sections[k] === 'string' && (sections[k] as string).length > 0));
  if (missing.length > 0) {
    throw new ConflictError(`برای ارسال به داوری هر شش بخش باید پر باشد — بخش‌های ناقص: ${missing.join('، ')}`);
  }
}

function parseJsonArray(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

function parseJsonSections(raw: string): LibrarySections {
  try {
    const v = JSON.parse(raw);
    return (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as LibrarySections;
  } catch {
    return {};
  }
}

function entryRowToRecord(row: EntryRow, skills: string[]): EntryRecord {
  return {
    id: row.id,
    key: row.key,
    title: row.title,
    targetKey: row.target_key,
    targetTitle: targetOf(row.target_key)?.title ?? null,
    status: row.status as EntryRecord['status'],
    version: row.version,
    publishedVersion: row.published_version,
    sections: parseJsonSections(row.sections_json),
    references: parseJsonArray(row.references_json),
    skillKeys: skills,
    reviewDecision: (row.review_decision as EntryRecord['reviewDecision']) ?? null,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function versionRowToRecord(row: VersionRow): VersionRecord {
  return {
    id: row.id,
    entryId: row.entry_id,
    version: row.version,
    title: row.title,
    sections: parseJsonSections(row.sections_json),
    references: parseJsonArray(row.references_json),
    skillKeys: parseJsonArray(row.skill_keys_json),
    publishedBy: row.published_by,
    reviewedBy: row.reviewed_by,
    publishedAt: row.published_at
  };
}

function feedbackRowToRecord(row: FeedbackRow): FeedbackRecord {
  return {
    id: row.id,
    entryId: row.entry_id,
    entryTitle: row.entry_title ?? '',
    version: row.version,
    staffId: row.staff_id,
    kind: row.kind as FeedbackRecord['kind'],
    body: row.body,
    status: row.status as FeedbackRecord['status'],
    resolution: row.resolution,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at
  };
}

function contentFeedbackRowToRecord(row: ContentFeedbackRow): ContentFeedbackRecord {
  return {
    id: row.id,
    contentKind: row.content_kind as ContentFeedbackKind,
    contentKey: row.content_key,
    verdict: row.verdict as ContentFeedbackVerdict,
    note: row.note,
    staffId: row.staff_id,
    authorName: row.author_name,
    createdAt: row.created_at
  };
}

/** اعتبارسنجی مشترک ثبت/خواندن تجربهٔ میدان — kind پنج‌گانه و کلید یک‌تکهٔ ۱..۱۲۰ نویسه */
function normalizeContentTarget(contentKind: string, contentKey: string): { kind: ContentFeedbackKind; key: string } {
  const kind = String(contentKind ?? '').trim();
  if (!CONTENT_FEEDBACK_KINDS.has(kind)) {
    throw new ValidationError(`نوع محتوا «${kind || 'خالی'}» شناخته‌شده نیست — انواع مجاز: entry، exercise، game، family، skill`);
  }
  const key = String(contentKey ?? '').trim();
  if (!key) throw new ValidationError('کلید محتوا الزامی است');
  if (key.length > 120) throw new ValidationError('کلید محتوا حداکثر ۱۲۰ نویسه است');
  return { kind: kind as ContentFeedbackKind, key };
}

/** عمر نسخهٔ منتشرشده بر حسب روز — مبنای بج کهنگی شش‌ماهه */
function ageDaysOf(publishedAt: string): number {
  const ms = Date.now() - Date.parse(publishedAt);
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor(ms / 86400000));
}

export function createInterventionLibraryService(deps: LibraryDeps) {
  const { db, audit, logger } = deps;
  const log = logger.child('intervention-library');

  async function getEntryRow(id: string): Promise<EntryRow | null> {
    return db.queryOne<EntryRow>(
      `SELECT id, key, title, target_key, sections_json, references_json, status, version,
              published_version, review_decision, review_note, reviewed_by, submitted_at, reviewed_at,
              created_by, updated_by, created_at, updated_at
         FROM intervention_entries WHERE id = ?`,
      [id]
    );
  }

  async function skillsForEntries(entryIds: string[]): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    // تکه‌بندی دروازهٔ in-chunks — فراخوان با شناسه‌های یک صفحه (تا ۱۰۰) از سقف ۹۰تایی هم امن می‌ماند
    for (const chunk of inParamChunks(entryIds)) {
      const rows = await db.query<SkillRow>(
        `SELECT entry_id, skill_key FROM intervention_entry_skills WHERE entry_id IN (${inPlaceholders(chunk.length)})`,
        chunk
      );
      for (const r of rows) {
        const list = map.get(r.entry_id) ?? [];
        list.push(r.skill_key);
        map.set(r.entry_id, list);
      }
    }
    for (const [k, list] of map) map.set(k, sortFocusKeys(list)); // ترتیب درختی پایدار
    return map;
  }

  async function replaceSkills(tx: { execute: (sql: string, params?: unknown[]) => Promise<unknown> }, entryId: string, skillKeys: string[]): Promise<void> {
    await tx.execute(`DELETE FROM intervention_entry_skills WHERE entry_id = ?`, [entryId]);
    for (const k of skillKeys) {
      await tx.execute(`INSERT INTO intervention_entry_skills (entry_id, skill_key) VALUES (?, ?)`, [entryId, k]);
    }
  }

  return {
    async create(input: NewEntryInput, actor: AuthContext): Promise<EntryRecord> {
      assertAuthorRole(actor);
      const title = input.title.trim();
      if (title.length < 2) throw new ValidationError('عنوان مدخل حداقل ۲ نویسه است');
      if (!targetOf(input.targetKey)) {
        throw new ValidationError(`کلید هدف «${input.targetKey}» در کاتالوگ هدف‌ها نیست`);
      }
      const skills = validateSkillKeys(input.skillKeys);
      const sections = normalizeSections(input.sections);
      const references = normalizeReferences(input.references);

      const id = crypto.randomUUID();
      const key = `lib-${input.targetKey}-${id.slice(0, 8)}`; // شناسهٔ پایدار برای پیوند کارت‌ها در فاز ۲
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO intervention_entries (id, key, title, target_key, sections_json, references_json, status, version, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?)`,
          [id, key, title, input.targetKey, JSON.stringify(sections), JSON.stringify(references), actor.staffId, actor.staffId]
        );
        await replaceSkills(tx, id, skills);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.entry.created',
          resourceType: 'intervention_entry',
          resourceId: id,
          changes: { title: { from: null, to: title }, targetKey: { from: null, to: input.targetKey } }
        });
      });
      log.info('library.entry.created', { id, targetKey: input.targetKey });
      const created = await this.getById(id);
      return created as EntryRecord;
    },

    async list(filters: ListEntriesFilters, _actor: AuthContext): Promise<LibraryListResult> {
      const pageSize = Math.min(Math.max(Number.isFinite(filters.pageSize) ? Number(filters.pageSize) : 20, 1), 100);
      const page = clampPage(filters.page);
      const conds: string[] = [];
      const params: unknown[] = [];

      if (filters.status && STATUSES.has(filters.status)) {
        conds.push('e.status = ?');
        params.push(filters.status);
      }
      if (filters.targetKey) {
        conds.push('e.target_key = ?');
        params.push(filters.targetKey);
      }
      const skillFilter = (filters.skills ?? []).map((s) => String(s ?? '').trim()).filter(Boolean);
      if (skillFilter.length > 0) {
        // اجتماع کلیدها (هم‌الگوی focus در بانک تمرین) — کلید ناشناخته نادیده؛ INهای تکه‌شده با OR اجتماع می‌شوند
        const known = skillFilter.filter((k) => SKILL_KEYS.has(k));
        if (known.length > 0) {
          const orChunks = inParamChunks(known)
            .map((c) => `s.skill_key IN (${inPlaceholders(c.length)})`)
            .join(' OR ');
          conds.push(`EXISTS (SELECT 1 FROM intervention_entry_skills s WHERE s.entry_id = e.id AND (${orChunks}))`);
          params.push(...known);
        }
      }
      if (filters.q && filters.q.trim().length > 0) {
        // جستجوی فارسی هم‌الگوی بانک تمرین (ي/ك عربی، نیم‌فاصله، ارقام) — wildcardهای LIKE بی‌اثر
        const like = likePattern(sanitizeFaQuery(filters.q));
        conds.push(`(${faHaystackExpr('e.title')} LIKE ? ESCAPE '\\')`);
        params.push(like);
      }
      const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';

      const totalRow = await db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM intervention_entries e ${where}`,
        params
      );
      const total = totalRow?.total ?? 0;
      const win = pageWindow(total, page, pageSize);

      const rows = await db.query<EntryRow>(
        `SELECT id, key, title, target_key, sections_json, references_json, status, version,
                published_version, review_decision, review_note, reviewed_by, submitted_at, reviewed_at,
                created_by, updated_by, created_at, updated_at
           FROM intervention_entries e ${where}
          ORDER BY e.updated_at DESC, e.id DESC
          LIMIT ${pageSize} OFFSET ${win.offset}`,
        params
      );
      const skillMap = await skillsForEntries(rows.map((r) => r.id));
      const items = rows.map((r) => entryRowToRecord(r, skillMap.get(r.id) ?? []));
      return { items, total, page: win.page, pageSize, hasMore: win.hasMore };
    },

    async getById(id: string): Promise<EntryRecord | null> {
      const row = await getEntryRow(id);
      if (!row) return null;
      const skillMap = await skillsForEntries([id]);
      return entryRowToRecord(row, skillMap.get(id) ?? []);
    },

    async update(id: string, input: UpdateEntryInput, actor: AuthContext): Promise<EntryRecord> {
      assertAuthorRole(actor);
      const row = await getEntryRow(id);
      if (!row) throw new NotFoundError('مدخل');
      assertEditor(actor, row);
      if (row.status === 'published') {
        // قفل نسخه: منتشرشده ویرایش نمی‌شود — نسخهٔ بعدی با supersede باز می‌شود و نسخهٔ فعلی خوانا می‌ماند
        throw new ConflictError('نسخهٔ منتشرشده قفل است — برای ویرایش، نسخهٔ تازه باز کنید');
      }
      if (row.status !== 'draft') {
        throw new ConflictError('مدخل در انتظار داوری است — تا نتیجهٔ داوری ویرایش نمی‌شود');
      }

      const title = input.title !== undefined ? input.title.trim() : undefined;
      if (title !== undefined && title.length < 2) throw new ValidationError('عنوان مدخل حداقل ۲ نویسه است');
      const sections = input.sections !== undefined ? normalizeSections(input.sections) : undefined;
      const references = input.references !== undefined ? normalizeReferences(input.references) : undefined;
      const skills = input.skillKeys !== undefined ? validateSkillKeys(input.skillKeys) : undefined;

      const currentSections = parseJsonSections(row.sections_json);
      const nextSections = sections !== undefined ? sections : null; // null = بدون تغییر (مثل COALESCE)

      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE intervention_entries
              SET title = COALESCE(?, title),
                  sections_json = COALESCE(?, sections_json),
                  references_json = CASE WHEN ? THEN ? ELSE references_json END,
                  updated_by = ?,
                  updated_at = datetime('now')
            WHERE id = ?`,
          [
            title ?? null,
            nextSections !== null ? JSON.stringify({ ...currentSections, ...nextSections }) : null,
            references !== undefined ? 1 : 0,
            JSON.stringify(references ?? []),
            actor.staffId,
            id
          ]
        );
        if (skills !== undefined) await replaceSkills(tx, id, skills);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.entry.updated',
          resourceType: 'intervention_entry',
          resourceId: id,
          changes: {
            ...(title !== undefined ? { title: { from: row.title, to: title } } : {}),
            ...(references !== undefined ? { references: { from: parseJsonArray(row.references_json).length, to: (references ?? []).length } } : {}),
            ...(skills !== undefined ? { skillKeys: { from: null, to: skills.length } } : {})
          }
        });
      });
      log.info('library.entry.updated', { id });
      const updated = await this.getById(id);
      return updated as EntryRecord;
    },

    async submit(id: string, actor: AuthContext): Promise<EntryRecord> {
      assertAuthorRole(actor);
      const row = await getEntryRow(id);
      if (!row) throw new NotFoundError('مدخل');
      assertEditor(actor, row);
      if (row.status !== 'draft') {
        throw new ConflictError('فقط پیش‌نویس به داوری ارسال می‌شود');
      }
      const sections = parseJsonSections(row.sections_json);
      requireCompleteSections(sections); // شش‌بخشی کامل — هم‌قرارداد لینت library-drafts

      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE intervention_entries
              SET status = 'in_review', submitted_at = datetime('now'),
                  review_decision = NULL, review_note = NULL, reviewed_by = NULL, reviewed_at = NULL,
                  updated_by = ?, updated_at = datetime('now')
            WHERE id = ?`,
          [actor.staffId, id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.entry.submitted',
          resourceType: 'intervention_entry',
          resourceId: id,
          changes: { status: { from: 'draft', to: 'in_review' } }
        });
      });
      log.info('library.entry.submitted', { id });
      const submitted = await this.getById(id);
      return submitted as EntryRecord;
    },

    async review(id: string, input: ReviewEntryInput, actor: AuthContext): Promise<EntryRecord> {
      assertAuthorRole(actor);
      const row = await getEntryRow(id);
      if (!row) throw new NotFoundError('مدخل');
      if (row.status !== 'in_review') {
        throw new ConflictError('داوری فقط برای مدخلِ در انتظار داوری ممکن است');
      }
      // گیت داور ≠ مؤلف — تصمیم ثبت‌شدهٔ رودمپ (G2)
      if (actor.staffId === row.created_by) {
        throw new ForbiddenError('داور نمی‌تواند مؤلفِ همان مدخل باشد — داوری به همکار دیگر بسپارید');
      }
      const note = input.note?.trim() ? input.note.trim() : null;
      if (input.decision === 'rejected' && !note) {
        throw new ValidationError('برای ردّ مدخل، یادداشت داوری (علت) الزامی است');
      }

      const toStatus = input.decision === 'approved' ? 'in_review' : 'draft';
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE intervention_entries
              SET status = ?, review_decision = ?, review_note = ?, reviewed_by = ?,
                  reviewed_at = datetime('now'), updated_by = ?, updated_at = datetime('now')
            WHERE id = ?`,
          [toStatus, input.decision, note, actor.staffId, actor.staffId, id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.entry.reviewed',
          resourceType: 'intervention_entry',
          resourceId: id,
          changes: { reviewDecision: { from: null, to: input.decision }, status: { from: row.status, to: toStatus } }
        });
      });
      log.info('library.entry.reviewed', { id, decision: input.decision });
      const reviewed = await this.getById(id);
      return reviewed as EntryRecord;
    },

    async publish(id: string, actor: AuthContext): Promise<EntryRecord> {
      assertAuthorRole(actor);
      const row = await getEntryRow(id);
      if (!row) throw new NotFoundError('مدخل');
      if (row.status !== 'in_review') {
        throw new ConflictError('انتشار فقط پس از داوری ممکن است');
      }
      if (row.review_decision !== 'approved') {
        throw new ConflictError('انتشار فقط برای مدخلِ تأییدشدهٔ داوری ممکن است');
      }
      // دروازهٔ G2 — «بدون ارجاع منتشر نمی‌شود»: انتشار بدون حداقل یک ارجاع ناممکن است
      const references = parseJsonArray(row.references_json);
      if (references.length === 0) {
        throw new ConflictError('بدون ارجاع منتشر نمی‌شود — دست‌کم یک ارجاع علمی در مدخل ثبت کنید');
      }

      const skillMap = await skillsForEntries([id]);
      const skills = skillMap.get(id) ?? [];
      const version = row.version;
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO intervention_versions (id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [crypto.randomUUID(), id, version, row.title, row.sections_json, row.references_json, JSON.stringify(skills), actor.staffId, row.reviewed_by]
        );
        await tx.execute(
          `UPDATE intervention_entries
              SET status = 'published', published_version = ?, updated_by = ?, updated_at = datetime('now')
            WHERE id = ?`,
          [version, actor.staffId, id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.entry.published',
          resourceType: 'intervention_entry',
          resourceId: id,
          changes: { version: { from: row.published_version, to: version }, references: { from: null, to: references.length } }
        });
      });
      log.info('library.entry.published', { id, version });
      const published = await this.getById(id);
      return published as EntryRecord;
    },

    async supersede(id: string, actor: AuthContext): Promise<EntryRecord> {
      assertAuthorRole(actor);
      const row = await getEntryRow(id);
      if (!row) throw new NotFoundError('مدخل');
      if (row.status !== 'published') {
        throw new ConflictError('بازکردن نسخهٔ تازه فقط برای مدخل منتشرشده ممکن است');
      }
      // گیشان تلهٔ supersede: ویرایشگرِ پیش‌نویسِ حاصل فقط مؤلف یا مدیر است (همان assertEditor ویرایش draft) —
      // وگرنه همکارِ غیرمؤلف نسخهٔ تازه‌ای می‌سازد که نه می‌تواند ویرایشش کند نه به داوری بفرستد
      assertEditor(actor, row, 'بازکردن نسخهٔ تازه فقط توسط مؤلف یا مدیر مجاز است');
      // محتوای نسخهٔ منتشرشده مبنای ویرایش بعدی است (نه محتوای درگشت‌نیافته)
      const latest = await db.queryOne<VersionRow>(
        `SELECT * FROM intervention_versions WHERE entry_id = ? ORDER BY version DESC LIMIT 1`,
        [id]
      );
      const nextVersion = row.version + 1;
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE intervention_entries
              SET status = 'draft', version = ?,
                  sections_json = ?, references_json = ?,
                  review_decision = NULL, review_note = NULL, reviewed_by = NULL,
                  submitted_at = NULL, reviewed_at = NULL,
                  updated_by = ?, updated_at = datetime('now')
            WHERE id = ?`,
          [
            nextVersion,
            latest?.sections_json ?? row.sections_json,
            latest?.references_json ?? row.references_json,
            actor.staffId,
            id
          ]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.entry.superseded',
          resourceType: 'intervention_entry',
          resourceId: id,
          changes: { status: { from: 'published', to: 'draft' }, version: { from: row.version, to: nextVersion } }
        });
      });
      log.info('library.entry.superseded', { id, nextVersion });
      const reopened = await this.getById(id);
      return reopened as EntryRecord;
    },

    async listVersions(id: string): Promise<VersionRecord[]> {
      const entry = await getEntryRow(id);
      if (!entry) throw new NotFoundError('مدخل');
      const rows = await db.query<VersionRow>(
        `SELECT id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at
           FROM intervention_versions WHERE entry_id = ? ORDER BY version DESC`,
        [id]
      );
      return rows.map(versionRowToRecord);
    },

    async getVersion(id: string, version: number): Promise<VersionRecord | null> {
      const entry = await getEntryRow(id);
      if (!entry) throw new NotFoundError('مدخل');
      if (!Number.isInteger(version) || version < 1) throw new ValidationError('شمارهٔ نسخه نامعتبر است');
      const row = await db.queryOne<VersionRow>(
        `SELECT id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at
           FROM intervention_versions WHERE entry_id = ? AND version = ?`,
        [id, version]
      );
      return row ? versionRowToRecord(row) : null;
    },

    async addFeedback(entryId: string, input: FeedbackInput, actor: AuthContext): Promise<FeedbackRecord> {
      assertAuthorRole(actor);
      const row = await getEntryRow(entryId);
      if (!row) throw new NotFoundError('مدخل');
      if (row.status !== 'published') {
        throw new ConflictError('بازخورد میدان فقط برای مدخل منتشرشده ثبت می‌شود');
      }
      const id = crypto.randomUUID();
      const version = input.version ?? row.published_version;
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO intervention_feedback (id, entry_id, version, staff_id, kind, body)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, entryId, version, actor.staffId, input.kind, input.body.trim()]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.feedback.created',
          resourceType: 'intervention_feedback',
          resourceId: id,
          changes: { entryId: { from: null, to: entryId }, kind: { from: null, to: input.kind } }
        });
      });
      log.info('library.feedback.created', { entryId, kind: input.kind });
      const created = await db.queryOne<FeedbackRow>(
        `SELECT f.*, e.title AS entry_title
           FROM intervention_feedback f JOIN intervention_entries e ON e.id = f.entry_id
          WHERE f.id = ?`,
        [id]
      );
      return feedbackRowToRecord(created as FeedbackRow);
    },

    async listFeedback(filters: ListFeedbackFilters): Promise<FeedbackRecord[]> {
      const conds: string[] = [];
      const params: unknown[] = [];
      if (filters.status === 'open' || filters.status === 'resolved') {
        conds.push('f.status = ?');
        params.push(filters.status);
      }
      if (filters.entryId) {
        conds.push('f.entry_id = ?');
        params.push(filters.entryId);
      }
      const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
      const limit = Math.min(Math.max(Number.isFinite(filters.limit) ? Number(filters.limit) : 50, 1), 200);
      const rows = await db.query<FeedbackRow>(
        `SELECT f.id, f.entry_id, f.version, f.staff_id, f.kind, f.body, f.status, f.resolution, f.created_at, f.resolved_at,
                e.title AS entry_title
           FROM intervention_feedback f
           JOIN intervention_entries e ON e.id = f.entry_id
           ${where}
          ORDER BY f.created_at DESC
          LIMIT ${limit}`,
        params
      );
      return rows.map(feedbackRowToRecord);
    },

    async resolveFeedback(id: string, input: { resolution?: string | null }, actor: AuthContext): Promise<FeedbackRecord> {
      assertManager(actor);
      const row = await db.queryOne<FeedbackRow>(
        `SELECT f.*, e.title AS entry_title
           FROM intervention_feedback f JOIN intervention_entries e ON e.id = f.entry_id
          WHERE f.id = ?`,
        [id]
      );
      if (!row) throw new NotFoundError('بازخورد');
      if (row.status !== 'open') {
        throw new ConflictError('این بازخورد قبلاً بسته شده است');
      }
      const resolution = input.resolution?.trim() ? input.resolution.trim() : null;
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE intervention_feedback SET status = 'resolved', resolution = ?, resolved_at = datetime('now') WHERE id = ?`,
          [resolution, id]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.feedback.resolved',
          resourceType: 'intervention_feedback',
          resourceId: id,
          changes: { status: { from: 'open', to: 'resolved' } }
        });
      });
      log.info('library.feedback.resolved', { id });
      const updated = await db.queryOne<FeedbackRow>(
        `SELECT f.*, e.title AS entry_title
           FROM intervention_feedback f JOIN intervention_entries e ON e.id = f.entry_id
          WHERE f.id = ?`,
        [id]
      );
      return feedbackRowToRecord(updated as FeedbackRow);
    },

    // ─── تجربهٔ میدان روی هر محتوای کتابخانه (0135): فعالیت/تمرین/بازی/مطلب خانواده/مهارت ───

    async addContentFeedback(input: ContentFeedbackInput, actor: AuthContext): Promise<ContentFeedbackRecord> {
      assertAuthorRole(actor);
      const { kind, key } = normalizeContentTarget(input.contentKind, input.contentKey);
      if (!CONTENT_FEEDBACK_VERDICTS.has(String(input.verdict ?? ''))) {
        throw new ValidationError('حکم تجربه نامعتبر است — حکم‌های مجاز: worked، adjusted، weak');
      }
      const note = String(input.note ?? '').trim();
      if (note.length > CONTENT_FEEDBACK_NOTE_MAX) {
        throw new ValidationError(`یادداشت تجربه حداکثر ${CONTENT_FEEDBACK_NOTE_MAX} نویسه است`);
      }
      const id = crypto.randomUUID();
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO library_content_feedback (id, content_kind, content_key, verdict, note, staff_id, author_name)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, kind, key, input.verdict, note.length > 0 ? note : null, actor.staffId, actor.displayName]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'library.content_feedback.created',
          resourceType: 'library_content_feedback',
          resourceId: id,
          changes: { contentKind: { from: null, to: kind }, contentKey: { from: null, to: key }, verdict: { from: null, to: input.verdict } }
        });
      });
      log.info('library.content_feedback.created', { contentKind: kind, verdict: input.verdict });
      const created = await db.queryOne<ContentFeedbackRow>(
        `SELECT id, content_kind, content_key, verdict, note, staff_id, author_name, created_at
           FROM library_content_feedback WHERE id = ?`,
        [id]
      );
      return contentFeedbackRowToRecord(created as ContentFeedbackRow);
    },

    async listContentFeedback(contentKind: string, contentKey: string): Promise<ContentFeedbackSummary> {
      const { kind, key } = normalizeContentTarget(contentKind, contentKey);
      const params = [kind, key];
      const rows = await db.query<ContentFeedbackRow>(
        `SELECT id, content_kind, content_key, verdict, note, staff_id, author_name, created_at
           FROM library_content_feedback
          WHERE content_kind = ? AND content_key = ?
          ORDER BY created_at DESC, id DESC
          LIMIT ${CONTENT_FEEDBACK_LIST_LIMIT}`,
        params
      );
      // شمارش حکم‌ها روی «همهٔ» ردیف‌های محتوا است، نه فقط ۲۰ تای آخر — خلاصهٔ میدان کل تجربه‌هاست
      const countRows = await db.query<{ verdict: string; n: number }>(
        `SELECT verdict, COUNT(*) AS n
           FROM library_content_feedback
          WHERE content_kind = ? AND content_key = ?
          GROUP BY verdict`,
        params
      );
      const counts = { worked: 0, adjusted: 0, weak: 0 };
      let total = 0;
      for (const r of countRows) {
        if (r.verdict in counts) counts[r.verdict as ContentFeedbackVerdict] = r.n;
        total += r.n;
      }
      return { items: rows.map(contentFeedbackRowToRecord), counts, total };
    },

    // ─── فاز ۲ رودمپ: مصرف در بالین ───

    async suggestByTarget(targetKey: string, limit?: number): Promise<EntrySuggestion[]> {
      const key = String(targetKey ?? '').trim();
      if (!key || !targetOf(key)) {
        throw new ValidationError(`کلید هدف «${key}» در کاتالوگ هدف‌ها نیست`);
      }
      const cap = Math.min(Math.max(Number.isFinite(limit) ? Number(limit) : 3, 1), 10);
      // فقط منتشرشده‌ها — نسخهٔ منتشرشدهٔ هر مدخل با JOIN نسخهٔ متناظر می‌آید
      const rows = await db.query<SuggestionRow>(
        `SELECT e.id, e.key, e.title, e.target_key, e.published_version, v.references_json, v.published_at
           FROM intervention_entries e
           JOIN intervention_versions v ON v.entry_id = e.id AND v.version = e.published_version
          WHERE e.status = 'published' AND e.target_key = ?
          ORDER BY v.published_at DESC, e.key DESC
          LIMIT ${cap}`,
        [key]
      );
      const skillMap = await skillsForEntries(rows.map((r) => r.id));
      return rows.map((r) => {
        const ageDays = ageDaysOf(r.published_at);
        return {
          id: r.id,
          key: r.key,
          title: r.title,
          targetKey: r.target_key,
          version: r.published_version,
          publishedAt: r.published_at,
          ageDays,
          stale: ageDays > LIBRARY_STALE_AFTER_DAYS,
          referencesCount: parseJsonArray(r.references_json).length,
          skillKeys: skillMap.get(r.id) ?? []
        };
      });
    },

    async getProvenance(id: string): Promise<EntryProvenance | null> {
      const row = await getEntryRow(id);
      if (!row) return null;
      if (row.status !== 'published' || row.published_version === null) {
        throw new ConflictError('پشتوانهٔ علمی پس از انتشار نسخه ساخته می‌شود — این مدخل هنوز منتشر نشده است');
      }
      const version = await db.queryOne<VersionRow>(
        `SELECT id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at
           FROM intervention_versions WHERE entry_id = ? AND version = ?`,
        [id, row.published_version]
      );
      if (!version) throw new NotFoundError('نسخهٔ منتشرشده');
      const skillMap = await skillsForEntries([id]);
      const ageDays = ageDaysOf(version.published_at);
      return {
        entryId: row.id,
        key: row.key,
        title: version.title,
        targetKey: row.target_key,
        version: version.version,
        publishedAt: version.published_at,
        ageDays,
        stale: ageDays > LIBRARY_STALE_AFTER_DAYS,
        staleAfterDays: LIBRARY_STALE_AFTER_DAYS,
        references: parseJsonArray(version.references_json),
        skillKeys: skillMap.get(id) ?? [],
        publishedBy: version.published_by,
        reviewedBy: version.reviewed_by
      };
    },

    async publishedKeysExist(keys: string[]): Promise<Set<string>> {
      // گیت پیوند entry_key (تزریقی به موتور بالینی): فقط کلیدهای مدخلِ «منتشرشده» برمی‌گردند
      const clean = [...new Set(keys.map((k) => String(k ?? '').trim()).filter(Boolean))];
      const found = new Set<string>();
      for (const chunk of inParamChunks(clean)) {
        const rows = await db.query<{ key: string }>(
          `SELECT key FROM intervention_entries WHERE status = 'published' AND key IN (${inPlaceholders(chunk.length)})`,
          chunk
        );
        for (const r of rows) found.add(r.key);
      }
      return found;
    },

    async getByKey(key: string): Promise<EntryRecord | null> {
      // جستجو با کلید پایدار (lib-<هدف>-<۸ نویسه>) — خوراک اکشن «ثبت بازخورد» روی کارت‌های پیونددار
      const clean = String(key ?? '').trim();
      if (!/^[a-z0-9][a-z0-9_-]{2,63}$/.test(clean)) return null;
      const row = await db.queryOne<EntryRow>(
        `SELECT id, key, title, target_key, sections_json, references_json, status, version,
                published_version, review_decision, review_note, reviewed_by, submitted_at, reviewed_at,
                created_by, updated_by, created_at, updated_at
           FROM intervention_entries WHERE key = ?`,
        [clean]
      );
      if (!row) return null;
      const skillMap = await skillsForEntries([row.id]);
      return entryRowToRecord(row, skillMap.get(row.id) ?? []);
    },

    async feedbackDue(days?: number): Promise<FeedbackDueRecord[]> {
      // حلقهٔ «بازخورد از جلسهٔ انجام‌شده» (فاز ۲ گام ۸): مدخل‌هایی که entry_keyشان در جلسات
      // انجام‌شدهٔ پنجرهٔ اخیر به‌کار رفته و هنوز هیچ بازخورد میدانی ندارند. خواندن فقط-خواندنی
      // از جدول‌های موتور بالینی — هم‌قرارداد absorb کارت‌های اخیر.
      const win = Math.min(Math.max(Number.isFinite(days) ? Number(days) : 90, 7), 365);
      const rows = await db.query<{ items_json: string; done_at: string }>(
        `SELECT ps.items_json, ps.done_at
           FROM pathway_sessions ps
           JOIN intervention_paths ip ON ip.id = ps.pathway_id
          WHERE ip.deleted_at IS NULL AND ps.status = 'done' AND ps.done_at IS NOT NULL
            AND ps.done_at >= date('now', ?)
          LIMIT 800`,
        [`-${win} days`]
      );
      const usage = new Map<string, { count: number; lastUsedAt: string }>();
      for (const r of rows) {
        let items: unknown[] = [];
        try {
          const parsed: unknown = JSON.parse(r.items_json ?? '[]');
          if (Array.isArray(parsed)) items = parsed;
        } catch {
          items = [];
        }
        for (const it of items) {
          const key = (it as { entryKey?: unknown })?.entryKey;
          if (typeof key !== 'string' || !key) continue;
          const prev = usage.get(key);
          const prevLast = prev?.lastUsedAt ?? '';
          usage.set(key, {
            count: (prev?.count ?? 0) + 1,
            lastUsedAt: prevLast > r.done_at ? prevLast : r.done_at
          });
        }
      }
      if (!usage.size) return [];
      const found = new Map<string, { id: string; key: string; title: string; published_version: number }>();
      const keys = [...usage.keys()];
      for (const chunk of inParamChunks(keys)) {
        const es = await db.query<{ id: string; key: string; title: string; published_version: number | null; status: string }>(
          `SELECT id, key, title, published_version, status FROM intervention_entries WHERE key IN (${inPlaceholders(chunk.length)})`,
          chunk
        );
        for (const e of es) {
          // فقط مدخل زندهٔ منتشرشده — بایگانی‌شده صف بازخورد نمی‌گیرد
          if (e.status === 'published' && e.published_version !== null) {
            found.set(e.key, { id: e.id, key: e.key, title: e.title, published_version: e.published_version });
          }
        }
      }
      const haveFeedback = new Set<string>();
      const ids = [...found.values()].map((e) => e.id);
      for (const chunk of inParamChunks(ids)) {
        const fs = await db.query<{ entry_id: string }>(
          `SELECT DISTINCT entry_id FROM intervention_feedback WHERE entry_id IN (${inPlaceholders(chunk.length)})`,
          chunk
        );
        for (const f of fs) haveFeedback.add(f.entry_id);
      }
      return [...found.values()]
        .filter((e) => !haveFeedback.has(e.id))
        .map((e) => ({
          entryId: e.id,
          key: e.key,
          title: e.title,
          version: e.published_version,
          usedCount: usage.get(e.key)?.count ?? 0,
          lastUsedAt: usage.get(e.key)?.lastUsedAt ?? ''
        }))
        .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt))
        .slice(0, 20);
    }
  };
}
