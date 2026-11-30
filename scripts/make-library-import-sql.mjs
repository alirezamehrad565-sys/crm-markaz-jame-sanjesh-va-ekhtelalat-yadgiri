#!/usr/bin/env node
/**
 * مولد SQL ایمپورت پیش‌نویس‌های آمادهٔ library-drafts به مدخل‌های منتشرشدهٔ کتابخانهٔ مداخلات — فاز ۰→۱ رودمپ
 * (۲۹ مدخل پس از گسترش 2026-11-30: ۲۱ پیش‌نویس فاز ۰ + ۸ مدخل عمل‌پذیر ۲۳-۳۰؛ 05-autism.md هنوز کنار می‌ماند)
 *
 * هم‌الگوی scripts/make-scan-seed-sql.mjs و make-stroop-seed-sql.mjs: تولید SQL قطعی (deterministic)
 * و اعمال با «wrangler d1 execute --file=». هیچ اتصالی به DB اینجا زده نمی‌شود.
 *
 * اجرا:          node scripts/make-library-import-sql.mjs
 * خروجی:         scripts/library-import.sql  (+ کپی در download/library-import.sql)
 * اعمال روی D1:  wrangler d1 execute center-system-db --remote --file=scripts/library-import.sql
 *
 * تصمیم‌ها:
 *   · فقط فایل‌های «آماده» وارد می‌شوند: README.md با الگوی نام NN-*.md اصلاً در فهرست نمی‌آید و
 *     05-autism.md کنار می‌ماند — ارجاع DOI آن راستی‌آزمایی شده (PACT، Lancet 2010) اما هدف autism
 *     در نگاشت TARGET_SKILL_MAP نیست (بیرون از مأموریت SLD؛ نگاشت مهارتی تعریف نشده)؛ پارسر
 *     روی هر فایل بدون ارجاع DOI خطای صریح می‌دهد.
 *   · id و key قطعی‌اند: id از SHA-256 نام فایل با شکل v4 (هم‌شکل crypto.randomUUID سرویس) و
 *     key = `lib-<targetKey>-<۸ نویسهٔ اول id>` — دقیقاً همان فرمول create() در
 *     src/domain/intervention-library/service.ts تا by-key (getByKey) کار کند.
 *   · شش بخش با همان پیشوندهای لینت رسمی (scripts/library-drafts-lint.mjs — اینجا کل سطر سرصفحه
 *     بریده می‌شود تا «؟» پایانی سرصفحه در محتوا نماند) و به کلیدهای
 *     what/when/assess/how/progress/family (LIBRARY_SECTION_KEYS در types.ts) نگاشت می‌شود.
 *   · ارجاع‌ها جدول جدا ندارند — در references_json (آرایهٔ رشته) ذخیره می‌شوند.
 *   · مهارت‌ها از TARGET_SKILL_MAP (کپی برابر از scripts/seed-library-drafts.ts = جدول README)
 *     و با ترتیب درخت اسکیل v2 ذخیره می‌شوند — هم‌ارز sortFocusKeys سرویس.
 *   · created_by/updated_by با subquery امن از جدول staff گرفته می‌شود (مدیر فعال اول — deterministic).
 *   · created_at/updated_at ثابت است: تاریخ «شناسنامهٔ نسخه» در خود فایل پیش‌نویس (زمان تولید نیست).
 *   · Idempotent: INSERT OR IGNORE با id/کلید ثابت — اجرای دوباره هیچ ردیف تازه‌ای نمی‌سازد و
 *     ویرایش‌های انسانیِ پس از ایمپورت را دست‌نخورده نگه می‌دارد (برخلاف INSERT OR REPLACE که
 *     تاریخچه و ویرایش‌ها را نابود می‌کرد).
 *   · برای intervention_versions ردیفی درج نمی‌شود — ایمپورت = انتشار: هر مدخل با status='published'
 *     و published_version=1 (هم‌نسخهٔ جاری) وارد می‌شود و برای همهٔ همکاران باز است (هم‌راستای مایگریشن 0134).
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS_DIR = path.join(ROOT, 'library-drafts');
const OUT_PATH = path.join(ROOT, 'scripts', 'library-import.sql');
const DOWNLOAD_PATH = path.join(ROOT, 'download', 'library-import.sql');

/** فایل‌های ردشده با دلیل — README با الگوی نام اصلاً وارد نمی‌شود */
const EXCLUDED_FILES = new Map([
  ['05-autism.md', 'هدف autism بیرون از مأموریت SLD است و در نگاشت TARGET_SKILL_MAP نیست — ارجاع DOI آن راستی‌آزمایی شده (گیت «بدون ارجاع وارد نمی‌شود» پاس) اما بدون نگاشت مهارتی وارد ایمپورت نمی‌شود']
]);

