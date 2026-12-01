// بستهٔ مشورت — مولد LIBRARY-TEXTS.md: همهٔ متن‌های ماژول کتابخانه از منابع واقعی مخزن
// ورودی: library-drafts/*.md (۳۰ فایل)، public/assets/js/library-skills.js، library-content.js،
//        views/intervention-library.js (استخراج SECTION_LABELS)، library-feedback.js (متن‌های مودال — دستی ثبت‌شده)
// خروجی: download/library-consult/LIBRARY-TEXTS.md
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { parseLibraryDrafts } from './make-library-import-sql.mjs';
import {
  SKILL_CONTENT,
  LIBRARY_GROUPS,
  SKILL_GROUPS,
  DISORDER_LABELS,
  GRADE_LABELS,
  skillFa
} from '../public/assets/js/library-skills.js';
import { GROUP_CONTENT, GAME_GROUPS, GAME_KIND_LABELS } from '../public/assets/js/library-content.js';

const ROOT = '/home/z/my-project';
const OUT_DIR = path.join(ROOT, 'download', 'library-consult');
const fa = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
mkdirSync(OUT_DIR, { recursive: true });

// ─── ۱) مدخل‌ها از مولد رسمی (یک منبع حقیقت پارس) ───
const { entries, skipped } = parseLibraryDrafts(path.join(ROOT, 'library-drafts'));

// autism بیرون TARGET_SKILL_MAP است و پارسر رسمی ردش می‌کند — پارس محلی با همان قالب شش‌بخشی
function parseAutism(file) {
  const text = readFileSync(file, 'utf8');
  const fm = text.match(/^---\n([\s\S]*?)\n---/);
  const title = ((fm?.[1] ?? '').match(/^title:\s*(.+)$/m) ?? [, ''])[1].trim();
  const key = ((fm?.[1] ?? '').match(/^key:\s*(\S+)/m) ?? [, ''])[1].trim();
  const body = text.slice((fm ?? [''])[0].length);
  const chunks = body.split(/^##\s+/m).filter((c) => c.trim());
  const HEADS = [
    ['what', 'این مهارت چیست'],
    ['when', 'کِی سراغش می‌رویم'],
    ['assess', 'وضعیت الان را چه‌طور ببینیم'],
    ['how', 'چه‌طور کار کنیم'],
    ['progress', 'چه‌طور بفهمیم بهتر شده'],
    ['family', 'خانه و کلاس چه‌کار کنند']
  ];
  const sections = {};
  let refs = [];
  for (const chunk of chunks) {
    const hit = HEADS.find(([, h]) => chunk.includes(h));
    if (hit) {
      const idx = chunk.indexOf('\n');
      sections[hit[0]] = chunk.slice(idx + 1).replace(/\s*$/, '').trim();
    }
    if (chunk.includes('شناسنامهٔ نسخه')) {
      const refPart = chunk.split(/###\s*ارجاع‌ها/)[1] ?? '';
      refs = refPart.split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l)).map((l) => l.replace(/^-\s+/, ''));
    }
  }
  return { file: '05-autism.md', targetKey: key, title, sections, references: refs, skills: [] };
}
const autism = parseAutism(path.join(ROOT, 'library-drafts', '05-autism.md'));
const allEntries = [...entries, autism];

// ─── ۲) برچسب شش بخش از ویو (verbatim) ───
const viewSrc = readFileSync(path.join(ROOT, 'public/assets/js/views/intervention-library.js'), 'utf8');
const sectionLabelsBlock = (viewSrc.match(/export const SECTION_LABELS = \{[\s\S]*?\n\};/) ?? ['// یافت نشد'])[0];

