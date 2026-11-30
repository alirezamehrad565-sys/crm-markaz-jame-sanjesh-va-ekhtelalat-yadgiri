#!/usr/bin/env node
/**
 * مولد مایگریشن 0136 — شارژ محتوای «عمل‌پذیر» دستهٔ ۲۱ کتابخانهٔ مداخلات (پیش‌نویس‌های 01-22)
 *
 * زمینه: ۲۹ مدخل زندهٔ D1 از scripts/library-import.sql (نسخهٔ اعمال‌شده) آمده‌اند؛ ۲۱ مدخل سطح
 * اختلال (فایل‌های 01 تا 22 پوشهٔ library-drafts) متن استاب فاز ۰ دارند و امروز به استاندارد
 * عمل‌پذیر (الگوی ۲۳-۳۰) شارژ شده‌اند. این مولد SQLِ انتقال همان شارژ به مدخل‌های زنده را
 * قطعی (deterministic) تولید می‌کند — هم‌الگوی scripts/make-library-import-sql.mjs؛ بدون اتصال DB.
 *
 * اجرا:    node scripts/make-library-charge-0136.mjs
 * خروجی:   migrations/0136_library_charge_batch21.sql  (+ کپی در download/)
 *
 * معناشمیمی بازنگری — آینهٔ exact سرویس (src/domain/intervention-library/service.ts):
 *   · supersede(): نسخهٔ جاری +۱ می‌شود (1→2)؛ publish(): یک ردیف intervention_versions برای
 *     «نسخهٔ منتشرشده» با snapshot کامل می‌سازد و published_version = version می‌گذارد. چون 0134
 *     گردش داوری را حذف کرده، شارژ مستقیم به published برمی‌گردد (هم‌روح UPDATE یک‌خطی 0134).
 *   · در نتیجه برای هر مدخلِ شارژشده «دو» ردیف آرشیو ساخته می‌شود (جدول INSERT-only 0133):
 *       v1 = متن قبلی (استاب) — INSERT…SELECT مستقیم از خود ردیف زندهٔ D1 با گارد version=1
 *            (متن قبلیِ واقعی، نه فرض)؛ published_at = created_at همان ردیف (لحظهٔ ایمپورت).
 *       v2 = متن جدید (شارژ) — snapshot منتشرشده، هم‌محتوای ردیف مدخل پس از UPDATE؛ لازم است تا
 *            JOIN نسخه در suggestByTarget/getProvenance (v.version = e.published_version) سالم بماند.
 *   · reviewed_by = NULL — مدخل‌های ایمپورتی گذر داوری نداشته‌اند (رفتار publish() روی reviewed_by=NULL).
 *   · مهارت‌ها بدون تغییر؛ skill_keys_json آرشیو = همان snapshot ایمپورت (TARGET_SKILL_MAP مرتب درختی).
 *
 * تصمیم‌های ثبت‌شده:
 *   · ۲۳-۳۰ دست نمی‌خورند — مقایسهٔ متن پیش‌نویس با sections_json داخل import.sql در همین اسکریپت
 *     انجام و فقط «گزارش» می‌شود؛ هیچ UPDATE برایشان تولید نمی‌شود.
 *   · مدخل جاافتادهٔ 05-autism.md (بیرون از TARGET_SKILL_MAP، بیرون از مأموریت SLD) با همان الگوریتم
 *     id ایمپورت (seed «library-import/0133/<file>») INSERT OR IGNORE می‌شود: status='published'،
 *     version=1، published_version=1، بدون ردیف مهارت (تصمیم ثبت‌شدهٔ پیش‌نویس: نگاشت مهارتی تعریف
 *     نمی‌شود؛ کلید هدف در کاتالوگ clinical-engine/targets موجود است) و بدون ردیف آرشیو — دقیقاً
 *     هم‌قرارداد ۲۹ ردیف import.sql (ایمپورت = انتشار؛ بایگانی فقط هنگام بازنگری بعدی).
 *   · updated_at/published_at نسخهٔ ۲ = تاریخ «شناسنامهٔ نسخه» پیش‌نویس‌های شارژشده (۱۴۰۵/۰۹/۰۹ =
 *     2026-11-30) با تبدیل تقویم جلالی استاندارد در همین فایل + دو گیت خودآزمون — نه زمان تولید.
 *   · Idempotent: UPDATE با گارد «version = 1 AND status = 'published'» (اجرای دوباره = صفر ردیف)؛
 *     همهٔ INSERTها با OR IGNORE و id قطعی — اجرای دوباره no-op کامل.
 *   · بدون PRAGMA/BEGIN/COMMIT/CREATE TRIGGER/ATTACH/VACUUM/REINDEX — گیت check-d1-compat.mjs.
 *   · عنوان/مهارت‌ها عوض نمی‌شوند (مقایسهٔ عنوان استاب با پیش‌نویس شارژشده: صفر اختلاف در ۲۹ فایل).
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deterministicUuid, assertReadmeSkillMapConsistency } from './make-library-import-sql.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS_DIR = path.join(ROOT, 'library-drafts');
const IMPORT_SQL_PATH = path.join(ROOT, 'scripts', 'library-import.sql');
const OUT_PATH = path.join(ROOT, 'migrations', '0136_library_charge_batch21.sql');
const DOWNLOAD_PATH = path.join(ROOT, 'download', '0136_library_charge_batch21.sql');

const MIGRATION_NUM = '0136';
const ID_SEED_ARCHIVE = `library-charge/${MIGRATION_NUM}`; // seed آرشیو: <seed>/<key>/v1|v2
const BATCH_MAX_FILE_NO = 22; // دستهٔ ۲۱ = پیش‌نویس‌های 01 تا 22 (۲۱ فایلِ موجود در import.sql)
const CHARGE_DATE_FALLBACK = '2026-11-30'; // فقط اگر شناسنامهٔ تاریخ در فایل پیش‌نویس نباشد

/* شش بخش — کپی برابر از SECTIONS در make-library-import-sql.mjs (regexهای لینت رسمی library-drafts-lint.mjs).
 * هم‌ارزی این کپی با مولد ایمپورت با مقایسهٔ بایت‌به‌بایت خروجی این پارسر و sections_json داخل
 * library-import.sql برای هر ۲۹ ردیف اثبات شده است. */
