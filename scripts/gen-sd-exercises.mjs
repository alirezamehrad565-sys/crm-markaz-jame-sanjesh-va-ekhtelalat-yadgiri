#!/usr/bin/env node
/*
  gen-sd-exercises.mjs — مولد یک‌بارِ «باشگاه ذهن» برای مسیر /games سامانه
  منبع فقط یک جاست: فایل‌های وندور در public/play/sd/assets/ و اطلس آیکون در sd-fa-ui.js.
  خروجی: public/assets/js/sd-exercises.js (ثابت؛ کامیت می‌شود؛ هر بار تغییر وندور دوباره بسازید)
*/
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SD = join(ROOT, 'public/play/sd/assets');
const BT = '`';

/* ---------- ۱) تعریف تمرین‌ها از باندل‌ها ---------- */
const idRe = new RegExp(
  `id:${BT}([a-zA-Z0-9]+)${BT},icon:${BT}([^${BT}]+)${BT},domain:${BT}([a-z]+)${BT},name:${BT}ex\\.[a-zA-Z0-9.]+name${BT}`,
  'g'
);
const defs = new Map();
for (const f of ['exercises-C_E8AF3k.js', 'span-DR_0V-sP.js']) {
  const s = readFileSync(join(SD, f), 'utf8');
  let m;
  while ((m = idRe.exec(s))) {
    if (defs.has(m[1])) continue;
    const window = s.slice(m.index, m.index + 2500);
    const mm = window.match(/minutes:\[(\d+),(\d+)\]/);
    defs.set(m[1], { id: m[1], icon: m[2], domain: m[3], min: mm ? Number(mm[1]) : 1, max: mm ? Number(mm[2]) : 3 });
  }
}

/* ---------- ۲) نام فارسی از فایل ترجمه ---------- */
const fa = readFileSync(join(SD, 'fa-D51iDAK0.js'), 'utf8');
const nameRe = new RegExp(`"ex\\.([a-zA-Z0-9]+)\\.name":${BT}([^${BT}]*)${BT}`, 'g');
const names = new Map();
let nm;
while ((nm = nameRe.exec(fa))) names.set(nm[1], nm[2]);

/* ---------- ۳) اطلس SVG از sd-fa-ui.js (بدون اجرای DOM) ---------- */
const uiSrc = readFileSync(join(SD, 'sd-fa-ui.js'), 'utf8');
/* لنگر دوخط‌پیشین: کامنت «یادداشت مولد» خودش متن var ICONS = { را نقل می‌کند — با تورفتگی واقعی (دو فاصله پس از خط جدید) می‌جوییم */
const ICONS_ANCHOR = '\n  var ICONS = {';
const start = uiSrc.indexOf(ICONS_ANCHOR);
const end = uiSrc.indexOf('\n  };', start);
if (start < 0 || end < 0) throw new Error('ICONS block not found in sd-fa-ui.js');
const block = uiSrc.slice(start + ICONS_ANCHOR.length - 1, end + 4);
const ctx = { A: '#E4AA46', B: '#63B37F', R: '#D96C6C', P: '#9B7EDE', T: '#438C89' };
vm.createContext(ctx);
const ICONS = vm.runInContext('(' + block + ')', ctx);

function norm(s) { return s.replace(/\uFE0F/g, ''); }
const svgOpen = '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
function svgOf(icon) {
  const body = ICONS[norm(icon)];
  return body ? svgOpen + body + '</svg>' : null;
}

/* ---------- ۴) سرچهٔ حوزه‌ها (از ترجمهٔ خود اپ) ---------- */
const DOMAIN_FA = {
  speed: 'سرعت', attention: 'توجه', executive: 'کنترل', wm: 'حافظهٔ کاری',
  memory: 'حافظه', spatial: 'فضایی', reasoning: 'استدلال', language: 'حساب و خواندن',
  coordination: 'هماهنگی'
};
const DOMAIN_HUE = {
  speed: 'd1', attention: 'd2', executive: 'd3', wm: 'd4',
  memory: 'd5', spatial: 'd6', reasoning: 'd7', language: 'd8', coordination: 'd9'
};
/* یادداشت hue همان‌طور که در خروجی تولیدشده می‌نشیند (تک‌منبعی با rehacom: حافظه d9، هماهنگی d9) */
const DOMAIN_HUE_NOTE = {
  coordination: 'هماهنگی — رنگ یکتا: d1 پیش‌تر با «سرعت» تصادم داشت؛ در این نقشه d1 تا d8 گرفته شده‌اند، پس hue تازهٔ d9'
};
const DOMAIN_ORDER = ['speed', 'attention', 'wm', 'memory', 'executive', 'spatial', 'reasoning', 'language', 'coordination'];

