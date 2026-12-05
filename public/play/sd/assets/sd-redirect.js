/*
  sd-redirect.js — پرش از مسیر یکنواخت /arcade/sd-<id>-fa/ به دیپ‌لینک SPA وندور (موج ۱.۲۷.۱۳۷؛ بازنشانه‌گذاری موج ۱.۲۷.۱۳۹)
  سشن درمانگر لینک «/arcade/sd-<id>-fa/?bridge=<token>&ai=<i>» می‌سازد؛ این اسکریپت هم‌مبدأ
  همان پرس‌وجو را حفظ می‌کند و به SPA با ex=<id> و slug=sd-<id>-fa می‌رود — بدون اسکریپت inline (CSP 'self').
  چرا SPA و نه game.html: قالب game.html وندور در این مخزن بدنه ندارد (<!--seo-body--> جایگزین pipeline وندور نشده
  و صفحهٔ خالی می‌ماند) — هدف، دیپ‌لینک SPA با intent ?ex= است؛ sd-fa-ui.js نیت را در sessionStorage نگه می‌دارد
  و با کلیک مصنوعی روی کارت همان تمرین در باشگاه، نمای تمرین را داخل خود SPA باز می‌کند.
*/
(function () {
  'use strict';
  var script = document.currentScript;
  var ex = script && script.getAttribute('data-ex') ? String(script.getAttribute('data-ex')) : '';
  if (!ex || !/^[a-zA-Z0-9]{1,32}$/.test(ex)) {
    try { document.body.textContent = 'تمرین سیناپس‌دوجو یافت نشد — شناسهٔ نامعتبر.'; } catch (e) {}
    return;
  }
  var search = String(window.location.search || '');
  var target = '/play/sd/?ex=' + encodeURIComponent(ex) + '&locale=fa'
    + search.replace(/^\?/, '&')
    + '&slug=' + encodeURIComponent('sd-' + ex + '-fa');
  /* پارامترهای embed/theme به‌همراه بقیهٔ پرس‌وجو به‌صورت passthrough حفظ می‌شوند
     (کل search عیناً به هدف چسبانده می‌شود)؛ این دو خط فقط دفاعی‌اند تا اگر روزی
     پرس‌وجوی اصلی ناقص بود، هدف همیشه این دو نشانه را داشته باشد — بدون اثر بر منطق پرش. */
  var plainSearch = search.replace(/^\?/, '');
  if (/(?:^|&)embed=1(?:&|$)/.test(plainSearch) && !/(?:\?|&)embed=1(?:&|$)/.test(target)) {
    target += '&embed=1';
  }
  if (/(?:^|&)theme=dark(?:&|$)/.test(plainSearch) && !/(?:\?|&)theme=dark(?:&|$)/.test(target)) {
    target += '&theme=dark';
  }
  try { window.location.replace(target); } catch (e) { window.location.href = target; }
})();
