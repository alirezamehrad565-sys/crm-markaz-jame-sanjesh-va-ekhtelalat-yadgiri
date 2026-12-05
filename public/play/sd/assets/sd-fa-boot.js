/*
  sd-fa-boot.js — بوت فارسی برای نسخهٔ وندورشدهٔ Synapse-Dojo
  پیش از ماژول اصلی اجرا می‌شود و زبان رابط را روی «fa» قفل می‌کند.
  سازوکار اپ: پروفایل JSON خام در کلید localStorage «synapse-dojo/v1» ذخیره
  می‌شود و settings.lang آن پس از بوت اعتبارسنجی و بارگذاری می‌شود؛ پارامتر
  ?lang= فقط در اولین بازدید (پروفایل خالی) پذیرفته می‌شود. ما پیش از بوت
  همین کلید را تنظیم می‌کنیم تا fa در همهٔ حالت‌ها برنده شود. بدون منطق بازی.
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
})();
