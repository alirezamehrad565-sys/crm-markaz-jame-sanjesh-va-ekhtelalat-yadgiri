// پیکر مدخل کتابخانهٔ مداخلات + مودال «مشاهدهٔ مرجع» — P0 «حلقهٔ بالینی» طرح ارتقای کتابخانه
// بودجهٔ بوت: این ماژول هیچ‌جا import استاتیک ندارد — فقط با import() داینامیک داخل هندلرها lazy می‌آید
// (الگوی lazyView در app.js و importهای داینامیک ۱۰۸۰/۱۴۳۵ در clinical-insights.js).
// رندر صفحهٔ مرجع مالِ views/intervention-library.js است (renderEntryReader) — این‌جا فقط مصرف می‌شود.
import { api } from './api.js';
import { el, icon, openModal, emptyState, skeletonState, toast } from './ui.js';

// ─── منطق خالص (مستقل از DOM — آزمون src/__tests__/front-library-pick-logic.test.ts) ───

/** متادیتای سطر پیکر مدخل — قرارداد ساده برای درمانگر: فقط عنوان و کلیدهای مسیر.
 * بج نسخه/کهنگی و شمار ارجاع از رندرها حذف شد — درمانگر با عنوان و هدف کار می‌کند، نه شمارهٔ نسخه.
 * با هر دو شکل رکورد کار می‌کند (آیتم پیشنهادگر و رکورد کامل فهرست) — فیلدهای اضافه نادیده گرفته می‌شوند. */
export function pickRowMeta(entry = null) {
  const e = entry ?? {};
  return {
    title: String(e.title ?? ''),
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

/** مقصد لینک «همهٔ مدخل‌ها» در جعبهٔ پیشنهاد مسیر — همیشه نمای کتابخانه، بدون فیلتر هدف */
export function entryTargetHash() {
  return '#/library';
}

// ─── مودال «مشاهدهٔ مرجع»: مودال خالی → fetch by-key → renderEntryReader (import داینامیک) ───
// ۴۰۴ = پیوند کهنه/مدخل حذف‌شده → پیام نرم در بدنهٔ مودال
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
  const search = el('input', { class: 'input', placeholder: 'جستجوی عنوان مدخل…' });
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
        title: all.length ? 'مدخلی با این عبارت پیدا نشد' : (preTarget ? 'برای این هدف هنوز مدخلی ثبت نشده' : 'هنوز مدخلی در کتابخانه نیست'),
        hint: all.length
          ? 'از کارت‌های آماده یا عبارت دیگری استفاده کنید.'
          : 'از کارت‌های آماده استفاده کنید.'
      }));
      return;
    }
    listBox.replaceChildren(...items.map((entry) => {
      const meta = pickRowMeta(entry);
      return el('div', { class: 'expick-row' },
        el('div', { class: 'expick-row__main' },
          el('b', { class: 'expick-row__title' }, meta.title || meta.key || '—'),
          entry.targetTitle ? el('div', { class: 'expick-row__meta' },
            el('span', { class: 'badge badge--neutral' }, icon('target', 11), entry.targetTitle)) : null),
        el('button', { class: 'btn btn--soft btn--sm', type: 'button',
          title: 'افزودن این مرجع به کارت‌های جلسه',
          onclick: () => { onPick?.(entry); close(); } }, icon('plus', 13), 'انتخاب'));
    }));
  }

  search.addEventListener('input', () => { q = search.value.trim(); render(); });

  const targetNote = preTarget
    ? el('div', { class: 'cell-sub' }, 'فقط مدخل‌های همین هدف نشان داده می‌شود.')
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

// ─── «اجرای جلسه» — مرحلهٔ ۳ مسیر محصول (مهارت ← فعالیت ← اجرای جلسه) ───
// از صفحهٔ فعالیت کتابخانه فراخوانی می‌شود: پیکر دانش‌آموز → پرش مستقیم به تب بالینی پروندهٔ دانش‌آموز
// (میزبان طرح جلسه‌ها) با ?tab=clinical — همان رویهٔ دیپ‌لینک پرونده (خواندن ctx.query.tab در student-profile).
export function openSessionExecution(entry = null) {
  const entryTitle = String(entry?.title ?? '');
  const listBox = el('div', { class: 'expick-list' });
  const search = el('input', { class: 'input', placeholder: 'چند حرف از نام دانش‌آموز…' });
  let all = [];
  let q = '';

  function nameOf(s) {
    return [s?.firstName, s?.lastName].filter(Boolean).join(' ') || String(s?.fullName ?? '');
  }
  function visible() {
    if (!q) return all;
    return all.filter((s) => nameOf(s).includes(q));
  }
  function render() {
    const items = visible();
    if (!items.length) {
      listBox.replaceChildren(emptyState({
        iconName: 'search',
        title: all.length ? 'دانش‌آموزی با این نام پیدا نشد' : 'نام دانش‌آموز را بنویسید',
        hint: all.length ? 'از کارت‌های آماده یا عبارت دیگری استفاده کنید.' : ''
      }));
      return;
    }
    listBox.replaceChildren(...items.map((s) => el('div', { class: 'expick-row' },
      el('div', { class: 'expick-row__main' },
        el('b', { class: 'expick-row__title' }, nameOf(s) || '—')),
      el('button', { class: 'btn btn--primary btn--sm', type: 'button',
        onclick: () => { close(); go(s); } }, icon('play', 13), 'رفتن به جلسه'))));
  }
  function go(s) {
    // تب بالینی پرونده میزبان طرح جلسه‌هاست — پرش مستقیم به همان تب، نه تب اطلاعات پایه
    location.hash = `#/students/${s.id}?tab=clinical`;
    toast(entryTitle
      ? `فعالیت «${entryTitle}» را با دکمهٔ «مرجع کتابخانه» به کارت جلسهٔ در جریان اضافه کنید.`
      : 'پروندهٔ دانش‌آموز باز شد — طرح جلسه‌ها در تب «تفسیر بالینی» است.');
  }
  search.addEventListener('input', () => {
    q = search.value.trim();
    if (q.length >= 1 && !all.length) fetchStudents(); // جستجوی زنده: fetch روی اولین حرف؛ حروف بعدی فیلتر محلی روی همین نتیجه
    else render();
  });

  const { close } = openModal({
    title: 'اجرای جلسه — انتخاب دانش‌آموز',
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, search, listBox)
  });

  function fetchStudents() {
    const query = q; // گارد پاسخ کهنه: اگر کاربر حرف تازه‌تری نوشته باشد، این پاسخ نادیده می‌شود
    listBox.replaceChildren(skeletonState('list', 3));
    api.get(`/api/students?query=${encodeURIComponent(query)}&page=1&pageSize=8`).then((res) => {
      if (query !== q) return;
      all = res.data?.items ?? res.data ?? [];
      render();
    }).catch((err) => {
      if (query !== q) return;
      listBox.replaceChildren(emptyState({
        iconName: 'alert',
        title: 'جستجوی دانش‌آموز ناموفق بود',
        hint: err?.message ?? '',
        actionLabel: 'تلاش مجدد',
        onAction: fetchStudents
      }));
    });
  }
}
