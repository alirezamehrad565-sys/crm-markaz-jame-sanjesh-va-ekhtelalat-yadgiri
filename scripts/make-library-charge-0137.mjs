#!/usr/bin/env node
/**
 * مولد مایگریشن 0137 — شارژ بازنگری سبکی «دستهٔ ۲۲» کتابخانهٔ مداخلات (۲۵ پیش‌نویس تغییرکرده)
 *
 * زمینه: پس از 0136، مدخل‌های 01-22 در نسخهٔ ۲ (متن عمل‌پذیر دستهٔ ۲۱) و 23-30 در نسخهٔ ۱
 * (import.sql) و autism در نسخهٔ ۱ (درج 0136) هستند. دستهٔ ۲۲ (بازنگری سبکی فیلدبهفیلد متن‌ها
 * با سبک‌نامهٔ i-have-adhd) ۲۵ فایل پوشهٔ library-drafts را در مخزن تازه کرده است —
 * git diff 91b6d7b..HEAD -- library-drafts: فایل‌های 01-22 + 05-autism + 23 + 24 + 29.
 * این مولد SQL انتقال همان بازنگری به مدخل‌های زنده را قطعی تولید می‌کند — هم‌الگوی
 * scripts/make-library-charge-0136.mjs؛ بدون اتصال DB.
 *
 * اجرا:    node scripts/make-library-charge-0137.mjs
 * خروجی:   migrations/0137_library_charge_batch22.sql  (+ کپی در download/)
 *
 * معناشمینی بازنگری — آینهٔ exact سرویس (src/domain/intervention-library/service.ts):
 *   · supersede(): نسخهٔ جاری +۱؛ publish(): یک ردیف intervention_versions با snapshot کامل
 *     می‌سازد و published_version = version می‌گذارد. برای هر مدخلِ شارژشده «دو» ردیف آرشیو:
 *       v_prev = متن قبلی — INSERT…SELECT مستقیم از خود ردیف زنده با گارد «version = مبدأ»
 *                (متن قبلیِ واقعی، نه فرض)؛ published_at = created_at همان ردیف.
 *       v_new  = متن جدید (بازنگری سبکی) — snapshot منتشرشده، هم‌محتوای ردیف پس از UPDATE؛
 *                الزامش سلامت JOIN نسخه در suggestByTarget/getProvenance است.
 *   · نسخهٔ مبدأ هر فایل قطعی است: 01-22 → 2 (پس از 0136)؛ 05-autism/23/24/29 → 1 (دست‌نخوردهٔ 0136،
 *     هنوز نسخهٔ ایمپورت). UPDATE با گارد «version = مبدأ AND status = 'published'» — اجرای دوباره صفر ردیف.
 *   · reviewed_by = NULL — مدخل‌های ایمپورتی گذر داوری نداشته‌اند (رفتار publish() روی reviewed_by=NULL).
 *   · مهارت‌ها بدون تغییر؛ skill_keys_json آرشیو = همان نگاشت TARGET_SKILL_MAP مرتب درختی
 *     (برای autism «[]» — پیش‌فرض ستون در 0133؛ بیرون از مأموریت SLD، بدون نگاشت مهارتی).
 *   · تاریخ شارژ همهٔ ردیف‌ها = 2026-12-01 (۱۴۰۵/۰۹/۱۰ — روز بازنگری دستهٔ ۲۲؛ شناسنامهٔ
 *     «تاریخ ساخت» پیش‌نویس‌ها به‌روز نشده و نقطهٔ اتکا نیست → ثابت صریح، نه زمان تولید).
 * گیت‌ها: شش‌بخشی کامل (حداقل ۴۰ نویسه)؛ حداقل یک ارجاع DOI؛ کلید autism با درج 0136 برابر؛
 *   شمارش ۲۵ UPDATE / ۵۰ INSERT آرشیو / صفر INSERT مدخل؛ سازه‌های ممنوع D1 و سقف ۶۰KB.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deterministicUuid, assertReadmeSkillMapConsistency, sortSkillsByTree } from './make-library-import-sql.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS_DIR = path.join(ROOT, 'library-drafts');
const IMPORT_SQL_PATH = path.join(ROOT, 'scripts', 'library-import.sql');
const OUT_PATH = path.join(ROOT, 'migrations', '0137_library_charge_batch22.sql');
const DOWNLOAD_PATH = path.join(ROOT, 'download', '0137_library_charge_batch22.sql');

const MIGRATION_NUM = '0137';
const ID_SEED_ARCHIVE = `library-charge/${MIGRATION_NUM}`; // seed آرشیو: <seed>/<key>/v<نسخه>
const CHARGE_DATE = '2026-12-01';

/* مجموعهٔ شارژ — خروجی `git diff 91b6d7b..HEAD -- library-drafts` (۲۵ فایل) با نسخهٔ مبدأ قطعی:
 *   from=2 → فایل‌های 01-22 (0136 آنها را به v2 شارژ کرده)؛ from=1 → 05/23/24/29 (دست‌نخوردهٔ 0136، هنوز نسخهٔ ایمپورت).
 *   فایل‌های 25/26/27/28/30 در این diff نیستند (متن‌شان با import.sql برابر است) و شارژ نمی‌شوند. */
