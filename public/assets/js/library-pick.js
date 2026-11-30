// پیکر مدخل کتابخانهٔ مداخلات + مودال «مشاهدهٔ مرجع» — P0 «حلقهٔ بالینی» طرح ارتقای کتابخانه
// بودجهٔ بوت: این ماژول هیچ‌جا import استاتیک ندارد — فقط با import() داینامیک داخل هندلرها lazy می‌آید
// (الگوی lazyView در app.js و importهای داینامیک ۱۰۸۰/۱۴۳۵ در clinical-insights.js).
// رندر صفحهٔ مرجع مالِ views/intervention-library.js است (renderEntryReader) — این‌جا فقط مصرف می‌شود.
import { api } from './api.js';
import { el, icon, openModal, emptyState, skeletonState } from './ui.js';
import { fa } from './format.js';

// آستانهٔ کهنگی شش‌ماهه — هم‌قرارداد LIBRARY_STALE_AFTER_DAYS سرور و freshnessBadgeOf نما
export const LIBRARY_STALE_AFTER_DAYS = 180;

// ─── منطق خالص (مستقل از DOM — آزمون src/__tests__/front-library-pick-logic.test.ts) ───

/** متادیتای سطر پیکر مدخل — با هر دو شکل رکورد کار می‌کند:
 * آیتم پیشنهادگر (referencesCount/ageDays/stale از /api/library/suggest)
 * و رکورد کامل فهرست (references[] از /api/library/entries؛ بدون سن انتشار → بج کهنگی غایب، نه حدس).
 * versionLabel: نسخهٔ منتشرشده حکم دارد؛ غایب بودنش به نسخهٔ جاری برمی‌گردد. */
export function pickRowMeta(entry = null) {
  const e = entry ?? {};
  const refsRaw = Number(e.referencesCount);
  // شمار ارجاع:referencesCount پیشنهادگر حکم دارد؛ وگرنه طول references رکورد کامل
  const refsCount = Number.isFinite(refsRaw)
    ? refsRaw
    : Array.isArray(e.references) ? e.references.length : 0;

  const verRaw = Number(e.publishedVersion ?? e.version);
  const versionLabel = `نسخهٔ v=${fa(Number.isFinite(verRaw) && verRaw > 0 ? verRaw : 1)}`;

  // کهنگی: stale پاسخ سرور حکم دارد؛ وگرنه از ageDays یا publishedAt (هم‌فرمول ageDaysOf سرور)؛
  // هیچ‌کدام نبود → بج ساخته نمی‌شود (بدون دادهٔ ساختگی)
  let ageDays = null;
  if (e.ageDays != null && String(e.ageDays).trim() !== '') {
    const n = Number(e.ageDays);
    if (Number.isFinite(n) && n >= 0) ageDays = n;
  } else if (e.publishedAt) {
    const ms = Date.now() - Date.parse(e.publishedAt);
    if (Number.isFinite(ms)) ageDays = Math.max(0, Math.floor(ms / 86400000));
  }
  const hasAge = ageDays != null;
  const isStale = e.stale === true || (hasAge && ageDays > LIBRARY_STALE_AFTER_DAYS);
  let badge = null;
  if (isStale) {
    badge = { label: `کهنه — بیش از ${fa(LIBRARY_STALE_AFTER_DAYS)} روز از انتشار`, cls: 'badge--warning' };
  } else if (e.stale === false || hasAge) {
    badge = { label: hasAge ? `به‌روز — ${fa(Math.round(ageDays))} روز از انتشار` : 'به‌روز', cls: 'badge--success' };
  }

  return {
    title: String(e.title ?? ''),
    versionLabel,
    refsCount,
    badge,
    key: e.key ?? null,
    targetKey: e.targetKey ?? null
  };
}

/** شکل addCard در cardListEditor (plan-cards.js) برای کارت مرجعِ کتابخانه — نام فیلد camelCase
 * (entryKey) قراردادِ همان‌جاست؛ collect() ویرایشگر هنگام ذخیره آن را به entry_key سیم سرور می‌برد.
 * متن کارت = عنوان مدخل در لحظهٔ درج (اسنپ‌شات — هم‌الگوی کارت آماده)، نوع همیشه instruction. */
export function entryCardPayload(entry = null) {
  const e = entry ?? {};
  return { type: 'instruction', text: String(e.title ?? ''), linkId: null, entryKey: e.key ?? null };
}

/** مقصد لینک «همهٔ مدخل‌های این هدف» در جعبهٔ پیشنهاد مسیر — شکل واحد هش کتابخانه با فیلتر هدف */
export function entryTargetHash(targetKey = null) {
  const key = String(targetKey ?? '').trim();
  return key ? `#/library?target=${encodeURIComponent(key)}` : '#/library';
}

