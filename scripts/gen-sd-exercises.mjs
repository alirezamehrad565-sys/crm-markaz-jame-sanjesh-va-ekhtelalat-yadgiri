#!/usr/bin/env node
/*
  gen-sd-exercises.mjs — مولد یک‌بارِ «باشگاه سیناپس‌دوجو» برای مسیر /games سامانه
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
const start = uiSrc.indexOf('var ICONS = {');
const end = uiSrc.indexOf('\n  };', start);
if (start < 0 || end < 0) throw new Error('ICONS block not found in sd-fa-ui.js');
const block = uiSrc.slice(start + 'var ICONS = '.length, end + 4);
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
  memory: 'd5', spatial: 'd6', reasoning: 'd7', language: 'd8', coordination: 'd1'
};
const DOMAIN_ORDER = ['speed', 'attention', 'wm', 'memory', 'executive', 'spatial', 'reasoning', 'language', 'coordination'];

/* ---------- ۵) مونتاژ و نوشتن ---------- */
const missing = [];
const list = [];
for (const d of defs.values()) {
  const name = names.get(d.id);
  if (!name) { missing.push(d.id + ':name'); continue; }
  const svg = svgOf(d.icon);
  if (!svg) { missing.push(d.id + ':icon(' + d.icon + ')'); continue; }
  list.push({
    id: d.id, name, domain: d.domain, minutes: [d.min, d.max],
    svg: svg.replace(/'/g, "\\'")
  });
}
list.sort((a, b) => DOMAIN_ORDER.indexOf(a.domain) - DOMAIN_ORDER.indexOf(b.domain) || a.id.localeCompare(b.id));
if (missing.length) {
  console.error('ناقص — ' + missing.join(', '));
  process.exit(1);
}

let out = `/*
  sd-exercises.js — داده و بردارِ «باشگاه سیناپس‌دوجو» برای بانک بازی‌ها (/games)
  تولیدشدهٔ scripts/gen-sd-exercises.mjs از منبع وندور (40 تمرین + اطلس sd-fa-ui.js).
  صفر تغییر در خود بازی‌ها؛ این فایل فقط لانچرِ درون‌سایتی است.
  نمادهای محتوایی بازی‌ها (استخر جفت‌ها/حافظه) داخل اپ ایموجی وندور می‌مانند — تصمیم مستند.
*/

export const SD_DOMAINS = [
${DOMAIN_ORDER.map((d) => `  { id: '${d}', title: '${DOMAIN_FA[d]}', hue: '${DOMAIN_HUE[d]}' }`).join(',\n')}
];

export const SD_EXERCISES = [
`;
for (const e of list) {
  out += `  { id: '${e.id}', name: '${e.name.replace(/'/g, "\\'")}', domain: '${e.domain}', minutes: [${e.minutes[0]}, ${e.minutes[1]}],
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
console.log('OK — ' + list.length + ' exercises written; domains: ' + DOMAIN_ORDER.map((d) => d + '=' + list.filter((x) => x.domain === d).length).join(', '));
