/*
  sd-fa-boot.js — بوت فارسی برای نسخهٔ وندورشدهٔ Synapse-Dojo
  پیش از ماژول اصلی اجرا می‌شود و زبان رابط را روی «fa» قفل می‌کند.
  سازوکار اپ: پروفایل JSON خام در کلید localStorage «synapse-dojo/v1» ذخیره
  می‌شود و settings.lang آن پس از بوت اعتبارسنجی و بارگذاری می‌شود؛ پارامتر
  ?lang= فقط در اولین بازدید (پروفایل خالی) پذیرفته می‌شود. ما پیش از بوت
  همین کلید را تنظیم می‌کنیم تا fa در همهٔ حالت‌ها برنده شود. بدون منطق بازی.

  حالت embed پخش‌کنندهٔ درون‌اپ مرکز (?embed=1 و ?theme=dark):
  کشف گریپ روی باندل‌های وندور (main-BnTAkUv1.js، ui-DI1-f8y7.js، game-DMz3DUYr.js):
  هیچ کلید theme در settings وندور وجود ندارد — تنها settings.lang و
  settings.bigText خوانده می‌شوند و رشتهٔ «dark» در هیچ باندلی نیست؛ تم تیرهٔ
  وندور صرفاً با @media (prefers-color-scheme: dark) و بازتعریف توکن‌ها روی :root
  در nav-BMBFF7NN.css اعمال می‌شود. پس forcing تیره مثل قفل زبان روی پروفایل
  ممکن نیست (نوشتن settings.theme بی‌اثر می‌ماند و کلید مرده می‌سازد)؛ به‌جای آن
  نشانهٔ data-sd-theme="dark" پیش از رنگ‌شدن وندور روی <html> ست می‌شود و
  بلوک افزودهٔ ما در sd-fa-font.css همان توکن‌های تیرهٔ خود وندور را با همان
  مقادیر بازنویسی می‌کند (خاص‌تر از :root وندور، همیشه برنده).
  با embed=1 نشانهٔ data-sd-embed="1" هم بلافاصله ست می‌شد تا CSS پنهان‌سازی
  پوستهٔ ناوبری وندور (در همان sd-fa-font.css) پیش از اولین رنگ‌شدن فعال باشد.

  موج always-embed (موج «بازی مستقیم»): این اپ فقط از مبدأ خودِ سایت سرو می‌شود
  (index/game/guide + صفحه‌های تولیدی games worker) و هیچ استقرار دیگری ندارد؛
  پس نشانه‌های data-sd-theme="dark" و data-sd-embed="1" از این موج بی‌قیدوشرط
  روی <html> ست می‌شوند — پنهان‌سازی پوستهٔ وندور و تم تیره روی همهٔ صفحه‌های
  همین اپ فعال است، حتی وقتی کارت «باشگاه» در بانک بازی‌ها بدون پارامتر باز
  می‌شود یا صفحهٔ بازی مستقل games worker آن‌ها را با query دیگری می‌خواند.
  پارامترهای ?embed=1 و ?theme=dark همچنان معتبرند (رفتار قبلی وقتی حاضرند
  عیناً همین است؛ دیگر شرط فعال‌سازی نیستند، فقط سازگاری با لینک‌های قدیمی).
  استثنای خوانایی (تنها صفحهٔ غیربازی): guide.html — راهنمای والدین — با
  نشانهٔ data-sd-page="guide" متمایز می‌شود تا sd-fa-font.css فقط همان‌جا
  padding/max-width متن بلند را بازگرداند؛ تم تیره و پنهان‌سازی پوستهٔ وندور
  (topbar/سوشال/…) روی راهنما هم برقرار می‌ماند (دستور «حس بازی مستقیم سایت
  خودمان» به راهنما هم می‌رسد؛ قفل fa بازی‌ها با راهنما کاری ندارد و boot هر
  بار بازکردن بازی دوباره fa را می‌نویسد).
*/
(function () {
  'use strict';
  var KEY = 'synapse-dojo/v1';
  try {
    var raw = localStorage.getItem(KEY);
    var data = null;
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = null;
      }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
    var target = data;
    if (data.app === 'synapse-dojo' && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
      target = data.data;
    }
    if (!target.settings || typeof target.settings !== 'object' || Array.isArray(target.settings)) {
      target.settings = {};
    }
    target.settings.lang = 'fa';
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    /* حافظه در دسترس نیست؛ اپ به تشخیص زبان مرورگر یا ?lang= برمی‌گردد */
  }
  try {
    var root = document.documentElement;
    /* always-embed: بی‌قیدوشرط (توضیح بالای فایل). پارامترها دیگر شرط نیستند —
       هنگام حضورشان رفتار عیناً همان است؛ خواندن‌شان حذف شد تا کلید مرده نسازد. */
    root.setAttribute('data-sd-theme', 'dark');
    root.setAttribute('data-sd-embed', '1');
    /* نشانهٔ صفحهٔ راهنمای والدین — تنها استثنای خوانایی در CSS (بازگردانی padding/#app) */
    if (/\/(guide|guide\.html)$/.test(window.location.pathname)) {
      root.setAttribute('data-sd-page', 'guide');
    }
  } catch (e) {
    /* نشانه‌گذاری ناموفق؛ صفحه با تم پیش‌فرض وندور (پیروی از سیستم) می‌ماند */
  }
})();
