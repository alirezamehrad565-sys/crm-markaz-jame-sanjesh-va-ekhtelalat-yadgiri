/*
  sd-fa-ui.js — موج un-slop (نمایش برداری) برای نسخه وندورشده Synapse-Dojo
  مرز تغییر: فقط لایه نمایش. هیچ باندل/منطق وندور دست نمی‌خورد؛
  ایموجی‌های «رابط» (کارت تمرین‌ها، نشان‌ها، راهنما، HUD) با SVG هم‌مبدأ
  جایگزین می‌شوند و نمادهای «محتوایی» بازی‌ها (استخر جفت‌ها/حافظه و…)
  عمداً دست‌نخورده می‌مانند. نشانه‌های تایپوگرافی (← → ↻ ● ★ ✓ ✗) نیز
  ایموجی نیستند و عوض نمی‌شوند.
  بخش دوم: پارامتر ?ex=<id> → ناوبری نمایشی تا صفحه معرفی همان تمرین
  (کلیک مصنوعی روی کارت باشگاه؛ بدون نوشتن در پروفایل کاربر).
  بخش سوم (موج «بازی مستقیم»): پرده قفل مستقیم — با وجود نیت تمرین، در ارزیابی
  هم‌زمان IIFE یک لایه مات تمام‌صفحه پیش از رنگ‌شدن ماژول وندور ساخته می‌شود تا
  کودک آنبورد/خانه/باشگاه وندور را در پیاده‌روی دیپ‌لینک نبیند؛ و خط آرام کارت
  نتیجه — پایان بازی بدون عدد/رکورد/سرعت (آن اعداد مال درمانگرند).
  بخش چهارم (موج ۱.۲۷.۱۴۴ — بخش‌های مرده و مرکزچینی کارت اتمام): کارت «پیشرفت شما»
  تنظیمات (کدهای انتقال/خروجی/ورودی JSON) پنهان می‌شود، کارت اتمام وندور
  (card.result در صفحه خودش) وسط صفحه رندر می‌شود نه لبه بالا.
  موج ۱۹ §۸ — جاروی برند: «باشگاه سیناپس‌دوجو»/«سیناپس‌دوجو»/«Synapse Dojo»
  در متن‌های نمایان، aria-label و عنوان سند → «باشگاه ذهن» (بخش ۱.۵؛ صفر تغییر باندل).
*/
(function () {
  'use strict';
  /* محیط بدون DOM (تست Node — الگوی شیم module.exports مثل sd-fa-results.js):
     در نبودِ window/document/localStorage فقط تعریف‌ها و صادره خالص اجرا می‌شود
     و همه کارهای نمایشی/حافظه‌ای از همین نقطه بی‌اثر می‌مانند. */
  var IS_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof localStorage !== 'undefined';
  if (IS_BROWSER) {
    if (window.__sdFaUI) return;
    window.__sdFaUI = true;
  }

  /* ---------- ۰) پرده قفل مستقیم — موج «بازی مستقیم»، تغییر ۲ دستور ----------
     وقتی نیت تمرین وجود دارد (?ex=<id> معتبر یا sd-ex-intent در sessionStorage)،
     همین‌جا — در ارزیابی هم‌زمان IIFE، که پیش از ارزیابی ماژول اصلی وندور است —
     یک لایه مات تمام‌صفحه ساخته می‌شود تا کودک هرگز آنبورد/خانه/باشگاه وندور
     را در پیاده‌روی دیپ‌لینک نبیند. حذف پرده:
       (الف) رسیدن به صفحه تمرین — همان کشف deepLink (متن h1/h2 برابر نام تمرین) —
             با محو ~۱۸۰ms؛ کلیک کارت تمرین هم در همان فریم صفحه تمرین را رندر
             می‌کند (replaceChildren هم‌زمان در سازنده صفحه ui-DI1-f8y7.js) پس
             محوِ هم‌زمان با همان رندر بلامانع است؛
       (ب) اتمام امن ۹ ثانیه‌ای — پرده هرگز کودک را نمی‌گیرد؛ پیاده‌رو ادامه می‌یابد؛
       (ج) با unload صفحه هیچ چیز ماندگار نیست (نیت sessionStorage دست‌نخورده؛
             بازگشت از bfcache هم پرده احتمالی منجمد را فوری برمی‌دارد).
     overflow نشسته در صفحه قفل می‌شود تا زیر پرده اسکرول نبیند و برمی‌گردد.
     همه‌چیز در try/catch — این لایه هرگز جریان اپ را نمی‌شکند.
     یادداشت مولد: gen-sd-exercises.mjs بلوک «var ICONS = {» را از همین فایل
     می‌خواند — این بخش عمداً پیش از آن است و هیچ «var ICONS» دیگری نمی‌سازد. */
  var EX_NAMES = {
    glance: 'یک نگاه', reflex: 'واکنش انتخابی', path: 'مسیر اعداد', reaction: 'واکنش ساده',
    pilot: 'خلبان', radar: 'رادار', flanker: 'آزمون فلنکر', gonogo: 'برو / نرو',
    msit: 'رقم فریبکار', binding: 'رنگ و شکل', clash: 'تداخل رنگ‌ها', switch: 'تغییر قانون',
    sorting: 'دسته‌بندی کارت‌ها', echo: 'پژواک (شنیداری)', grid: 'شبکه نور', digits: 'رقم‌های آخر',
    span: 'فراخنای ارقام', vault: 'گنجینه واژه‌ها', pairs: 'جفت‌ها', stories: 'حافظه داستان',
    memoria: 'کارت‌های حافظه', rotate: 'چرخش‌ها', matrix: 'ماتریس فضایی', nonogram: 'نونوگرام',
    tangram: 'تانگرام', towers: 'برج‌ها', odd: 'مورد متفاوت', resources: 'بساط بازار',
    game2048: '2048', crackTheCode: 'رمزگشایی', math: 'حساب سریع', reading: 'تندخوانی',
    dots: 'تخمین نقطه‌ها', anagrams: 'حروف درهم', fluency: 'شکار واژه',
    tapSeq: 'ضربه دوطرفه', swipePattern: 'کشیدن دوطرفه', rhythm: 'ریتم دوطرفه',
    crossMove: 'حرکات ضربدری', dualTask: 'تکلیف دوگانه دوطرفه'
  };

  var SPLASH_STYLE_ID = 'sd-lock-style';
  var SPLASH_EL_ID = 'sd-lock-splash';
  var SPLASH_MAX_MS = 9000;   /* اتمام امن — پرده هرگز کودک را نمی‌گیرد */
  var SPLASH_FADE_MS = 180;   /* محو کوتاه، هم‌زمان با رندر صفحه تمرین */
  var splash = { el: null, guard: null, fade: null, htmlOverflow: null, bodyOverflow: null, closed: false };

  function hasExerciseIntent() {
    try {
      var sp = new URLSearchParams(location.search);
      var want = sp.get('ex');
      if (!want || !EX_NAMES[want]) want = sessionStorage.getItem('sd-ex-intent');
      return !!(want && EX_NAMES[want]);
    } catch (e) { return false; }
  }

  function splashStyle() {
    try {
      if (document.getElementById(SPLASH_STYLE_ID)) return;
      var st = document.createElement('style');
      st.id = SPLASH_STYLE_ID;
      /* رنگ‌ها = توکن‌های تیره خود وندور (#11121a/#2e3144/#8b8bff/#9599b3) — هم‌پالتی با sd-fa-font.css */
      st.textContent =
        '#' + SPLASH_EL_ID + '{position:fixed;inset:0;z-index:9999;background:#11121a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:\'Vazirmatn\',Nunito,system-ui,-apple-system,\'Segoe UI\',sans-serif;color:#eceef8;transition:opacity ' + SPLASH_FADE_MS + 'ms ease}' +
        '#' + SPLASH_EL_ID + ' .sd-lock-spinner{width:28px;height:28px;border-radius:50%;border:3px solid #2e3144;border-top-color:#8b8bff;animation:sd-lock-spin .9s linear infinite}' +
        '#' + SPLASH_EL_ID + ' .sd-lock-text{font-size:.9rem;color:#9599b3}' +
        '@keyframes sd-lock-spin{to{transform:rotate(360deg)}}';
      (document.head || document.documentElement).appendChild(st);
    } catch (e) { /* نمایشی است */ }
  }

  var splashHostTries = 0;
  function openSplash() {
    if (splash.el || splash.closed) return;
    try {
      splashStyle();
      var host = document.body || document.documentElement;
      if (!host) {
        /* اسکریپت defer است و بدنه عملاً هست؛ با این وجود چند میلی‌ثانیه محافظت
           می‌کنیم تا هیچ فلشی از محتوای اپ ممکن نشود (حداکثر ~۱۰ms). */
        if (++splashHostTries <= 5) setTimeout(openSplash, 2);
        return;
      }
      var el = document.createElement('div');
      el.id = SPLASH_EL_ID;
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<div class="sd-lock-spinner" aria-hidden="true"></div><div class="sd-lock-text">در حال باز کردن تمرین…</div>';
      splash.htmlOverflow = document.documentElement.style.overflow;
      splash.bodyOverflow = document.body ? document.body.style.overflow : null;
      document.documentElement.style.overflow = 'hidden';
      if (document.body) document.body.style.overflow = 'hidden';
      host.appendChild(el);
      splash.el = el;
      splash.guard = setTimeout(closeSplash, SPLASH_MAX_MS);
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  function closeSplash() {
    if (!splash.el || splash.closed) return;
    splash.closed = true;
    var el = splash.el;
    splash.el = null;
    try {
      if (splash.guard) { clearTimeout(splash.guard); splash.guard = null; }
      document.documentElement.style.overflow = splash.htmlOverflow || '';
      if (document.body) document.body.style.overflow = splash.bodyOverflow || '';
      try { el.style.opacity = '0'; } catch (e2) { /* transition از استایل تزریقی */ }
      splash.fade = setTimeout(function () {
        try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e3) { /* نمایشی است */ }
      }, SPLASH_FADE_MS + 40);
    } catch (e) {
      try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e2) { /* نمایشی است */ }
    }
  }

  /* بازگشت از bfcache (دکمه بازگشت مرورگر): پرده منجمد هیچ‌وقت نباید بماند */
  try {
    window.addEventListener('pageshow', function (ev) {
      try { if (ev && ev.persisted) closeSplash(); } catch (e) { /* نمایشی است */ }
    }, true);
  } catch (e) { /* نمایشی است */ }

  if (hasExerciseIntent()) openSplash();

  /* ---------- ۱) اطلس آیکون‌ها — کلید: ایموجی بدون U+FE0F ---------- */
  var A = '#E4AA46'; // accent هم‌سو با پالت اپ
  var B = '#63B37F';
  var R = '#D96C6C';
  var P = '#9B7EDE';
  var T = '#438C89';
  var ICONS = {
    /* ۴۰ تمرین */
    '\u{1F441}': '<path d="M2.8 12C5.8 6.9 9.2 4.4 12 4.4S18.2 6.9 21.2 12c-3 5.1-6.4 7.6-9.2 7.6S5.8 17.1 2.8 12Z"/><circle cx="12" cy="12" r="3.1" fill="' + A + '" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    /* موج ۱.۲۷.۱۷۱ — 🎉 U+1F389: بازخورد «دسته کامل شد» دسته‌بندی کارت‌ها و
       چهار نقطه UI مشترک وندور؛ تنها ایموجی متنِ رابطِ بی‌پوشش دسته حل مسئله.
       طراح آیکون: بوق‌جشن — کرِ کج (سایه B)، بدنه بوق، رگبار نقطه‌ها (R) و برق
       برنده A — سبک خطی تک‌محرک همان بقیه اطلس. */
    '\u{1F389}': '<path d="M4.6 20.6 7.4 13.2l3.4 3.4Z" fill="' + B + '" fill-opacity=".45" stroke="none"/><path d="M4.6 20.6 9.8 10.4a1.7 1.7 0 0 1 3 1.5L8.6 21"/><path d="M14.6 5.6l1.5-1.7M18.2 8.4l1.9-.9M14.9 9.9l2.1.8" stroke="' + R + '"/><circle cx="13.9" cy="6.9" r="1.1" fill="' + A + '" stroke="none"/>',
    /* موج ۱.۲۷.۱۷۲ — دسته «عدد، حساب و استدلال»: سه مدخلِ تنها ایموجی‌های بی‌پوششِ
       متنِ رابط این دسته. ⬜ U+2B1C مربع خالیِ سطر نتیجه روزانه رمزگشایی است —
       هم‌هندسه مربع‌های سبز/قرمز (U+1F7E9/U+1F7E5) ولی توخالی تا «هنوز نیامده»
       خوانده شود؛ 👈/👉 U+1F448/U+1F449 دکمه‌های پاسخ «تخمین نقطه‌ها» و دو مثال
       مشترک وندور (tapSeq/crossMove) — دستِ اشاره با پس‌زمینه A کم‌رنگ و خط کامل؛
       نسخه راست آینه گِیرْ translate+scale(-1) است. هشدار ممیزی موج‌های پیش:
       سنگ U+1FAA8 (۲۰۴۸) و دایره‌های ● دموی dots محتوای وندورند و هرگز به اطلس
       نمی‌روند — افزودن‌شان هویت موانع/محرک را می‌شکند. */
    '\u{2B1C}': '<rect x="4" y="4" width="16" height="16" rx="2.6"/>',
    '\u{1F448}': '<path d="M20.6 11.4H9.6l1.5-4.3c.4-1.2-.7-2.4-1.9-1.9-.5.2-.9.6-1.1 1.1L4.8 12.7v5.3c0 1.4 1.1 2.5 2.5 2.5h8.4c1 0 1.9-.6 2.3-1.5l2.4-5.3c.5-1.1-.3-2.3-1.4-2.3Z" fill="' + A + '" fill-opacity=".3" stroke="none"/><path d="M20.6 11.4H9.6l1.5-4.3c.4-1.2-.7-2.4-1.9-1.9-.5.2-.9.6-1.1 1.1L4.8 12.7v5.3c0 1.4 1.1 2.5 2.5 2.5h8.4c1 0 1.9-.6 2.3-1.5l2.4-5.3c.5-1.1-.3-2.3-1.4-2.3Z"/>',
    '\u{1F449}': '<g transform="translate(24 0) scale(-1 1)"><path d="M20.6 11.4H9.6l1.5-4.3c.4-1.2-.7-2.4-1.9-1.9-.5.2-.9.6-1.1 1.1L4.8 12.7v5.3c0 1.4 1.1 2.5 2.5 2.5h8.4c1 0 1.9-.6 2.3-1.5l2.4-5.3c.5-1.1-.3-2.3-1.4-2.3Z" fill="' + A + '" fill-opacity=".3" stroke="none"/><path d="M20.6 11.4H9.6l1.5-4.3c.4-1.2-.7-2.4-1.9-1.9-.5.2-.9.6-1.1 1.1L4.8 12.7v5.3c0 1.4 1.1 2.5 2.5 2.5h8.4c1 0 1.9-.6 2.3-1.5l2.4-5.3c.5-1.1-.3-2.3-1.4-2.3Z"/></g>',
    '\u26A1': '<path d="M13.6 2.6 5.6 13.6h4.9l-1.4 7.8 8.6-11h-4.9l.8-7.8Z" fill="' + A + '" stroke="currentColor" stroke-width="1.4"/>',
    '\u{1F522}': '<path d="M4 19.5c0-3.6 3.6-3.6 8-3.6s8-.1 8-3.9-3.5-3.8-8-3.8H4"/><circle cx="4" cy="19.5" r="1.7" fill="' + A + '" stroke="none"/><circle cx="20" cy="12" r="1.7" fill="' + A + '" stroke="none"/><circle cx="4" cy="8.2" r="1.7" fill="' + A + '" stroke="none"/>',
    '\u23F1': '<circle cx="12" cy="13.6" r="6.9"/><path d="M12 13.6l2.8-2.6" stroke="' + A + '"/><path d="M12 4.6V3M9.6 3h4.8M18.5 7.6l1.5-1.5"/>',
    '\u{1F3CE}': '<path d="M3 15h4.2l2.2-3.2h5.8l3 3.2H21v3.2H3z" fill="' + A + '" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="18.8" r="1.9"/><circle cx="16.4" cy="18.8" r="1.9"/><path d="M13.4 11.8V9h2.6"/>',
    '\u{1F4E1}': '<path d="M4.6 19.4 12 12"/><circle cx="12" cy="12" r="1.7" fill="' + A + '" stroke="none"/><path d="M14.6 9.4a5.4 5.4 0 0 1 1.9 4M16.7 7.3a9 9 0 0 1 3.1 6.1"/>',
    '\u{1F3AF}': '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.4" fill="' + A + '" stroke="none"/>',
    '\u{1F6A6}': '<rect x="7.6" y="3" width="8.8" height="18" rx="4.4"/><circle cx="12" cy="7.6" r="1.9" fill="' + R + '" stroke="none"/><circle cx="12" cy="12" r="1.9" fill="' + A + '" stroke="none"/><circle cx="12" cy="16.4" r="1.9" fill="' + B + '" stroke="none"/>',
    '\u{1F520}': '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3"/><path d="M8.4 8.2v7.6M8.4 8.2h3.4M8.4 12h4.6" stroke="' + A + '"/><path d="M15.6 8.2v7.6M15.6 15.8h2" opacity=".75"/>',
    '\u{1F4A0}': '<path d="M12 2.8 17.4 8 12 13.2 6.6 8Z" fill="' + P + '" stroke="currentColor" stroke-width="1.4"/><circle cx="15.8" cy="16" r="4.2" fill="' + B + '" stroke="currentColor" stroke-width="1.4"/>',
    '\u{1F3A8}': '<path d="M12 3.4c3.3 4.5 5.6 7.8 5.6 10.5a5.6 5.6 0 0 1-11.2 0C6.4 11.2 8.7 7.9 12 3.4Z"/><path d="M9.6 14.6a2.6 2.6 0 0 0 2.4 2.6" stroke="' + A + '"/>',
    '\u{1F500}': '<path d="M3.5 7.5h3.6l9.8 9h3.6"/><path d="M3.5 16.5h3.6l2.9-2.6M12.9 10.1l4-2.6h3.6"/><path d="M18.3 5.3 21.5 7.5l-3.2 2.2M18.3 14.3l3.2 2.2-3.2 2.2" stroke="' + A + '"/>',
    '\u{1F0CF}': '<rect x="3.8" y="6" width="8.4" height="12.8" rx="2" transform="rotate(-9 8 12.4)"/><rect x="9.4" y="5" width="8.4" height="12.8" rx="2" transform="rotate(9 13.6 11.4)" fill="' + A + '" fill-opacity=".35"/>',
    '\u{1F501}': '<path d="M4 10V8.6A2.6 2.6 0 0 1 6.6 6h10.2L14.4 3.6M20 14v1.4a2.6 2.6 0 0 1-2.6 2.6H7.2l2.4 2.4" /><path d="M14.4 6l2.4-2.4M14.4 6l2.4 2.4" stroke="' + A + '"/><path d="M9.6 18l-2.4 2.4M9.6 18l2.4 2.4" stroke="' + A + '"/>',
    '\u{1F4A1}': '<path d="M12 3.2a6.4 6.4 0 0 1 3.9 11.5c-.8.6-1.4 1.5-1.4 2.3h-5c0-.8-.6-1.7-1.4-2.3A6.4 6.4 0 0 1 12 3.2Z" fill="' + A + '" fill-opacity=".28"/><path d="M9.6 20h4.8M10.4 22h3.2"/>',
    '\u{1F51F}': '<rect x="3.4" y="5" width="7.6" height="14" rx="2"/><path d="M6 8.6h2.4v6.8"/><path d="M14 9.4 17.6 7v10M14 17h7.2" stroke="' + A + '" transform="translate(-1.4 0)"/>',
    '\u{1F9EE}': '<rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.2"/><path d="M3.6 9.6h16.8M3.6 14.4h16.8" opacity=".6"/><circle cx="8.2" cy="7.1" r="1.2" fill="' + A + '" stroke="none"/><circle cx="11.6" cy="7.1" r="1.2" fill="' + A + '" stroke="none"/><circle cx="16.6" cy="12" r="1.2" fill="' + A + '" stroke="none"/><circle cx="9.8" cy="16.9" r="1.2" fill="' + A + '" stroke="none"/><circle cx="13.2" cy="16.9" r="1.2" fill="' + A + '" stroke="none"/>',
    '\u{1F510}': '<rect x="5" y="10.6" width="14" height="9.8" rx="2.6"/><path d="M8.4 10.6V8a3.6 3.6 0 0 1 7.2 0v2.6"/><circle cx="12" cy="15.3" r="1.7" fill="' + A + '" stroke="none"/>',
    '\u{1F517}': '<path d="M10.2 13.8l3.6-3.6"/><path d="M12.6 6.4 14.2 4.8a3.6 3.6 0 0 1 5 5l-1.6 1.6M11.4 17.6 9.8 19.2a3.6 3.6 0 0 1-5-5l1.6-1.6"/>',
    '\u{1F4DC}': '<path d="M6.4 3.8h11.2v16.4l-2.8-1.8-2.8 1.8-2.8-1.8-2.8 1.8z" fill="' + A + '" fill-opacity=".2"/><path d="M9.4 8h5.2M9.4 11.6h5.2M9.4 15.2h3.4"/>',
    '\u{1F3B4}': '<rect x="5.2" y="3.4" width="13.6" height="17.2" rx="2.6"/><rect x="8.2" y="6.4" width="7.6" height="11.2" rx="1.6" stroke="' + A + '" stroke-dasharray="2.4 2.2"/>',
    '\u{1F9CA}': '<path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6Z"/><path d="M12 12v8.8M12 12 4 7.6M12 12l8-4.4" opacity=".55"/><path d="M12 3.2 20 7.6 12 12Z" fill="' + A + '" fill-opacity=".5" stroke="none"/>',
    '\u{1F4D0}': '<path d="M4.4 20V4h2.4v13.2H20V20z" fill="' + A + '" fill-opacity=".22"/><path d="M6.8 17.2 16.6 7.4"/><path d="M10.8 17.2a7 7 0 0 0-1.3-3.7" stroke="' + A + '"/>',
    '\u{1F5BC}': '<rect x="3.4" y="4.8" width="17.2" height="14.4" rx="2"/><path d="M8.8 4.8v14.4M14.2 4.8v14.4M3.4 12h17.2" opacity=".35"/><rect x="9.2" y="6.4" width="4.6" height="5.2" fill="' + A + '" fill-opacity=".8" stroke="none"/>',
    '\u{1F9E9}': '<path d="M4 20h16L12 12Z" fill="' + A + '" fill-opacity=".35"/><path d="M4 20 12 12 4 4Z"/><path d="M12 12 20 4v8Z" fill="' + A + '" fill-opacity=".15"/>',
    '\u{1F5FC}': '<path d="M12 4.6v15.2M8.4 19.8h7.2"/><rect x="6.8" y="16.2" width="10.4" height="2" rx="1"/><rect x="8.6" y="13" width="6.8" height="2" rx="1" fill="' + A + '" stroke="none"/><rect x="10.2" y="9.8" width="3.6" height="2" rx="1"/>',
    '\u{1F50D}': '<circle cx="10.6" cy="10.6" r="6.2"/><path d="M15.2 15.2 20.5 20.5"/><path d="M8.6 10.6h4M10.6 8.6v4" stroke="' + A + '"/>',
    '\u{1F9FA}': '<path d="M4 10.6h16l-1.6 8a2.1 2.1 0 0 1-2.1 1.8H7.7a2.1 2.1 0 0 1-2.1-1.8Z"/><path d="M8.4 10.6 12 4.4l3.6 6.2"/><path d="M9.6 14.2v3.2M14.4 14.2v3.2" stroke="' + A + '"/>',
    '\u{1F9F1}': '<rect x="3.8" y="3.8" width="7.4" height="7.4" rx="1.7" fill="' + A + '" fill-opacity=".8" stroke="none"/><rect x="12.8" y="3.8" width="7.4" height="7.4" rx="1.7"/><rect x="3.8" y="12.8" width="7.4" height="7.4" rx="1.7"/><rect x="12.8" y="12.8" width="7.4" height="7.4" rx="1.7" fill="' + A + '" fill-opacity=".4" stroke="none"/>',
    '\u{1F513}': '<rect x="5" y="10.8" width="14" height="9.8" rx="2.6"/><path d="M8.4 10.8V7.6a3.6 3.6 0 0 1 7-1.2"/><circle cx="12" cy="15.4" r="1.7" fill="' + A + '" stroke="none"/>',
    '\u2797': '<circle cx="12" cy="5.8" r="1.9" fill="' + A + '" stroke="none"/><path d="M5 12h14"/><circle cx="12" cy="18.2" r="1.9" fill="' + A + '" stroke="none"/>',
    '\u{1F4D6}': '<path d="M12 6.4C10 4.7 7 4.2 3.6 4.5v13.7c3.4-.3 6.4.2 8.4 1.9 2-1.7 5-2.2 8.4-1.9V4.5C17 4.2 14 4.7 12 6.4Z"/><path d="M12 6.4V20" opacity=".6"/>',
    '\u{1F534}': '<circle cx="7.6" cy="8.4" r="1.7"/><circle cx="11.2" cy="8.4" r="1.7"/><circle cx="9.4" cy="11.8" r="1.7"/><circle cx="16.4" cy="9.6" r="1.7" fill="' + A + '" stroke="none"/><circle cx="19" cy="13" r="1.7" fill="' + A + '" stroke="none"/><circle cx="16" cy="16.2" r="1.7" fill="' + A + '" stroke="none"/>',
    '\u{1F524}': '<rect x="3.4" y="5.2" width="7.2" height="7.2" rx="1.7"/><rect x="13.4" y="5.2" width="7.2" height="7.2" rx="1.7" fill="' + A + '" fill-opacity=".4"/><rect x="8.4" y="13.2" width="7.2" height="7.2" rx="1.7"/>',
    '\u{1F4AC}': '<path d="M4 6.6A2.6 2.6 0 0 1 6.6 4h10.8A2.6 2.6 0 0 1 20 6.6v6.8a2.6 2.6 0 0 1-2.6 2.6H12l-4.8 4.2v-4.2h-.6A2.6 2.6 0 0 1 4 13.4Z"/><path d="M8.6 8.8h6.8M8.6 12h4.4" stroke="' + A + '"/>',
    '\u{1F446}': '<path d="M11 3.6v5.8"/><path d="M9.2 9.4a3.8 3.8 0 1 1 3.6 0" opacity=".5"/><path d="M11 9.8v6.8l2.5-2.2c1.6-1.4 3.5.3 2.4 2L14 20.4h-4.2l-2.4-3.5c-.9-1.4.8-3 2-1.9Z" fill="' + A + '" fill-opacity=".3"/>',
    '\u{1F44B}': '<path d="M4 16.4c3.8 0 5-6.4 9.4-6.4h4.4M17.8 10l-2.5-2.5M17.8 10l-2.5 2.5" stroke="' + A + '"/><circle cx="5" cy="16.4" r="1.9"/>',
    '\u{1F3B5}': '<path d="M9.4 17.4V6.2l8.6-2.4v10.7"/><circle cx="7" cy="17.7" r="2.4"/><circle cx="15.6" cy="14.8" r="2.4" fill="' + A + '" stroke="none"/>',
    '\u{1F504}': '<path d="M20 12a8 8 0 0 1-13.7 5.7M4 12a8 8 0 0 1 13.7-5.7"/><path d="M17.7 3.2v3.4h-3.4M6.3 20.8v-3.4h3.4" stroke="' + A + '"/>',
    '\u{1F939}': '<circle cx="12" cy="4.6" r="1.8" fill="' + A + '" stroke="none"/><circle cx="6.4" cy="8.6" r="1.8"/><circle cx="17.6" cy="8.6" r="1.8"/><path d="M8.8 20.4c.6-3.6 1.7-5.6 3.2-5.6s2.6 2 3.2 5.6"/><path d="M8.8 14.8c.9-1.2 2-1.8 3.2-1.8s2.3.6 3.2 1.8" opacity=".55"/>',
    /* نشان‌ها و رابط */
    '\u{1F331}': '<path d="M12 20.4V12"/><path d="M12 12C12 8 9.4 5.6 5.6 5.2c-.2 3.8 2.2 6.4 6.4 6.8Z"/><path d="M12 13.6c2.6-2.6 5.4-3.4 8.4-3-.6 3.2-3 5-8.4 5" fill="' + B + '" fill-opacity=".35"/>',
    '\u{1F4CF}': '<rect x="3" y="13.4" width="18" height="3.2" rx="1" transform="rotate(-24 12 15)" fill="' + A + '" fill-opacity=".3"/><path d="M2.8 20.8 20.6 4.6" opacity=".9"/>',
    '\u{1F4C5}': '<rect x="3.6" y="5" width="16.8" height="15.4" rx="2.4"/><path d="M3.6 9.6h16.8M8 3.2v3.6M16 3.2v3.6"/><rect x="7.2" y="12" width="4" height="4" rx="1" fill="' + A + '" stroke="none"/>',
    '\u2728': '<path d="M12 4.4 13.6 9.4 18.6 11 13.6 12.6 12 17.6 10.4 12.6 5.4 11 10.4 9.4Z" fill="' + A + '" stroke="currentColor" stroke-width="1.3"/><path d="M5.4 4.4 6 6.4M18.6 16.4l.6 2M19.4 5.4l-1.6 1.2" stroke="' + A + '"/>',
    '\u{1F329}': '<path d="M7 17.4a4.6 4.6 0 0 1 .8-9.2 6.2 6.2 0 0 1 11.7 2.1 3.9 3.9 0 0 1-.6 7.1z" opacity=".8"/><path d="M12.4 10.6 9.4 15h3.4l-2 5.4" fill="' + A + '" stroke="currentColor" stroke-width="1.3"/>',
    '\u{1F30A}': '<path d="M2.8 15.4c2.2-2.6 4.4-2.6 6.6 0s4.4 2.6 6.6 0 4.4-2.6 6.6 0M2.8 19.4c2.2-2.6 4.4-2.6 6.6 0s4.4 2.6 6.6 0 4.4-2.6 6.6 0" opacity=".85"/><path d="M13 4.6c1.6 1.8 2.4 3.4 2.4 5.2" stroke="' + T + '"/>',
    '\u{1F525}': '<path d="M12 3.4c.6 3-1.4 4.6-2.8 6.6-1.2 1.7-1.6 3.2-1.2 5a6 6 0 0 0 12 .1c.4-4.7-2.4-6.5-3.4-9.4-.5 1-1 1.8-1.8 2.5C14.6 6.6 13.4 5 12 3.4Z" fill="' + A + '" fill-opacity=".4"/><path d="M12 21a3.6 3.6 0 0 1-3.6-3.6c0-1.8 1.4-2.9 2.4-4.2.8 1 1.4 1.7 2.4 2.2 1 .7 1.6 1.4 1.6 2.5A3.4 3.4 0 0 1 12 21Z" fill="' + A + '" stroke="none"/>',
    '\u2604': '<circle cx="8.4" cy="15.6" r="4" fill="' + A + '" fill-opacity=".5"/><path d="M12.2 11.8 20.4 3.6M15.6 10.6l2.4 2.4M17.8 7.8l2.2 2.2" stroke="' + A + '"/>',
    '\u{1F31F}': '<path d="M12 3.4 14.6 9.6 21.2 10.4 16.4 15 17.6 21.4 12 18.2 6.4 21.4 7.6 15 2.8 10.4 9.4 9.6Z" fill="' + A + '" fill-opacity=".45"/>',
    '\u{1F4AA}': '<path d="M6 14.2c-1.8-.6-2.8-2.2-2.6-4.2L4 5.8l4.2 1.4c.8-1 2-1.6 3.6-1.4 2.4.3 4.8 1.4 6.8 3l-3 9.6c-3.4.6-6.4.4-8.4-.8z" fill="' + A + '" fill-opacity=".3"/><path d="M14.6 10.2c1.8 1.2 3 2.6 3.6 4.2"/>',
    '\u{1F6E1}': '<path d="M12 3.2 20 6v6c0 4.6-3.4 7.8-8 9.6-4.6-1.8-8-5-8-9.6V6Z" fill="' + T + '" fill-opacity=".3"/><path d="M8.8 11.8l2.4 2.6 4.4-5" stroke="' + A + '"/>',
    '\u{1F3C6}': '<path d="M8 4.4h8v5.2a4 4 0 0 1-8 0Z" fill="' + A + '" fill-opacity=".5"/><path d="M8 5.6H4.6c0 3.2 1.4 5 3.6 5.4M16 5.6h3.4c0 3.2-1.4 5-3.6 5.4M12 13.6v3M8.6 19.8h6.8M9.6 16.6h4.8l.8 3.2"/>',
    '\u{1F6E4}': '<path d="M3 20.4 10.4 3.6h3.2L21 20.4" opacity=".9"/><path d="M7.6 16.4h3M11.4 12h2.6M9.4 9.2h2.2M13.4 16.4h2.6" stroke="' + A + '"/>',
    '\u{1F451}': '<path d="M4.4 17.6 3.4 7l5 3.4L12 4.6l3.6 5.8 5-3.4-1 10.6Z" fill="' + A + '" fill-opacity=".55"/><path d="M4.4 17.6h15.2"/>',
    '\u{1F3D6}': '<path d="M12 4.6 20 8.4M12 4.6 4 8.4"/><path d="M12 4.6V20.4M12 9.4h4.6M12 14.2h3" stroke="' + A + '"/><path d="M7 20.4h10" opacity=".7"/>',
    '\u{1F340}': '<path d="M12 13.6C9.8 11.4 7 11 4.6 12.4c1 2.6 3.4 4 6.6 3.6Z" fill="' + B + '" fill-opacity=".5"/><path d="M12 13.6c2.2-2.2 5-2.6 7.4-1.2-1 2.6-3.4 4-6.6 3.6Z" fill="' + B + '" fill-opacity=".5"/><path d="M12 13.6c-1.6-2.8-1.4-5.6.6-8.2 2 2.6 2.2 5.4.6 8.2Z" fill="' + B + '" fill-opacity=".5"/><path d="M12 13.6v6.8"/>',
    '\u{1F305}': '<path d="M3 17.4h18"/><circle cx="12" cy="13.2" r="4" fill="' + A + '" fill-opacity=".6"/><path d="M5 10.4l2 1.4M12 5.6V7.6M19 10.4l-2 1.4M7 20.4h10" opacity=".8"/>',
    '\u{1F33F}': '<path d="M5 20.4C5 12 9 7.4 15.4 6c1.6-.3 3-.2 4 .2-.2 8-4.6 13-14.4 14.2Z" fill="' + B + '" fill-opacity=".35"/><path d="M6.6 18.4C10 13.6 14 10.4 19 7.4"/>',
    '\u{1F5D3}': '<rect x="3.6" y="5" width="16.8" height="15.4" rx="2.4"/><path d="M8 3.2v3.6M16 3.2v3.6M3.6 9.6h16.8" opacity=".8"/><path d="M7.4 14.4l2.6 2.6 5.4-5.6" stroke="' + A + '"/>',
    '\u{1F332}': '<path d="M12 3 6.4 10.4h3L5 16.8h5.4v3.6h3.2v-3.6H19l-4.4-6.4h3Z" fill="' + B + '" fill-opacity=".4"/><path d="M8.6 20.4h6.8"/>',
    '\u{1F3DB}': '<path d="M4 20.4h16M5.4 17.4h13.2"/><path d="M6.4 17.4V10M10.2 17.4V10M13.8 17.4V10M17.6 17.4V10"/><path d="M3.6 10 12 4.4 20.4 10Z" fill="' + A + '" fill-opacity=".4"/>',
    '\u{1F48E}': '<path d="M7 4.4h10l4 5.6-9 10.4L3 10Z" fill="' + T + '" fill-opacity=".35"/><path d="M3 10h18M12 20.4 7.6 10l3-5.6M12 20.4l4.4-10.4-3-5.6" opacity=".8"/>',
    '\u{1F680}': '<path d="M12 3.4c4.4 1.6 7 5.4 7 11l-3.4-.4-2.8 2.8-1.4-3.2-1.4 3.2-2.8-2.8L4 14.4c0-5.6 2.6-9.4 8-11Z" fill="' + R + '" fill-opacity=".3"/><circle cx="12" cy="9.6" r="2.2" fill="' + A + '" stroke="none"/><path d="M9 16.6 6.4 20.4M15 16.6l2.6 3.8"/>',
    '\u{1F94A}': '<path d="M7 8.4C7 5.6 9.2 4 12 4s5 1.6 5 4.4v2.2c1.4.6 2.2 1.8 2.2 3.4 0 3.4-3 6-7.2 6S4.8 17.4 4.8 14c0-1.6.8-2.8 2.2-3.4Z" fill="' + R + '" fill-opacity=".4"/><path d="M12 8.6c-1.6.6-2.6 1.8-2.8 3.4"/>',
    '\u{1F4AF}': '<path d="M5 20 12 4l7 16" /><path d="M8 14.4h8M7.4 17.2h9.2" stroke="' + A + '"/><circle cx="12" cy="4" r="1.2" fill="' + A + '" stroke="none"/>',
    '\u{1F30C}': '<circle cx="12" cy="12" r="8.4" fill="' + P + '" fill-opacity=".25"/><path d="M12 12c2.4-.4 4-2 4.6-4.4M12 12c-2.4.4-4 2-4.6 4.4M12 12c.4 2.4 2 4 4.4 4.6M12 12c-.4-2.4-2-4-4.4-4.6" stroke="' + P + '"/><circle cx="12" cy="12" r="1.3" fill="' + A + '" stroke="none"/>',
    '\u{1F396}': '<circle cx="12" cy="8.4" r="4.6" fill="' + A + '" fill-opacity=".55"/><path d="M8.4 11.4 6.4 20l5.6-2.6L17.6 20l-2-8.6"/>',
    '\u{1F947}': '<circle cx="12" cy="7.4" r="4.4" fill="' + A + '" stroke="currentColor" stroke-width="1.4"/><path d="M8.6 10.8 6.6 19l5.4-2.4L17.4 19l-2-8.2"/><path d="M10 6.6h4M12 4.8v3.6" stroke="#fff" opacity="0"/>',
    '\u{1F948}': '<circle cx="12" cy="7.4" r="4.4" fill="#C9CDD3" stroke="currentColor" stroke-width="1.4"/><path d="M8.6 10.8 6.6 19l5.4-2.4L17.4 19l-2-8.2"/>',
    '\u{1F949}': '<circle cx="12" cy="7.4" r="4.4" fill="#D8A26C" stroke="currentColor" stroke-width="1.4"/><path d="M8.6 10.8 6.6 19l5.4-2.4L17.4 19l-2-8.2"/>',
    '\u{1F3C5}': '<circle cx="12" cy="9" r="4.2" fill="' + A + '" fill-opacity=".6"/><path d="M12 13.2v7.2M8 20.4l1.6-2.6 2.4 1.2 2.4-1.2 1.6 2.6" stroke="' + A + '"/><path d="M8.8 6.6l1.6 1.6 2.8-3" stroke="#fff" opacity="0"/>',
    '\u{1F3C1}': '<path d="M5.4 3.4v17.2"/><path d="M5.4 4.4h13.2l-2.8 4 2.8 4H5.4" fill="' + A + '" fill-opacity=".5"/>',
    '\u{1F3B2}': '<rect x="4" y="4" width="16" height="16" rx="3.4"/><circle cx="8.6" cy="8.6" r="1.4" fill="' + A + '" stroke="none"/><circle cx="15.4" cy="15.4" r="1.4" fill="' + A + '" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="' + A + '" stroke="none"/>',
    '\u2B50': '<path d="M12 4.4l2.2 4.9 5.2.6-3.9 3.6 1.1 5.1L12 15.9l-4.6 2.7 1.1-5.1L4.6 9.9l5.2-.6Z"/>',
    '\u2699': '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" opacity=".85"/>',
    '\u26A0': '<path d="M12 3.8 21.4 20H2.6Z" fill="' + A + '" fill-opacity=".35"/><path d="M12 9.6v4.6"/><circle cx="12" cy="16.9" r="1.1" fill="currentColor" stroke="none"/>',
    '\u{1F6AB}': '<circle cx="12" cy="12" r="8.2"/><path d="M6.3 6.3l11.4 11.4" stroke="' + R + '"/>',
    '\u2705': '<circle cx="12" cy="12" r="8.4" fill="' + B + '" fill-opacity=".3"/><path d="M8 12.4l2.8 2.8 5.2-5.6" stroke="' + B + '"/>',
    '\u274C': '<circle cx="12" cy="12" r="8.4" fill="' + R + '" fill-opacity=".25"/><path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" stroke="' + R + '"/>',
    '\u{1F7E9}': '<rect x="4" y="4" width="16" height="16" rx="2.6" fill="#63B37F" stroke="none"/><path d="M8.4 12.4l2.4 2.4 4.8-5" stroke="#fff" stroke-width="2"/>',
    '\u{1F7E5}': '<rect x="4" y="4" width="16" height="16" rx="2.6" fill="#D96C6C" stroke="none"/><path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" stroke="#fff" stroke-width="2"/>',
    '\u{1F7E2}': '<circle cx="12" cy="12" r="7" fill="#63B37F" stroke="none"/>',
    '\u{1F7E1}': '<circle cx="12" cy="12" r="7" fill="#E4AA46" stroke="none"/>',
    '\u{1F7E6}': '<circle cx="12" cy="12" r="7" fill="#438C89" stroke="none"/>',
    '\u{1F5E3}': '<circle cx="9" cy="9.4" r="4.4"/><path d="M4 20c.8-3.6 2.6-5.4 5-5.4s4.2 1.8 5 5.4" opacity=".8"/><path d="M15.4 6.6h5.2M15.4 10h3.6" stroke="' + A + '"/>',
    '\u{1F407}': '<circle cx="7.4" cy="14.6" r="4.6"/><circle cx="5.6" cy="8.6" r="2.1" fill="' + A + '" fill-opacity=".5"/><path d="M12 13.4c2.6-.4 4.6.6 5.8 2.6M12.6 16.4c1.8 0 3.2.8 4.2 2.4M13.6 10.4c2-.8 4-.6 5.8.6"/>',
    '\u{1F697}': '<path d="M4 15h16v3.4H4z" fill="' + R + '" stroke="currentColor" stroke-width="1.4"/><path d="M6 15l2.4-4.4h7.2L18 15"/><circle cx="8" cy="18.6" r="1.7"/><circle cx="16" cy="18.6" r="1.7"/>',
    '\u{1F69A}': '<path d="M2.6 15.6h12.8V8.4H2.6zM15.4 11h3.4l2.6 3.6v1h-6z" fill="' + T + '" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="18.4" r="1.7"/><circle cx="16.6" cy="18.4" r="1.7"/>',
    '\u{1FA99}': '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5.4" fill="' + A + '" fill-opacity=".5"/><path d="M12 8.6v6.8M10.4 10.2 12 8.6l1.6 1.6" opacity="0"/>',
    '\u{1F9E0}': '<path d="M9.4 4.4a4.4 4.4 0 0 1 4.4 3.4c2.6.2 5 1.8 5 4.6 0 2.4-1.6 4-3.4 4.6-.4 2-2 3.6-4.4 3.6-1.6 0-3-.8-3.8-2-2.2.2-4.6-1.4-4.6-4.2 0-1.8 1-3.2 2.4-3.8-.2-3.4 1.6-6.2 4.4-6.2Z" fill="' + P + '" fill-opacity=".3"/><path d="M8.4 9.4c1.4.2 2.4 1 2.8 2.4M12 14.6c1.2-.2 2.2-.8 2.8-1.8" opacity=".8"/>',
    '\u{1F465}': '<circle cx="8.6" cy="8.8" r="3.4"/><path d="M2.8 19.8c.8-3.8 3-5.8 5.8-5.8s5 2 5.8 5.8" /><circle cx="16.6" cy="9.6" r="2.8" fill="' + A + '" fill-opacity=".45"/><path d="M15.4 14.6c3 .2 5 2 5.8 5.2" opacity=".8"/>',
    '\u{1F4E4}': '<path d="M12 3.6v10.8M8.4 11l3.6 3.6L15.6 11" stroke="' + A + '"/><rect x="3.6" y="15.4" width="16.8" height="5" rx="1.8"/>',
    '\u{1F4E5}': '<rect x="3.6" y="3.6" width="16.8" height="5" rx="1.8"/><path d="M12 8.6v10.8M8.4 16l3.6 3.6L15.6 16" stroke="' + A + '"/>',
    '\u{1F4CB}': '<rect x="5" y="4.4" width="14" height="16" rx="2.2"/><rect x="8.6" y="2.8" width="6.8" height="3.4" rx="1.4" fill="' + A + '" fill-opacity=".5"/><path d="M8.4 10.4h7.2M8.4 13.6h7.2M8.4 16.8h4.4"/>',
    '\u{1F514}': '<path d="M12 3.4a6 6 0 0 1 6 6v4l1.8 3.2H4.2L6 13.4v-6a6 6 0 0 1 6-6Z" fill="' + A + '" fill-opacity=".35"/><path d="M10 19.4a2.2 2.2 0 0 0 4 0"/>',
    '\u{1F4BE}': '<path d="M5.4 4.4h10.2l3 3v12.2H5.4Z" fill="' + T + '" fill-opacity=".3"/><path d="M8 4.4v4.4h7.4V4.4" opacity=".7"/><rect x="8" y="13" width="8" height="6.6" fill="' + A + '" fill-opacity=".6" stroke="none"/>',
    '\u{1F4E8}': '<path d="M4 5.4h16v10.8H10.4L6 20v-3.8H4Z" fill="' + A + '" fill-opacity=".25"/><path d="M7.6 9h8.8M7.6 12h5.6"/>',
    '\u{1F91A}': '<path d="M8.4 11V5.8a1.6 1.6 0 0 1 3.2 0V11m0-3.4a1.6 1.6 0 0 1 3.2 0V11m0-1.8a1.6 1.6 0 0 1 3.2 0v4.4c0 4-2.6 6.6-6.2 6.6-3 0-4.6-1.4-6-4l-1.6-3c-.7-1.4 1.2-2.6 2.2-1.4l1.2 1.4" fill="' + A + '" fill-opacity=".3"/>',
    '\u{1F381}': '<rect x="4" y="10.4" width="16" height="10" rx="1.8"/><path d="M4 14.4h16M12 10.4v10" opacity=".6"/><path d="M12 10.4C10.4 8 9.2 6.4 7.6 6.4a1.9 1.9 0 0 0 0 4M12 10.4c1.6-2.4 2.8-4 4.4-4a1.9 1.9 0 0 1 0 4" stroke="' + A + '"/>',
    '\u{1F910}': '<circle cx="12" cy="12" r="8.2"/><path d="M8.4 14.2h7.2" stroke="' + A + '"/><path d="M12 14.2v3.2l-1.8 1.8" opacity=".6"/>',
    '\u{1F4A4}': '<path d="M4.6 12.6C5 8.6 8 5.8 12 5.8s7 2.8 7.4 6.8" opacity=".5"/><path d="M9.4 15.4h5.2l-2.6 3.8z" fill="' + A + '" stroke="none"/><path d="M8 10.2c1-1.6 2.4-2.4 4-2.4" stroke="' + A + '"/>',
    '\u{1F52C}': '<path d="M9.4 3.6h3.2v5l3.8 6.4a3.4 3.4 0 0 1-2.9 5.2h-5a3.4 3.4 0 0 1-2.9-5.2L9.4 8.6Z" fill="' + T + '" fill-opacity=".3"/><path d="M8.2 13.4h7.6" stroke="' + A + '"/><path d="M6.4 20.4h11.2" opacity=".7"/>',
    '\u{1F3AE}': '<path d="M7.4 7.6h9.2a4.6 4.6 0 0 1 4.6 4.6c0 3.4-1.8 6.4-4.2 6.4-1.4 0-2.4-.8-3-2h-4c-.6 1.2-1.6 2-3 2C4.6 18.6 2.8 15.6 2.8 12.2A4.6 4.6 0 0 1 7.4 7.6Z" fill="' + P + '" fill-opacity=".3"/><path d="M7 11.4v3M5.5 13h3" stroke="' + A + '"/><circle cx="16" cy="11.6" r="1" fill="currentColor" stroke="none"/><circle cx="18" cy="13.6" r="1" fill="' + A + '" stroke="none"/>',
    '\u{1F4F1}': '<rect x="6.4" y="3" width="11.2" height="18" rx="2.6"/><path d="M10.4 5.4h3.2" opacity=".6"/><circle cx="12" cy="17.8" r="1.2" fill="' + A + '" stroke="none"/>',
    '\u{1F9EA}': '<path d="M8.4 3.4h7.2M9.6 3.4v5.2L6.4 14a4.6 4.6 0 0 0 4 6.8h3.2a4.6 4.6 0 0 0 4-6.8l-3.2-5.4V3.4"/><path d="M7.2 13.4h9.6" stroke="' + A + '"/>',
    '\u{1F310}': '<circle cx="12" cy="12" r="8.4"/><path d="M3.6 12h16.8M12 3.6c-2.6 2.4-4 5.2-4 8.4s1.4 6 4 8.4c2.6-2.4 4-5.2 4-8.4s-1.4-6-4-8.4Z" opacity=".7"/>',
    '\u{1F39B}': '<path d="M4.6 6.4h14.8M4.6 12h14.8M4.6 17.6h14.8"/><circle cx="9" cy="6.4" r="1.9" fill="' + A + '" stroke="none"/><circle cx="15" cy="12" r="1.9" fill="' + A + '" stroke="none"/><circle cx="7.6" cy="17.6" r="1.9" fill="' + A + '" stroke="none"/>',
    '\u{1F94B}': '<path d="M12 3.6c-4.4 0-6.6 2.4-6.6 6.4 0 3 1.4 5.4 4 6.8l.6 3.6h4l.6-3.6c2.6-1.4 4-3.8 4-6.8 0-4-2.2-6.4-6.6-6.4Z" fill="' + T + '" fill-opacity=".35"/><path d="M10 20.4h4" stroke="' + A + '"/>',
    '\u{1F3CB}': '<circle cx="12" cy="6.8" r="2.2"/><path d="M6.4 9.4h11.2"/><rect x="3" y="9.4" width="3" height="7" rx="1.2" fill="' + A + '" stroke="currentColor" stroke-width="1.3"/><rect x="18" y="9.4" width="3" height="7" rx="1.2" fill="' + A + '" stroke="currentColor" stroke-width="1.3"/><path d="M9.6 12h4.8" opacity=".7"/><path d="M12 9.4v6" opacity=".5"/>',
    '\u{1F4C8}': '<path d="M3.6 19.4h16.8"/><path d="M6 16.4 11 11.6l3.2 3.2 5.4-6.2" stroke="' + B + '"/><path d="M16.6 8.2h3.4v3.4" stroke="' + B + '"/><path d="M6.6 19.4v-1.8M10.4 19.4v-3.4M14.2 19.4v-4.6M18 19.4v-6.4" opacity=".4"/>',
    '\u{1F512}': '<rect x="5" y="10.6" width="14" height="9.8" rx="2.6"/><path d="M8.4 10.6V8a3.6 3.6 0 0 1 7.2 0v2.6"/><circle cx="12" cy="15.3" r="1.7" fill="currentColor" stroke="none"/><path d="M12 15.3v2.5" stroke="currentColor"/>',
    '\u{1F634}': '<path d="M20 12.6A8.2 8.2 0 1 1 11.4 4c-.6 3.4 1 6.6 4.2 8.2 1.3.6 2.8.7 4.4.4Z" fill="' + A + '" fill-opacity=".3"/><path d="M15.6 5.6h4M15.6 8.4h3M16.6 11.2h2" stroke="' + T + '"/>',
    '\u{1F30D}': '<circle cx="12" cy="12" r="8.4" fill="' + B + '" fill-opacity=".25"/><path d="M4.4 9.6c2.8-.6 5.4 1.2 6 4 .4 2-.4 3.8-2 5.4M14.6 4c1.8 1.6 2.6 3.6 2.2 6-.4 2.2.8 3.4 2.6 4.2" opacity=".8"/><path d="M3.6 12h16.8" opacity=".5"/>',
    '\u{1F4DD}': '<path d="M4.4 19.6 5 15.8 16.4 4.4l3.2 3.2L8.2 19z" fill="' + A + '" fill-opacity=".3"/><path d="M14.6 6.2l3.2 3.2"/>',
    '\u{1F4DA}': '<path d="M5 5.4h6v14H5zM11 5.4h4v14h-4zM15 6.6l4.4 1.2-3.4 12.4-4.2-1.2" fill="' + A + '" fill-opacity=".25"/><path d="M5 5.4h6v14H5zM11 5.4h4v14h-4z"/>',
    '\u{1F32D}': '<path d="M4.4 10h15.2M5.6 10c0-3.4 2.8-6 6.4-6s6.4 2.6 6.4 6M6.4 13.6h11.2c0 3.8-2.6 6.8-5.6 6.8s-5.6-3-5.6-6.8Z" fill="' + A + '" fill-opacity=".3"/>',
    '\u{1F369}': '<circle cx="12" cy="14.4" r="6.2" fill="' + A + '" fill-opacity=".45"/><circle cx="12" cy="6.4" r="2.6" fill="' + B + '" fill-opacity=".4"/><path d="M12 9v9" opacity=".5"/>',
    '\u{1F315}': '<circle cx="12" cy="12" r="8.2" fill="' + A + '" fill-opacity=".4"/>',
    '\u{1F321}': '<path d="M9.4 14.6V5.4a2.6 2.6 0 0 1 5.2 0v9.2a3.9 3.9 0 1 1-5.2 0Z" fill="' + R + '" fill-opacity=".3"/><circle cx="12" cy="17.8" r="1.7" fill="' + R + '" stroke="none"/>',
    '\u{1F324}': '<path d="M8.4 13.4a4 4 0 0 1 .8-8 5.6 5.6 0 0 1 10.6 2 3.4 3.4 0 0 1-.5 6z" opacity=".8" fill="' + A + '" fill-opacity=".25"/>',
    '\u{1F325}': '<path d="M8.4 15.4a4 4 0 0 1 .8-8 5.6 5.6 0 0 1 10.6 2 3.4 3.4 0 0 1-.5 6z" opacity=".85"/><path d="M6.6 19h4M13 19h4" stroke="' + T + '"/>',
    '\u{1F326}': '<path d="M8.4 13.4a4 4 0 0 1 .8-8 5.6 5.6 0 0 1 10.6 2 3.4 3.4 0 0 1-.5 6z" opacity=".8"/><path d="M9.4 16.4 7.8 19.6M13.4 16.4l-1.6 3.2" stroke="' + A + '"/>',
    /* ---------- موج دوم ممیزی زنده (موبایل ۳۹۰×۸۴۴ تیره، تمارین/نتیجه/راهنما) ----------
       همه کلیدهای زیر فقط روی «رابط» ظاهر می‌شوند (مبدأشان در باندل‌ها جداگانه تأیید شد) و
       در هیچ استخر محتوایی بازی (سیاهه واژه‌ها، جفت‌ها، داستان‌ها، شکار واژه، نونوگرام)
       هم‌ظاهر نیستند — پس جایگزینی SVG هیچ محرک درون‌بازی را عوض نمی‌کند. */
    /* دکمه «تمرین راهنمایی‌شده» کارت معرفی + tag HUD پخش راهنمایی + آیکون کارت پایان راهنمایی
       + توست «راهنما تمام شد» (exercises: intro.practice / practice.tag / practice.done؛
       fa-D51iDAK0: guide.allExplored) — کشف زنده روی ۶ کارت معرفی تمرین */
    '\u{1F393}': '<path d="M3.4 9.4 12 5l8.6 4.4L12 13.8Z" fill="' + A + '" fill-opacity=".55" stroke="none"/><path d="M3.4 9.4 12 5l8.6 4.4L12 13.8Z"/><path d="M6.8 11.6v4.2c0 1.6 2.3 2.8 5.2 2.8s5.2-1.2 5.2-2.8v-4.2"/><path d="M20.6 9.8v5.4"/>',
    /* نشان checks7 و تب «نمای کلی» پیشرفت (exercises: badge.checks7.icon / progress.tab.overview) */
    '\u{1F4CA}': '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="2.2"/><path d="M7.6 16.4v-4.2M12 16.4V7.4M16.4 16.4v-6" stroke="' + A + '"/>',
    /* نشانه «سری شنیداری» پژواک دوگانه در HUD تمرین (exercises: سرِ سری با practiced echo-dual) */
    '\u{1F50A}': '<path d="M4 9.6h3.4L12 5.8v12.4l-4.6-3.8H4Z" fill="' + A + '" fill-opacity=".4" stroke="none"/><path d="M4 9.6h3.4L12 5.8v12.4l-4.6-3.8H4Z"/><path d="M15.4 9a4.4 4.4 0 0 1 0 6M18.2 6.6a8.2 8.2 0 0 1 0 10.8"/>',
    /* قرص‌های «بُعد حذف‌شده» HUD دسته‌بندی کارت‌ها (exercises: sorting-dim-pill) */
    '\u{1F53A}': '<path d="M12 4.6 20.4 18.6H3.6Z" fill="' + R + '" fill-opacity=".4" stroke="none"/><path d="M12 4.6 20.4 18.6H3.6Z"/>',
    /* شمارنده پرسش در برچسب سطح «حافظه داستان» (exercises: levelLabel stories) */
    '\u2753': '<path d="M9.2 9a2.8 2.8 0 1 1 4 2.7c-.9.4-1.3 1-1.3 2v.5"/><circle cx="11.9" cy="17.6" r="1.2" fill="' + A + '" stroke="none"/>',
    /* نشانه فهرست «واقعیت‌ها» راهنما (exercises: guide.reality3 با span aria-hidden) */
    '\u2754': '<rect x="4.6" y="3.6" width="14.8" height="16.8" rx="2.4"/><path d="M9.6 9.6a2.4 2.4 0 1 1 3.4 2.3c-.8.4-1.1 1-1.1 1.8v.4"/><circle cx="11.9" cy="16.4" r="1.1" fill="' + A + '" stroke="none"/>',
    /* نشانگر «سطح بی‌صدا» دسته‌بندی کارت‌ها (exercises: levelLabel sorting پس از آستانه) */
    '\u{1F92B}': '<circle cx="12" cy="12" r="8.2"/><circle cx="9.2" cy="9.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="9.8" r="1.1" fill="currentColor" stroke="none"/><path d="M8.4 14.6h4.8" stroke="' + A + '"/><path d="M13.2 14.6v2.6a1.8 1.8 0 0 0 3.6 0" stroke="' + A + '"/>',
    /* آیکون نشان bilateralAll + خانه «هماهنگی» در هایلایت حوزه پیشرفت
       (exercises: badge.bilateralAll.icon / La.coordination در domain-highlight) */
    '\u{1F450}': '<path d="M7.2 10.8 6 7.6a1.5 1.5 0 0 1 2.8-1l1.4 3.8" fill="' + A + '" fill-opacity=".4" stroke="none"/><path d="M16.8 10.8 18 7.6a1.5 1.5 0 0 0-2.8-1l-1.4 3.8" fill="' + A + '" fill-opacity=".4" stroke="none"/><path d="M7.2 10.8 6 7.6a1.5 1.5 0 0 1 2.8-1l1.4 3.8M16.8 10.8 18 7.6a1.5 1.5 0 0 0-2.8-1l-1.4 3.8"/><path d="M6.6 10.4c.6 5 2.8 8.4 5.4 8.4s4.8-3.4 5.4-8.4" fill="' + A + '" fill-opacity=".22" stroke="none"/><path d="M6.6 10.4c.6 5 2.8 8.4 5.4 8.4s4.8-3.4 5.4-8.4"/>',
    /* بازخورد درون‌اجرای خلبان (fb.pilotRoad) — تا موج ۱۶۷ بی‌نگاشت می‌ماند و ایموجی خام نشان می‌داد */
    '\u{1F6E3}': '<path d="M2.8 19.6 9.6 4.4h4.8l6.8 15.2Z"/><path d="M7.4 19.6v-3.4M12 19.6v-3.4M16.6 19.6v-3.4" stroke="' + A + '" stroke-width="1.3"/>',
    /* موج ۱.۲۷.۱۷۳ — دسته «تجسم فضایی + زبان و روانی کلامی»: دو مدخلِ تنها ایموجی‌های
       بی‌پوشش متن رابط این دو دسته و دامنه‌های همسایه.
       U+23F1 کرنومتر: کارت تایم‌اوت «شکار واژه» (و نمونه‌های رابطی هم‌نوع پس از حذف
       پچ‌بایتی نمونه‌های تانگرام/نونوگرام) — خطی هم‌هندسه بقیه اطلس.
       U+2797 تقسیم: آیکون تمرین «حساب سریع»، نشان mathMaster و آیکون دامنه language
       در نمای کلی — دایره + نقطه تقسیم خطی. */
    '\u{23F1}': '<circle cx="12" cy="13.2" r="7.2"/><path d="M12 9.8v3.4l2.4 1.6"/><path d="M9.6 3.4h4.8"/><path d="M18.4 7.2l1.4-1.4"/>',
    '\u{2797}': '<circle cx="12" cy="12" r="8.6"/><path d="M8 9.8h8M8 14.2h8"/>'
  };

  /* نمادهای محتوایی بازی‌ها — هرگز sweeping نمی‌شوند */
  var CONTENT_RE = null; // لازم نیست فهرست کامل؛ فقط موارد ناشناخته ایموجی می‌مانند

  var FE0F = /\uFE0F/g;
  function normKey(s) { return s.replace(FE0F, ''); }

  var keys = Object.keys(ICONS).map(normKey);
  var LOOKUP = {};
  keys.forEach(function (k, i) { LOOKUP[k] = ICONS[Object.keys(ICONS)[i]]; });

  var EMOJI_RE = new RegExp('[' +
    '\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2B00}-\\u{2BFF}\\u{23E9}-\\u{23FA}\\u{2190}-\\u{21FF}\\u{25A0}-\\u{25FF}]' +
    '\\uFE0F?', 'gu');
  // فقط نویسه‌هایی که در اطلس هستند را می‌گیریم؛ بقیه می‌مانند
  function mappedIn(text) {
    EMOJI_RE.lastIndex = 0;
    var m, found = false;
    while ((m = EMOJI_RE.exec(text))) {
      if (LOOKUP[normKey(m[0])]) { found = true; break; }
    }
    return found;
  }

  var svgOpen = '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  function svgFor(ch) {
    var body = LOOKUP[normKey(ch)];
    if (!body) return null;
    var span = document.createElement('span');
    span.className = 'sd-ico';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = svgOpen + body + '</svg>';
    return span;
  }

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, CANVAS: 1, NOSCRIPT: 1, TEMPLATE: 1 };

  function processText(tn, isOption) {
    var data = tn.data || '';
    if (!mappedIn(data)) return false;
    var frag = document.createDocumentFragment();
    EMOJI_RE.lastIndex = 0;
    var m, last = 0, changed = false;
    while ((m = EMOJI_RE.exec(data))) {
      var body = LOOKUP[normKey(m[0])];
      if (m.index > last) frag.appendChild(document.createTextNode(data.slice(last, m.index)));
      if (body && !isOption) {
        var svg = svgFor(m[0]);
        if (svg) { frag.appendChild(svg); changed = true; }
        else frag.appendChild(document.createTextNode(m[0]));
      } else if (body && isOption) {
        changed = true; // در option فقط حذف می‌کنیم
      } else {
        frag.appendChild(document.createTextNode(m[0]));
      }
      last = m.index + m[0].length;
    }
    if (!changed) return false;
    if (last < data.length) frag.appendChild(document.createTextNode(data.slice(last)));
    tn.parentNode.insertBefore(frag, tn);
    tn.parentNode.removeChild(tn);
    return true;
  }

  function processElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS[el.tagName]) return false;
    // اسپن آیکون تک‌نویسه‌ای → تعویض کامل
    if (el.childNodes.length === 1 && el.firstChild.nodeType === 3) {
      var t = normKey(el.firstChild.data).trim();
      if (LOOKUP[t]) {
        var svg = svgFor(t);
        if (svg) {
          el.textContent = '';
          el.setAttribute('data-sd-ico', '');
          el.appendChild(svg);
          return true;
        }
      }
    }
    var changed = false;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('[data-sd-ico]')) return NodeFilter.FILTER_REJECT;
        return mappedIn(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (var i = 0; i < nodes.length; i++) {
      var isOption = !!nodes[i].parentElement.closest('option');
      if (processText(nodes[i], isOption)) changed = true;
    }
    return changed;
  }

  /* ---------- ۱.۵) جاروی برند — موج ۱۹ §۸: برند روبه‌کاربر «باشگاه ذهن» ----------
     نگاشت (اولویت: بلندترین اول):
       «باشگاه سیناپس‌دوجو» → «باشگاه ذهن»
       «سیناپس‌دوجو» → «باشگاه ذهن»
       «Synapse Dojo» → «باشگاه ذهن» (لاتین: بی‌حساس به بزرگی/کوچکی حروف)
     فقط محتوای TEXT_NODE (شامل متن SVG <text>) + aria-label (تک‌استثنای attribute)
     + document.title (SPA پویا می‌نویسد)؛ هرگز attribute دیگری، <code>/<pre>،
     وضعیت localStorage یا هر متغیر وندور. جایگزینی زیررشته‌ای؛ بقیه نود حفظ می‌شود. */
  var BRAND_TARGET = 'باشگاه ذهن';
  var BRAND_SRC =
    'باشگاه[\\s\\u200C]?سیناپس[\\s\\u200C]?دوجو' + // باشگاه سیناپس‌دوجو (بلندترین)
    '|سیناپس[\\s\\u200C]?دوجو' + // سیناپس‌دوجو — ZWNJ یا فاصله
    '|synapse[\\s\\u00A0\\u200C\\-]?dojo'; // Synapse Dojo — بی‌حساس به بزرگی حروف
  var BRAND_RE = new RegExp(BRAND_SRC, 'gi'); // جایگزینی
  var BRAND_HIT = new RegExp(BRAND_SRC, 'i'); // آزمون بدون حالت (stateless)
  var BRAND_SKIP_SEL = 'code,pre';
  var inBrandSweep = false; // گارد حلقه ناظر هنگام جهش هم‌زمان

  function brandIn(s) { return BRAND_HIT.test(s || ''); }
  function brandText(s) { BRAND_RE.lastIndex = 0; return (s || '').replace(BRAND_RE, BRAND_TARGET); }

  function brandPass(root) {
    if (inBrandSweep) return;
    inBrandSweep = true;
    try {
      if (!root) root = document.body;
      if (root) {
        /* متن نودها — متن SVG <text> هم TEXT_NODE است و همین‌جا گرفته می‌شود */
        var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode: function (n) {
            var p = n.parentNode;
            if (!p || p.nodeType !== 1) return NodeFilter.FILTER_REJECT;
            var tag = (p.nodeName || '').toUpperCase();
            if (SKIP_TAGS[tag]) return NodeFilter.FILTER_REJECT;
            if (p.closest && p.closest(BRAND_SKIP_SEL)) return NodeFilter.FILTER_REJECT;
            return brandIn(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        });
        var nodes = [];
        while (tw.nextNode()) nodes.push(tw.currentNode);
        for (var i = 0; i < nodes.length; i++) {
          var d = nodes[i].data;
          var nd = brandText(d);
          if (nd !== d) nodes[i].data = nd; // زیررشته‌ای؛ متن اطراف دست‌نخورده
        }
        /* aria-label — تنها attribute مجاز */
        var ew = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
          acceptNode: function (el) {
            if (!el.getAttribute) return NodeFilter.FILTER_REJECT;
            if (el.closest && el.closest(BRAND_SKIP_SEL)) return NodeFilter.FILTER_REJECT;
            return brandIn(el.getAttribute('aria-label')) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        });
        var els = [];
        while (ew.nextNode()) els.push(ew.currentNode);
        for (var j = 0; j < els.length; j++) {
          var v = els[j].getAttribute('aria-label');
          var nv = brandText(v);
          if (nv !== v) els[j].setAttribute('aria-label', nv);
        }
      }
      /* عنوان سند — بیرون body است؛ در همان چرخه sweep جارو می‌شود */
      var t = document.title;
      if (t && brandIn(t)) document.title = brandText(t);
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ } finally {
      inBrandSweep = false;
    }
  }

  /* ---------- ۴) بخش‌های مرده وندور — دستور کارفرما (موج ۱.۲۷.۱۴۴) ----------
     سه بخش مرده اپ وندور از دید کاربر حذف می‌شوند (مکمل بوت: seed نام + حذف ?transfer=):
       (الف) کارت «💾 پیشرفت شما» در تنظیمات — چهار دکمه ذخیره آنلاین/وارد کردن با کد
             آنلاین/گرفتن خروجی پیشرفت/وارد کردن پیشرفت — در درمان‌گاه کاربر ندارد؛
             پیشرفت را درمانگر در اپ مرکز می‌بیند. لنگر متن «پیشرفت شما» + گلیف 💾؛
             کلاس‌ها ساختارمند نیستند (section.card.form عمومی است)، پس متن‌محور است و
             idempotent (data-sd-dead مانع کارِ دوباره). اگر روزی متن وندور عوض شود،
             قاعده بی‌اثر می‌ماند — رابط کامل خود وندور دیده می‌شود (افت امن، نه نیمه‌پنهان).
       (ب) کارت‌های جدول رده‌بندی آنلاین (board-prompt / boardInvite) — در این استقرار
             هیچ جدول رده‌بندی‌ای نیست و فشار رقابت هم بر کودک ممنوع (اصول آرام)؛ کلاس‌محور
             و امن (این کلاس‌ها فقط همین سازنده‌ها می‌سازند) — قاعده در sd-fa-font.css.
       (پ) کارت پیشنهاد زبان (lang-offer) — زبان قفل fa است؛ کلاس‌محور در همان CSS.
     اتصال اتمام (گ) در CSS نیست: کارت اتمام (card.result فرزند مستقیم main.content) با
     کلاس sd-done-center روی .page وسط صفحه می‌نشیند — جای بالای صفحه (عکس کارفرما). */
  var DEAD_CARD_ANCHOR = 'پیشرفت شما';

  function hideDeadCards() {
    try {
      var forms = document.querySelectorAll('section.card.form');
      for (var i = 0; i < forms.length; i++) {
        if (forms[i].getAttribute('data-sd-dead') === '1') continue;
        var h3 = forms[i].querySelector('h3');
        if (h3 && h3.textContent.indexOf(DEAD_CARD_ANCHOR) !== -1) {
          forms[i].setAttribute('data-sd-dead', '1');
          forms[i].style.display = 'none';
        }
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  function centerDonePages() {
    try {
      var cards = document.querySelectorAll('.card.result');
      for (var i = 0; i < cards.length; i++) {
        var parent = cards[i].parentElement;
        if (!parent || parent.tagName !== 'MAIN' || !parent.classList.contains('content')) continue;
        var page = cards[i].closest('.page');
        if (page && !page.classList.contains('sd-done-center')) page.classList.add('sd-done-center');
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  /* ---------- ۴-پ) حذف مکانیک «تمرین راهنماییشده» — دستور کارفرما (موج ۱.۲۷.۱۵۵)
     + استثنای توتریال خلبان — دستور کارفرما (موج ۱.۲۷.۱۶۸) ----------
     کودک ۶ تا ۱۰ سال در بقیه تمرین‌ها با «🎓 تمرین راهنماییشده» و مودال
     «تمرین آزمایشی تمام شد!» روبه‌رو نمی‌شود؛ شروع، مستقیم روی دور اصلی است
     (اصل «شروع مستقیم»):
       (الف) در کارت آغاز (.card.intro) دکمه تمرینِ راهنماییشده و پاراگراف
             «بار اول است؟…» پنهان می‌شوند و دکمه «شروع» به‌جای آن برجسته می‌شود؛
       (ب) دفاع: اگر با هر مسیری کارت «تمرین آزمایشی تمام شد!» باز شد (کلیکِ
             پیش از لود تزریق)، یک‌بار دکمه اصلی‌اش فشار داده می‌شود تا کودک
             در مودال گیر نکند و مستقیم به دور اصلی برسد.
     موج ۱.۲۷.۱۶۸ — توتریال خلبان برگشت: برای این یک تمرین، دکمه تمرینِ
     راهنمای خودِ وندور و مودال پایانش دیده می‌شود و دفاعِ عبور از مودال خاموش
     است (تشخیص با pilotTutorialActive — عنوان صفحه معرفی با EX_NAMES.pilot و
     نشانه چسبنده sd-fa-pilot-tutorial در sessionStorage که با رسیدن به معرفی
     هر تمرینِ دیگر پاک می‌شود). فقط لایه نمایش با نشانه idempotent — هیچ
     باندل وندور دست نمی‌خورد. */
  var PRACTICE_LABEL = 'تمرین راهنمایی';
  var PRACTICE_HINT = 'بار اول است؟';
  var PRACTICE_DONE_ANCHOR = 'تمرین آزمایشی تمام شد';
  var PILOT_TUTORIAL_KEY = 'sd-fa-pilot-tutorial';

  function pilotTutorialActive() {
    try {
      var h = document.querySelector('.page h2, .page h1');
      if (h) {
        var title = h.textContent.trim();
        if (title === EX_NAMES.pilot) {
          sessionStorage.setItem(PILOT_TUTORIAL_KEY, '1');
          return true;
        }
        /* رسیدن به معرفی هر تمرینِ دیگر = توتریال خلبان تمام شده */
        for (var id in EX_NAMES) {
          if (EX_NAMES[id] === title) { sessionStorage.removeItem(PILOT_TUTORIAL_KEY); break; }
        }
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
    return sessionStorage.getItem(PILOT_TUTORIAL_KEY) === '1';
  }

  function hidePracticeFlow() {
    if (pilotTutorialActive()) return;
    try {
      var btns = document.querySelectorAll('.card.intro button');
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (b.getAttribute('data-sd-practice-dead') === '1') continue;
        if (b.textContent && b.textContent.indexOf(PRACTICE_LABEL) !== -1) {
          b.setAttribute('data-sd-practice-dead', '1');
          b.style.display = 'none';
          var row = b.closest('.row') || b.parentElement;
          if (row) {
            var rest = row.querySelectorAll('button.btn');
            for (var j = 0; j < rest.length; j++) {
              if (rest[j] !== b && rest[j].classList.contains('ghost')) {
                rest[j].classList.remove('ghost');
                rest[j].classList.add('primary');
              }
            }
          }
        }
      }
      var hints = document.querySelectorAll('.card.intro p.muted.small');
      for (var k = 0; k < hints.length; k++) {
        if (hints[k].getAttribute('data-sd-practice-dead') === '1') continue;
        if (hints[k].textContent && hints[k].textContent.indexOf(PRACTICE_HINT) !== -1) {
          hints[k].setAttribute('data-sd-practice-dead', '1');
          hints[k].style.display = 'none';
        }
      }
      var done = document.querySelectorAll('.card.result');
      for (var d = 0; d < done.length; d++) {
        var card = done[d];
        if (card.getAttribute('data-sd-practice-pass') === '1') continue;
        if (card.textContent && card.textContent.indexOf(PRACTICE_DONE_ANCHOR) !== -1) {
          card.setAttribute('data-sd-practice-pass', '1');
          var primary = card.querySelector('button.btn.primary, button.primary, button.btn');
          if (primary) primary.click();
        }
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  /* ---------- ۵) پین سطح شروع کودک — CL-1 سند نقد پله کودک (موج ۱.۲۷.۱۵۸؛ تکمیل موج ۱.۲۸.۱۴؛ باند میانه موج ۱.۲۸.۱۵) ----------
     برای کودکِ نشست‌دارِ ≤۷ سال («باند ≤۷» سند)، هنگام باز شدن صفحه تمرینِ دیپ‌لینک‌شده،
     سطح شروع همان تمرین در «وضعیت سطح خودش» وندور (levels در پروفایل synapse-dojo/v1)
     به min(مقدار فعلی، پین) کشیده می‌شود — فقط پایین‌کشیدن، هرگز بالا؛ پیشرفتِ درون‌بازیِ
     وندور دست نمی‌خورد و باندل وندور یک بایت تغییر نمی‌کند (اهرم الف سند، از لایه تزریق).
     سن از بافت پل می‌آید: sd-fa-boot.js پارامتر age= نشست/پاکت خانواده را پیش از بوت در
     کلید فضای‌نام خودمان (sd-fa-child-age) با مُهر زمانی نوشته است — اینجا فقط خوانده
     می‌شود و نبودِ سن یا کهنگیِ مُهر یعنی «بدون پین» (افت امن، نه نیمه‌پنهان).
     نقشه پین عین ردیف‌های «پین سطح X» سند است (§۲/§۳/§۴ — موج ۱.۲۷.۱۵۸/۱۶۷: ۱۴ تمرین)
     + تکمیل موج ۱.۲۸.۱۴ به دستور کارفرما («رو نردبان بقیه بازی ها هم کار کن»):
     هفت تمرینی که ردیف سندشان «آغاز = سطح ۱» دارد اما شروعِ پیش‌فرض وندورشان ۲ است
     (pairs/stories/vault/sorting/matrix/dots با شروع ۲) یا اصلاً ردیف سند نداشتند
     (path با شروع ۲) — بدون پین، کودکِ تازه‌کارِ ≤۷ سال نیمی از پله‌های آسانِ نردبان
     را از دست می‌داد؛ پین سطح ۱ همان «افزودن مراحل آسان‌تر» است، با اهرم خودِ وندور.
     + موج ۱.۲۸.۱۵ به دستور کارفرما («برو سراغ دیگر بازی ها و نردبان اون ها رو درست کن»):
     دو گشایش تازه — ① «تداخل رنگ‌ها» به نقشهٔ ≤۷ می‌آید (clash→۱): ردیف سند §۲-۶
     «پینِ ماندن روی ۱-۲ تا دقت ≥۸۰٪ دو جلسه» بود و هرگز اجرا نشده بود؛ پین ۱ یعنی هر
     نشست کودکِ کوچک از کفِ نردبان می‌آغازد و درونِ نشست همان‌طور که موفق می‌شود بالا
     می‌رود — عین فلسفهٔ بیست‌ویک پینِ موجود (شروعِ پیش‌فرض وندور clash خودش ۱ است، پس
     پین ۱ هرگز بالا نمی‌کشد؛ صرفاً پینِ ماندنِ هر نشست است). ② «باند میانهٔ ۸–۱۰ سال»:
     تا امروز کودک ۸–۱۰ ساله عین شروعِ بزرگسالِ وندور می‌گرفت — جدول باندل
     (استخراج موج ۱.۲۸.۱۵: span شروع ۴ / nonogram شروع ۳) بالاتر از «میانه» سند است
     (span میانه = ۳، nonogram میانه = ۲)؛ نقشهٔ میانه MID_START_LEVELS فقط این دو را
     پایین می‌کشد و بقیهٔ تمرین‌ها شروعِ وندورشان هم‌میانهٔ سند است و پین نمی‌گیرند.
     صداقت span: پین ≤۷ آن «۱» است اما کف باندل span=۳ — وندور در زمان خواندن به کفش
     کلمپ می‌کند و نتیجه «سه رقم» است؛ همان هدف سند («آغاز = سه رقم») پس پین ۱ می‌ماند
     (اگر روزی وندور کفش را پایین آورد، پین از خودش به‌کار می‌افتد).
     + موج ۱.۲۹.۰ («تکمیل نردبان بر اساس سن پروفایل» — ممیزی تناسب وندور): ممیزی ماشینی
     سه‌منبعیِ «هر تمرین وندور که پنجرهٔ مرکزش به ۷ سال یا پایین‌تر باز است یا بی‌پنجره
     (همه سنین) است، اگر شروع وندورش ۲ یا بالاتر باشد باید در نقشهٔ ≤۷ پین داشته باشد»
     تنها یک سوراخ یافت: «حساب سریع» (math) — پنجرهٔ مرکز ۷+، شروع وندور ۲ (±۱۵ با
     تفریق تا ۳۰) و بی‌پین؛ یعنی هفت‌ساله دقیقاً روی مرز پنجره، عین شروع بزرگسال می‌گرفت —
     عین گلایهٔ کارفرما «نردبانش مراحل اسون نداره». پین math→۱ یعنی آغاز از آسان‌ترین
     پلهٔ خودِ وندور (±۱۰)؛ صعود درون‌نشست با نردبان خود وندور آزاد است و حالت آرام
     (تایمر ×۱٫۴) هم برای ≤۷ فعاله. resources عمداً بی‌پین می‌ماند (تمرین ابزاری،
     نه درمانی — §۴-۹ سند نقد).
     نقشه کامل ≤۷ (۲۳ تمرین):
       digits→۲ · grid→۲ · binding→۱ · span→۱ · memoria→۱ · nonogram→۱ · tangram→۱ ·
       crackTheCode→۱ · game2048→۱ · towers→۱ · anagrams→۱ · rhythm→۱ ·
       swipePattern→۱ · tapSeq→۱ · (موج ۱.۲۸.۱۴) path→۱ · sorting→۱ · vault→۱ ·
       pairs→۱ · stories→۱ · matrix→۱ · dots→۱ · (موج ۱.۲۸.۱۵) clash→۱ ·
       (موج ۱.۲۹.۰) math→۱
     نقشه میانهٔ ۸–۱۰ (۲ تمرین): span→۳ · nonogram→۲
     «تثبیت» و «سقف مؤثر» و «پینِ ماندن» سطح نمی‌گیرند؛ reading هم طبق سند
     «نامناسب ۶ تا ۷ سال» و پنجرهٔ ۸+ پین نمی‌گیرد (در چیدمان آن باند جایگزین می‌شود).
     برای تمرین‌های هر دو نقشه، شروعِ پیش‌فرض وندور در سند بالاتر یا مساوی پین است
     (digits/grid شروع ۳، span شروع ۴ با کف ۳، memoria/nonogram شروع ۳، بقیه شروع ۱ یا ۲)
     — پس در نبودِ سطح، نشاندن پین هم «پایین‌کشیدنِ» شروع است نه بالا. اعمال یک‌بار در هر
     بارگذاری و هم‌زمان با ارزیابی همین IIFE (پیش از ارزیابی ماژول اصلی وندور) تا نخستین
     رندر پین‌خوان باشد. */
  var CHILD_AGE_KEY = 'sd-fa-child-age';
  var CHILD_AGE_TTL_MS = 24 * 60 * 60 * 1000;
  var CHILD_PIN_MAX_AGE = 7;
  var CHILD_MID_MIN_AGE = 8;
  var CHILD_MID_MAX_AGE = 10;
  var SD_PROFILE_KEY = 'synapse-dojo/v1';
  var PIN_START_LEVELS = {
    digits: 2, grid: 2, binding: 1, span: 1, memoria: 1, nonogram: 1, tangram: 1,
    crackTheCode: 1, game2048: 1, towers: 1, anagrams: 1, rhythm: 1,
    swipePattern: 1, tapSeq: 1,
    path: 1, sorting: 1, vault: 1, pairs: 1, stories: 1, matrix: 1, dots: 1,
    clash: 1, math: 1
  };
  var MID_START_LEVELS = { span: 3, nonogram: 2 };
  var startPinDone = false;

  function childAgeContextOf() {
    try {
      var raw = localStorage.getItem(CHILD_AGE_KEY);
      if (!raw) return null;
      var rec = JSON.parse(raw);
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
      if (!Number.isInteger(rec.age) || rec.age < 1) return null;
      if (typeof rec.at !== 'number' || !isFinite(rec.at) || (Date.now() - rec.at) > CHILD_AGE_TTL_MS) return null;
      return rec.age;
    } catch (e) { return null; }
  }

  /** خالص: سطح شروعِ پین‌شده تمرین برای سن داده‌شده؛ null یعنی «بدون پین».
      ≤۷ سال: نقشهٔ آغاز (۲۲ تمرین)؛ ۸–۱۰ سال: نقشهٔ میانه (موج ۱.۲۸.۱۵)؛ بالاتر: بدون پین */
  function pinStartLevelOf(exId, age) {
    if (!Number.isInteger(age) || age < 1) return null;
    var key = typeof exId === 'string' ? exId : '';
    if (age <= CHILD_PIN_MAX_AGE) {
      var pin = PIN_START_LEVELS[key];
      return Number.isInteger(pin) ? pin : null;
    }
    if (age <= CHILD_MID_MAX_AGE) {
      var mid = MID_START_LEVELS[key];
      return Number.isInteger(mid) ? mid : null;
    }
    return null;
  }

  /** خالص: فقط پایین‌کشیدن — سطح فعلی پایین‌تر از پین دست‌نخورده می‌ماند */
  function pinnedStartLevelOf(current, pin) {
    if (!Number.isInteger(current) || current < 1) return pin;
    return Math.min(current, pin);
  }

  function applyStartPin() {
    if (startPinDone) return;
    startPinDone = true;
    try {
      var sp = new URLSearchParams(location.search);
      var ex = sp.get('ex');
      if (!ex || !EX_NAMES[ex]) ex = sessionStorage.getItem('sd-ex-intent');
      if (!ex || !EX_NAMES[ex]) return;
      var pin = pinStartLevelOf(ex, childAgeContextOf());
      if (pin === null) return;
      var raw = localStorage.getItem(SD_PROFILE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      var target = (data.app === 'synapse-dojo' && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) ? data.data : data;
      if (!target.levels || typeof target.levels !== 'object' || Array.isArray(target.levels)) target.levels = {};
      var next = pinnedStartLevelOf(target.levels[ex], pin);
      if (next === target.levels[ex]) return;
      target.levels[ex] = next;
      localStorage.setItem(SD_PROFILE_KEY, JSON.stringify(data));
      document.documentElement.setAttribute('data-sd-start-pin', String(next));
    } catch (e) { /* پین هرگز جریان اپ را نمی‌شکند؛ رابط کامل خود وندور می‌ماند */ }
  }

  /* ---------- ۵-ب) حالت آرام کودک — فرمان «رنگ و شکل» کارفرما (موج ۱.۲۷.۱۶۷؛ باند ≤۷ موج ۱.۲۸.۱۶) ----------
     برای کودکِ نشست‌دارِ ≤۷ سال (فرمان: باند ۴-۵ ساله؛ موج ۱.۲۸.۱۶: هم‌سو با باند آغاز پین،
     هفت‌ساله‌ها هم تایمر ×۱٫۴ می‌گیرند)، settings.relaxed خودِ وندور
     («حالت آرام — زمان پاسخ بیشتر»، ضریب زمان ۱٫۴ در هسته وندور) روشن می‌شود تا
     تایمر تمرین‌ها — از جمله «رنگ و شکل» — ۴۰٪ بلندتر باشد. فقط روشن‌کردن؛ هرگز خاموش
     نمی‌کنیم (انتخاب والد/درمانگر محترم است). سن همان بافت بخش ۵ است (sd-fa-child-age)؛
     نبودِ سن یا کهنگیِ مُهر یعنی «بدون تغییر» (افت امن). یک‌بار در هر بارگذاری. */
  var CHILD_CALM_MAX_AGE = 7;

  function applyChildCalm() {
    try {
      if (document.documentElement.getAttribute('data-sd-calm') === '1') return;
      var age = childAgeContextOf();
      if (age === null || age > CHILD_CALM_MAX_AGE) return;
      var raw = localStorage.getItem(SD_PROFILE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      var target = (data.app === 'synapse-dojo' && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) ? data.data : data;
      if (!target.settings || typeof target.settings !== 'object' || Array.isArray(target.settings)) target.settings = {};
      document.documentElement.setAttribute('data-sd-calm', '1');
      if (target.settings.relaxed === true) return;
      target.settings.relaxed = true;
      localStorage.setItem(SD_PROFILE_KEY, JSON.stringify(data));
    } catch (e) { /* حالت آرام هرگز جریان اپ را نمی‌شکند */ }
  }

  /* ---------- ۶) کاتالوگ باشگاه — دو فرمان کارفرما (موج ۱.۲۷.۱۶۷) ----------
     (الف) «تو کاتالوگ باشگاه بخش نرو اسکور و بخش چالش روزانه رو حذف کن» — دو کارت منوی
        خانه وندور حذف می‌شوند: «چالش روزانه» (متن خود وندور: «چالش امروز #n»؛ شمارش روزانه
        عوض می‌شود، پس لنگر پیشوندی است) و «نرو اسکور» (متن خود وندور: «Neuro Score خود
        را بسنجید»؛ برچسب فارسی همان «سنجش عصبی» است و هر دو لنگر می‌آیند). متن‌محور روی
        <b> کارت، idempotent، display:none — چون ترتیب فرزندان منو را نمی‌شکند و گارد
        PROBE-GUARD (فرزند ۵ باشگاه/فرزند ۶ پیشرفت) پابرجا می‌ماند. اگر متن وندور روزی
        عوض شود، قاعده بی‌اثر می‌ماند و رابط کامل خود وندور نمایش داده می‌شود (افت امن).
     (ب) «باقی تمرین‌های بانک رو به باشگاه مغز بایند کن» — شانزده تمرین خودی مرکز (نام/گروه/
        مدت عین جدول ARCADE_GAMES در ره‌آکام مرکز؛ تک‌منبع نمایشی همین مانیفست است) روی
        صفحه «باشگاه» وندور به‌صورت کارت بومی .ex-card در گروه حوزه خودشان (۹ حوزه
        وندور: سرعت/توجه/کنترل/حافظه کاری/حافظه/فضایی/استدلال/حساب و خواندن/هماهنگی)
        تزریق می‌شوند؛ لمس هر کارت → همان تمرین در /arcade/<slug>/ (هم‌مبدأ، بدون توکن
        منفعل — نتیجه جلسه همان مسیر همیشگی ثبت می‌شود). تزریق در هر sweep بازبینی
        می‌شود چون صفحه باشگاه با هر ورود بازساخته می‌شود؛ نشانه data-sd-bank-card
        مانع کارِ دوباره است. نگاشت حوزه مرکز به حوزه وندور در BANK_DOMAIN_CLASS:
        attention→توجه · executive→کنترل · memory→حافظه · spatial-nback (ن-بک مکانی)→حافظه کاری ·
        visualmotor→هماهنگی · speed→سرعت · numeric→حساب و خواندن.
     (پ) «توتریال خلبان» — موج ۱.۲۷.۱۶۷ معرفی خلبان را یک‌خطی کرده بود؛ موج ۱.۲۷.۱۶۸
        به فرمان کارفرما «توتریال بازی خلبان رو برگردون» معرفی کامل وندور برای خلبان
        برگشت (آیکون/حوزه/توضیح بلند/روش بازی/مثال/نکته/چرا + دکمه تمرین راهنمای —
        استثنای بخش ۴-پ). سازوکار INTRO_SHORT_LINES دست‌نخورده می‌ماند اما نقشه‌اش
        خالی است (هیچ تمرینی کوتاه نمی‌شود) تا اگر روزی حکم دیگری آمد فقط ردیف اضافه شود. */
  var MENU_DEAD_CARDS = [
    { anchor: 'چالش امروز', why: 'چالش روزانه' },
    { anchor: 'چالش روزانه', why: 'چالش روزانه' },
    { anchor: 'Neuro Score', why: 'نرو اسکور' },
    { anchor: 'سنجش عصبی', why: 'نرو اسکور' }
  ];

  function menuCardLabelOf(card) {
    try {
      var b = card.querySelector('b');
      return b ? (b.textContent || '').trim() : '';
    } catch (e) { return ''; }
  }

  function hideMenuCards() {
    try {
      var menu = document.querySelector('main.content.menu') || document.querySelector('.content.menu');
      if (!menu) return;
      var cards = menu.querySelectorAll(':scope > button.menu-card');
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.getAttribute('data-sd-menu-dead') === '1') continue;
        var label = menuCardLabelOf(card);
        if (!label) continue;
        for (var j = 0; j < MENU_DEAD_CARDS.length; j++) {
          if (label.indexOf(MENU_DEAD_CARDS[j].anchor) !== -1) {
            card.setAttribute('data-sd-menu-dead', '1');
            card.setAttribute('data-sd-menu-dead-why', MENU_DEAD_CARDS[j].why);
            card.style.display = 'none';
            break;
          }
        }
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  /* مانیفست ۱۳ تمرین خودی (موج ۱۷۶: ۱۶−ترمز/ماهی/پیرامون) — نام/مدت عین ARCADE_GAMES (rehacom.js مرکز)؛ آیکون‌ها
     وکتور خطی خودمان به سبک اطلس بخش ۱؛ dom = گروه حوزه وندور */
  var BANK_GAMES = [
    { slug: 'alertness-fa', title: 'چراغ واکنش', dom: 'attention', min: 2, max: 4,
      icon: '<circle cx="12" cy="12" r="5" fill="' + A + '" fill-opacity=".35" stroke="none"/><circle cx="12" cy="12" r="5"/><path d="M12 4.6V3M19.4 12H21M4.6 12H3M17.6 6.4l1.1-1.1M6.4 6.4 5.3 5.3"/><path d="M9.4 19.6h5.2"/>' },
    { slug: 'vigilance-fa', title: 'نگهبان توجه', dom: 'attention', min: 6, max: 10,
      icon: '<path d="M12 3 19 6v6.2c0 4.4-3 7.4-7 8.8-4-1.4-7-4.4-7-8.8V6Z"/><path d="M12 8.6l1.3 2.7 3 .4-2.2 2.1.6 3-2.7-1.5-2.7 1.5.6-3-2.2-2.1 3-.4Z" fill="' + A + '" fill-opacity=".5" stroke="none"/>' },
    /* موج ۱.۲۷.۱۷۶ — ترمز/ماهی درخشان/نگاه پیرامون بازنشسته شدند و از مانیفست باشگاه کنار رفتند */
    { slug: 'spatial-nback-fa', title: 'حافظه مکان', dom: 'wm', min: 5, max: 10,
      icon: '<rect x="3.6" y="3.6" width="7" height="7" rx="1.4"/><rect x="13.4" y="3.6" width="7" height="7" rx="1.4"/><rect x="3.6" y="13.4" width="7" height="7" rx="1.4"/><rect x="13.4" y="13.4" width="7" height="7" rx="1.4" fill="' + A + '" fill-opacity=".5" stroke="none"/><rect x="13.4" y="13.4" width="7" height="7" rx="1.4"/>' },
    { slug: 'trail-fa', title: 'مسیر پیوند', dom: 'executive', min: 4, max: 8,
      icon: '<circle cx="5.2" cy="6.4" r="2.3"/><circle cx="18.8" cy="17.6" r="2.3"/><circle cx="12" cy="12" r="1.5" fill="' + A + '" stroke="none"/><path d="M7.1 7.9 10.7 10.9M13.4 13.2 16.9 16.1" stroke-dasharray="2.2 2"/>' },
    { slug: 'pursuit-rotor-fa', title: 'دنبال‌رو', dom: 'coordination', min: 2, max: 4,
      icon: '<circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="4.4" r="2" fill="' + A + '" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>' },
    { slug: 'pinball-recall-fa', title: 'آینه‌های پنهان', dom: 'memory', min: 5, max: 8,
      icon: '<path d="M6 4.6 10 10H2Z"/><path d="M18 19.4 14 14h8Z" fill="' + A + '" fill-opacity=".4" stroke="none"/><path d="M18 19.4 14 14h8Z"/><path d="M11.4 12.6 12.6 11.4" stroke="' + A + '"/>' },
    { slug: 'train-of-thoughts-fa', title: 'قطار افکار: مسیرگردان', dom: 'attention', min: 4, max: 10,
      icon: '<rect x="3.4" y="8.2" width="12.4" height="8" rx="2"/><path d="M15.8 10.6h2.8l2.8 3.2v2.4h-5.6"/><circle cx="7" cy="18.4" r="1.8"/><circle cx="12.4" cy="18.4" r="1.8"/><circle cx="18" cy="18.4" r="1.8"/><rect x="6.2" y="4.8" width="3" height="3.4" rx=".8" fill="' + A + '" stroke="none"/>' },
    { slug: 'schulte-table-fa', title: 'جدول شولته', dom: 'attention', min: 2, max: 4,
      icon: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="2"/><path d="M9.2 3.6v16.8M14.8 3.6v16.8M3.6 9.2h16.8M3.6 14.8h16.8" opacity=".5"/><path d="M11.4 12h2.8v3.6" stroke="' + A + '" stroke-width="1.9"/>' },
    { slug: 'rotating-schulte-fa', title: 'شولته چرخان', dom: 'attention', min: 3, max: 6,
      icon: '<circle cx="12" cy="12" r="8.4" stroke-dasharray="1.6 2.6"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="3.6" r="1.4" fill="' + A + '" stroke="none"/><path d="M12 12V8" stroke="' + A + '"/>' },
    { slug: 'baby-animal-fa', title: 'جفت‌یابی بچه‌جانوران', dom: 'memory', min: 2, max: 4,
      icon: '<rect x="3.4" y="6" width="8" height="11" rx="1.8"/><rect x="12.6" y="6" width="8" height="11" rx="1.8" fill="' + A + '" fill-opacity=".35" stroke="none"/><rect x="12.6" y="6" width="8" height="11" rx="1.8"/>' },
    { slug: 'frog-memory-fa', title: 'پرش قورباغه', dom: 'memory', min: 3, max: 5,
      icon: '<circle cx="7" cy="16.4" r="3.4"/><circle cx="17" cy="16.4" r="3.4"/><path d="M10.4 16.4h3.2" stroke-dasharray="2 2"/><circle cx="12" cy="7" r="2.6" fill="' + A + '" fill-opacity=".45" stroke="none"/><circle cx="12" cy="7" r="2.6"/>' },
    { slug: 'counting-boxes-fa', title: 'شمارش مکعب‌ها', dom: 'language', min: 3, max: 5,
      icon: '<rect x="3.6" y="13.4" width="7" height="7" rx="1.2"/><rect x="13.4" y="13.4" width="7" height="7" rx="1.2"/><rect x="8.5" y="4.4" width="7" height="7" rx="1.2" fill="' + A + '" fill-opacity=".4" stroke="none"/><rect x="8.5" y="4.4" width="7" height="7" rx="1.2"/>' },
    { slug: 'challenge-10-seconds-fa', title: 'توقف در ده ثانیه', dom: 'executive', min: 2, max: 4,
      icon: '<circle cx="12" cy="13.4" r="7"/><path d="M12 13.4V9.2" stroke="' + A + '" stroke-width="1.9"/><path d="M9.8 3.6h4.4M18.4 7l1.8-1.8"/>' }
  ];

  var BANK_DOMAIN_CLASS = {
    attention: 'domain-attention', executive: 'domain-executive', memory: 'domain-memory',
    wm: 'domain-wm', coordination: 'domain-coordination', speed: 'domain-speed',
    language: 'domain-language'
  };

  function faNumOf(n) {
    var FA = '۰۱۲۳۴۵۶۷۸۹';
    return String(n).replace(/[0-9]/g, function (d) { return FA[Number(d)]; });
  }

  function bankCardOf(g) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ex-card ex-card--own';
    b.setAttribute('data-sd-bank-card', g.slug);
    b.setAttribute('aria-label', g.title + ' — تمرین بانک مرکز');
    var icon = document.createElement('span');
    icon.className = 'ex-icon';
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + g.icon + '</svg>';
    var title = document.createElement('b');
    title.textContent = g.title;
    var small = document.createElement('small');
    small.className = 'muted';
    small.textContent = (g.min === g.max ? faNumOf(g.min) : faNumOf(g.min) + ' تا ' + faNumOf(g.max)) + ' دقیقه · بانک مرکز';
    b.appendChild(icon);
    b.appendChild(title);
    b.appendChild(small);
    b.addEventListener('click', function () {
      try { location.assign('/arcade/' + g.slug + '/'); } catch (e) { /* ناوبری نمایشی است */ }
    });
    return b;
  }

  function bindBankCards() {
    try {
      var groups = document.querySelectorAll('.domain-group');
      if (!groups.length) return;
      for (var i = 0; i < BANK_GAMES.length; i++) {
        var g = BANK_GAMES[i];
        var cls = BANK_DOMAIN_CLASS[g.dom];
        if (!cls) continue;
        for (var k = 0; k < groups.length; k++) {
          if (!groups[k].querySelector('.domain-title.' + cls)) continue;
          var grid = groups[k].querySelector('.ex-grid');
          if (grid && !grid.querySelector('[data-sd-bank-card="' + g.slug + '"]')) grid.appendChild(bankCardOf(g));
          break;
        }
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  var INTRO_SHORT_LINES = {};
  var INTRO_NAME_TO_ID = null;

  function exerciseIdByName(name) {
    if (!INTRO_NAME_TO_ID) {
      INTRO_NAME_TO_ID = {};
      for (var id in EX_NAMES) {
        if (Object.prototype.hasOwnProperty.call(EX_NAMES, id)) INTRO_NAME_TO_ID[EX_NAMES[id]] = id;
      }
    }
    return INTRO_NAME_TO_ID[name] || null;
  }

  function shortenIntro() {
    try {
      var cards = document.querySelectorAll('.card.intro');
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var h2 = card.querySelector('h2');
        if (!h2) continue;
        var name = (h2.textContent || '').trim();
        var exId = exerciseIdByName(name);
        if (!exId || !INTRO_SHORT_LINES[exId]) continue;
        if (card.getAttribute('data-sd-intro-short') === '1') continue;
        card.setAttribute('data-sd-intro-short', '1');
        var hideSel = ['.intro-icon', '.chip', '.how-box', '.example', '.tip', 'details.why', 'p.muted.small'];
        for (var j = 0; j < hideSel.length; j++) {
          var nodes = card.querySelectorAll(hideSel[j]);
          for (var k = 0; k < nodes.length; k++) nodes[k].style.display = 'none';
        }
        var ps = card.children;
        for (var m = 0; m < ps.length; m++) {
          var node = ps[m];
          if (node.tagName === 'P' && !node.classList.contains('tip') && !node.classList.contains('muted') && !node.classList.contains('sd-intro-short')) node.style.display = 'none';
        }
        var line = document.createElement('p');
        line.className = 'sd-intro-short';
        line.textContent = INTRO_SHORT_LINES[exId];
        if (h2.nextSibling) card.insertBefore(line, h2.nextSibling); else card.appendChild(line);
        var btns = card.querySelectorAll('button');
        for (var n = 0; n < btns.length; n++) {
          var t = (btns[n].textContent || '').indexOf('تمرین راهنمایی');
          if (t !== -1) { btns[n].style.display = 'none'; continue; }
          btns[n].classList.remove('ghost');
          btns[n].classList.add('primary');
        }
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      pinStartLevelOf: pinStartLevelOf,
      pinnedStartLevelOf: pinnedStartLevelOf,
      childAgeContextOf: childAgeContextOf,
      PIN_START_LEVELS: PIN_START_LEVELS,
      MID_START_LEVELS: MID_START_LEVELS,
      BANK_GAMES: BANK_GAMES,
      BANK_DOMAIN_CLASS: BANK_DOMAIN_CLASS,
      MENU_DEAD_CARDS: MENU_DEAD_CARDS,
      INTRO_SHORT_LINES: INTRO_SHORT_LINES
    };
  }

  if (IS_BROWSER) {
    applyStartPin();
    applyChildCalm();
  }

  var scheduled = false;

  /* ---------- ۱ش) طبل وکتور ریتم — موج ۱.۲۷.۱۷۴ (F-B5 گزارش تیم ب) ----------
     U+1F941 (طبل) تنها ایموجی رابط بی‌پوشش دسته «سرعت و هماهنگی حرکتی»: دو پد بازی
     ریتم دوطرفه و ردیف دموی معرفی‌اش. به اطلس سراسری نمی‌رود چون همان نویسه در
     استخر محرک «مورد متفاوت» (odd) هم هست و وکتوری‌شدن تک‌روته استخر، پاسخ درست
     را با سبک رندر لو می‌دهد؛ جابه‌جایی فقط روی دو ریشه رابط (پد + چیپ دمو)،
     idempotent با نشانه data-sd-ico و بدون دست‌زدن به هیچ محرکی. */
  var DRUM_CHAR = '\u{1F941}';
  var DRUM_SVG_BODY = '<ellipse cx="12" cy="6.9" rx="8" ry="2.9"/><path d="M4 6.9v6.7c0 1.8 3.6 3.2 8 3.2s8-1.4 8-3.2V6.9"/><path d="M5.9 4.5 3.6 20.4"/><path d="M18.1 4.5 20.4 20.4"/>';

  function drumSweep() {
    if (!IS_BROWSER) return;
    var roots = document.querySelectorAll('.rhythm-pad, .ex-row .ex-chip');
    for (var i = 0; i < roots.length; i++) {
      var el = roots[i];
      if (el.closest('[data-sd-ico]')) continue;
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
      var nodes = [];
      var tn;
      while ((tn = walker.nextNode())) {
        if ((tn.data || '').indexOf(DRUM_CHAR) >= 0) nodes.push(tn);
      }
      for (var j = 0; j < nodes.length; j++) {
        var data = nodes[j].data;
        var frag = document.createDocumentFragment();
        var last = 0;
        var idx = data.indexOf(DRUM_CHAR);
        while (idx >= 0) {
          if (idx > last) frag.appendChild(document.createTextNode(data.slice(last, idx)));
          var span = document.createElement('span');
          span.className = 'sd-ico';
          span.setAttribute('aria-hidden', 'true');
          span.setAttribute('data-sd-ico', '');
          span.innerHTML = svgOpen + DRUM_SVG_BODY + '</svg>';
          frag.appendChild(span);
          last = idx + DRUM_CHAR.length;
          idx = data.indexOf(DRUM_CHAR, last);
        }
        if (last < data.length) frag.appendChild(document.createTextNode(data.slice(last)));
        nodes[j].parentNode.insertBefore(frag, nodes[j]);
        nodes[j].parentNode.removeChild(nodes[j]);
      }
    }
  }

  /* ---------- ۱-م) وسیله‌های وکتور یک نگاه — موج ۱.۲۷.۱۷۶ (حکم کارفرما: «باید آیکون
     های وسیله ها خواناتر و قشنگ تر بشه») — محرک مرکزی «یک نگاه» دو ایموجی نقلیه است
     (U+1F697 ماشین · U+1F69A کامیون) که در فلش کوتاه مرکز صفحه و دکمه‌های انتخاب،
     خوانا نیستند. جابه‌جایی فقط‌ریشه (مرکز + دکمه‌های انتخاب + چیپ دموی معرفی)،
     با سیلوئت پرِ خطی هم‌سبک اطلس — ماشین کم‌ارتفاعِ باینه در برابر کامیون جعبه‌ای
     بلند در کسری از ثانیه بدون خطا از هم تشخیص‌پذیرند؛ غلتک‌ها با توپ سفید برای
     تمایز بیشتر. استخر محرک دست نمی‌خورد؛ فقط رندرِ رابط. عین الگوی طبل موج ۱۷۴:
     idempotent با data-sd-ico، بدون منطق بازی. */
  var VEHICLE_ROOTS = '.glance-center, .glance-choice, .ex-row .ex-chip';
  var CAR_CHAR = '\u{1F697}';
  var TRUCK_CHAR = '\u{1F69A}';
  var CAR_SVG = '<g stroke="none" fill="currentColor"><path d="M2.4 15.1v-2c0-1.6 1.1-3 2.7-3.3l1.5-.3 2-2.3c.6-.7 1.4-1 2.3-1h3.4c.8 0 1.6.3 2.2.9l2.4 2.5 2.2.5c1.5.3 2.5 1.6 2.5 3.1v1.9c0 .8-.6 1.4-1.4 1.4h-1.1a2.9 2.9 0 0 1-5.6.4h-4.7a2.9 2.9 0 0 1-5.6-.4H3.8c-.8 0-1.4-.6-1.4-1.4z"/><circle cx="7.4" cy="16.4" r="2.2"/><circle cx="16.6" cy="16.4" r="2.2"/><circle cx="7.4" cy="16.4" r="1" fill="#fff" opacity=".9"/><circle cx="16.6" cy="16.4" r="1" fill="#fff" opacity=".9"/></g>';
  var TRUCK_SVG = '<g stroke="none" fill="currentColor"><path d="M1.9 6.9c0-.8.7-1.5 1.5-1.5h8.9c.8 0 1.5.7 1.5 1.5v10H8.2a3.1 3.1 0 0 0-6.2 0h-.1c-.8 0-1.5-.7-1.5-1.5v-8.5z"/><path d="M13.8 9.9h3.6c.4 0 .9.2 1.2.5l2.7 2.8c.3.3.5.7.5 1.2v1.2c0 .8-.6 1.3-1.4 1.3h-.9a3.1 3.1 0 0 0-5.7 0V9.9z"/><path d="M15.2 10.9h2.4l2.3 2.4h-4.7v-2.4z" fill="#fff" opacity=".55"/><circle cx="5.1" cy="16.9" r="2.1"/><circle cx="16.7" cy="16.9" r="2.1"/><circle cx="5.1" cy="16.9" r="1" fill="#fff" opacity=".9"/><circle cx="16.7" cy="16.9" r="1" fill="#fff" opacity=".9"/></g>';

  function replaceCharInText(el, char, svgBody) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var tn;
    while ((tn = walker.nextNode())) {
      if ((tn.data || '').indexOf(char) >= 0) nodes.push(tn);
    }
    for (var j = 0; j < nodes.length; j++) {
      var data = nodes[j].data;
      var frag = document.createDocumentFragment();
      var last = 0;
      var idx = data.indexOf(char);
      while (idx >= 0) {
        if (idx > last) frag.appendChild(document.createTextNode(data.slice(last, idx)));
        var span = document.createElement('span');
        span.className = 'sd-ico';
        span.setAttribute('aria-hidden', 'true');
        span.setAttribute('data-sd-ico', '');
        span.innerHTML = svgOpen + svgBody + '</svg>';
        frag.appendChild(span);
        last = idx + char.length;
        idx = data.indexOf(char, last);
      }
      if (last < data.length) frag.appendChild(document.createTextNode(data.slice(last)));
      nodes[j].parentNode.insertBefore(frag, nodes[j]);
      nodes[j].parentNode.removeChild(nodes[j]);
    }
  }

  function vehicleSweep() {
    if (!IS_BROWSER) return;
    var roots = document.querySelectorAll(VEHICLE_ROOTS);
    for (var i = 0; i < roots.length; i++) {
      var el = roots[i];
      if (el.closest('[data-sd-ico]')) continue;
      replaceCharInText(el, CAR_CHAR, CAR_SVG);
      replaceCharInText(el, TRUCK_CHAR, TRUCK_SVG);
    }
  }

  function sweep(root) {
    if (scheduled) return;
    scheduled = true;
    (window.requestAnimationFrame || setTimeout)(function () {
      scheduled = false;
      try { brandPass(root || document.body); } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
      try { processElement(root || document.body); } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
      try { drumSweep(); } catch (e) { /* نمایشی است */ }
      try { vehicleSweep(); } catch (e) { /* نمایشی است */ }
      try { hideDeadCards(); } catch (e) { /* نمایشی است */ }
      try { centerDonePages(); } catch (e) { /* نمایشی است */ }
      try { hidePracticeFlow(); } catch (e) { /* نمایشی است */ }
      try { hideMenuCards(); } catch (e) { /* نمایشی است */ }
      try { bindBankCards(); } catch (e) { /* نمایشی است */ }
      try { shortenIntro(); } catch (e) { /* نمایشی است */ }
    });
  }

  /* ---------- ۲) خط آرام کارت نتیجه — حالت embed (تغییر ۳ دستور) ----------
     پایان بازی نباید کودک را با عدد/رکورد/سرعت تحت فشار بگذارد؛ آن اعداد مال
     درمانگرند (ناظرشان sd-fa-results.js مستقل از DOM می‌بیند). وقتی .card.result
     در embed ظاهر شد، یک خط آرام فارسی به‌عنوان نخستین فرزندش تزریق می‌شود.
     استایل در sd-fa-font.css (.sd-calm-line)؛ نشانه data-sd-calm تضمین
     یک‌بارِ تزریق به‌ازای هر کارت است — رندر دوباره کارت (دوباره/بعدی) کارت
     تازه‌ای بدون نشانه می‌سازد و همان یک خط را می‌گیرد. */
  var CALM_TEXT = 'آفرین! تمرین امروز تموم شد.';
  var calmScheduled = false;

  function injectCalmLine() {
    if (document.documentElement.getAttribute('data-sd-embed') !== '1') return;
    try {
      var cards = document.querySelectorAll('.card.result');
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.getAttribute('data-sd-calm') === '1') continue;
        card.setAttribute('data-sd-calm', '1');
        var line = document.createElement('p');
        line.className = 'sd-calm-line';
        line.textContent = CALM_TEXT;
        card.insertBefore(line, card.firstChild);
      }
    } catch (e) { /* نمایشی است؛ هرگز جریان اپ را نمی‌شکند */ }
  }

  function scheduleCalm() {
    if (calmScheduled) return;
    calmScheduled = true;
    (window.requestAnimationFrame || setTimeout)(function () {
      calmScheduled = false;
      injectCalmLine();
    });
  }

  var mo = null;
  if (IS_BROWSER) {
    mo = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.target && r.target.closest && r.target.closest('[data-sd-ico]')) continue;
        if (r.addedNodes && r.addedNodes.length) { sweep(document.body); scheduleCalm(); return; }
        if (r.type === 'characterData' && r.target && r.target.data && (mappedIn(r.target.data) || brandIn(r.target.data))) { sweep(document.body); return; }
      }
    });
  }

  function boot() {
    try { sweep(document.body); } catch (e) {}
    injectCalmLine();
    try {
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    startMenuProbe(); /* گارد لنگرها — یک روال زمان‌دار یک‌بار، پس از آن صفر هزینه */
    /* عنوان سند (بیرون body): SPA آن را پویا می‌نویسد — ناظر جدا روی head؛
       پس از جایگزینیِ ما عنوان دیگر برند ندارد ⇒ بدون حلقه */
    try {
      var moHead = new MutationObserver(function () {
        if (brandIn(document.title || '')) sweep(document.body);
      });
      moHead.observe(document.head, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    deepLink();
  }

  /* ---------- ۳ب) گارد لنگرهای شکننده — PROBE-GUARD (موج ۲۰۲۶-۱۲-۰۶) ----------
     ممیزی یکپارچه‌سازی نشان داد لنگر شکننده تنها، «شماره فرزند» است: قاعده
     «.content.menu > button.menu-card:nth-child(6)» در sd-fa-font.css کارت راه‌انداز
     «پیشرفت» را از راه جایگاه ششم می‌پوشاند؛ اگر بازسازی آینده وندور تعداد/ترتیب
     کارت‌های منو را عوض کند، همان قاعده کارت اشتباهی (مثلاً راه‌انداز باشگاه) را
     می‌پوشاند و کودک راه ورود به تمرین‌ها را گم می‌کند. بقیه پنهان‌سازی‌ها
     کلاس‌محورند و اگر کلاس‌ها در بازسازی جابه‌جا شوند خودبه‌خود بی‌اثر می‌شوند و
     کلیک‌های باتِ دیپ‌لینک متنی‌اند — برچسب تازه یعنی فقط «کاری نمی‌کنند».
     سازوکار این گارد (کوچک، idempotent، بدون شنونده ماندگار):
       ۱) قاعده nth-child پیش‌فرض خاموش است و فقط با نشانه data-sd-menu-probe="ok"
          روی <html> فعال می‌شود (قاعده هم‌تا در sd-fa-font.css همین شرط را دارد)؛
       ۲) یک روالِ زمان‌دارِ یک‌بار: تیک اول بی‌درنگ و سپس هر ۵۰۰ms تا سقف ۹۰ تیک
          (۴۵ ثانیه از بوت) فقط یک querySelectorAll سبک؛ با نخستین رندر
          main.content.menu ساختار راستی‌آزمایی می‌شود — فرزند پنجم باید کارت
          «باشگاه» و فرزند ششم کارت «پیشرفت» باشد (همان لنگرهای متن‌محور بات و
          جایگاهی که قاعده nth-child فرض می‌کند؛ ترتیب سازنده منو در باندل:
          board-prompt، برنامه امروز، چالش روزانه، سنجش عصبی، باشگاه، پیشرفت)؛
       ۳) تأیید → نشانه ok (پنهان‌سازی از آن پس فعال)؛ ناسازگاری یا نبودن منو تا
          پایان پنجره → console.warn ساختارمند (بدون alert؛ تک‌بار) و نشانه
          fail — قاعده تهاجمی هرگز روشن نمی‌شود و رابط کامل خود وندور نمایش داده
          می‌شود: افت امنِ «نمایش جایگزین»، نه نیمه‌پنهان؛
       ۴) پس از نخستین تصمیم، گارد برای همیشه می‌ایستد — هزینه جاری صفر.
       صفحات بدون منو (game.html/guide.html) از همان ابتدا رد می‌شوند تا هشدار بی‌مورد
       تولید نکنند. */
  var MENU_PROBE_ATTR = 'data-sd-menu-probe';
  var MENU_PROBE_TICKS = 90;      /* ۹۰ × ۵۰۰ms = ۴۵ ثانیه از بوت */
  var MENU_PROBE_INTERVAL = 500;
  var MENU_GYM_LABEL = 'باشگاه';
  var MENU_PROGRESS_LABEL = 'پیشرفت';
  var menuProbeFinished = false;

  function menuCardLabel(card) {
    try {
      var b = card.querySelector('b');
      return b ? b.textContent.trim() : '';
    } catch (e) { return ''; }
  }

  function menuProbeSkipPage() {
    /* صفحات وندور بدون نمای منو — قاعده nth-child آنجا ذاتاً بی‌اثر است */
    try { return /(?:game|guide)\.html$/.test(location.pathname); } catch (e) { return false; }
  }

  function menuProbeVerdict(menu) {
    try {
      var cards = menu.querySelectorAll('button.menu-card');
      if (!cards.length) return { ok: false, why: 'no button.menu-card children' };
      var gymIdx = -1, progIdx = -1;
      for (var i = 0; i < cards.length; i++) {
        var t = menuCardLabel(cards[i]);
        if (t === MENU_GYM_LABEL && gymIdx < 0) gymIdx = i;
        else if (t === MENU_PROGRESS_LABEL && progIdx < 0) progIdx = i;
      }
      var fifth = menu.children[4] || null;
      var sixth = menu.children[5] || null;
      var fifthOk = !!(fifth && fifth.classList.contains('menu-card') && gymIdx >= 0 && cards[gymIdx] === fifth);
      var sixthOk = !!(sixth && sixth.classList.contains('menu-card') && progIdx >= 0 && cards[progIdx] === sixth);
      if (fifthOk && sixthOk) return { ok: true, why: 'gym=child5 progress=child6 verified' };
      return { ok: false, why: 'menu shape mismatch: gymIdx=' + gymIdx + ' progIdx=' + progIdx +
        ' fifthIsGym=' + fifthOk + ' sixthIsProgress=' + sixthOk + ' menuCards=' + cards.length +
        ' children=' + menu.children.length };
    } catch (e) { return { ok: false, why: 'verdict error: ' + (e && e.message) }; }
  }

  function menuProbeWarn(kind, why) {
    /* تک‌بار و ساختارمند — جایگزین alert؛ برای واگردِ سریعِ ممیزی پس از بازسازی وندور */
    try {
      console.warn('[sd-fa-guard] menu-probe ' + kind + ' — nth-child(6) hiding stays off; vendor UI shown intact (safe fallback)',
        JSON.stringify({ kind: kind, why: why, page: location.pathname + location.search,
          htmlProbe: document.documentElement.getAttribute(MENU_PROBE_ATTR) }));
    } catch (e) { /* نمایشی است */ }
  }

  function menuProbeTick(tries) {
    if (menuProbeFinished) return;
    var menu = null;
    try { menu = document.querySelector('main.content.menu'); } catch (e) { /* نمایشی است */ }
    if (!menu) {
      if (tries < MENU_PROBE_TICKS) {
        setTimeout(function () { menuProbeTick(tries + 1); }, MENU_PROBE_INTERVAL);
        return;
      }
      menuProbeFinished = true;
      try { document.documentElement.setAttribute(MENU_PROBE_ATTR, 'timeout'); } catch (e2) { /* نمایشی است */ }
      menuProbeWarn('timeout', 'main.content.menu not rendered within ' + (MENU_PROBE_TICKS * MENU_PROBE_INTERVAL) + 'ms of boot');
      return;
    }
    menuProbeFinished = true;
    var v = menuProbeVerdict(menu);
    try { document.documentElement.setAttribute(MENU_PROBE_ATTR, v.ok ? 'ok' : 'fail'); } catch (e2) { /* نمایشی است */ }
    if (!v.ok) menuProbeWarn('mismatch', v.why);
  }

  function startMenuProbe() {
    if (menuProbeFinished || menuProbeSkipPage()) return;
    try { if (document.documentElement.getAttribute(MENU_PROBE_ATTR)) { menuProbeFinished = true; return; } } catch (e) { /* نمایشی است */ }
    menuProbeTick(0); /* تیک اول بی‌درنگ — منو ممکن است پیش از بوتِ ما رندر شده باشد */
  }

  /* ---------- ۳) لینک عمیق ?ex=<id> — فقط کلیک نمایشی ----------
     (فهرست EX_NAMES به بخش ۰ منتقل شد تا پرده قفل در ارزیابی IIFE بتواند نیت را
     بدون تکرار فهرست اعتبارسنجی کند.) */

  function reachedExercise(want) {
    try {
      var h = document.querySelector('.page h2, .page h1');
      return !!(h && h.textContent.trim() === EX_NAMES[want]);
    } catch (e) { return false; }
  }

  function deepLink() {
    var want = null;
    try {
      var sp = new URLSearchParams(location.search);
      want = sp.get('ex');
      if (want && EX_NAMES[want]) sessionStorage.setItem('sd-ex-intent', want);
      if (!want) want = sessionStorage.getItem('sd-ex-intent');
    } catch (e) { return; }
    if (!want || !EX_NAMES[want]) return;

    /* نیت ?ex= تا رسیدن به تمرین (یا پایان عمر صفحه) زنده می‌ماند — موج «بازی مستقیم»:
       کاربرِ اول‌بازدید باید از فرود/آنبوردینگ وندور عبور کند که بیش از ۲۰ ثانیه
       طول می‌کشد؛ تسلیمِ قدیمیِ ۴۰ دور نیت را دور می‌ریخت و «شروع تمرین» برایش
       بی‌اثر می‌شد. ریتم: ۴۰ دورِ نیم‌ثانیه‌ای، سپس آرام‌شدن به هر ۲ ثانیه. */
    var tries = 0;
    var delay = 500;
    var timer = null;
    var stopped = false;
    function stop() {
      stopped = true;
      if (timer) { clearTimeout(timer); timer = null; }
    }
    function tick() {
      if (stopped) return;
      tries += 1;
      var done = false;
      try {
        // اگر صفحه معرفی همان تمرین باز است → تمام (+ برداشتن پرده قفل)
        if (reachedExercise(want)) {
          sessionStorage.removeItem('sd-ex-intent');
          stop();
          closeSplash(); /* (الف) صفحه تمرین رسید — محو ~۱۸۰ms */
          return;
        }
        // اگر کارت تمرین دیده می‌شود → کلیک
        var card = null;
        var cards = document.querySelectorAll('.ex-card b');
        for (var i = 0; i < cards.length; i++) {
          if (cards[i].textContent.trim() === EX_NAMES[want]) { card = cards[i].closest('.ex-card'); break; }
        }
        if (card) {
          card.click();
          sessionStorage.removeItem('sd-ex-intent');
          stop();
          /* کلیک کارت در همان فریم صفحه معرفی تمرین را رندر می‌کند
             (replaceChildren هم‌زمان در سازنده صفحه ui-DI1-f8y7.js)؛ پرده با محوِ
             کوتاه هم‌زمان با همان رندر برداشته می‌شود. اگر به هر دلیل رندر نکرد،
             «هرگز گرفتنی نیست»: پرده به‌هرحال برمی‌دارد و باشگاه آرامِ embed دیده می‌شود. */
          setTimeout(closeSplash, 150);
          return;
        }
        // اگر در خانه هستیم → ورود به باشگاه
        var menu = document.querySelectorAll('.menu-card b');
        for (var j = 0; j < menu.length; j++) {
          if (menu[j].textContent.trim() === 'باشگاه') {
            menu[j].closest('.menu-card').click();
            done = true;
            break;
          }
        }
        if (!done) {
          // در نمای غیر خانه؟ فقط دکمه بازگشت «←» را می‌زنیم (نه دکمه‌های راهنما/تنظیمات)
          var btns = document.querySelectorAll('button');
          for (var k = 0; k < btns.length; k++) {
            if (btns[k].textContent.trim() === '←') { btns[k].click(); break; }
          }
        }
        // صفحه فرود (نام مهمان) → این دور کاری نمی‌کنیم؛ بعد از ورود کاربر ادامه می‌یابد
      } catch (e) { /* نمایشی است */ }
      if (stopped) return;
      if (tries >= 40) delay = 2000;
      timer = setTimeout(tick, delay);
    }
    timer = setTimeout(tick, delay);
  }

  if (IS_BROWSER) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
      boot();
    }
  }
})();
