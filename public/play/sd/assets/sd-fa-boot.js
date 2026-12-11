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
    /* موج ۱.۲۷.۱۴۴ — بستن صفحهٔ «اسم تو چیه؟» (دستور کارفرما: بخش‌های مردهٔ اپ وندور حذف و
       سبک شوند). سازوکار وندور: main-BnTAkUv1.js مسیر t() را «i.data.name ? h() : f()» می‌خواند —
       یعنی تنها شرط ظاهرشدن نمای آنبورد (page.onboard با فرم نام و «وارد کردن پیشرفت»)
       خالی‌بودن name است. با نام‌گذاری بی‌طرفِ فقط-در-نمایشِ تازه‌ها (هیچ نام موجودی
       بازنویسی نمی‌شود؛ پروفایل‌های قدیمی و نام کودک دست‌نخورده می‌مانند) کودک هرگز به
       فرود نام‌گیری نمی‌رسد و مستقیم به خانهٔ باشگاه می‌رسد؛ greeting «سلام {name}!»
       سالم می‌ماند. داده‌ای دیگری نوشته نمی‌شود — «بدون منطق بازی» همچنان برقرار است. */
    if (!target.name || typeof target.name !== 'string' || !target.name.trim()) {
      target.name = 'دوست من';
    }
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    /* حافظه در دسترس نیست؛ دو گارد زیر همان حالت را هم می‌بندند */
  }
  /* موج ۱.۲۷.۱۴۴ — بستن مسیر «کد پیشرفت قبلی»: پارامتر ?transfer= تنها دریچهٔ ورود
     جریان انتقال پروفایل (openTransfer در main-BnTAkUv1.js) است؛ همان الگوی حذف ?lang=
     بالا — پیش از بوت وندور از نشانی برداشته می‌شود تا جریان مرده هرگز برنگیرد.
     ردیف‌های «ذخیرهٔ آنلاین/وارد کردن با کد/خروجی و ورودی JSON» صفحهٔ تنظیمات هم
     در لایهٔ نمایش (sd-fa-ui.js بخش ۴) پنهان می‌شوند. */
  try {
    var tu = new URL(window.location.href);
    if (tu.searchParams.has('transfer')) {
      tu.searchParams.delete('transfer');
      window.history.replaceState(window.history.state, '', tu.toString());
    }
  } catch (e) {
    /* نشانی دست‌نیافتنی؛ پنهان‌سازی نمایشی مسیر را می‌بندد */
  }
  /* موج ۱.۲۷.۱۵۸ — بافت سنِ پل برای «پین سطح شروع» و لایهٔ کودک (CL-1/CL-2 سند نقد پلهٔ کودک):
     نشست درمانگر و پاکت خانواده در session-mode.js پارامتر age=<سال کودک> را به نشانی
     فعالیت‌های بازی می‌افزایند و sd-redirect.js همان را به این SPA عبور می‌دهد. اینجا
     (پیش از بوت وندور) مقدار فقط-صحیح خوانده و در کلید فضای‌نام خودمان با مُهر زمانی
     نوشته می‌شود — هرگز در پروفایل وندور (data وندور دست‌نخورده می‌ماند؛ sd-fa-ui.js
     بخش ۵ همین کلید را برای پین سطح شروع می‌خواند). نبودِ age یا مقدار نامعتبر،
     نشانهٔ کهنه را پاک می‌کند تا پین به بازدید بی‌سنِ بعدی نچسبد. */
  try {
    var AGE_KEY = 'sd-fa-child-age';
    var ageRaw = new URL(window.location.href).searchParams.get('age');
    var ageNum = ageRaw === null ? NaN : Number(ageRaw);
    if (Number.isInteger(ageNum) && ageNum >= 1 && ageNum <= 120) {
      localStorage.setItem(AGE_KEY, JSON.stringify({ age: ageNum, at: Date.now() }));
    } else {
      localStorage.removeItem(AGE_KEY);
    }
  } catch (e) {
    /* حافظه در دسترس نیست؛ این بازدید بی‌سن می‌ماند و پین اعمال نمی‌شود */
  }
  /* موج LANG-PURGE (حذف ۲۳ chunk زبان غیرفارسی) — دو گارد کمربند-بند روی لایهٔ خود ما:
     سازوکار زبان وندور (گریپ nav-U_AgdbEb.js و main-BnTAkUv1.js): بوت main
     «i.fresh && F(?lang) ? ?lang : Me()» را بارگذاری می‌کند که Me() = «پروفایل
     تازه؟ تشخیص از navigator.languages : settings.lang». یعنی تنها دو مسیر
     درخواست chunk زبانِ حذف‌شده، حالت «پروفایل تازه» است — یعنی دقیقاً وقتی
     localStorage نوشتنی نیست (گارد پروفایل بالا بی‌اثر شده). این دو مسیر را
     همین‌جا می‌بندیم:
     ۱) پارامتر ?lang= پیش از بوت وندور از نشانی حذف می‌شود تا هرگز به بارگذار
        وندور نرسد (خود وندور هم در بوت همین پارامتر را از نشانی پاک می‌کند؛
        حالت پایانی نشانی یکسان است و هیچ رفتار دیگری عوض نمی‌شود)؛
     ۲) navigator.languages/language روی فارسی بازنویسی می‌شود تا تشخیص زبانِ
        وندور در حالت پروفایل تازه هم به «fa» برسد و فقط fa-D51iDAK0.js
        درخواست شود (تعریف ویژگی روی نمونهٔ navigator، بدون دست‌کاری باندل).
     رفتار بارگذار وندور در نبود chunk (شواهد باندل، Ne و Fe): import ناموفق
     گیر می‌افتد و به رشته‌های انگلیسی درون‌خطی (ماژول A) برمی‌گردد و یک بار
     reload محافظت‌شده می‌زند؛ با گاردهای بالا این مسیر در عمل برانگیخته
     نمی‌شود. سوییچر زبان درون‌برنامه‌ای وندور هم در embed با قاعدهٔ
     .lang-picker در sd-fa-font.css پنهان است و روی بازدید بعدی بوت دوباره fa
     را می‌نویسد. */
  try {
    var u = new URL(window.location.href);
    if (u.searchParams.has('lang')) {
      u.searchParams.delete('lang');
      window.history.replaceState(window.history.state, '', u.toString());
    }
  } catch (e) {
    /* نشانی دست‌نیافتنی؛ گارد بعدی و قفل پروفایل پوشش می‌دهند */
  }
  try {
    Object.defineProperty(window.navigator, 'languages', {
      configurable: true,
      get: function () { return ['fa', 'fa-IR']; },
    });
  } catch (e) {
    /* در برخی موتورها ممکن نیست؛ قفل پروفایل مسیر عادی را می‌بندد */
  }
  try {
    Object.defineProperty(window.navigator, 'language', {
      configurable: true,
      get: function () { return 'fa-IR'; },
    });
  } catch (e) {
    /* همان توضیح بالا */
  }
  /* موج ۱.۲۷.۱۷۶ — حکم کامل بازی‌ها (دستور کارفرما پس از بازی همهٔ بازی‌ها):
     «تغییر قانون/شکار واژه/تکلیف دوگانهٔ دوطرفه زمانش خیلی کمه» و «حساب سریع نردبانش
     مراحل اسون نداره؛ تعداد سوال خصوصاً سوال آسان بیشتر بشه».

     اهرم ۱ — حالت آرام وندور برای همه: settings.relaxed خودِ وندور («حالت آرام —
     زمان پاسخ بیشتر») همان اهرم طراحی‌شدهٔ وندور است که در هسته‌اش ضریب زمان ۱٫۴ را
     روی همهٔ پنجره‌های پاسخ می‌گذارد و نتیجه‌ها را هم در خود وندور با pace=relaxed
     کلاس‌بندی می‌کند؛ هر بار بوت روی true نوشته می‌شود تا سیاست دائمی مرکز برای
     مخاطب کودک بماند (کلید همیشه قابلِ دیدن در تنظیمات خود وندور است — صادقانه و
     برگرداندنی). بدون دست‌زدن به هیچ ثابت زمانی باندل وندور.
     اهرم ۲ — سربسطح آسانِ حساب سریع: نردبان وندور از سطح ۲ آغاز می‌شود و سؤال آسان
     را می‌پَرد؛ با کشیدن سطح ذخیره‌شده به ۱ (فقط پایین‌کشیدن، پیش از بوت)، هر نشست
     حساب سریع از سؤال‌های آسان‌ترین می‌آغازد و نردبان درون‌نشست همان‌طور که کودک
     موفق می‌شود بالا می‌رود — «سؤال آسان بیشتر» بدون دست‌زدن به مولد سؤال وندور. */
  try {
    var VKEY = 'synapse-dojo/v1';
    var vraw = localStorage.getItem(VKEY);
    var vdata = null;
    if (vraw) {
      try { vdata = JSON.parse(vraw); } catch (e2) { vdata = null; }
    }
    if (!vdata || typeof vdata !== 'object' || Array.isArray(vdata)) vdata = {};
    var vtarget = vdata;
    if (vdata.app === 'synapse-dojo' && vdata.data && typeof vdata.data === 'object' && !Array.isArray(vdata.data)) {
      vtarget = vdata.data;
    }
    if (!vtarget.settings || typeof vtarget.settings !== 'object' || Array.isArray(vtarget.settings)) {
      vtarget.settings = {};
    }
    if (vtarget.settings.relaxed !== true) {
      vtarget.settings.relaxed = true;
      localStorage.setItem(VKEY, JSON.stringify(vdata));
    }
    if (!vtarget.levels || typeof vtarget.levels !== 'object' || Array.isArray(vtarget.levels)) {
      vtarget.levels = {};
    }
    var mathLevel = Number(vtarget.levels.math);
    if (!Number.isInteger(mathLevel) || mathLevel < 1 || mathLevel > 1) {
      vtarget.levels.math = 1;
      localStorage.setItem(VKEY, JSON.stringify(vdata));
    }
  } catch (e) {
    /* حافظه در دسترس نیست؛ رفتار پیش‌فرض وندور می‌ماند */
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
