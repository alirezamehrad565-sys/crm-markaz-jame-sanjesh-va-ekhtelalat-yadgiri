#!/usr/bin/env node
/*
  gen-sd-arcade-pages.mjs — مولد ۴۰ صفحهٔ ریدایرکت /arcade/sd-<id>-fa/ (موج ۱.۲۷.۱۳۷)
  سشن درمانگر URL فعالیت arcade را به شکل «/arcade/<slug>/?bridge=...» می‌سازد (SESSION_ARCADE_URL_PREFIX
  ثابت سرور است و دست نمی‌خورد)؛ برای تمرین‌های سیناپس‌دوجو همین مسیرها به یک صفحهٔ استاتیک
  هم‌مبدأ می‌رسند که با حفظ bridge/ai به دیپ‌لینک SPA (/play/sd/?ex=<id>&locale=fa&…&slug=sd-<id>-fa) پرش می‌کند.
  خروجی ثابت و کامیت‌شده؛ هر بار تغییر فهرست تمرین‌ها دوباره بسازید: node scripts/gen-sd-arcade-pages.mjs
*/
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/* شناسه‌ها از همان منبع یگانهٔ باشگاه (sd-exercises.js) خوانده می‌شود */
const src = readFileSync(join(ROOT, 'public/assets/js/sd-exercises.js'), 'utf8');
const EX = [...src.matchAll(/\{ id: '([a-zA-Z0-9]+)', name: '/g)].map((m) => m[1]);
if (new Set(EX).size !== EX.length || EX.length !== 40) {
  throw new Error('فهرست تمرین‌ها انتظار ۴۰ شناسهٔ یکتا دارد — پیدا شد: ' + EX.length);
}

const OUT = join(ROOT, 'public/arcade');
let written = 0;
for (const id of EX) {
  const dir = join(OUT, `sd-${id}-fa`);
  mkdirSync(dir, { recursive: true });
  const html = `<!doctype html>
<!-- موج ۱.۲۷.۱۳۷ — صفحهٔ ریدایرکت یکنواخت مسیر arcade برای تمرین «${id}» سیناپس‌دوجو؛ مولد: scripts/gen-sd-arcade-pages.mjs -->
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>تمرین سیناپس‌دوجو — ${id}</title>
    <script src="/play/sd/assets/sd-redirect.js" data-ex="${id}"></script>
  </head>
  <body>در حال باز شدن تمرین سیناپس‌دوجو…</body>
</html>
`;
  writeFileSync(join(dir, 'index.html'), html);
  written += 1;
}
console.log('OK — ' + written + ' redirect pages written under public/arcade/sd-*-fa/');
