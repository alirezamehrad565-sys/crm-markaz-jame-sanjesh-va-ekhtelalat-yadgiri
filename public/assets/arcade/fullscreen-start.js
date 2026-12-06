/*
  شروع تمام‌صفحه برای شش بازی زندهٔ آرکید — موج ۱٫۲۷٫۱۴۱
  اگر نشانی پل (bridge) یا پرچم fs=1 در نشانی بود، نخستین لمس/کلید صفحه را تمام‌صفحه می‌کند؛
  درون قالب بازی (iframe) کاری نمی‌کند — تمام‌صفحه با پخش‌کنندهٔ درون‌اپی خودِ مرکز است؛
  مگر پرچم صریح fs=1 بیاید که لینک مستقیمِ کودک است. بدون وابستگی؛ هیچ چیزی صادر نمی‌شود.
*/
(function () {
  'use strict';
  var params = new URLSearchParams(window.location.search);
  var bridged = (params.get('bridge') || '').length > 0;
  var forced = params.get('fs') === '1';
  if (!bridged && !forced) { return; }
  if (window.self !== window.top && !forced) { return; }
  var go = function () {
    document.removeEventListener('pointerdown', go, true);
    document.removeEventListener('keydown', go, true);
    var el = document.documentElement;
    if (el.requestFullscreen) { el.requestFullscreen().catch(function () {}); }
  };
  document.addEventListener('pointerdown', go, true);
  document.addEventListener('keydown', go, true);
})();
