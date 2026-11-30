// کتابخانهٔ مداخلات — صفحهٔ مرجع هر هدف کاتالوگ با گردش تدوین ← داوری ← انتشار و نسخهٔ تغییرناپذیر
// رودمپ فاز ۱ (دستهٔ ۱۱): مایگریشن 0133 + ماژول با گیت «بدون ارجاع منتشر نمی‌شود» و قفل نسخه در سرویس.
import type { AuthContext } from '@core/shared';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';

// شش بخش قالب صفحهٔ مرجع — هم‌نام قالب پوشهٔ library-drafts (لینت شش‌بخشی)
export const LIBRARY_SECTION_KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family'] as const;
export type LibrarySectionKey = (typeof LIBRARY_SECTION_KEYS)[number];
export type LibrarySections = Partial<Record<LibrarySectionKey, string>>;

export type EntryStatus = 'draft' | 'in_review' | 'published' | 'archived';
export type ReviewDecision = 'approved' | 'rejected';
export type FeedbackKind = 'helpful' | 'problem' | 'suggestion';
export type FeedbackStatus = 'open' | 'resolved';

// تجربهٔ میدان روی هر محتوای کتابخانه (0135) — kind پنج‌گانهٔ محتوا و حکم سه‌حکمی میدانی
export type ContentFeedbackKind = 'entry' | 'exercise' | 'game' | 'family' | 'skill';
export type ContentFeedbackVerdict = 'worked' | 'adjusted' | 'weak';