/* ---------- ۴ب) جای‌دهی علمی در دسته‌بندی‌های مرکز (موج ۱.۲۷.۱۳۷) ----------
   منبع طبقه‌بندی: اسلاگ‌های SEO خود وندور که نام پارادایم علمی هر تمرین را نگه می‌دارند
   (حسابرسی docs/games/sd-fa-audit.md §۱) + ادبیات کلاسیک هر پارادایم
   (سند کامل: docs/games/SCIENTIFIC-TAXONOMY.fa.md).
   group = شناسهٔ گروه REHACOM_GROUPS سایت مرکز؛ tier = درجهٔ شواهد علمی:
   A «پایهٔ آزمون استاندارد» / B «پارادایم شناخته‌شده» / C «بازی الهام‌گرفته». */
const CENTER_CLASS = {
  glance:       { group: 'speed',       tier: 'A', ref: 'UFOV — Ball & Owsley 1993 · ACTIVE' },
  reaction:     { group: 'speed',       tier: 'A', ref: 'زمان واکنش ساده — Donders 1868' },
  reflex:       { group: 'speed',       tier: 'A', ref: 'زمان واکنش انتخابی — Donders 1868' },
  path:         { group: 'executive',   tier: 'A', ref: 'Trail Making — Reitan 1958' },
  binding:      { group: 'attention',   tier: 'B', ref: 'اتصال ویژگی — Treisman & Gelade 1980' },
  flanker:      { group: 'attention',   tier: 'A', ref: 'فلنکر — Eriksen & Eriksen 1974' },
  gonogo:       { group: 'attention',   tier: 'A', ref: 'برو/نرو — Donders (c-task)' },
  msit:         { group: 'attention',   tier: 'A', ref: 'MSIT — Bush 2003/2006' },
  pilot:        { group: 'attention',   tier: 'C', ref: 'پارادایم چندکارگی — تقسیم توجه' },
  radar:        { group: 'attention',   tier: 'A', ref: 'تعقیب چندشیء — Pylyshyn & Storm 1988' },
  clash:        { group: 'executive',   tier: 'A', ref: 'استروپ — Stroop 1935' },
  switch:       { group: 'executive',   tier: 'A', ref: 'تغییر برداری — Monsell 2003' },
  sorting:      { group: 'executive',   tier: 'A', ref: 'WCST — Grant & Berg 1948' },
  echo:         { group: 'memory',      tier: 'A', ref: 'ن‌پشت دوتایی — Jaeggi 2008' },
  grid:         { group: 'memory',      tier: 'A', ref: 'بلوک‌های کورسی — Corsi 1972' },
  digits:       { group: 'memory',      tier: 'A', ref: 'فراخنای جاری — به‌روزرسانی حافظهٔ کاری' },
  span:         { group: 'memory',      tier: 'A', ref: 'فراخنای ارقام — Wechsler (WAIS)' },
  vault:        { group: 'memory',      tier: 'B', ref: 'حافظهٔ کلامی واژه‌محور — RAVLT‌گونه' },
  pairs:        { group: 'memory',      tier: 'A', ref: 'جفت‌انجام — Paired Associates' },
  stories:      { group: 'memory',      tier: 'B', ref: 'حافظهٔ روایی — RBMT' },
  memoria:      { group: 'memory',      tier: 'B', ref: 'شناخت دیداری — حافظهٔ کارت' },
  rotate:       { group: 'spatial',     tier: 'A', ref: 'چرخش ذهنی — Shepard & Metzler 1971' },
  matrix:       { group: 'spatial',     tier: 'B', ref: 'فراخنای فضایی — کورسی‌گونه' },
  nonogram:     { group: 'spatial',     tier: 'C', ref: 'نونوگرام — استدلال فضایی‌عددی' },
  tangram:      { group: 'spatial',     tier: 'B', ref: 'تنگرام — ساخت دیداری‌ساختنی' },
  towers:       { group: 'executive',   tier: 'A', ref: 'برج لندن — Shallice 1982' },
  odd:          { group: 'numeric',     tier: 'B', ref: 'استدلال سیال — odd-one-out (Gf)' },
  crackTheCode: { group: 'numeric',     tier: 'B', ref: 'استنتاج منطقی — Mastermind‌گونه' },
  game2048:     { group: 'numeric',     tier: 'C', ref: 'برنامه‌ریزی عددی — 2048' },
  resources:    { group: 'executive',   tier: 'B', ref: 'برنامه‌ریزی عملی — بودجه‌بندی' },
  anagrams:     { group: 'reading',     tier: 'B', ref: 'واژه‌سازی — روانی کلامی' },
  dots:         { group: 'numeric',     tier: 'B', ref: 'حاسهٔ تقریبی — ANS (تخمین تعداد)' },
  fluency:      { group: 'reading',     tier: 'A', ref: 'روانی کلامی — phonemic/semantic' },
  math:         { group: 'numeric',     tier: 'A', ref: 'حساب ذهنی — بازیابی واقعیت حساب' },
  reading:      { group: 'reading',     tier: 'B', ref: 'سرعت خواندن — واژگانی' },
  crossMove:    { group: 'visualmotor', tier: 'C', ref: 'هماهنگی دوسویه — عبور خط میانی' },
  dualTask:     { group: 'visualmotor', tier: 'B', ref: 'دوکارگی دوسویه — موتور-موتور' },
  rhythm:       { group: 'visualmotor', tier: 'C', ref: 'هم‌زمان‌سازی ریتمی دوسویه' },
  swipePattern: { group: 'visualmotor', tier: 'C', ref: 'کنترل موتور دوسویه' },
  tapSeq:       { group: 'visualmotor', tier: 'C', ref: 'توالی ضربهٔ دوسویه — دیادیکوکینزی' }
};

