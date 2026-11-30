// راستی‌آزمایی محتوای library-content.js — ایجنت E2 دستهٔ ۲۲
// قراردادها از src/__tests__/front-library-content-logic.test.ts + سبک‌نامهٔ §۲C/§۲D
import { readFileSync, copyFileSync } from 'node:fs';

const FILE = '/home/z/my-project/public/assets/js/library-content.js';
const src = readFileSync(FILE, 'utf8');
copyFileSync(FILE, '/tmp/lc-check.mjs'); // نسخهٔ .mjs برای import در Node
const { GROUP_CONTENT, GAME_GROUPS, GAME_KIND_LABELS } = await import('/tmp/lc-check.mjs');

let fail = 0;
const bad = (msg) => { fail++; console.log('✗ ' + msg); };
const ok = (msg) => console.log('✓ ' + msg);

// ─── ۱) ساختار قراردادی تست ───
const KEYS = ['info', 'exec', 'school', 'heart'];
if (JSON.stringify(Object.keys(GROUP_CONTENT).sort()) !== JSON.stringify([...KEYS].sort())) bad('کلیدهای GROUP_CONTENT تغییر کرده');
else ok('GROUP_CONTENT: چهار کلید ثابت');
for (const k of KEYS) {
  const g = GROUP_CONTENT[k];
  if (g.notice.steps.length !== 3) bad(`notice.steps ${k} = ${g.notice.steps.length} (باید ۳ باشد)`);
  if (g.family.steps.length !== 3) bad(`family.steps ${k} = ${g.family.steps.length} (باید ۳ باشد)`);
  if (g.family.body.length < 2) bad(`family.body ${k} کمتر از ۲ بند`);
  if (g.notice.body.length < 1) bad(`notice.body ${k} خالی`);
  for (const side of ['notice', 'family']) {
    for (const s of [g[side].title, ...g[side].body, ...g[side].steps]) {
      if (/[A-Za-z]/.test(s)) bad(`حرف لاتین در ${k}/${side}`);
    }
  }
}
if (!fail) ok('ساختار تست: notice/family.steps=۳، family.body≥۲، بدون لاتین');

// ─── ۲) بودجهٔ طول ───
const sentenceCount = (t) => t.split(/[.؟!]+/).map(s => s.trim()).filter(Boolean).length;
for (const k of KEYS) {
  const g = GROUP_CONTENT[k];
  const famLen = g.family.body.join('').length + g.family.steps.join('').length;
  const inRange = famLen >= 450 && famLen <= 800;
  console.log(`  ${k}: family(body+steps)=${famLen} ${inRange ? '✓(۴۵۰–۸۰۰)' : '✗ خارج از بازه'} · notice.body=${g.notice.body.join('').length} · notice.steps=${g.notice.steps.join('').length}`);
  if (!inRange) bad(`family ${k} خارج از بازهٔ ۴۵۰–۸۰۰`);
  for (const p of g.notice.body) if (sentenceCount(p) > 3) bad(`notice.body ${k}: پاراگراف با ${sentenceCount(p)} جمله (>۳)`);
  for (const p of g.family.body) if (sentenceCount(p) > 3) bad(`family.body ${k}: پاراگراف با ${sentenceCount(p)} جمله (>۳)`);
  if (!g.family.steps[2].startsWith('امشب')) bad(`family ${k}: قدم آخر با «امشب» شروع نمی‌شود`);
}

// ─── ۳) بازی‌ها ───
const EXPECTED_MAP = {
  gonogo: ['info', 'exec'], stroop: ['info', 'exec'], flanker: ['info', 'exec'],
  scan: ['info'], numline: ['info', 'school'], nback: ['info'], corsi: ['info'],
  span: ['info', 'school'], simon: ['info']
};
const EXPECTED_LABELS = {
  gonogo: 'ستاره‌چین', numline: 'جادهٔ عددها', scan: 'حملهٔ جاسوس‌ها', stroop: 'حقه‌باز رنگ‌ها',
  flanker: 'گلهٔ فریبکار', nback: 'آلبوم خرچنگ', corsi: 'صدف‌های جادویی', span: 'حباب‌های عدد', simon: 'هم‌صداها'
};
if (JSON.stringify(Object.keys(GAME_GROUPS)) !== JSON.stringify(Object.keys(EXPECTED_MAP))) bad('کلیدهای GAME_GROUPS تغییر کرده');
for (const [k, groups] of Object.entries(EXPECTED_MAP)) {
  if (JSON.stringify(GAME_GROUPS[k]?.groups) !== JSON.stringify(groups)) bad(`groups ${k} تغییر کرده`);
  if (JSON.stringify(GAME_KIND_LABELS[k]) !== JSON.stringify(EXPECTED_LABELS[k])) bad(`label ${k} تغییر کرده`);
  const b = GAME_GROUPS[k].benefit, h = GAME_GROUPS[k].useHint;
  const flagB = b.length <= 160 ? '✓' : '✗', flagH = h.length <= 220 ? '✓' : '✗';
  console.log(`  ${k}: benefit=${b.length}${flagB} useHint=${h.length}${flagH}`);
  if (b.length > 160) bad(`benefit ${k} > ۱۶۰`);
  if (h.length > 220) bad(`useHint ${k} > ۲۲۰`);
  if (/[A-Za-z]/.test(b + h)) bad(`لاتین در benefit/useHint ${k}`);
}
if (!fail) ok('نگاشت groups و برچسب‌ها بایت‌به‌بایت ثابت');
if (!GROUP_CONTENT.heart && true) {}
if (Object.keys(GAME_GROUPS).length !== 9) bad('تعداد بازی‌ها ≠ ۹');

// ─── ۴) ممنوع‌واژه‌ها (قرارداد unslop + واژه‌گزینی خانه) ───
const BANNED = ['در دنیای امروز', 'پرسرعت', 'امروزه', 'همان‌طور که می‌دانید', 'بی‌شک', 'قطعاً', 'همواره',
  'نکتهٔ کلیدی', 'نکتهٔ مهم', 'بسیار مهم است که', 'کلید موفقیت', 'رمز موفقیت', 'با کمی تلاش',
  'موفق باشید', 'جذاب', 'ظرفیت', 'مداخله', 'پروتکل', 'در نهایت', 'شایان ذکر', 'لازم به ذکر', 'مطمئن باشید که'];
for (const w of BANNED) {
  if (src.includes(w)) bad(`ممنوع‌واژه در فایل: «${w}»`);
}

// ─── ۵) کامنت «heart بدون بازی» و کامنت‌های قراردادی ───
for (const frag of ['heart گروه بازی ندارد', 'UI برای گروه بی‌بازی پیام نرم می‌دهد', 'span و numline به school هم می‌روند']) {
  if (!src.includes(frag)) bad(`کامنت قراردادی حذف شده: «${frag}»`);
}
if (fail === 0) ok('کامنت‌های «heart بدون بازی» و نگاشت حفظ شده‌اند');

// ─── ۶) آرایه‌های body تک‌سطری (regex اسکنر مرکزی) ───
const bodyMatches = [...src.matchAll(/body: \[([^\]]+)\]/g)].length;
if (bodyMatches !== 8) bad(`اسکنر مرکزی ${bodyMatches} بلوک body می‌بیند (انتظار ۸)`);
else ok('اسکنر مرکزی هر ۸ بلوک body را می‌بیند (تک‌سطری)');

console.log(fail === 0 ? '\nهمهٔ چک‌ها سبز.' : `\n${fail} مورد خطا.`);
process.exit(fail === 0 ? 0 : 1);