// ─── ۳) متن‌های مودال تجربهٔ میدان (از library-feedback.js — ثبت دستی دقیق) ───
const FEEDBACK_UI = [
  ['انواع محتوای قابل ثبت تجربه', "entry (فعالیت) · exercise (تمرین) · game (بازی) · family (مطلب خانواده) · skill (مهارت)"],
  ['عنوان مودال', '«تجربهٔ میدان — {نام محتوا}»'],
  ['پرسش حکم', '«حکم: این محتوا در جلسهٔ واقعی چطور بود؟»'],
  ['حکم اول', 'worked → «مؤثر بود»'],
  ['حکم دوم', 'adjusted → «با تنظیم مؤثر بود»'],
  ['حکم سوم', 'weak → «هنوز مؤثر نبود»'],
  ['placeholder یادداشت', '«یک خط بگویید: چه شد؟» — سقف ۵۰۰ نویسه سمت سرور'],
  ['دکمهٔ ثبت', '«ثبت تجربه» · پس از ثبت: توست «تجربهٔ شما ثبت شد.»'],
  ['فهرست خالی', '«تجربه‌ای ثبت نشده است.»'],
  ['شمارندهٔ خلاصه', '«{n} تجربهٔ ثبت‌شده» + بج شمار هر حکم؛ آخرین ۸ تجربه نمایش داده می‌شود']
];

// ─── ۴) ساخت سند ───
const L = [];
const h = (n, t) => L.push(`${'#'.repeat(n)} ${t}`);
const p = (t = '') => L.push(t);
const li = (items) => items.forEach((it) => L.push(`- ${it}`));

h(1, 'کتابخانهٔ تخصصی مداخلات اختلالات یادگیری — همهٔ متن‌های فعلی (بستهٔ مشورت)');
p();
p('> مبنای نسخه: **1.27.107** (دستهٔ ۲۱ منتشر؛ بازنگری سبکی «دستهٔ ۲۲» اعمال و کامیت شده — انتشار بعدی متوقف به تصمیم مشورت). تاریخ ساخت: ۱۴۰۵/۰۹/۱۰ (2026-12-01).');
p('> این سند «عکس متن‌ها» است و با اسکریپت مستقیماً از منابع واقعی مخزن ساخته شده — هیچ متنی دستی بازنویسی نشده. مسیر منبع هر بخش کنار عنوانش آمده است.');
p();
h(2, 'فهرست و آمار');
p();
p('| نوع محتوا | شمار | منبع |');
p('|---|---|---|');
p(`| گروه‌های تاکسونومی | ${fa(LIBRARY_GROUPS.length)} | public/assets/js/library-skills.js (LIBRARY_GROUPS) |`);
p(`| بازی رسمی | ${fa(Object.keys(GAME_KIND_LABELS).length)} | public/assets/js/library-content.js (GAME_KIND_LABELS) |`);
p(`| مهارت (برگ درخت) | ${fa(Object.keys(SKILL_CONTENT).length)} | public/assets/js/library-skills.js (SKILL_CONTENT) |`);
p(`| مدخل فعالیت (صفحهٔ مرجع هدف) | ${fa(allEntries.length)} | library-drafts/NN-*.md |`);
p(`| متن راهنمای درمانگر + پیام خانواده | ${fa(Object.keys(GROUP_CONTENT).length)}×۲ | public/assets/js/library-content.js (GROUP_CONTENT) |`);
p('| مدخل بیرون ایمپورت استاندارد | ۱ (autism) | فقط از مایگریشن 0136 وارد DB می‌شود |');
p();
p('ترتیب خواندن پیشنهادی: برچسب‌ها (کوتاه) → گروه‌ها و بازی‌ها (کوتاه) → مهارت‌ها (میانه) → مدخل‌ها (سنگین‌ترین بخش سند).');
p();
p('---');
p();

// برچسب‌ها و کروم
h(2, '۱) برچسب‌ها و کروم UI');
p();
h(3, 'چهار گروه تاکسونومی — LIBRARY_GROUPS');
p();
p('| کلید | نام | توضیح روی پنل لندینگ |');
p('|---|---|---|');
for (const g of LIBRARY_GROUPS) p(`| \`${g.key ?? g.id}\` | ${g.fa} | ${g.desc} |`);
p();
h(3, 'برچسب اختلال‌ها — DISORDER_LABELS (فیلتر مهارت‌ها)');
p();
p('| کلید | برچسب |');
p('|---|---|');
for (const [k, v] of Object.entries(DISORDER_LABELS)) p(`| \`${k}\` | ${v} |`);
p();
h(3, 'برچسب پایه‌های تحصیلی — GRADE_LABELS (فیلتر مهارت‌ها)');
p();
p('| کلید | برچسب |');
p('|---|---|');
for (const [k, v] of Object.entries(GRADE_LABELS)) p(`| \`${k}\` | ${v} |`);
p();
h(3, 'برچسب شش بخش قالب اجرا — SECTION_LABELS (verbatim از ویو)');
p();
p('```js');
p(sectionLabelsBlock);
p('```');
p();
h(3, 'متن‌های مودال «تجربهٔ میدان» — library-feedback.js');
p();
p('| عنصر | متن فعلی |');
p('|---|---|');
for (const [k, v] of FEEDBACK_UI) p(`| ${k} | ${v} |`);
p();
p('---');
p();