/** شش بخش قالب — کلیدها هم‌نام LIBRARY_SECTION_KEYS در src/domain/intervention-library/types.ts؛
 * regexها همان لینت رسمی scripts/library-drafts-lint.mjs است */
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
const DOSSIER_DATE_RE = /\|\s*تاریخ ساخت\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\|/;
const FRONT_MATTER_RE = /^---\n([\s\S]*?)\n---\n/;
const FILENAME_RE = /^\d{2}-[a-z_]+\.md$/;
const FALLBACK_DATE = '2026-11-29'; // تاریخ seed فاز ۰ — فقط اگر شناسنامهٔ نسخه در فایل نباشد

/* نگاشت هدف ↔ مهارت — کپی برابر از TARGET_SKILL_MAP در scripts/seed-library-drafts.ts
 * (همان جدول «نگاشت هدف ↔ مهارت درخت (v2)» در library-drafts/README.md) */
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

/* ترتیب برگ‌های درخت اسکیل v2 — هم‌ارز allSkillKeys() در src/domain/exercise-bank/focus.ts؛
 * ذخیرهٔ مهارت‌ها به ترتیب درخت (هم‌کار sortFocusKeys سرویس) برای پایداری ذخیره و خواندن */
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

/** UUID با شکل v4 از hash قطعی — هم‌شکل خروجی crypto.randomUUID سرویس؛ بدون زمان تولید */
export function deterministicUuid(seed) {
  const b = createHash('sha256').update(String(seed), 'utf8').digest().subarray(0, 16);
  b[6] = (b[6] & 0x0f) | 0x40; // نسخهٔ ۴
  b[8] = (b[8] & 0x3f) | 0x80; // وارینت RFC 4122
  const hex = b.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** مرتب‌سازی به ترتیب درخت اسکیل v2 — کلید بیرون از درخت = خطای صریح (هم‌روح validateSkillKeys سرویس) */
export function sortSkillsByTree(keys) {
  const idx = new Map(SKILL_TREE_ORDER.map((k, i) => [k, i]));
  for (const k of keys) {
    if (!idx.has(k)) throw new Error(`کلید مهارت «${k}» در درخت اسکیل v2 نیست — پیوند فقط به برگ‌های درخت مجاز است`);
  }
  return [...keys].sort((a, b) => idx.get(a) - idx.get(b));
}

/** گیت سازگاری: جدول نگاشت README باید با TARGET_SKILL_MAP برابر باشد — ناهم‌خوانی = توقف */
export function assertReadmeSkillMapConsistency(draftsDir = DRAFTS_DIR) {
  const text = readFileSync(path.join(draftsDir, 'README.md'), 'utf8');
  const parsed = {};
  for (const row of text.split('\n').filter((l) => /^\|\s*`[a-z_]+`\s*\|/.test(l))) {
    const cells = row.split('|').map((c) => c.trim());
    const target = (cells[1] ?? '').replace(/`/g, '');
    const skillsCell = cells[2] ?? '';
    if (!TARGET_SKILL_MAP[target]) continue; // سطرهایی خارج از نگاشت (مثل autism) نادیده
    const items = skillsCell.split('·')
      .map((s) => s.trim().replace(/`/g, '').split(/\s+\(/)[0].trim())
      .filter(Boolean);
    const expected = [...TARGET_SKILL_MAP[target]].sort().join(',');
    const actual = [...items].sort().join(',');
    if (expected !== actual) {
      throw new Error(`جدول README برای هدف «${target}» با TARGET_SKILL_MAP ناهم‌خوان است: README=[${actual}] MAP=[${expected}]`);
    }
    parsed[target] = items;
  }
  const missing = Object.keys(TARGET_SKILL_MAP).filter((t) => !parsed[t]);
  if (missing.length > 0) {
    throw new Error(`سطر نگاشت README برای این هدف‌ها پیدا نشد: ${missing.join('، ')}`);
  }
  return parsed;
}

/** پارسر پیش‌نویس‌های آماده — خروجی: { entries, skipped } با ترتیب نام فایل (deterministic) */
export function parseLibraryDrafts(draftsDir = DRAFTS_DIR) {
  const files = readdirSync(draftsDir).filter((f) => FILENAME_RE.test(f)).sort();
  const entries = [];
  const skipped = [];
  for (const file of files) {
    if (EXCLUDED_FILES.has(file)) {
      skipped.push({ file, reason: EXCLUDED_FILES.get(file) });
      continue;
    }
    const text = readFileSync(path.join(draftsDir, file), 'utf8');
    const fm = text.match(FRONT_MATTER_RE);
    if (!fm) throw new Error(`${file}: front-matter YAML پیدا نشد`);
    const targetKey = (fm[1].match(/^key:\s*(\S+)\s*$/m) ?? [])[1];
    const title = (fm[1].match(/^title:\s*(.+?)\s*$/m) ?? [])[1];
    if (!targetKey || !title) throw new Error(`${file}: کلید/عنوان هدف در front-matter نیست`);
    if (!TARGET_SKILL_MAP[targetKey]) {
      throw new Error(`${file}: هدف «${targetKey}» در نگاشت TARGET_SKILL_MAP (seed-library-drafts.ts) نیست`);
    }

    const body = text.slice(fm[0].length);

    // شش‌بخشی — برش تا سرصفحهٔ ## بعدی، آستانهٔ کم‌محتوایی مثل لینت رسمی
    const sections = {};
    for (const { key, re } of SECTIONS) {
      const m = body.match(re);
      if (!m) throw new Error(`${file}: بخش گم‌شده «${key}»`);
      const start = m.index + m[0].length;
      const next = body.slice(start).search(/^## /m);
      const content = body.slice(start, next === -1 ? undefined : start + next).trim();
      if (content.length < MIN_SECTION_CHARS) {
        throw new Error(`${file}: بخش «${key}» کم‌محتوا است (${content.length} نویسه < ${MIN_SECTION_CHARS})`);
      }
      sections[key] = content;
    }

    // ارجاع‌ها — خط‌های فهرستِ زیر «### ارجاع‌ها»؛ گیت حداقل یک DOI
    const refBlock = (body.match(REF_HEADER_RE) ?? ['', ''])[1] ?? '';
    const references = refBlock.split('\n')
      .map((l) => l.trim())
      .filter((l) => /^-\s+\S/.test(l))
      .map((l) => l.replace(/^-\s+/, '').trim())
      .filter(Boolean);
    if (references.length === 0) throw new Error(`${file}: بدون ارجاع — وارد کتابخانه نمی‌شود`);
    if (!references.some((r) => DOI_RE.test(r))) throw new Error(`${file}: هیچ ارجاع DOI ندارد`);

    // تاریخ ثابت از «شناسنامهٔ نسخه» — زمان تولید در خروجی نیست
    const dateM = body.match(DOSSIER_DATE_RE);
    const createdAt = `${dateM ? dateM[1] : FALLBACK_DATE} 00:00:00`;

    // فرمول سرویس: id = uuid، key = `lib-<targetKey>-<id.slice(0,8)>`
    const id = deterministicUuid(`library-import/0133/${file}`);
    entries.push({
      file,
      targetKey,
      title,
      sections,
      references,
      skills: sortSkillsByTree(TARGET_SKILL_MAP[targetKey]),
      id,
      key: `lib-${targetKey}-${id.slice(0, 8)}`,
      createdAt
    });
  }
  const ids = new Set(entries.map((e) => e.id));
  const keys = new Set(entries.map((e) => e.key));
  if (ids.size !== entries.length || keys.size !== entries.length) {
    throw new Error('شناسه یا کلید تکراری تولید شد — seed hash را بررسی کنید');
  }
  return { entries, skipped };
}

/** تولید SQL — ورودی خروجی parseLibraryDrafts؛ خروجی رشتهٔ SQL قطعی و idempotent */
export function buildLibraryImportSql(entries) {
  const esc = (s) => String(s).replace(/'/g, "''");
  const MANAGER_SUBQ = "(SELECT id FROM staff WHERE role = 'manager' AND active = 1 ORDER BY id LIMIT 1)";
  const lines = [];
  lines.push(`-- library-import.sql — ایمپورت ${entries.length} پیش‌نویس آمادهٔ library-drafts به مدخل‌های منتشرشدهٔ کتابخانهٔ مداخلات`);
  lines.push('-- تولید با scripts/make-library-import-sql.mjs — قطعی (deterministic): id/کلید از SHA-256 نام فایل، بدون زمان تولید.');
  lines.push('-- Idempotent: INSERT OR IGNORE با id/کلید ثابت — اجرای دوباره هیچ ردیف تازه‌ای نمی‌سازد و ویرایش‌های');
  lines.push('-- انسانیِ پس از ایمپورت دست‌نخورده می‌ماند (برخلاف INSERT OR REPLACE که تاریخچه را نابود می‌کرد).');
  lines.push('-- اعمال: wrangler d1 execute center-system-db --remote --file=scripts/library-import.sql');
  lines.push("-- گیت‌ها: status='published' با version=1 و published_version=1 (ایمپورت = انتشار)؛ شش‌بخشی کامل؛ حداقل یک ارجاع DOI؛ مهارت‌ها فقط برگ درخت اسکیل v2 به ترتیب درخت.");
  lines.push('-- بدون ردیف intervention_versions — نسخهٔ بایگانی فقط هنگام بازنگری بعدی مدخل ساخته می‌شود.');
  lines.push('');
  lines.push(`-- ─── مدخل‌ها (${entries.length} ردیف) ───`);
  for (const e of entries) {
    lines.push(`-- ${e.file} → ${e.key} (هدف: ${e.targetKey})`);
    lines.push('INSERT OR IGNORE INTO intervention_entries (id, key, title, target_key, sections_json, references_json, status, version, published_version, created_by, updated_by, created_at, updated_at)');
    lines.push(`VALUES ('${esc(e.id)}', '${esc(e.key)}', '${esc(e.title)}', '${esc(e.targetKey)}',`);
    lines.push(`        '${esc(JSON.stringify(e.sections))}',`);
    lines.push(`        '${esc(JSON.stringify(e.references))}',`);
    lines.push(`        'published', 1, 1,`);
    lines.push(`        ${MANAGER_SUBQ},`);
    lines.push(`        ${MANAGER_SUBQ},`);
    lines.push(`        '${e.createdAt}', '${e.createdAt}');`);
    lines.push('');
  }
  lines.push(`-- ─── پیوند مهارت‌ها (${entries.reduce((n, e) => n + e.skills.length, 0)} ردیف در intervention_entry_skills) ───`);
  for (const e of entries) {
    if (e.skills.length === 0) continue;
    lines.push(`-- ${e.file}`);
    lines.push('INSERT OR IGNORE INTO intervention_entry_skills (entry_id, skill_key) VALUES');
    lines.push(e.skills.map((k) => `  ('${esc(e.id)}', '${esc(k)}')`).join(',\n') + ';');
    lines.push('');
  }
  return lines.join('\n');
}

function main() {
  assertReadmeSkillMapConsistency(); // گیت سازگاری نگاشت README ↔ seed-library-drafts.ts
  const { entries, skipped } = parseLibraryDrafts();
  const sql = buildLibraryImportSql(entries);
  writeFileSync(OUT_PATH, sql, 'utf8');
  mkdirSync(path.dirname(DOWNLOAD_PATH), { recursive: true });
  copyFileSync(OUT_PATH, DOWNLOAD_PATH);
  const skillRows = entries.reduce((n, e) => n + e.skills.length, 0);
  console.log(`SQL ready — bytes: ${sql.length}`);
  console.log(`مدخل‌ها: ${entries.length} (status='published') | ردیف مهارت: ${skillRows} | ردشده: ${skipped.length} (${skipped.map((s) => s.file).join('، ')})`);
  console.log(`ترتیب فایل‌ها: ${entries.map((e) => e.file).join('، ')}`);
  console.log(`created_at مشترک: ${entries[0]?.createdAt}`);
  console.log(`نوشته شد: ${OUT_PATH}`);
  console.log(`کپی شد:   ${DOWNLOAD_PATH}`);
}

/* اجرای main فقط هنگام فراخوانی مستقیم — import در تست، تولید فایل را راه نمی‌اندازد */
const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) main();
