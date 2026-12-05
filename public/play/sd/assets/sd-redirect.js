/*
  sd-redirect.js — پرش از مسیر یکنواخت /arcade/sd-<id>-fa/ به صفحهٔ تمرین وندور (موج ۱.۲۷.۱۳۷)
  سشن درمانگر لینک «/arcade/sd-<id>-fa/?bridge=<token>&ai=<i>» می‌سازد؛ این اسکریپت هم‌مبدأ
  همان پرس‌وجو را حفظ می‌کند و به game.html با ex=<id> و slug=sd-<id>-fa می‌رود — بدون اسکریپت inline (CSP 'self').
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
  var target = '/play/sd/game.html?ex=' + encodeURIComponent(ex) + '&locale=fa'
    + search.replace(/^\?/, '&')
    + '&slug=' + encodeURIComponent('sd-' + ex + '-fa');
  try { window.location.replace(target); } catch (e) { window.location.href = target; }
})();