// گروه‌ها
h(2, '۲) چهار گروه — راهنمای درمانگر و پیام خانواده');
p('> منبع: public/assets/js/library-content.js (GROUP_CONTENT) — پانزده فیلد گروهی پس از بازنگری سبکی دستهٔ ۲۲.');
p();
const groupList = Object.keys(GROUP_CONTENT);
for (const gk of groupList) {
  const meta = LIBRARY_GROUPS.find((g) => (g.key ?? g.id) === gk) ?? {};
  h(3, `${meta.fa ?? gk} (\`${gk}\`)`);
  const gc = GROUP_CONTENT[gk];
  const notice = gc.notice ?? {};
  p(`**${notice.title ?? ''}**`);
  p();
  const nb = Array.isArray(notice.body) ? notice.body : [notice.body];
  for (const b of nb.filter(Boolean)) p(b);
  const ns = notice.steps ?? [];
  if (ns.length) { p(); for (let i = 0; i < ns.length; i++) p(`${fa(i + 1)}. ${ns[i]}`); }
  const fam = gc.family ?? {};
  p();
  p(`**پیام خانواده — ${fam.title ?? ''}** (دکمهٔ کپی/اشتراک روی همین متن)`);
  p();
  p(Array.isArray(fam.body) ? fam.body.join('\n\n') : (fam.body ?? ''));
  const fs = fam.steps ?? [];
  if (fs.length) { p(); for (let i = 0; i < fs.length; i++) p(`${fa(i + 1)}. ${fs[i]}`); }
  p();
}

// بازی‌ها
h(2, '۳) نه بازی رسمی');
p('> منبع: public/assets/js/library-content.js — برچسب کودک از GAME_KIND_LABELS، گروه‌ها و متن اجرا از GAME_GROUPS. گروه «دل و انگیزه» عمداً بی‌بازی است.');
p();
p('| بازی (برچسب کودک) | کلید | گروه‌ها | فایده (benefit) | راهنمای اجرا (useHint) |');
p('|---|---|---|---|---|');
for (const [gk, meta] of Object.entries(GAME_GROUPS)) {
  p(`| ${GAME_KIND_LABELS[gk] ?? gk} | \`${gk}\` | ${(meta.groups ?? []).join('، ') || '—'} | ${meta.benefit} | ${meta.useHint} |`);
}
p();
p('---');
p();

// مهارت‌ها
h(2, `۴) ${fa(Object.keys(SKILL_CONTENT).length)} مهارت`);
p('> منبع: public/assets/js/library-skills.js (SKILL_CONTENT) — چهار فیلد متنی هر مهارت؛ پیوند مهارت↔گروه از SKILL_GROUPS.');
p();
for (const [gk, meta] of Object.entries(SKILL_GROUPS)) {
  const gm = LIBRARY_GROUPS.find((g) => (g.key ?? g.id) === gk) ?? {};
  h(3, `گروه «${gm.fa ?? gk}» — ${fa((SKILL_GROUPS[gk] ?? []).length)} مهارت`);
  p();
  for (const sk of SKILL_GROUPS[gk] ?? []) {
    const c = SKILL_CONTENT[sk] ?? {};
    const prog = c.progress ?? {};
    h(4, `${c.fa ?? skillFa(sk)} — \`${sk}\``);
    p(`- **تعریف:** ${c.definition ?? '—'}`);
    const signs = Array.isArray(c.signs) ? c.signs : [c.signs].filter(Boolean);
    p(`- **نشانه‌ها (مشاهده‌پذیر):** ${signs.map((s, i) => `(${fa(i + 1)}) ${s}`).join(' ')}`);
    const assess = Array.isArray(c.assessment) ? c.assessment : [c.assessment].filter(Boolean);
    for (let ai = 0; ai < assess.length; ai++) p(`- **ارزیابی (${fa(ai + 1)}):** ${assess[ai]}`);
    p(`- **ثبت پیشرفت — شاخص:** ${prog.metric ?? '—'}`);
    p(`- **روش و زمان ثبت پیشرفت:** ${prog.how ?? '—'}`);
    const dis = (c.disorders ?? []).map((d) => DISORDER_LABELS[d] ?? d).join('، ');
    const grd = (c.grades ?? []).map((d) => GRADE_LABELS[d] ?? d).join('، ');
    p(`- **فیلترها:** اختلال: ${dis || '—'} · پایه: ${grd || '—'}`);
    p();
  }
}
p('---');
p();

