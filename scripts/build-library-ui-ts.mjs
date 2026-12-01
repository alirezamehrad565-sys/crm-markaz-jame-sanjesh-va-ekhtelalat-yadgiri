// بستهٔ مشورت — مبدل UI ماژول کتابخانه به TypeScript تایپ‌دار خودبسنده
// ورودی: public/assets/js/views/intervention-library.js (منبع واقعی)
// خروجی: download/library-consult/intervention-library.ui.ts
// تبدیل: بلوک import حذف و به «declare» تایپ‌دار (شکل واقعی از types.ts سرویس) تبدیل می‌شود؛
//        بدنهٔ کد یک نویسه تغییر نمی‌کند تا آنچه مشورت می‌بینید عین وضع موجود باشد.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/home/z/my-project';
const SRC = path.join(ROOT, 'public/assets/js/views/intervention-library.js');
const OUT_DIR = path.join(ROOT, 'download', 'library-consult');
mkdirSync(OUT_DIR, { recursive: true });

const src = readFileSync(SRC, 'utf8');

// ۱) جداسازی همهٔ statementهای import (تک‌خطی و چندخطی)
const IMPORT_RE = /^import(?:\s+\{[\s\S]*?\})?\s*from\s+'([^']+)';\s*$/gm;
const imports = [];
let body = src.replace(IMPORT_RE, (m, mod) => {
  const names = (m.match(/\{([\s\S]*?)\}/) ?? [, ''])[1]
    .split(',').map((s) => s.trim()).filter(Boolean);
  imports.push({ mod, names });
  return `/* [بستهٔ مشورت] import واقعی این ماژول حذف و با declare تایپ‌دار پایین فایل جایگزین شد: ${mod} (${names.join('، ')}) */`;
});

// ۲) سربرگ تایپ‌ها — شکل واقعی EntryRecord از src/domain/intervention-library/types.ts
const header = `// ═══════════════════════════════════════════════════════════════════════════
// بستهٔ مشورت — نسخهٔ TypeScript تایپ‌دارِ UI فعلی «کتابخانهٔ مداخلات»
// منبع عیناً: public/assets/js/views/intervention-library.js (نسخهٔ 1.27.107 + دستهٔ ۲۲)
// سه تغییر صرفاً ساختاری نسبت به مخزن:
//   ۱. بلوک import ES به declare تایپ‌دار تبدیل شده تا این فایل خودبسنده باشد.
//   ۲. تایپ‌های داده (EntryRecord و بقیه) عیناً از src/domain/intervention-library/types.ts سرور آمده‌اند.
//   ۳. بدنهٔ کد هیچ تغییری نکرده — همان منطق vanilla-JS فعلی است.
// ═══════════════════════════════════════════════════════════════════════════

// ─── تایپ‌های داده (عیناً از src/domain/intervention-library/types.ts) ───

export type EntryStatus = 'draft' | 'in_review' | 'published' | 'archived';
export type ReviewDecision = 'approved' | 'rejected';
export type ContentFeedbackKind = 'entry' | 'exercise' | 'game' | 'family' | 'skill';
export type ContentFeedbackVerdict = 'worked' | 'adjusted' | 'weak';

export const LIBRARY_SECTION_KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family'] as const;
export type LibrarySectionKey = (typeof LIBRARY_SECTION_KEYS)[number];
export type LibrarySections = Partial<Record<LibrarySectionKey, string>>;

/** مدخل کتابخانه — شکل wire از API (entryRowToRecord سرویس) */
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

/** بریف یک مهارت — public/assets/js/library-skills.js (SKILL_CONTENT) */
export interface SkillBrief {
  fa: string;
  definition: string;
  signs: string[];
  assessment: string[];
  progress: { metric: string; how: string };
  disorders: string[];
  grades: string[];
}

export interface LibraryGroupMeta { key: string; fa: string; desc: string; }

/** بلوک گروه — public/assets/js/library-content.js (GROUP_CONTENT) */
export interface GroupBrief {
  notice: { title: string; body: string[]; steps: string[] };
  family: { title: string; body: string; steps: string[] };
}

/** برچسب فارسی بازی — library-content.js (GAME_KIND_LABELS: کلید بازی → عنوان کودک) */
export type GameKindLabels = Record<string, string>;
/** نگاشت بازی — library-content.js (GAME_GROUPS: کلید → گروه‌ها + متن‌های اجرا) */
export interface GameGroupEntry { groups: string[]; benefit: string; useHint: string; }

/** شکل ctx که app.js به رندرکننده‌ها می‌دهد — خلاصه؛ شکل کامل در app.js */
export type LibraryCtx = Record<string, any>;

// ─── معادل declare تایپ‌دارِ importهای واقعی ───
// (در مخزن: import { … } from '../api.js' | '../ui.js' | '../format.js' |
//            '../library-skills.js' | '../library-content.js')

declare const api: { get(...args: any[]): Promise<any>; post(...args: any[]): Promise<any> };
declare const session: Record<string, any>;                           // ../api.js
declare const qs: (...args: any[]) => any;                            // ../api.js
declare const el: (...args: any[]) => HTMLElement;                    // ../ui.js — سازندهٔ DOM
declare const icon: (...args: any[]) => Node;                         // ../ui.js
declare const toast: (...args: any[]) => void;                        // ../ui.js
declare const toastError: (...args: any[]) => void;                   // ../ui.js
declare const emptyState: (...args: any[]) => HTMLElement;            // ../ui.js
declare const skeletonState: (...args: any[]) => HTMLElement;         // ../ui.js
declare const errorState: (...args: any[]) => HTMLElement;            // ../ui.js
declare const loadingState: (...args: any[]) => HTMLElement;          // ../ui.js
declare const fa: (...args: any[]) => string;                         // ../format.js — ارقام فارسی

declare const LIBRARY_GROUPS: LibraryGroupMeta[];
declare const SKILL_CONTENT: Record<string, SkillBrief>;
declare const DISORDER_LABELS: Record<string, string>;
declare const GRADE_LABELS: Record<string, string>;
declare const skillFa: (...args: any[]) => string;
declare const skillsOfGroup: (...args: any[]) => string[];
declare const skillsInDisorder: (...args: any[]) => string[];
declare const skillsInGrade: (...args: any[]) => string[];
declare const GAME_GROUPS: Record<string, GameGroupEntry>;
declare const GAME_KIND_LABELS: GameKindLabels;
declare const groupContentOf: (...args: any[]) => GroupBrief;
declare const gamesOfGroup: (...args: any[]) => string[];

// ═════════════ بدنهٔ واقعی ویو — بدون تغییر ═════════════
`;

