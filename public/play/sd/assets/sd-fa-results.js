/*
  sd-fa-results.js — ناظر نتیجهٔ وندور سیناپس‌دوجو برای موتور ثبت نتایج arcade (موج ۱.۲۷.۱۳۷)
  صفر تغییر در اپ وندور؛ این اسکریپت فقط نوشتن‌های پروفایل localStorage «synapse-dojo/v1» را می‌بیند.
  - توکن پل (?bridge=) از مسیر جلسهٔ درمانگر می‌آید؛ بدون توکن (اجرای مستقل) کاملاً منفعل است — صفر تماس arcade.
  - هر «run» تازهٔ وندور ({ex, date, score, detail}) → ArcadeBridge.report با اسلاگ «sd-<ex>-fa»؛
    duration را خود پل از begin() تا report() می‌سنجد و رکورد «ناتمام» را هم پل در pagehandle می‌فرستد.
  - سطح تمرین از levels[ex] پروفایل (بلافاصله پس از run ثبت می‌شود؛ گزارش ۶۰۰ms تعویق می‌خورد تا هر دو ذخیره برسند).
  - buildPayload خالص و صادره برای آزمون — همان الگوی هفت‌بازی موج ۱.۲۷.۱۳۳.
  قراردادها: src/domain/games/arcade-schema.ts (شاخهٔ sd-) و docs/games/SD-RESULTS-BRIDGE.fa.md
  موج ۱.۲۷.۱۷۷ — «ثبت نسخه و بافت» (W1 ساده‌شدهٔ سند بازبینی دور ۸، تصمیم D4):
  - age_years از بافت پل (کلید sd-fa-child-age با TTL ۲۴ ساعت؛ همان منبع پین بخش ۵ sd-fa-ui.js) پر می‌شود؛
    بیرون باند اسکیمای ۳..۱۵ امن افت می‌کند (نال) — صفر تغییر در اپ وندور.
  - sd_protocol_version=1 (پین‌مپ + سیاست حالت آرام اجباری + پین حساب سریع) و sd_relaxed
    (شرط تفسیر پنجرهٔ آرام ×۱٫۴) به سنجه‌ها می‌آیند.
*/
(function () {
  'use strict';

  var PROFILE_KEY = 'synapse-dojo/v1';
  var MAX_SCORE = 3000000;
  var MAX_LEVEL = 16;
  var MAX_DETAIL = 160;
  var POLL_MS = 800;
  var SETTLE_MS = 600;
  /* بافت سن پل — همان کلید و TTL بخش ۵ sd-fa-ui.js؛ اینجا فقط خوانده می‌شود */
  var CHILD_AGE_KEY = 'sd-fa-child-age';
  var CHILD_AGE_TTL_MS = 24 * 60 * 60 * 1000;

  function clampInt(v, min, max) {
    if (typeof v !== 'number' || !isFinite(v)) return null;
    var n = Math.round(v);
    if (n < min || n > max) return null;
    return n;
  }

  /** خالص: تبدیل run وندور به بارنامهٔ arcade؛ null یعنی «گزارش نکن» */
  function buildPayload(input) {
    var data = input || {};
    var ex = typeof data.ex === 'string' ? data.ex.trim() : '';
    if (!ex || !/^[a-zA-Z0-9]{1,32}$/.test(ex)) return null;
    var score = clampInt(Number(data.score), 0, MAX_SCORE);
    var detail = typeof data.detail === 'string' ? data.detail.trim().slice(0, MAX_DETAIL) : '';
    if (score === null || detail === '') return null;
    var level = clampInt(Number(data.level), 1, MAX_LEVEL);
    var metrics = { sd_detail: detail, sd_protocol_version: 1 };
    if (level !== null) metrics.sd_level = level;
    /* sd_relaxed فقط با ورودی بولی ثبت می‌شود؛ نبودِ پروفایل یعنی حذف کلید نه مقدار ساختگی */
    if (data.relaxed === true || data.relaxed === false) metrics.sd_relaxed = data.relaxed;
    return {
      schema_version: 1,
      game_slug: 'sd-' + ex + '-fa',
      level_index: level,
      end_state: 'completed',
      score_raw: score,
      /* موج ۱.۲۷.۱۷۷ — سن از بافت پل؛ بیرون باند ۳..۱۵ اسکیما امن افت می‌کند (نال) */
      age_years: clampInt(Number(data.age), 3, 15),
      /* پل خودش duration_ms را با ساعت begin() بازنویسی می‌کند؛ صفر یعنی «نامعلوم» */
      duration_ms: 0,
      metrics: metrics
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { buildPayload: buildPayload };
  }

  /* محیط بدون DOM (تست Node) — ادامه فقط در مرورگر */
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }

  var bridge = window.ArcadeBridge || null;
  var params = (function () {
    try {
      var out = {};
      var q = String(window.location.search || '').replace(/^\?/, '');
      var parts = q ? q.split('&') : [];
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var eq = parts[i].indexOf('=');
        var k = eq === -1 ? parts[i] : parts[i].slice(0, eq);
        var v = eq === -1 ? '' : parts[i].slice(eq + 1);
        try { out[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e2) { out[k] = v; }
      }
      return out;
    } catch (e) { return {}; }
  })();

  var currentEx = typeof params.ex === 'string' ? params.ex.trim() : '';
  var token = typeof params.bridge === 'string' && params.bridge ? params.bridge : null;
  /* بدون توکن یا بدون تمرین مشخص، ناظر کاری نمی‌کند — اجرای مستقل دست‌نخورده می‌ماند */
  if (!token || !currentEx || !bridge || typeof bridge.report !== 'function') return;

  function readProfile() {
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var target = data;
      if (data && typeof data === 'object' && !Array.isArray(data) && data.app === 'synapse-dojo' && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
        target = data.data;
      }
      return target && typeof target === 'object' && !Array.isArray(target) ? target : null;
    } catch (e) {
      return null;
    }
  }

  /* امضای وضعیت: آخرین run همین تمرین + طول کل runs؛ تغییرش یعنی «تکمیل تازه» */
  function signatureOf(profile) {
    var runs = profile && Array.isArray(profile.runs) ? profile.runs : [];
    var last = null;
    for (var i = runs.length - 1; i >= 0; i--) {
      var r = runs[i];
      if (r && typeof r === 'object' && r.ex === currentEx) { last = r; break; }
    }
    if (!last) return null;
    return runs.length + ':' + String(last.date) + ':' + String(last.score) + ':' + String(last.detail).slice(0, 40);
  }

  /* موج ۱.۲۷.۱۷۷ — بافت سن پل (همان منبع پین بخش ۵ sd-fa-ui.js): کلید خودمان با مُهر زمانی؛
     نبودِ سن یا کهنگیِ مُهر یعنی null — خط پایه بی‌سن صادقانه «بی‌سن» می‌ماند */
  function childAgeContext() {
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

  /* موج ۱.۲۷.۱۷۷ — حالت آرام ثبت‌شدهٔ پروفایل وندور (شرط تفسیر پنجرهٔ ×۱٫۴):
     از موج ۱۷۶ بوت روی true می‌نویسد؛ اگر درمانگر/والد در تنظیمات خود وندور خاموشش کند،
     نتیجهٔ همان نشست با sd_relaxed=false ثبت می‌شود — نه در گزارش بی‌مهر */
  function relaxedOf(profile) {
    try {
      var st = profile && profile.settings;
      return !!(st && typeof st === 'object' && !Array.isArray(st) && st.relaxed === true);
    } catch (e) { return false; }
  }

  var baseline = signatureOf(readProfile());
  var reported = {};
  var settleTimer = null;

  function reportLatest() {
    settleTimer = null;
    var profile = readProfile();
    if (!profile) return;
    var runs = Array.isArray(profile.runs) ? profile.runs : [];
    var last = null;
    for (var i = runs.length - 1; i >= 0; i--) {
      var r = runs[i];
      if (r && typeof r === 'object' && r.ex === currentEx) { last = r; break; }
    }
    if (!last) return;
    var sig = signatureOf(profile);
    if (sig === null || sig === baseline || reported[sig]) return;
    var level = clampInt(Number(profile.levels && profile.levels[currentEx]), 1, MAX_LEVEL);
    var payload = buildPayload({
      ex: currentEx,
      score: last.score,
      detail: last.detail,
      level: level,
      age: childAgeContext(),
      relaxed: relaxedOf(profile)
    });
    if (!payload) return;
    reported[sig] = true;
    try { bridge.report(payload); } catch (e) { /* گزارش نتیجه هرگز بازی را نمی‌شکند */ }
  }

  function scheduleCheck() {
    if (settleTimer) return;
    settleTimer = window.setTimeout(reportLatest, SETTLE_MS);
  }

  function checkNow() {
    var sig = signatureOf(readProfile());
    if (sig !== null && sig !== baseline && !reported[sig]) scheduleCheck();
  }

  /* نوشتن پروفایل توسط اپ را بی‌درنگ ببین (بدون تغییر کد اپ) */
  try {
    var nativeSetItem = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function (key, value) {
      var out = nativeSetItem(key, value);
      if (key === PROFILE_KEY) scheduleCheck();
      return out;
    };
  } catch (e) { /* iframes/حافظهٔ محدود — نظرسنجی جبران می‌کند */ }

  window.setInterval(checkNow, POLL_MS);
  try {
    if (typeof bridge.begin === 'function') bridge.begin();
  } catch (e2) { /* پل نبودن begin را تحمل می‌کند */ }
})();