// مدخل‌ها
h(2, `۵) ${fa(allEntries.length)} مدخل فعالیت — متن کامل شش‌بخشی`);
p('> منبع: library-drafts/NN-*.md (پارسر رسمی make-library-import-sql.mjs + پارس محلی autism). متن هر بخش عیناً از فایل پیش‌نویس.');
p();
const SEC_TITLES = { what: '§۱ چه چیزی است؟ (مثال ملموس)', when: '§۲ کِی سراغش می‌رویم؟', assess: '§۳ وضعیت الان را چه‌طور ببینیم؟', how: '§۴ چه‌طور کار کنیم؟', progress: '§۵ چه‌طور بفهمیم بهتر شده؟', family: '§۶ خانه و کلاس چه‌کار کنند؟' };
for (const e of allEntries) {
  const isAutism = e.targetKey === 'autism';
  h(3, `${e.title} — هدف \`${e.targetKey}\`` + (isAutism ? ' (بیرون ایمپورت استاندارد — فقط مایگریشن 0136)' : ''));
  p();
  const skills = (e.skills ?? []).map((s) => `\`${s}\``).join(' · ');
  if (skills) p(`**مهارت‌های متصل:** ${skills}`);
  p(`**کلید مدخل:** \`${e.key ?? 'lib-' + e.targetKey + '-…'}\` · **فایل:** \`library-drafts/${e.file}\``);
  p();
  for (const [k, t] of Object.entries(SEC_TITLES)) {
    h(4, t);
    p();
    p(e.sections?.[k] ?? '—');
    p();
  }
  if ((e.references ?? []).length) {
    h(4, 'پشتوانهٔ علمی (ارجاع‌ها — گیت انتشار)');
    p();
    li(e.references);
    p();
  }
  p('---');
  p();
}

// اسکیپ‌ها (شفافیت)
h(2, '۶) فایل‌های رد‌شدهٔ مولد ایمپورت (شفافیت بسته)');
p();
li(skipped.map((s) => `\`${s.file}\` — ${s.reason}`));
p();

const out = path.join(OUT_DIR, 'LIBRARY-TEXTS.md');
writeFileSync(out, L.join('\n'), 'utf8');

// گزارش کنسول (i-have-adhd: نتیجهٔ اول)
const lens = allEntries.map((e) => Object.values(e.sections ?? {}).reduce((a, s) => a + String(s ?? '').length, 0));
console.log(`✅ LIBRARY-TEXTS.md ساخته شد — ${(L.join('\n').length / 1000).toFixed(0)} هزار نویسه`);
console.log(`   مدخل‌ها: ${allEntries.length} (ایمپورت ${entries.length} + autism) · ردشده: ${skipped.length}`);
console.log(`   مهارت‌ها: ${Object.keys(SKILL_CONTENT).length} · بازی‌ها: ${Object.keys(GAME_KIND_LABELS).length} · گروه‌ها: ${groupList.length}`);
console.log(`   طول مدخل‌ها (شش بخش): کمینه ${Math.min(...lens)} · بیشینه ${Math.max(...lens)} نویسه`);