/* ---------- ۵) مونتاژ و نوشتن ---------- */
/* موج ۱.۲۷.۱۷۶ — بساط بازار (resources) به حکم کارفرما بازنشسته شد؛ مولد هم همان را از بانک کنار می‌گذارد */
const RETIRED_IDS = new Set(['resources']);
const missing = [];
const list = [];
for (const d of defs.values()) {
  if (RETIRED_IDS.has(d.id)) continue;
  const name = names.get(d.id);
  if (!name) { missing.push(d.id + ':name'); continue; }
  const svg = svgOf(d.icon);
  if (!svg) { missing.push(d.id + ':icon(' + d.icon + ')'); continue; }
  const cls = CENTER_CLASS[d.id];
  if (!cls) { missing.push(d.id + ':center-class'); continue; }
  list.push({
    id: d.id, name, domain: d.domain, minutes: [d.min, d.max],
    group: cls.group, tier: cls.tier, ref: cls.ref,
    svg: svg.replace(/'/g, "\\'")
  });
}
list.sort((a, b) => DOMAIN_ORDER.indexOf(a.domain) - DOMAIN_ORDER.indexOf(b.domain) || a.id.localeCompare(b.id));
for (const e of list) {
  if (!['A', 'B', 'C'].includes(e.tier)) { missing.push(e.id + ':tier'); }
}
if (missing.length) {
  console.error('ناقص — ' + missing.join(', '));
  process.exit(1);
}

let out = `/*
  sd-exercises.js — داده و بردارِ «باشگاه ذهن» برای بانک بازی‌ها (/games)
  تولیدشدهٔ scripts/gen-sd-exercises.mjs از منبع وندور (40 تمرین + اطلس sd-fa-ui.js).
  صفر تغییر در خود بازی‌ها؛ این فایل فقط لانچرِ درون‌سایتی است.
  نمادهای محتوایی بازی‌ها (استخر جفت‌ها/حافظه) داخل اپ ایموجی وندور می‌مانند — تصمیم مستند.
*/

export const SD_DOMAINS = [
${DOMAIN_ORDER.map((d) => `${DOMAIN_HUE_NOTE[d] ? `  // ${DOMAIN_HUE_NOTE[d]}\n` : ''}  { id: '${d}', title: '${DOMAIN_FA[d]}', hue: '${DOMAIN_HUE[d]}' }`).join(',\n')}
];

export const SD_EXERCISES = [
`;
for (const e of list) {
  out += `  { id: '${e.id}', name: '${e.name.replace(/'/g, "\\'")}', domain: '${e.domain}', minutes: [${e.minutes[0]}, ${e.minutes[1]}], group: '${e.group}', tier: '${e.tier}',
    svg: '${e.svg}' },\n`;
}
out += `];

const SVG_OPEN = '${svgOpen}';

/** svg تمرین بر اساس id */
export function sdSvg(id) {
  const ex = SD_EXERCISES.find((x) => x.id === id);
  return ex ? ex.svg : '';
}

/** آدرس اجرای تمرین در اپ وندور (لینک عمیق نمایشی با ?ex=) */
export function sdExerciseUrl(id) {
  return '/play/sd/?ex=' + encodeURIComponent(id);
}
`;
writeFileSync(join(ROOT, 'public/assets/js/sd-exercises.js'), out);
const groupCounts = {};
for (const e of list) groupCounts[e.group] = (groupCounts[e.group] ?? 0) + 1;
console.log('OK — ' + list.length + ' exercises written; domains: ' + DOMAIN_ORDER.map((d) => d + '=' + list.filter((x) => x.domain === d).length).join(', '));
console.log('CENTER groups: ' + Object.entries(groupCounts).map(([g, n]) => g + '=' + n).join(', '));
