#!/usr/bin/env node
/* پروب راه‌اندازی تک‌تک بازی‌ها در رانتایم نصاب دسکتاپ — مرحلهٔ ۳ رودمپ ارائه 1.30
 * برای هر بازی: (۱) تطابق کامل فایل‌ها/بایت‌ها بین سورس public و مونت نصاب،
 * (۲) وضوح همهٔ ارجاع‌های href/src در index.html، (۳) شناختن اسلاگ توسط ورکر مونت‌شده
 * (پذیرش نتیجه از پل arcade)، (۴) باشگاه ذهن (rehacom) و رجیستری جلسه.
 * خروجی: جدول فارسی + JSON در logs + کد خروج صفر فقط اگر همه سبز. */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC_ARCADE = path.join(ROOT, 'public', 'arcade');
const MOUNT_PUBLIC = path.join(ROOT, 'desktop', 'src-tauri', 'resources', 'engine', 'public');
const MOUNT_BUNDLES = path.join(ROOT, 'desktop', 'src-tauri', 'resources', 'engine', 'bundles');

const sha256 = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');

function treeStats(dir) {
  const out = { files: 0, bytes: 0, entries: new Map() };
  if (!existsSync(dir)) return out;
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(p, r);
      else {
        const s = statSync(p);
        out.files += 1; out.bytes += s.size;
        out.entries.set(r, s.size);
      }
    }
  };
  walk(dir, '');
  return out;
}

/* ارجاع‌های href/src در index.html — فقط مسیرهای محلی؛ http/data/# رد می‌شوند */
function localRefs(htmlFile) {
  const html = readFileSync(htmlFile, 'utf8');
  const refs = [];
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    let r = m[1];
    if (/^(https?:|data:|#|mailto:)/.test(r)) continue;
    r = r.split('?')[0].split('#')[0];
    if (r) refs.push(r);
  }
  return refs;
}

function resolveRef(ref, gameDir, publicRoot) {
  const abs = ref.startsWith('/') ? path.join(publicRoot, ref) : path.join(gameDir, ref);
  return existsSync(abs) ? null : abs;
}

/* رجیستری جلسه از سورس واقعی — الگوی front-*: پارس از types.ts نه عدد دستی */
const typesSrc = readFileSync(path.join(ROOT, 'src', 'domain', 'games', 'types.ts'), 'utf8');
const sessionSlice = typesSrc.slice(
  typesSrc.indexOf('export const SESSION_ARCADE_GAMES'),
  typesSrc.indexOf('] as const', typesSrc.indexOf('export const SESSION_ARCADE_GAMES'))
);
const sessionGames = [...sessionSlice.matchAll(/\{ slug: '([^']+)', titleFa: '([^']+)' \}/g)]
  .map((m) => ({ slug: m[1], titleFa: m[2] }));

const dirs = readdirSync(SRC_ARCADE, { withFileTypes: true })
  .filter((e) => e.isDirectory()).map((e) => e.name).sort();
const workerBody = readFileSync(path.join(MOUNT_BUNDLES, 'worker.js'), 'utf8');
const gamesBody = existsSync(path.join(MOUNT_BUNDLES, 'games.js'))
  ? readFileSync(path.join(MOUNT_BUNDLES, 'games.js'), 'utf8') : '';
const engineBody = workerBody + gamesBody;

const rows = [];
let failed = 0;
const add = (slug, okFlag, note) => {
  if (!okFlag) failed += 1;
  rows.push({ slug, ok: okFlag, note });
};

for (const dir of dirs) {
  const srcDir = path.join(SRC_ARCADE, dir);
  const mntDir = path.join(MOUNT_PUBLIC, 'arcade', dir);
  const src = treeStats(srcDir);
  const mnt = treeStats(mntDir);
  const notes = [];
  if (mnt.files === 0) {
    add(dir, false, 'در مونت نصاب غایب است'); continue;
  }
  if (src.files !== mnt.files || src.bytes !== mnt.bytes) {
    notes.push(`ناهم‌تا با سورس: سورس ${src.files}فایل/${src.bytes}B در برابر مونت ${mnt.files}فایل/${mnt.bytes}B`);
    for (const [rel] of src.entries) if (!mnt.entries.has(rel)) notes.push(`گم‌شده در مونت: ${rel}`);
    for (const [rel] of mnt.entries) if (!src.entries.has(rel)) notes.push(`اضافه در مونت: ${rel}`);
  }
  const idx = path.join(mntDir, 'index.html');
  if (!existsSync(idx) || statSync(idx).size < 200) {
    notes.push('index.html مونت غایب یا خالی است');
  } else {
    for (const ref of localRefs(idx)) {
      const miss = resolveRef(ref, mntDir, MOUNT_PUBLIC);
      if (miss) notes.push(`ارجاع شکسته در index.html: ${ref}`);
    }
  }
  const known = engineBody.includes(dir);
  if (!known) notes.push('اسلاگ در ورکر مونت‌شده نیست — نتیجه ثبت نمی‌شود');
  add(dir, notes.length === 0, notes.join(' · ') || 'کامل و هم‌بایت با سورس');
}

/* رجیستری جلسه: هر slug باید هم در سورس مونت باشد هم در ورکر */
for (const g of sessionGames) {
  const inMount = existsSync(path.join(MOUNT_PUBLIC, 'arcade', g.slug));
  if (!inMount) add('session:' + g.slug, false, 'در رجیستری جلسه هست ولی در مونت غایب');
  else if (!engineBody.includes(g.slug)) add('session:' + g.slug, false, 'اسلاگ جلسه در ورکر نیست');
}
const sessionGaps = sessionGames.filter((g) => !dirs.includes(g.slug));
if (sessionGaps.length) {
  for (const g of sessionGaps) add('session:' + g.slug, false, 'در SESSION_ARCADE_GAGES هست ولی دیر public/arcade ندارد');
}

/* باشگاه ذهن — ماژول SPA با پل نتیجهٔ خودش */
const rehaSrc = path.join(ROOT, 'public', 'assets', 'js', 'rehacom.js');
const rehaMnt = path.join(MOUNT_PUBLIC, 'assets', 'js', 'rehacom.js');
const rehaNotes = [];
if (!existsSync(rehaMnt)) rehaNotes.push('rehacom.js در مونت غایب است');
else if (statSync(rehaSrc).size !== statSync(rehaMnt).size) rehaNotes.push('rehacom.js مونت هم‌اندازهٔ سورس نیست');
if (!engineBody.includes('rehacom') && !engineBody.includes('club')) rehaNotes.push('پل نتیجهٔ باشگاه در ورکر مونت‌شده نیست');
add('باشگاه ذهن (rehacom)', rehaNotes.length === 0, rehaNotes.join(' · ') || 'در مونت حاضر و ورکر آگاه');

/* خروجی */
const total = rows.length;
const okCount = rows.filter((r) => r.ok).length;
console.log(`پروب بازی‌ها در رانتایم نصاب — ${okCount}/${total} سبز`);
for (const r of rows) {
  console.log(`${r.ok ? '✓' : '✗'} ${r.slug}${r.ok ? '' : ' — ' + r.note}`);
}
if (failed) console.log(`✋ ${failed} بازی مشکل دارد`);
else console.log('پروب کامل: هر بازی هم‌بایت با سورس، ارجاع‌ها واضح، ورکر مونت اسلاگ را می‌شناسد ✓');
mkdirSync(path.join(ROOT, 'logs'), { recursive: true });
writeFileSync(path.join(ROOT, 'logs', 'probe-installer-games.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), total, ok: okCount, failed, rows }, null, 2) + '\n');
process.exit(failed ? 1 : 0);