// ۳) خطوط باقی‌ماندهٔ کامنت‌گذاری‌شدهٔ جایگزینی import را از بدنه حذف کن (سربرگ توضیح می‌دهد)
body = body.replace(/^\/\* \[بستهٔ مشورت\] import واقعی.*\*\/\s*$/gm, '');

// ۴) امضاهای تایپ‌دار — فقط امضا، بدون تغییر منطق؛ هر مورد در سربرگ فایل خروجی ثبت می‌شود
const PATCHES = [
  [/filters = \{\}/g, 'filters: Record<string, any> = {}'],
];
const patchLog = [];
for (const [re, to] of PATCHES) {
  const n = (body.match(re) ?? []).length;
  if (n) { body = body.replace(re, to); patchLog.push(`«${to}» ×${n}`); }
}

// ۵) دو import تنبلِ واقعی (library-pick / library-feedback) در بستهٔ خودبسنده همسایه ندارند —
//    @ts-ignore با توضیح بالای همان سطر؛ متن import دست نمی‌خورد
body = body.split('\n').map((ln) => {
  const m = ln.match(/import\('\.\.\/(library-pick|library-feedback)\.js'\)/);
  return m
    ? `// @ts-ignore — ماژول تنبلِ واقعی در مخزن کنار همین فایل است: public/assets/js/${m[1]}.js\n${ln}`
    : ln;
}).join('\n');
const tsIgnoreCount = (body.match(/@ts-ignore — ماژول تنبل/g) ?? []).length;
if (tsIgnoreCount) patchLog.push(`«@ts-ignore روی import تنبل» ×${tsIgnoreCount}`);
const patchNote = patchLog.length
  ? `\n// امضاهای تایپ‌گرفته (فقط امضا — بدون تغییر منطق): ${patchLog.join(' · ')}\n`
  : '';

const out = path.join(OUT_DIR, 'intervention-library.ui.ts');
writeFileSync(out, header + patchNote + body.trimStart() + '\n', 'utf8');
console.log(`✅ intervention-library-ui.ts ساخته شد — ${(header.length / 1000).toFixed(1)} هزار نویسه سربرگ تایپ + ${(body.length / 1000).toFixed(1)} هزار نویسه بدنه`);
console.log(`   importهای تبدیل‌شده: ${imports.map((i) => i.mod).join(' · ')}`);