// ─── مودال «مشاهدهٔ مرجع»: مودال خالی → fetch by-key → renderEntryReader (import داینامیک) ───
// ۴۰۴ = پیوند کهنه/مدخل حذف‌شده → پیام نرم در بدنهٔ مودال (هم‌الگوی openLibraryEntryFeedback در clinical-insights)
export function openEntryReaderByKey(key, { contextBack = null } = {}) {
  const clean = String(key ?? '').trim();
  if (!clean) return;

  const container = el('div', { class: 'lib-reader-host' });
  const { close } = openModal({
    title: 'مشاهدهٔ مرجع کتابخانهٔ مداخلات',
    wide: true,
    body: container
  });

  async function load() {
    container.replaceChildren(skeletonState('cards', 2));
    let entry = null;
    try {
      const res = await api.get(`/api/library/entries/by-key/${encodeURIComponent(clean)}`);
      entry = res?.data ?? null;
    } catch (err) {
      if (!container.isConnected) return; // مودال در میانهٔ fetch بسته شده
      container.replaceChildren(emptyState({
        iconName: 'alert',
        title: err?.status === 404 ? 'مدخل یافت نشد' : 'نمایش مرجع ناموفق بود',
        hint: err?.status === 404 ? 'پیوند کارت کهنه است — مدخل حذف یا بازنویسی شده. کارت در جلسه به‌عنوان متن آزاد می‌ماند.' : err?.message ?? '',
        actionLabel: 'تلاش مجدد',
        onAction: load
      }));
      return;
    }
    if (!entry?.id) {
      if (!container.isConnected) return;
      container.replaceChildren(emptyState({ iconName: 'alert', title: 'مدخل یافت نشد', hint: 'پیوند کارت کهنه است.' }));
      return;
    }
    if (!container.isConnected) return;
    try {
      const { renderEntryReader } = await import('./views/intervention-library.js'); // ماژول کتابخانه lazy — الگوی lazyView
      if (!container.isConnected) return;
      renderEntryReader(entry, { container, contextBack: contextBack ?? (() => close()) });
    } catch (err) {
      if (!container.isConnected) return;
      container.replaceChildren(emptyState({ iconName: 'alert', title: 'نمایش مرجع ناموفق بود', hint: err?.message ?? '' }));
    }
  }
  load();
}

// ─── پیکر مدخل کتابخانه — هم‌الگوی openExercisePicker/openRecentCardsPicker ───
// fetch فقط روی باز شدن مودال (یک درخواست status=published؛ سقف صفحهٔ سرور ۱۰۰)؛
// جستجوی عنوان سمت کلاینت روی همان صفحه فیلتر می‌کند — بدون هجوم درخواست با هر حرف.
// opts.targetKey اگر داده شود پیش‌فیلتر هدف است (خوراک «افزودن مرجع برای همین هدف»).
export function openLibraryEntryPicker({ onPick, targetKey = '' } = {}) {
  const preTarget = String(targetKey ?? '').trim();
  const listBox = el('div', { class: 'expick-list' });
  const search = el('input', { class: 'input', placeholder: 'جستجوی عنوان یا کلید مدخل…' });
  let all = [];
  let q = '';

  function visible() {
    if (!q) return all;
    return all.filter((e) =>
      String(e.title ?? '').includes(q)
      || String(e.key ?? '').includes(q)
      || String(e.targetTitle ?? '').includes(q));
  }

  function render() {
    const items = visible();
    if (!items.length) {
      listBox.replaceChildren(emptyState({
        iconName: 'search',
        title: all.length ? 'مدخلی با این عبارت پیدا نشد' : 'مدخل منتشرشده‌ای نیست',
        hint: all.length
          ? 'عبارت را تغییر دهید.'
          : preTarget
            ? 'برای این هدف هنوز مدخلی منتشر نشده — می‌توانید از نمای «کتابخانهٔ مداخلات» مدخل بسازید.'
            : 'از نمای «کتابخانهٔ مداخلات» اول مدخل بسازید و منتشر کنید.'
      }));
      return;
    }
    listBox.replaceChildren(...items.map((entry) => {
      const meta = pickRowMeta(entry);
      return el('div', { class: 'expick-row' },
        el('div', { class: 'expick-row__main' },
          el('b', { class: 'expick-row__title' }, meta.title || entry.key),
          el('div', { class: 'expick-row__meta' },
            el('span', { class: 'badge badge--neutral' }, meta.versionLabel),
            el('span', { class: 'badge badge--neutral' }, `${fa(meta.refsCount)} ارجاع`),
            meta.badge ? el('span', { class: `badge ${meta.badge.cls}` }, meta.badge.label) : null,
            entry.targetTitle ? el('span', { class: 'badge badge--neutral' }, icon('target', 11), entry.targetTitle) : null,
            el('span', { class: 'cell-sub' }, entry.key))),
        el('button', { class: 'btn btn--soft btn--sm', type: 'button',
          title: 'افزودن کارت مرجع به جلسه — پیوند زنده به مدخل',
          onclick: () => { onPick?.(entry); close(); } }, icon('plus', 13), 'انتخاب'));
    }));
  }

  search.addEventListener('input', () => { q = search.value.trim(); render(); });

  const targetNote = preTarget
    ? el('div', { class: 'cell-sub' }, 'پیش‌فیلتر فعال: فقط مدخل‌های منتشرشدهٔ همین هدف — برای همهٔ هدف‌ها، پیش‌فیلتر را بردارید.')
    : null;

  const { close } = openModal({
    title: 'انتخاب مرجع از کتابخانهٔ مداخلات',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      search,
      targetNote,
      listBox)
  });

  listBox.replaceChildren(skeletonState('list', 5));
  const qs = new URLSearchParams({ status: 'published', page: '1', page_size: '100' });
  if (preTarget) qs.set('target_key', preTarget);
  api.get(`/api/library/entries?${qs.toString()}`).then((res) => {
    all = res.data?.items ?? [];
    render();
  }).catch((err) => {
    listBox.replaceChildren(emptyState({
      iconName: 'alert',
      title: 'بارگذاری مدخل‌ها ناموفق بود',
      hint: err?.message ?? '',
      actionLabel: 'تلاش مجدد',
      onAction: () => openLibraryEntryPicker({ onPick, targetKey: preTarget })
    }));
  });
}