const SECTIONS = [
  { key: 'what', re: /^##\s*۱\)\s*این مهارت چیست.*$/m },
  { key: 'when', re: /^##\s*۲\)\s*کِی سراغش می‌رویم.*$/m },
  { key: 'assess', re: /^##\s*۳\)\s*وضعیت الان.*$/m },
  { key: 'how', re: /^##\s*۴\)\s*چه‌طور کار کنیم.*$/m },
  { key: 'progress', re: /^##\s*۵\)\s*چه‌طور بفهمیم بهتر شده.*$/m },
  { key: 'family', re: /^##\s*۶\)\s*خانه و کلاس.*$/m }
];
const MIN_SECTION_CHARS = 40; // هم‌آستانهٔ لینت رسمی
const REF_HEADER_RE = /###\s*ارجاع‌ها\s*\n([\s\S]*)$/;
const DOI_RE = /https?:\/\/doi\.org\//;
const FRONT_MATTER_RE = /^---\n([\s\S]*?)\n---\n/;
const FILENAME_RE = /^\d{2}-[a-z_]+\.md$/;

/* نگاشت هدف ↔ مهارت — کپی برابر از TARGET_SKILL_MAP در make-library-import-sql.mjs
 * (خودِ آن کپی برابر seed-library-drafts.ts و جدول README است؛ سازگاری با گیت assertReadmeSkillMapConsistency چک می‌شود) */
const TARGET_SKILL_MAP = {
  dyslexia: ['lang_phonology', 'lang_ran', 'reading_decode', 'reading_multisyllable', 'fluency_auto', 'lang_comprehension'],
  dysgraphia: ['handwriting_tidy', 'spelling', 'written_expr', 'perception_visomotor'],
  dyscalculia: ['number_sense', 'calc_facts', 'word_problems', 'spatial_relations', 'math_calm'],
  adhd: ['attention_sustained', 'attention_selective', 'ef_inhibition', 'ef_time', 'ef_initiation'],
  speech_language: ['lang_phonology', 'lang_expression', 'lang_comprehension', 'memory_auditory'],
  anxiety: ['test_calm', 'ef_emotion', 'academic_selfesteem'],
  motor_coordination: ['perception_visomotor', 'handwriting_tidy', 'spatial_relations'],
  odd: ['ef_inhibition', 'ef_emotion', 'frustration_tolerance'],
  slow_learner: ['fluency_auto', 'memory_longterm', 'study_review', 'ef_planning'],
  working_memory: ['memory_working', 'memory_sequence', 'memory_shortterm'],
  opportunity_gap: ['study_review', 'fluency_auto', 'calc_facts', 'reading_decode'],
  demotivation: ['motivation_learning', 'academic_selfesteem', 'effort_belief'],
  test_anxiety: ['test_calm', 'test_taking', 'study_review', 'academic_selfesteem'],
  study_habits: ['study_review', 'ef_org_materials', 'ef_planning', 'ef_time'],
  transition: ['ef_flexibility', 'ef_planning', 'academic_selfesteem'],
  family_stress: ['ef_emotion', 'frustration_tolerance', 'help_seeking'],
  single_subject: ['study_review', 'calc_facts', 'spelling', 'reading_decode'],
  rehab_cognitive: ['attention_sustained', 'memory_working', 'ef_flexibility', 'speed_processing'],
  rehab_motor: ['perception_visomotor', 'spatial_relations', 'spatial_maze'],
  rehab_adl: ['ef_planning', 'ef_org_materials', 'ef_initiation', 'ef_time'],
  rehab_family: ['ef_emotion', 'frustration_tolerance', 'help_seeking']
};

/* ترتیب برگ‌های درخت اسکیل v2 — کپی برابر از SKILL_TREE_ORDER در make-library-import-sql.mjs
 * (هم‌ارز allSkillKeys در src/domain/exercise-bank/focus.ts؛ هم‌کار sortFocusKeys سرویس) */
const SKILL_TREE_ORDER = [
  'attention_sustained', 'attention_selective', 'attention_divided',
  'perception_visual', 'perception_auditory', 'perception_visomotor',
  'memory_working', 'memory_shortterm', 'memory_visual', 'memory_auditory', 'memory_sequence', 'memory_longterm',
  'lang_phonology', 'lang_ran', 'lang_comprehension', 'lang_expression',
  'spatial_relations', 'spatial_rotation', 'spatial_maze',
  'reason_verbal', 'reason_nonverbal', 'reason_problem',
  'proc_successive', 'proc_simultaneous',
  'speed_processing', 'fluency_auto',
  'ef_inhibition', 'ef_emotion', 'ef_org_materials', 'ef_org_thoughts',
  'ef_planning', 'ef_time', 'ef_initiation', 'ef_monitoring', 'ef_flexibility', 'ef_persistence',
  'reading_decode', 'reading_multisyllable',
  'spelling', 'written_expr', 'handwriting_tidy',
  'number_sense', 'calc_facts', 'word_problems',
  'study_review', 'test_taking',
  'motivation_learning', 'academic_selfesteem', 'effort_belief',
  'test_calm', 'math_calm',
  'frustration_tolerance', 'help_seeking'
];

function sortSkillsByTree(keys) {
  const idx = new Map(SKILL_TREE_ORDER.map((k, i) => [k, i]));
  for (const k of keys) {
    if (!idx.has(k)) throw new Error(`کلید مهارت «${k}» در درخت اسکیل v2 نیست`);
  }
  return [...keys].sort((a, b) => idx.get(a) - idx.get(b));
}

/* ── تبدیل تقویم جلالی → میلادی — پورت برابر از src/core/shared/time.ts (jalaliToGregorianYmd)
 *      همان الگوریتم مرجع ریپو؛ جابه‌جایی با تغییر ریپو با گیت‌های خودآزمون پایین صید می‌شود ── */
const jdiv = (a, b) => Math.trunc(a / b);
const jmod = (a, b) => a - Math.trunc(a / b) * b;

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function jalCal(jy, withoutLeap) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jm = 0;
  let jump = 0;
  let leap = 0;
  let n = 0;
  for (let i = 1; i < bl; i += 1) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + jdiv(jump, 33) * 8 + jdiv(jmod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + jdiv(n, 33) * 8 + jdiv(jmod(n, 33) + 3, 4);
  if (jmod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = jdiv(gy, 4) - jdiv((jdiv(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (!withoutLeap) {
    if (jump - n < 6) n = n - jump + jdiv(jump + 4, 33) * 33;
    leap = jmod(jmod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
  }
  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d = jdiv((gy + jdiv(gm - 8, 6) + 100100) * 1461, 4) + jdiv(153 * jmod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - jdiv(jdiv(gy + 100100 + jdiv(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + jdiv(jdiv(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = jdiv(jmod(j, 1461), 4) * 5 + 308;
  const gd = jdiv(jmod(i, 153), 5) + 1;
  const gm = jmod(jdiv(i, 153), 12) + 1;
  const gy = jdiv(j, 1461) - 100100 + jdiv(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy, jm, jd, r) {
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - jdiv(jm, 7) * (jm - 7) + jd - 1;
}

function jalaliToGregorianYmd(jy, jm, jd) {
  const r = jalCal(jy, false);
  const jdn = j2d(jy, jm, jd, r);
  return d2g(jdn);
}

/* گیت‌های خودآزمون تقویم — ناهم‌خوانی = توقف (قطعیت خروجی) */
function isoOf({ gy, gm, gd }) {
  return `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
}
{
  const checks = [
    [[1405, 9, 9], '2026-11-30'],  // تاریخ شناسنامهٔ دستهٔ ۲۱ (روز شارژ)
    [[1405, 1, 1], '2026-03-21'],  // نوروز ۱۴۰۵
    [[1404, 1, 1], '2025-03-21'],  // نوروز ۱۴۰۴
    [[1403, 12, 30], '2025-03-20'] // روز کبیسهٔ ۱۴۰۳
  ];
  for (const [[jy, jm, jd], expected] of checks) {
    const got = isoOf(jalaliToGregorianYmd(jy, jm, jd));
    if (got !== expected) throw new Error(`گیت تقویم: ${jy}/${jm}/${jd} به ${got} تبدیل شد — باید ${expected} باشد`);
  }
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function faToEn(s) { return String(s).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))); }

/** تاریخ «شناسنامهٔ نسخه» از متن پیش‌نویس — جلالی (مثل ۱۴۰۵/۰۹/۰۹) یا میلادی ISO؛ خروجی 'YYYY-MM-DD HH:MM:SS' */
function dossierDateOf(body) {
  const jalali = body.match(/\|\s*تاریخ ساخت\s*\|\s*([۰-۹]{4})\/([۰-۹]{2})\/([۰-۹]{2})\s*\|/);
  if (jalali) {
    const g = jalaliToGregorianYmd(Number(faToEn(jalali[1])), Number(faToEn(jalali[2])), Number(faToEn(jalali[3])));
    return `${isoOf(g)} 00:00:00`;
  }
  const greg = body.match(/\|\s*تاریخ ساخت\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\|/);
  if (greg) return `${greg[1]} 00:00:00`;
  return `${CHARGE_DATE_FALLBACK} 00:00:00`; // هم‌قرارداد FALLBACK_DATE مولد ایمپورت
}

/** پارسر پیش‌نویس — regexهای همان make-library-import-sql.mjs (اثبات هم‌ارزی بایت‌به‌بایت با import.sql) */
function parseDraft(file) {
  const text = readFileSync(path.join(DRAFTS_DIR, file), 'utf8');
  const fm = text.match(FRONT_MATTER_RE);
  if (!fm) throw new Error(`${file}: front-matter YAML پیدا نشد`);
  const targetKey = (fm[1].match(/^key:\s*(\S+)\s*$/m) ?? [])[1];
  const title = (fm[1].match(/^title:\s*(.+?)\s*$/m) ?? [])[1];
  if (!targetKey || !title) throw new Error(`${file}: کلید/عنوان هدف در front-matter نیست`);
  const body = text.slice(fm[0].length);
  const sections = {};
  for (const { key, re } of SECTIONS) {
    const m = body.match(re);
    if (!m) throw new Error(`${file}: بخش گم‌شده «${key}»`);
    const start = m.index + m[0].length;
    const next = body.slice(start).search(/^## /m);
    const content = body.slice(start, next === -1 ? undefined : start + next).trim();
    if (content.length < MIN_SECTION_CHARS) {
      throw new Error(`${file}: بخش «${key}» کم‌محتواست (${content.length} نویسه < ${MIN_SECTION_CHARS})`);
    }
    sections[key] = content;
  }
  const refBlock = (body.match(REF_HEADER_RE) ?? ['', ''])[1] ?? '';
  const references = refBlock.split('\n')
    .map((l) => l.trim())
    .filter((l) => /^-\s+\S/.test(l))
    .map((l) => l.replace(/^-\s+/, '').trim())
    .filter(Boolean);
  if (references.length === 0) throw new Error(`${file}: بدون ارجاع — گیت «بدون ارجاع منتشر نمی‌شود»`);
  if (!references.some((r) => DOI_RE.test(r))) throw new Error(`${file}: هیچ ارجاع DOI ندارد`);
  return { file, targetKey, title, sections, references, chargeDate: dossierDateOf(body) };
}

/** خواندن ردیف‌های import.sql — خروجی: Map از نام فایل به { id, key, title, target, sections, references, createdAt } */
function parseImportSql(sqlText) {
  const strings = (block) => {
    const out = [];
    let i = 0;
    while (i < block.length) {
      if (block[i] === "'") {
        let v = '';
        i += 1;
        while (i < block.length) {
          if (block[i] === "'") {
            if (block[i + 1] === "'") { v += "'"; i += 2; continue; }
            i += 1; break;
          }
          v += block[i]; i += 1;
        }
        out.push(v);
      } else i += 1;
    }
    return out;
  };
  const rows = new Map();
  const commentRe = /^-- (\d{2}-[a-z_]+\.md) → (lib-[a-z_]+-[0-9a-f]{8}) \(هدف: ([a-z_]+)\)$/gm;
  let m;
  while ((m = commentRe.exec(sqlText)) !== null) {
    // بلوک تا کامنت خطی بعدی (JSON داخل VALUES ممکن است «;» داشته باشد)
    const next = sqlText.indexOf('\n-- ', m.index + 10);
    const block = sqlText.slice(m.index, next === -1 ? undefined : next);
    const vi = block.indexOf('VALUES (');
    if (vi === -1) throw new Error(`${m[1]}: بلوک INSERT در import.sql ناقص است`);
    const vals = strings(block.slice(vi));
    rows.set(m[1], {
      file: m[1], keyComment: m[2], targetComment: m[3],
      id: vals[0], key: vals[1], title: vals[2], target: vals[3],
      sections: JSON.parse(vals[4]), references: JSON.parse(vals[5]),
      createdAt: vals[vals.length - 1]
    });
  }
  return rows;
}

/** اسکیپ SQL تک‌کوتیشن — هم‌الگوی مولد ایمپورت */
const esc = (s) => String(s).replace(/'/g, "''");
const unesc = (s) => String(s).replace(/''/g, "'");
const MANAGER_SUBQ = "(SELECT id FROM staff WHERE role = 'manager' AND active = 1 ORDER BY id LIMIT 1)";

function main() {
  // گیت سازگاری نگاشت README ↔ TARGET_SKILL_MAP (هم‌گیت مولد ایمپورت)
  assertReadmeSkillMapConsistency();

  const importRows = parseImportSql(readFileSync(IMPORT_SQL_PATH, 'utf8'));
  if (importRows.size !== 29) throw new Error(`import.sql باید ۲۹ ردیف داشته باشد — پیدا شد ${importRows.size}`);
  const draftFiles = readdirSync(DRAFTS_DIR).filter((f) => FILENAME_RE.test(f)).sort();
  if (draftFiles.length !== 30) throw new Error(`پوشهٔ library-drafts باید ۳۰ پیش‌نویس داشته باشد — پیدا شد ${draftFiles.length}`);

  // ── یافتن پیش‌نویس جاافتاده (در پوشه هست، در import.sql نیست) ──
  const missingFiles = draftFiles.filter((f) => !importRows.has(f));
  if (missingFiles.length !== 1) {
    throw new Error(`انتظار دقیقاً یک پیش‌نویس جاافتاده — پیدا شد: ${missingFiles.join('، ') || 'هیچ'}`);
  }
  const missingDraft = parseDraft(missingFiles[0]);

  // ── ۲۱ مدخل دستهٔ ۲۱: فایل‌های 01..22 که در import.sql هستند ──
  const chargeFiles = draftFiles.filter((f) => importRows.has(f) && Number(f.slice(0, 2)) <= BATCH_MAX_FILE_NO);
  if (chargeFiles.length !== 21) {
    throw new Error(`انتظار ۲۱ مدخل دستهٔ ۲۱ — پیدا شد ${chargeFiles.length}: ${chargeFiles.join('، ')}`);
  }

  // ── گزارش ۲۳-۳۰ (فقط گزارش — طبق قرار، بدون UPDATE) ──
  const batch2330 = draftFiles.filter((f) => importRows.has(f) && Number(f.slice(0, 2)) > BATCH_MAX_FILE_NO);
  const diffs2330 = [];
  for (const f of batch2330) {
    const row = importRows.get(f);
    const draft = parseDraft(f);
    const secDiff = Object.keys(row.sections).filter((k) => row.sections[k] !== draft.sections[k]);
    const refDiff = JSON.stringify(row.references) !== JSON.stringify(draft.references);
    const titleDiff = row.title !== draft.title;
    if (secDiff.length > 0 || refDiff || titleDiff) diffs2330.push({ file: f, secDiff, refDiff, titleDiff });
  }
  console.log(`گزارش ۲۳-۳۰: ${batch2330.length} ردیف بررسی شد — اختلاف معنادار: ${diffs2330.length === 0 ? 'هیچ (sections_json داخل import.sql با متن فعلی پیش‌نویس‌ها برابر است)' : JSON.stringify(diffs2330)}`);

  // ── اعتبارسنجی دستهٔ ۲۱ ──
  const charged = chargeFiles.map((f) => {
    const row = importRows.get(f);
    const draft = parseDraft(f);
    if (row.target !== draft.targetKey) throw new Error(`${f}: هدف import.sql (${row.target}) با front-matter (${draft.targetKey}) ناهم‌خوان است`);
    if (row.title !== draft.title) throw new Error(`${f}: عنوان import.sql با پیش‌نویس ناهم‌خوان است — مولد فقط sections/references را شارژ می‌کند`);
    // کلید/شناسه با همان الگوریتم مولد ایمپورت بازتولید و با import.sql تطبیق داده می‌شود
    const id = deterministicUuid(`library-import/0133/${f}`);
    if (id !== row.id || `lib-${row.target}-${id.slice(0, 8)}` !== row.key) {
      throw new Error(`${f}: id/کلید بازتولیدشده با import.sql ناهم‌خوان است`);
    }
    const sameAsImport = Object.keys(draft.sections).every((k) => draft.sections[k] === row.sections[k])
      && JSON.stringify(draft.references) === JSON.stringify(row.references);
    return { ...draft, id, key: row.key, skills: sortSkillsByTree(TARGET_SKILL_MAP[row.target]), sameAsImport };
  });
  for (const c of charged) {
    const state = c.sameAsImport
      ? 'متن import.sql مخزن با پیش‌نویس برابر است (import.sql پس از شارژ بازتولید شده — متنِ زندهٔ D1 همان استابِ پیش از بازتولید است و گارد version=1 در SQL خودش محافظت می‌کند)'
      : 'متن import.sql مخزن استاب است (پیش از بازتولید)';
    console.log(`شارژ: ${c.file} → ${c.key} (هدف: ${c.targetKey}) | تاریخ شارژ شناسنامه: ${c.chargeDate} | ${state}`);
  }

  // ── مدخل جاافتاده — همان الگوریتم id ایمپورت (seed یکسان با مولد import؛ اگر روزی import با این
  //    فایل بازتولید شود، id/کلید همان است و INSERT OR IGNORE دوباره no-op می‌شود) ──
  const missingId = deterministicUuid(`library-import/0133/${missingDraft.file}`);
  const missingKey = `lib-${missingDraft.targetKey}-${missingId.slice(0, 8)}`;
  // هدف autism بیرون از نگاشت SLD است — بدون ردیف مهارت (تصمیم ثبت‌شدهٔ خود پیش‌نویس)
  if (TARGET_SKILL_MAP[missingDraft.targetKey]) {
    throw new Error(`${missingDraft.file}: مدخل جاافتاده انتظاراً بیرون از TARGET_SKILL_MAP است`);
  }
  const missingSkills = [];

  // ── تولید SQL ──
  const lines = [];
  lines.push(`-- ${MIGRATION_NUM} — شارژ محتوای «عمل‌پذیر» دستهٔ ۲۱ کتابخانهٔ مداخلات (پیش‌نویس‌های 01-22) + مدخل جاافتادهٔ 05-autism.md`);
  lines.push('-- زمینه: ۲۹ مدخل زنده از scripts/library-import.sql (نسخهٔ اعمال‌شده) آمده‌اند؛ ۲۱ مدخل سطح اختلال متن استاب فاز ۰ دارند که');
  lines.push('-- امروز در پوشهٔ library-drafts به استاندارد عمل‌پذیر (الگوی ۲۳-۳۰) شارژ شده‌اند. این مایگریشن همان شارژ را روی مدخل‌های زنده می‌برد.');
  lines.push('-- معناشمیمی بازنگری = آینهٔ exact سرویس (src/domain/intervention-library/service.ts):');
  lines.push('--   · نسخهٔ جاری +۱ (1→2) — رفتار supersede(); published_version = version — رفتار publish().');
  lines.push('--   · برای هر مدخلِ شارژشده دو ردیف آرشیو intervention_versions ساخته می‌شود (جدول INSERT-only 0133):');
  lines.push('--       v1 = متن قبلی (استاب) — INSERT…SELECT مستقیم از خود ردیف زنده با گارد version=1؛ published_at = created_at همان ردیف (لحظهٔ ایمپورت)؛');
  lines.push('--       v2 = متن جدید (شارژ) — snapshot منتشرشده، هم‌محتوای ردیف مدخل پس از UPDATE؛ الزامش سلامت JOIN نسخه در suggestByTarget/');
  lines.push('--            getProvenance (v.version = e.published_version) است — بدون آن مدخلِ بازنگری‌شده از پیشنهاد هدف‌محور و پشتوانهٔ علمی حذف می‌شد.');
  lines.push('--   · reviewed_by = NULL (مدخل‌های ایمپورتی گذر داوری نداشته‌اند — رفتار publish() روی reviewed_by=NULL)؛ مهارت‌ها بدون تغییر؛');
  lines.push('--     skill_keys_json آرشیو = همان snapshot ایمپورت (TARGET_SKILL_MAP مرتب به ترتیب درخت اسکیل v2 — هم‌کار sortFocusKeys سرویس).');
  lines.push('-- مدخل جاافتاده: 05-autism.md هرگز وارد import.sql نشد (هدف autism بیرون از مأموریت SLD و نگاشت مهارتی ندارد)؛ با همان الگوریتم');
  lines.push('-- id ایمپورت (seed «library-import/0133/<file>») INSERT OR IGNORE می‌شود: status published، version 1، published_version 1 — بدون ردیف');
  lines.push('-- مهارت و بدون ردیف آرشیو (ایمپورت = انتشار؛ هم‌قرارداد ۲۹ ردیف import.sql).');
  lines.push('-- گیت‌ها: شش‌بخشی کامل (حداقل ۴۰ نویسه)؛ حداقل یک ارجاع DOI؛ ۲۳-۳۰ دست‌نخورده (متن‌شان از قبل زنده و با پیش‌نویس برابر است).');
  lines.push('-- Idempotent: UPDATE با گارد «version = 1 AND status = published» (اجرای دوباره صفر ردیف)؛ همهٔ INSERTها OR IGNORE با id قطعی');
  lines.push('-- (SHA-256 seed — هم‌شکل deterministicUuid سرویس). فاقد سازه‌های ناسازگار با D1 (پویش گیت check-d1-compat: بدون تراکنش دستی،');
  lines.push('--   بدون تریگر، بدون دستور نگه‌داری فیزیکی و بدون دستورات سیستمیِ خارج از دامنهٔ D1).');
  lines.push('-- تولید با scripts/make-library-charge-0136.mjs — قطعی: بدون زمان تولید، بدون randomness.');
  lines.push('-- اعمال: در چرخهٔ رسمی scripts/update-remote.mjs (wrangler d1 migrations apply center-system-db --remote)');
  lines.push('');
  lines.push(`-- ─── بخش ۱: شارژ ۲۱ مدخل دستهٔ ۲۱ (${charged.length} × [آرشیو v1 متن قبلی + آرشیو v2 متن جدید + UPDATE]) ───`);
  for (const c of charged) {
    const skillsJson = JSON.stringify(c.skills);
    const newSections = JSON.stringify(c.sections);
    const newRefs = JSON.stringify(c.references);
    const v1Id = deterministicUuid(`${ID_SEED_ARCHIVE}/${c.key}/v1`);
    const v2Id = deterministicUuid(`${ID_SEED_ARCHIVE}/${c.key}/v2`);
    lines.push(`-- ${c.file} → ${c.key} (هدف: ${c.targetKey}) — نسخهٔ 1 → 2 (متن قبلی بایگانی، متن عمل‌پذیر منتشر)`);
    lines.push('INSERT OR IGNORE INTO intervention_versions (id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at)');
    lines.push(`SELECT '${esc(v1Id)}', id, version, title, sections_json, references_json, '${esc(skillsJson)}',`);
    lines.push(`        ${MANAGER_SUBQ}, reviewed_by, created_at`);
    lines.push('  FROM intervention_entries');
    lines.push(` WHERE key = '${esc(c.key)}' AND version = 1 AND status = 'published';`);
    lines.push('INSERT OR IGNORE INTO intervention_versions (id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at)');
    lines.push(`VALUES ('${esc(v2Id)}', '${esc(c.id)}', 2, '${esc(c.title)}',`);
    lines.push(`        '${esc(newSections)}',`);
    lines.push(`        '${esc(newRefs)}',`);
    lines.push(`        '${esc(skillsJson)}',`);
    lines.push(`        ${MANAGER_SUBQ},`);
    lines.push('        NULL,');
    lines.push(`        '${c.chargeDate}');`);
    lines.push('UPDATE intervention_entries');
    lines.push(`   SET sections_json = '${esc(newSections)}',`);
    lines.push(`       references_json = '${esc(newRefs)}',`);
    lines.push('       version = 2, published_version = 2,');
    lines.push(`       updated_by = ${MANAGER_SUBQ},`);
    lines.push(`       updated_at = '${c.chargeDate}'`);
    lines.push(` WHERE key = '${esc(c.key)}' AND version = 1 AND status = 'published';`);
    lines.push('');
  }
  lines.push(`-- ─── بخش ۲: مدخل جاافتادهٔ ایمپورت (${missingDraft.file}) — INSERT OR IGNORE، هم‌قرارداد import.sql ───`);
  lines.push(`-- ${missingDraft.file} → ${missingKey} (هدف: ${missingDraft.targetKey}) — بدون نگاشت مهارتی (تصمیم ثبت‌شدهٔ پیش‌نویس)`);
  lines.push('INSERT OR IGNORE INTO intervention_entries (id, key, title, target_key, sections_json, references_json, status, version, published_version, created_by, updated_by, created_at, updated_at)');
  lines.push(`VALUES ('${esc(missingId)}', '${esc(missingKey)}', '${esc(missingDraft.title)}', '${esc(missingDraft.targetKey)}',`);
  lines.push(`        '${esc(JSON.stringify(missingDraft.sections))}',`);
  lines.push(`        '${esc(JSON.stringify(missingDraft.references))}',`);
  lines.push("        'published', 1, 1,");
  lines.push(`        ${MANAGER_SUBQ},`);
  lines.push(`        ${MANAGER_SUBQ},`);
  lines.push(`        '${missingDraft.chargeDate}', '${missingDraft.chargeDate}');`);
  lines.push('');
  const sql = lines.join('\n');

  // ── گیت‌های داخلی مولد (پیش از نوشتن) ──
  const nUpdate = (sql.match(/^UPDATE intervention_entries$/gm) ?? []).length;
  const nInsertVersions = (sql.match(/^INSERT OR IGNORE INTO intervention_versions/gm) ?? []).length;
  const nInsertEntries = (sql.match(/^INSERT OR IGNORE INTO intervention_entries /gm) ?? []).length;
  if (nUpdate !== 21) throw new Error(`گیت شمارش: UPDATE = ${nUpdate} (انتظار ۲۱)`);
  if (nInsertVersions !== charged.length * 2) throw new Error(`گیت شمارش: INSERT آرشیو = ${nInsertVersions} (انتظار ${charged.length * 2})`);
  if (nInsertEntries !== 1) throw new Error(`گیت شمارش: INSERT مدخل = ${nInsertEntries} (انتظار ۱)`);
  // گیت JSON: همهٔ JSONهای تولیدشده معتبرند و چرخهٔ esc/unesc اسکیپ SQL بی‌اثر است
  for (const c of charged) {
    for (const j of [JSON.stringify(c.sections), JSON.stringify(c.references), JSON.stringify(c.skills)]) {
      JSON.parse(j);
      if (unesc(esc(j)) !== j) throw new Error(`${c.file}: چرخهٔ esc/unesc JSON را خراب کرد`);
    }
  }
  for (const j of [JSON.stringify(missingDraft.sections), JSON.stringify(missingDraft.references)]) {
    JSON.parse(j);
    if (unesc(esc(j)) !== j) throw new Error(`${missingDraft.file}: چرخهٔ esc/unesc JSON را خراب کرد`);
  }
  // گیت d1-compat: هیچ دستور واحدی از سقف قطعهٔ ۶۰KB بزرگ‌تر نباشد (هر دستور با «;\n» بسته می‌شود؛
  // newline واقعی داخل JSONها escape شده، پس «;\n» فقط پایان دستور است)
  const statements = sql.split(/;\n/)
    .map((s) => s.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').trim())
    .filter((s) => s.length > 0);
  const maxStmt = Math.max(...statements.map((s) => s.length));
  if (maxStmt > 60_000) throw new Error(`گیت d1-compat: دستورِ ${maxStmt} نویسه‌ای از سقف ۶۰KB بزرگ‌تر است`);
  // سازه‌های ممنوع D1 — همان پویش check-d1-compat.mjs
  const risky = [['PRAGMA', /\bPRAGMA\b/i], ['BEGIN', /\bBEGIN\s+(?:TRANSACTION|DEFERRED|IMMEDIATE|EXCLUSIVE)?\b/i], ['COMMIT', /\bCOMMIT\b/i], ['CREATE TRIGGER', /\bCREATE\s+TRIGGER\b/i], ['ATTACH DATABASE', /\bATTACH\s+DATABASE\b/i], ['VACUUM', /\bVACUUM\b/i], ['REINDEX', /\bREINDEX\b/i]];
  for (const [label, re] of risky) {
    if (re.test(sql)) throw new Error(`گیت d1-compat: سازهٔ ممنوع «${label}» در خروجی است`);
  }

  writeFileSync(OUT_PATH, sql, 'utf8');
  mkdirSync(path.dirname(DOWNLOAD_PATH), { recursive: true });
  copyFileSync(OUT_PATH, DOWNLOAD_PATH);
  console.log('');
  console.log(`SQL ready — bytes: ${sql.length} | بیشینهٔ دستور: ${maxStmt} نویسه`);
  console.log(`شمارش: UPDATE=${nUpdate} | INSERT آرشیو intervention_versions=${nInsertVersions} (v1+v2 برای هر مدخل) | INSERT مدخل=${nInsertEntries} (${missingDraft.file})`);
  console.log(`مدخل جاافتاده: ${missingDraft.file} → ${missingKey} (id=${missingId}) | مهارت‌ها: ${missingSkills.length === 0 ? 'بدون ردیف مهارت' : 'نگاشت‌شده'}`);
  console.log(`نوشته شد: ${OUT_PATH}`);
  console.log(`کپی شد:   ${DOWNLOAD_PATH}`);
}

/* اجرای main فقط هنگام فراخوانی مستقیم — هم‌الگوی مولد ایمپورت */
const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) main();
