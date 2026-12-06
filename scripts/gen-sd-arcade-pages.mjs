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

/* شناسه‌ها و نام فارسی از همان منبع یگانهٔ باشگاه (sd-exercises.js) خوانده می‌شود
   (موج «فارسی‌سازی همه‌جا»: عنوان تب صفحهٔ ریدایرکت هم نام فارسی تمرین را می‌گیرد) */
const src = readFileSync(join(ROOT, 'public/assets/js/sd-exercises.js'), 'utf8');
const EX = [...src.matchAll(/\{ id: '([a-zA-Z0-9]+)', name: '([^']+)',/g)].map((m) => ({ id: m[1], name: m[2] }));
if (new Set(EX.map((e) => e.id)).size !== EX.length || EX.length !== 40) {
  throw new Error('فهرست تمرین‌ها انتظار ۴۰ شناسهٔ یکتا دارد — پیدا شد: ' + EX.length);
}

const OUT = join(ROOT, 'public/arcade');
let written = 0;
for (const { id, name } of EX) {
  const dir = join(OUT, `sd-${id}-fa`);
  mkdirSync(dir, { recursive: true });
  /* موج تکمیل embed — پس‌زمینهٔ تیرهٔ ضد فلش: پنجرهٔ ~۲۵-۹۰ms پیش از پرش دیگر سفید نمی‌زند
     (هم‌رنگ کروم تیرهٔ پخش‌کنندهٔ درون‌اپ: --bg وندور #11121a). CSP قاعدهٔ /arcade/* در
     public/_headers اجازهٔ style-src 'self' 'unsafe-inline' را می‌دهد؛ صفحات فعالیت آرکید
     شیوه‌نامهٔ بیرونی دارند اما این صفحهٔ ریدایرکت تک‌فایلی است و در پنجرهٔ چندده‌میلی‌ثانیه‌ای
     هیچ درخواست اضافی نمی‌خواهد — پس style داخل همان فایل. متن مرکزچین؛ بدون اسپینر و ایموجی. */
  const html = `<!doctype html>
<!-- موج ۱.۲۷.۱۳۷ — صفحهٔ ریدایرکت یکنواخت مسیر arcade برای تمرین «${id}» سیناپس‌دوجو؛ مولد: scripts/gen-sd-arcade-pages.mjs -->
<!-- موج تکمیل embed — پس‌زمینهٔ تیرهٔ ضد فلش + متن مرکزچین (مولد: scripts/gen-sd-arcade-pages.mjs) -->
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>تمرین باشگاه ذهن — ${name}</title>
    <style>
      html, body { margin: 0; min-height: 100vh; background: #11121a; color: #e7e5e4; font-family: Vazirmatn, system-ui, sans-serif; }
      body { display: flex; align-items: center; justify-content: center; text-align: center; padding: 0 16px; box-sizing: border-box; }
    </style>
    <script src="/play/sd/assets/sd-redirect.js" data-ex="${id}"></script>
  </head>
  <body>در حال باز شدن تمرین باشگاه ذهن…</body>
</html>
`;
  writeFileSync(join(dir, 'index.html'), html);
  written += 1;
}
console.log('OK — ' + written + ' redirect pages written under public/arcade/sd-*-fa/');