export interface EntryRecord {
  id: string;
  key: string;
  title: string;
  targetKey: string;
  targetTitle: string | null;
  status: EntryStatus;
  version: number;
  publishedVersion: number | null;
  sections: LibrarySections;
  references: string[];
  skillKeys: string[];
  reviewDecision: ReviewDecision | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  createdBy: string;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/** نسخهٔ تغییرناپذیر — فقط خواندنی؛ سرویس هرگز آپدیت نمی‌کند (INSERT-only) */
export interface VersionRecord {
  id: string;
  entryId: string;
  version: number;
  title: string;
  sections: LibrarySections;
  references: string[];
  skillKeys: string[];
  publishedBy: string;
  reviewedBy: string | null;
  publishedAt: string;
}

export interface FeedbackRecord {
  id: string;
  entryId: string;
  entryTitle: string;
  version: number | null;
  staffId: string;
  kind: FeedbackKind;
  body: string;
  status: FeedbackStatus;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

// بج کهنگی شش‌ماهه (فاز ۲ گام ۸) — مدخل منتشرشده‌ای که تازه‌تر از این بازه داوری/تازه‌سازی نشده «کهنه» است
export const LIBRARY_STALE_AFTER_DAYS = 180;

/** پیشنهاد مدخل منتشرشده برای یک هدف — خوراک پیشنهادگر «ساخت مسیر بر اساس هدف» (فاز ۲ گام ۷) */
export interface EntrySuggestion {
  id: string;
  key: string;
  title: string;
  targetKey: string;
  version: number;
  publishedAt: string;
  ageDays: number;
  stale: boolean;
  referencesCount: number;
  skillKeys: string[];
}

/** پشتوانهٔ علمی در نقطهٔ تصمیم — ارجاع‌ها + بج کهنگی (فاز ۲ گام ۸؛ مصرف: پیکر کارت، بانک، پرونده) */
export interface EntryProvenance {
  entryId: string;
  key: string;
  title: string;
  targetKey: string;
  version: number;
  publishedAt: string;
  ageDays: number;
  stale: boolean;
  staleAfterDays: number;
  references: string[];
  skillKeys: string[];
  publishedBy: string;
  reviewedBy: string | null;
}

/** صف بازخورد میدانی — مدخل به‌کاررفته در جلسات انجام‌شدهٔ اخیر که هنوز بازخوردی ندارد (فاز ۲ گام ۸) */
export interface FeedbackDueRecord {
  entryId: string;
  key: string;
  title: string;
  version: number;
  usedCount: number;
  lastUsedAt: string;
}

export interface NewEntryInput {
  title: string;
  targetKey: string;
  sections?: LibrarySections;
  references?: string[];
  skillKeys?: string[];
}

export interface UpdateEntryInput {
  title?: string;
  sections?: LibrarySections;
  references?: string[];
  skillKeys?: string[]; // undefined = بدون تغییر؛ [] = پاک‌کردن پیوندها
}

export interface ReviewEntryInput {
  decision: ReviewDecision;
  note?: string | null;
}

export interface FeedbackInput {
  kind: FeedbackKind;
  body: string;
  version?: number | null;
}

export interface ResolveFeedbackInput {
  resolution?: string | null;
}

/** ثبت تجربهٔ میدان روی یک محتوا — content_key شناسهٔ پایدار محتوا در نوع خودش است (بدون FK؛ 0135) */
export interface ContentFeedbackInput {
  contentKind: ContentFeedbackKind;
  contentKey: string;
  verdict: ContentFeedbackVerdict;
  note?: string | null;
}

/** ردیف تجربهٔ ثبت‌شده — author_name snapshot نام نمایشی در لحظهٔ ثبت است */
export interface ContentFeedbackRecord {
  id: string;
  contentKind: ContentFeedbackKind;
  contentKey: string;
  verdict: ContentFeedbackVerdict;
  note: string | null;
  staffId: string;
  authorName: string;
  createdAt: string;
}

/** خلاصهٔ تجربه‌های یک محتوا: ۲۰ تای آخر + شمارش کامل حکم‌ها روی همهٔ ردیف‌ها */
export interface ContentFeedbackSummary {
  items: ContentFeedbackRecord[];
  counts: { worked: number; adjusted: number; weak: number };
  total: number;
}

export interface ListEntriesFilters {
  status?: EntryStatus;
  targetKey?: string;
  skills?: string[];
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface LibraryListResult {
  items: EntryRecord[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ListFeedbackFilters {
  status?: FeedbackStatus;
  entryId?: string;
  limit?: number;
}

export interface LibraryDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  now?: () => Date;
}

export interface InterventionLibraryService {
  create(input: NewEntryInput, actor: AuthContext): Promise<EntryRecord>;
  list(filters: ListEntriesFilters, actor: AuthContext): Promise<LibraryListResult>;
  getById(id: string): Promise<EntryRecord | null>;
  update(id: string, input: UpdateEntryInput, actor: AuthContext): Promise<EntryRecord>;
  submit(id: string, actor: AuthContext): Promise<EntryRecord>;
  review(id: string, input: ReviewEntryInput, actor: AuthContext): Promise<EntryRecord>;
  publish(id: string, actor: AuthContext): Promise<EntryRecord>;
  supersede(id: string, actor: AuthContext): Promise<EntryRecord>;
  listVersions(id: string): Promise<VersionRecord[]>;
  getVersion(id: string, version: number): Promise<VersionRecord | null>;
  addFeedback(entryId: string, input: FeedbackInput, actor: AuthContext): Promise<FeedbackRecord>;
  listFeedback(filters: ListFeedbackFilters): Promise<FeedbackRecord[]>;
  resolveFeedback(id: string, input: ResolveFeedbackInput, actor: AuthContext): Promise<FeedbackRecord>;
  // ─── تجربهٔ میدان روی هر محتوای کتابخانه (0135) ───
  addContentFeedback(input: ContentFeedbackInput, actor: AuthContext): Promise<ContentFeedbackRecord>;
  listContentFeedback(contentKind: string, contentKey: string): Promise<ContentFeedbackSummary>;
  // ─── فاز ۲ رودمپ: مصرف در بالین ───
  suggestByTarget(targetKey: string, limit?: number): Promise<EntrySuggestion[]>;
  getProvenance(id: string): Promise<EntryProvenance | null>;
  publishedKeysExist(keys: string[]): Promise<Set<string>>;
  getByKey(key: string): Promise<EntryRecord | null>;
  feedbackDue(days?: number): Promise<FeedbackDueRecord[]>;
}