const CHARGE_SET = [
  ...['01-dyslexia.md', '02-dysgraphia.md', '03-dyscalculia.md', '04-adhd.md', '06-speech_language.md', '07-anxiety.md', '08-motor_coordination.md', '09-odd.md', '10-slow_learner.md', '11-working_memory.md', '12-opportunity_gap.md', '13-demotivation.md', '14-test_anxiety.md', '15-study_habits.md', '16-transition.md', '17-family_stress.md', '18-single_subject.md', '19-rehab_cognitive.md', '20-rehab_motor.md', '21-rehab_adl.md', '22-rehab_family.md'].map((f) => ({ file: f, from: 2 })),
  ...['05-autism.md', '23-dyslexia_decoding.md', '24-dyslexia_fluency.md', '29-odd_token_economy.md'].map((f) => ({ file: f, from: 1 }))
];

/* شش بخش — کپی برابر از SECTIONS در make-library-import-sql.mjs (regexهای لینت رسمی) */
const SECTIONS = [
  { key: 'what', re: /^##\s*۱\)\s*این مهارت چیست.*$/m },
  { key: 'when', re: /^##\s*۲\)\s*کِی سراغش می‌رویم.*$/m },
  { key: 'assess', re: /^##\s*۳\)\s*وضعیت الان.*$/m },
  { key: 'how', re: /^##\s*۴\)\s*چه‌طور کار کنیم.*$/m },
  { key: 'progress', re: /^##\s*۵\)\s*چه‌طور بفهمیم بهتر شده.*$/m },
  { key: 'family', re: /^##\s*۶\)\s*خانه و کلاس.*$/m }
];
const MIN_SECTION_CHARS = 40;
const REF_HEADER_RE = /###\s*ارجاع‌ها\s*\n([\s\S]*)$/;
const DOI_RE = /https?:\/\/doi\.org\//;
const FRONT_MATTER_RE = /^---\n([\s\S]*?)\n---\n/;

/* نگاشت هدف ↔ مهارت — کپی برابر از TARGET_SKILL_MAP در make-library-import-sql.mjs (خودِ آن
 * کپی برابر seed-library-drafts.ts و جدول README است؛ سازگاری با گیت assertReadmeSkillMapConsistency چک می‌شود) */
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

const esc = (s) => String(s).replace(/'/g, "''");
const unesc = (s) => String(s).replace(/''/g, "'");
const MANAGER_SUBQ = "(SELECT id FROM staff WHERE role = 'manager' AND active = 1 ORDER BY id LIMIT 1)";

/* پارسر پیش‌نویس — regexهای همان make-library-import-sql.mjs (کپی برابر از مولد 0136) */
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
  return { file, targetKey, title, sections, references };
}

/** خواندن ردیف‌های import.sql — کپی برابر از مولد 0136؛ خروجی: Map نام فایل → { id, key, title, target, sections, references, createdAt } */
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

function main() {
  // گیت سازگاری نگاشت README ↔ TARGET_SKILL_MAP (هم‌گیت مولد ایمپورت)
  assertReadmeSkillMapConsistency();

  const importRows = parseImportSql(readFileSync(IMPORT_SQL_PATH, 'utf8'));
  if (importRows.size !== 29) throw new Error(`import.sql باید ۲۹ ردیف داشته باشد — پیدا شد ${importRows.size}`);

  // ── اعتبارسنجی مجموعهٔ شارژ ──
  const charged = CHARGE_SET.map(({ file, from }) => {
    const draft = parseDraft(file);
    const row = importRows.get(file);
    let id, key, title;
    if (row) {
      id = deterministicUuid(`library-import/0133/${file}`);
      if (id !== row.id || `lib-${row.target}-${id.slice(0, 8)}` !== row.key) {
        throw new Error(`${file}: id/کلید بازتولیدشده با import.sql ناهم‌خوان است`);
      }
      if (row.target !== draft.targetKey) throw new Error(`${file}: هدف import.sql با front-matter ناهم‌خوان است`);
      if (row.title !== draft.title) throw new Error(`${file}: عنوان import.sql با پیش‌نویس ناهم‌خوان است — مولد فقط sections/references را شارژ می‌کند`);
      key = row.key;
      title = row.title;
    } else {
      // autism — بیرون import.sql؛ همان الگوریتم id ایمپورت (0136 درجش کرده)؛ کلیدش در سند مایگریشن‌ها ثبت است
      id = deterministicUuid(`library-import/0133/${file}`);
      key = `lib-${draft.targetKey}-${id.slice(0, 8)}`;
      title = draft.title;
    }
    const skills = TARGET_SKILL_MAP[draft.targetKey] ? sortSkillsByTree(TARGET_SKILL_MAP[draft.targetKey]) : [];
    return { ...draft, from, to: from + 1, id, key, title, skills };
  });
  const autism = charged.find((c) => c.targetKey === 'autism');
  if (!autism || autism.key !== 'lib-autism-144d0711') {
    throw new Error(`کلید autism بازتولیدشده (${autism?.key ?? '—'}) با درج 0136 (lib-autism-144d0711) ناهم‌خوان است`);
  }

  // ── تولید SQL ──
  const lines = [];
  lines.push(`-- ${MIGRATION_NUM} — شارژ بازنگری سبکی «دستهٔ ۲۲» کتابخانهٔ مداخلات (۲۵ پیش‌نویس تغییرکرده: 01-22 + 05-autism + 23 + 24 + 29)`);
  lines.push('-- زمینه: پس از 0136، مدخل‌های 01-22 در نسخهٔ ۲ (متن عمل‌پذیر دستهٔ ۲۱)، 23-30 در نسخهٔ ۱ (import.sql) و autism در');
  lines.push('-- نسخهٔ ۱ (درج 0136) هستند. دستهٔ ۲۲ متن همین فایل‌ها را در مخزن بازنگری سبکی کرده (سبک‌نامهٔ i-have-adhd؛');
  lines.push('-- فیلدبهفیلد، بدون تغییر عنوان/هدف/نگاشت مهارت). این مایگریشن همان بازنگری را روی مدخل‌های زنده می‌برد.');
  lines.push('-- معناشمینی بازنگری = آینهٔ exact سرویس (src/domain/intervention-library/service.ts):');
  lines.push('--   · نسخهٔ جاری +۱ — رفتار supersede(); published_version = version — رفتار publish().');
  lines.push('--   · برای هر مدخلِ شارژشده دو ردیف آرشیو intervention_versions (جدول INSERT-only 0133):');
  lines.push('--       v_prev = متن قبلی واقعی — INSERT…SELECT از ردیف زنده با گارد «version = مبدأ»؛ published_at = created_at ردیف؛');
  lines.push('--       v_new  = snapshot متن بازنگری‌شده — الزام سلامت JOIN نسخه در suggestByTarget/getProvenance.');
  lines.push('--   · نسخهٔ مبدأ قطعی: فایل‌های 01-22 → 2؛ 05-autism/23/24/29 → 1 (دست‌نخوردهٔ 0136).');
  lines.push('--   · reviewed_by = NULL (مدخل‌های ایمپورتی گذر داوری نداشته‌اند)؛ مهارت‌ها بدون تغییر؛');
  lines.push('--     skill_keys_json آرشیو = نگاشت TARGET_SKILL_MAP مرتب درختی؛ autism «[]» (بیرون از مأموریت SLD — پیش‌فرض 0133).');
  lines.push(`--   · تاریخ شارژ همهٔ ردیف‌ها = ${CHARGE_DATE} (۱۴۰۵/۰۹/۱۰ — روز بازنگری دستهٔ ۲۲؛ ثابت صریح، نه زمان تولید).`);
  lines.push('-- گیت‌ها: شش‌بخشی کامل (حداقل ۴۰ نویسه)؛ حداقل یک ارجاع DOI؛ کلید autism با درج 0136 برابر؛ فایل‌های 25/26/27/28/30');
  lines.push('--   دست‌نخورده‌اند و در این مایگریشن نمی‌آیند (متن‌شان با import.sql برابر است).');
  lines.push('-- Idempotent: UPDATE با گارد «version = مبدأ AND status = published» (اجرای دوباره صفر ردیف)؛ همهٔ INSERTها OR IGNORE');
  lines.push('-- با id قطعی SHA-256 (هم‌شکل deterministicUuid سرویس). فاقد سازه‌های ناسازگار با D1 (پویش گیت check-d1-compat: بدون');
  lines.push('--   تراکنش دستی، بدون تریگر، بدون دستور نگه‌داری فیزیکی و بدون دستورات سیستمیِ خارج از دامنهٔ D1).');
  lines.push('-- تولید با scripts/make-library-charge-0137.mjs — قطعی: بدون زمان تولید، بدون randomness.');
  lines.push('-- اعمال: در چرخهٔ رسمی scripts/update-remote.mjs (wrangler d1 migrations apply center-system-db --remote)');
  lines.push('');
  lines.push(`-- ─── شارژ ${charged.length} مدخل (${charged.length} × [آرشیو v_prev + آرشیو v_new + UPDATE]) ───`);
  for (const c of charged) {
    const skillsJson = JSON.stringify(c.skills);
    const newSections = JSON.stringify(c.sections);
    const newRefs = JSON.stringify(c.references);
    const prevId = deterministicUuid(`${ID_SEED_ARCHIVE}/${c.key}/v${c.from}`);
    const newId = deterministicUuid(`${ID_SEED_ARCHIVE}/${c.key}/v${c.to}`);
    lines.push(`-- ${c.file} → ${c.key} (هدف: ${c.targetKey}) — نسخهٔ ${c.from} → ${c.to} (متن قبلی بایگانی، بازنگری سبکی منتشر)`);
    lines.push('INSERT OR IGNORE INTO intervention_versions (id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at)');
    lines.push(`SELECT '${esc(prevId)}', id, version, title, sections_json, references_json, '${esc(skillsJson)}',`);
    lines.push(`        ${MANAGER_SUBQ}, reviewed_by, created_at`);
    lines.push('  FROM intervention_entries');
    lines.push(` WHERE key = '${esc(c.key)}' AND version = ${c.from} AND status = 'published';`);
    lines.push('INSERT OR IGNORE INTO intervention_versions (id, entry_id, version, title, sections_json, references_json, skill_keys_json, published_by, reviewed_by, published_at)');
    lines.push(`VALUES ('${esc(newId)}', '${esc(c.id)}', ${c.to}, '${esc(c.title)}',`);
    lines.push(`        '${esc(newSections)}',`);
    lines.push(`        '${esc(newRefs)}',`);
    lines.push(`        '${esc(skillsJson)}',`);
    lines.push(`        ${MANAGER_SUBQ},`);
    lines.push('        NULL,');
    lines.push(`        '${CHARGE_DATE}');`);
    lines.push('UPDATE intervention_entries');
    lines.push(`   SET sections_json = '${esc(newSections)}',`);
    lines.push(`       references_json = '${esc(newRefs)}',`);
    lines.push(`       version = ${c.to}, published_version = ${c.to},`);
    lines.push(`       updated_by = ${MANAGER_SUBQ},`);
    lines.push(`       updated_at = '${CHARGE_DATE}'`);
    lines.push(` WHERE key = '${esc(c.key)}' AND version = ${c.from} AND status = 'published';`);
    lines.push('');
  }
  const sql = lines.join('\n');

  // ── گیت‌های داخلی مولد (پیش از نوشتن) ──
  const nUpdate = (sql.match(/^UPDATE intervention_entries$/gm) ?? []).length;
  const nInsertVersions = (sql.match(/^INSERT OR IGNORE INTO intervention_versions/gm) ?? []).length;
  const nInsertEntries = (sql.match(/^INSERT OR IGNORE INTO intervention_entries /gm) ?? []).length;
  if (nUpdate !== charged.length) throw new Error(`گیت شمارش: UPDATE = ${nUpdate} (انتظار ${charged.length})`);
  if (nInsertVersions !== charged.length * 2) throw new Error(`گیت شمارش: INSERT آرشیو = ${nInsertVersions} (انتظار ${charged.length * 2})`);
  if (nInsertEntries !== 0) throw new Error(`گیت شمارش: INSERT مدخل = ${nInsertEntries} (انتظار صفر — همهٔ مدخل‌ها موجودند)`);
  for (const c of charged) {
    for (const j of [JSON.stringify(c.sections), JSON.stringify(c.references), JSON.stringify(c.skills)]) {
      JSON.parse(j);
      if (unesc(esc(j)) !== j) throw new Error(`${c.file}: چرخهٔ esc/unesc JSON را خراب کرد`);
    }
  }
  // گیت d1-compat: هیچ دستور واحدی از سقف قطعهٔ ۶۰KB بزرگ‌تر نباشد
  const statements = sql.split(/;\n/)
    .map((s) => s.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').trim())
    .filter((s) => s.length > 0);
  const maxStmt = Math.max(...statements.map((s) => s.length));
  if (maxStmt > 60_000) throw new Error(`گیت d1-compat: دستورِ ${maxStmt} نویسه‌ای از سقف ۶۰KB بزرگ‌تر است`);
  const risky = [['PRAGMA', /\bPRAGMA\b/i], ['BEGIN', /\bBEGIN\s+(?:TRANSACTION|DEFERRED|IMMEDIATE|EXCLUSIVE)?\b/i], ['COMMIT', /\bCOMMIT\b/i], ['CREATE TRIGGER', /\bCREATE\s+TRIGGER\b/i], ['ATTACH DATABASE', /\bATTACH\s+DATABASE\b/i], ['VACUUM', /\bVACUUM\b/i], ['REINDEX', /\bREINDEX\b/i]];
  for (const [label, re] of risky) {
    if (re.test(sql)) throw new Error(`گیت d1-compat: سازهٔ ممنوع «${label}» در خروجی است`);
  }

  writeFileSync(OUT_PATH, sql, 'utf8');
  mkdirSync(path.dirname(DOWNLOAD_PATH), { recursive: true });
  copyFileSync(OUT_PATH, DOWNLOAD_PATH);
  console.log('');
  console.log(`SQL ready — bytes: ${sql.length} | بیشینهٔ دستور: ${maxStmt} نویسه`);
  console.log(`شمارش: UPDATE=${nUpdate} | INSERT آرشیو intervention_versions=${nInsertVersions} (v_prev+v_new برای هر مدخل) | INSERT مدخل=${nInsertEntries}`);
  console.log(`نسخهٔ مبدأ: ${charged.filter((c) => c.from === 2).length} فایل از v2 (01-22) · ${charged.filter((c) => c.from === 1).length} فایل از v1 (05/23/24/29)`);
  console.log(`نوشته شد: ${OUT_PATH}`);
  console.log(`کپی شد:   ${DOWNLOAD_PATH}`);
}

/* اجرای main فقط هنگام فراخوانی مستقیم — هم‌الگوی مولد ایمپورت */
const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) main();
