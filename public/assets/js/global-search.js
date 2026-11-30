import { api } from './api.js';
import { el, icon, openModal, toast, toastError } from './ui.js';

const ENTITY_META = {
  student: { label: 'دانش‌آموزان', iconName: 'student', href: (it) => `#/students/${it.id}` },
  staff: { label: 'کارکنان', iconName: 'users', href: () => '#/staff' },
  school: { label: 'مدارس', iconName: 'school', href: () => '#/schools' },
  tag: { label: 'برچسب‌ها', iconName: 'tag', href: (it) => `#/students?tag_id=${it.id}` },
  waitlist: { label: 'لیست انتظار', iconName: 'clock', href: (it) => `#/waitlist?q=${encodeURIComponent(it.title ?? '')}` }, // — ماژول مستقل
  doc: { label: 'نمون‌برگ‌ها و اسناد', iconName: 'file', href: (it) => `#/docs/${it.id}` } // مخزن اسناد خام
};

const DOC_CATEGORY_LABELS = { sanjesh: 'سنجش', ekhtelalat: 'اختلالات', hesabdari: 'حسابداری', bazdidha: 'بازدیدها', tablo_mohr_poster: 'تابلو/مُهر/پوستر', ayinnameha: 'آیین‌نامه‌ها', other: 'سایر' }; // · // 

const ROLE_LABELS = { manager: 'مدیر', therapist: 'درمانگر', secretory: 'منشی', secretary: 'منشی' };
const KIND_LABELS = { school: 'مدرسه', kindergarten: 'مهدکودک' };

/* ─── P1 «سرچ سراسری مدخل‌های کتابخانه + join گزارش» — منطق خالص و نمایهٔ مشترک ───
   یک fetch (status=published&page_size=100 — سقف صفحهٔ سرور، هم‌قرارداد openLibraryEntryPicker)
   در اولین نیاز انجام می‌شود و کشِ ماژول بین پالت سرچ و join گزارش (نمای گزارش/سوابق جلسات)
   مشترک است — با هر حرف تایپ یا هر رندر fetch تازه‌ای نمی‌رود.
   آزمون منطق خالص: src/__tests__/front-library-search-logic.test.ts */

const LIB_KEY_RE = /^lib-[a-z0-9][a-z0-9_-]*$/i; // کلید پایدار lib-<target>-<۸>

/** نرمال‌سازی سادهٔ فارسی برای تطبیق جستجو: ی/ي، ک/ك، حذف نیم‌فاصله، فشردن فاصله، lowercase */
export function normalizeFa(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** تطبیق یک مدخل با عبارت جستجو — روی عنوان، برچسب هدف، کلید هدف و کلید مدخل (خالص) */
export function matchLibraryEntry(entry, q) {
  const needle = normalizeFa(q);
  if (!needle) return false;
  const e = entry ?? {};
  const hay = normalizeFa([e.title, e.targetTitle, e.targetKey, e.key].filter(Boolean).join(' '));
  return hay.includes(needle);
}

/** کلید مدخلِ متناظر یک سطر کارت — صریح (entryKey/entry_key سیم سرور) یا متنِ کلیدشکل lib-… */
export function entryKeyOf(row) {
  if (row == null) return '';
  if (typeof row === 'string') return LIB_KEY_RE.test(row.trim()) ? row.trim() : '';
  const raw = row.entryKey ?? row.entry_key ?? '';
  if (String(raw).trim() !== '') return String(raw).trim();
  const text = String(row.text ?? '').trim();
  return LIB_KEY_RE.test(text) ? text : '';
}

/** آیا متنِ کارت، کلید خام lib-… است (join لازم دارد)؟ — متن اسنپ‌شاتِ عنوانِ انسانی دست نمی‌خورد */
export function isRawEntryKeyText(text) {
  return LIB_KEY_RE.test(String(text ?? '').trim());
}

/** join خالص: سطرهای کارت → Map کلید→عنوان. مدخلِ غایب در کش → null (رندر: «مدخل یافت نشد»)؛
 * cacheMap null (نمایه هنوز نیامده/ناموفق) → همهٔ مقادیر null (رندر: کلید کوتاه‌شده). */
export function resolveEntryTitles(rows, cacheMap) {
  const out = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    const key = entryKeyOf(row);
    if (!key || out.has(key)) continue;
    const known = cacheMap instanceof Map && cacheMap.has(key);
    out.set(key, known ? (cacheMap.get(key) ?? null) : null);
  }
  return out;
}

/** کلید کوتاه‌شده — fallback نرم رندر تا آماده شدن عنوان (هم‌الگوی پیام‌های نرم ریدر) */
export function shortEntryKey(key) {
  const k = String(key ?? '').trim();
  return k.length > 18 ? `${k.slice(0, 18)}…` : k;
}

/* نمایهٔ ماژول: مدخل‌های منتشرشده — یک fetch؛ خطا → نمایه null و باز شدن بعدی دوباره تلاش می‌کند */
let entryIndex = null; // Array|null — null = هنوز fetch نشده یا fetch ناموفق
let entryIndexReady = null; // Promise|null — fetch درflight/انجام‌شده

export function loadLibraryEntryIndex() {
  if (!entryIndexReady) {
    entryIndexReady = api
      .get('/api/library/entries?status=published&page=1&page_size=100')
      .then((res) => { entryIndex = Array.isArray(res.data?.items) ? res.data.items : []; })
      .catch(() => { entryIndex = null; entryIndexReady = null; }); // fail-soft — بدون هجوم درخواست
  }
  return entryIndexReady.then(() => entryIndex);
}

/** Map کلید→عنوان از نمایهٔ کش‌شده — تا آماده شدن نمایه null (رندر join: کلید کوتاه‌شده) */
let entryTitleMapCache = null;
export function entryTitleMap() {
  if (!Array.isArray(entryIndex)) return null;
  entryTitleMapCache ??= new Map(
    entryIndex
      .map((e) => [String(e?.key ?? '').trim(), String(e?.title ?? '').trim() || String(e?.key ?? '').trim()])
      .filter(([k]) => k !== '')
  );
  return entryTitleMapCache;
}

/* ریدر کتابخانه — هم‌الگوی چیپ کارت مرجع در plan-cards/clinical-insights: import داینامیک داخل هندلر */
async function openEntryReader(key) {
  try {
    const lp = await import('./library-pick.js'); // ماژول پیکر/ریدر lazy — بودجهٔ بوت دست نمی‌خورد
    lp.openEntryReaderByKey(key);
  } catch (err) { toastError(err); }
}

/** چیپ عنوان مدخل برای join گزارش: عنوان + کلیک → مودال ریدر؛ تا آماده شدن نمایه → کلید کوتاه‌شده؛
 * نمایه آماده و عنوان غایب → «مدخل یافت نشد» (الگوی ۴۰۴ نرم — غیرقابل کلیک). */
export function entryTitleChip(row, titles, ready = true) {
  const key = entryKeyOf(row);
  if (!key) return null;
  const title = titles instanceof Map ? (titles.get(key) ?? null) : null;
  if (ready && !title) {
    return el('span', { class: 'plan-chip-link', title: 'مدخل یافت نشد — پیوند کارت کهنه است' },
      icon('book', 11), 'مدخل یافت نشد');
  }
  return el('button', {
    class: 'plan-chip-link', type: 'button',
    title: ready ? `مشاهدهٔ متن کامل مرجع در کتابخانهٔ مداخلات — «${title}»` : 'مشاهدهٔ مرجع در کتابخانهٔ مداخلات',
    onclick: () => openEntryReader(key)
  }, icon('book', 11), ready ? title : shortEntryKey(key));
}

let opened = false;

/* ۱.۲۷.۷۳ — سرچ هوشمند: اکشن مستقیم روی نتیجه، بدون خروج از پالت.
   «پرینت خام سند» = فایل اصلی سند خام (همان الگوی previewFile مخزن اسناد: بایتِ
   احرازشده → objectURL → تب جدید؛ window.open مستقیم روی /api/* توکن ندارد). */
function isPreviewableFile(file) {
  const m = String(file.mime ?? '').toLowerCase();
  return m === 'application/pdf' || m.startsWith('image/');
}

async function printDocRaw(docId) {
  try {
    const res = await api.get(`/api/docs/${docId}`);
    const doc = res.data ?? res;
    const files = doc.files ?? [];
    const file = files.find(isPreviewableFile) ?? files[0];
    if (!file) { toast('این سند فایلی برای پرینت ندارد', 'error'); return; }
    const { blob } = await api.downloadBlob(`/api/docs/${docId}/files/${file.id}?inline=1`);
    const objUrl = URL.createObjectURL(blob);
    const w = window.open(objUrl, '_blank', 'noopener');
    if (!w) {
      const a = el('a', { href: objUrl, target: '_blank', rel: 'noopener' });
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
    toast(`«${doc.title}» برای پرینت باز شد`, 'success');
  } catch (err) {
    toastError(err);
  }
}

/* اکشن‌های مستقیم هر نوع نتیجه — student با دیپ‌لینک ?action= (پروفایل کلاسیک مودال اقدام را باز می‌کند) */
function itemActions(item) {
  if (item.type === 'doc') return [{ icon: 'printer', label: 'پرینت خام', run: () => printDocRaw(item.id) }];
  if (item.type === 'student') return [
    { icon: 'bell', label: 'ثبت رویداد', hash: `#/students/${item.id}?action=event` },
    { icon: 'bot', label: 'گزارش معلم', hash: `#/students/${item.id}?action=teacher-report` },
    { icon: 'file', label: 'گزارش قطعی', hash: `#/students/${item.id}?action=definite` }
  ];
  return [];
}

export function initGlobalSearch() {
  const btn = document.getElementById('global-search-btn');
  if (btn) btn.addEventListener('click', openPalette);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === '/' && !opened) {
      const t = e.target;
      const tag = t && t.tagName ? t.tagName.toLowerCase() : '';
      if (tag !== 'input' && tag !== 'select' && tag !== 'textarea' && !(t && t.isContentEditable)) {
        e.preventDefault();
        openPalette();
      }
    }
  });
}

export function openPalette() {
  if (opened) return;
  opened = true;
  loadLibraryEntryIndex(); /* P1 — یک fetch published در اولین باز شدن پالت؛ کش ماژول (سرچ + join گزارش) */

  let debounce = null;
  let seq = 0; // پاسخ‌های کهنه نادیده گرفته می‌شوند
  let flatItems = [];
  let activeIndex = -1;

  const input = el('input', {
    class: 'input gsearch__input',
    placeholder: 'نام دانش‌آموز، همکار، مدرسه، برچسب، متقاضی، سند یا مدخل کتابخانه…',
    autocomplete: 'off',
    spellcheck: 'false'
  });
  const results = el('div', { class: 'gsearch__results' });

  function hintRow() {
    return el('div', { class: 'gsearch__hint' },
      el('span', {}, 'حرکت با '), el('kbd', {}, '↑'), ' ', el('kbd', {}, '↓'),
      el('span', {}, 'انتخاب با '), el('kbd', {}, 'Enter'),
      el('span', {}, 'بستن با '), el('kbd', {}, 'Esc')
    );
  }

  function clearActive() {
    results.querySelectorAll('.gsearch__item.is-active').forEach((n) => n.classList.remove('is-active'));
  }

  function setActive(index) {
    const items = results.querySelectorAll('.gsearch__item');
    if (items.length === 0) return;
    activeIndex = Math.max(0, Math.min(index, items.length - 1));
    clearActive();
    const node = items[activeIndex];
    node.classList.add('is-active');
    node.scrollIntoView({ block: 'nearest' });
  }

  let closePalette = null;

  function go(item) {
    /* P1 — نتیجهٔ کتابخانهٔ مداخلات: مودال ریدر با import داینامیک (هم‌الگوی چیپ کارت مرجع) — بدون خروج از پالت ناوبری */
    if (item.type === 'library-entry') {
      openEntryReader(item.key);
      if (closePalette) closePalette();
      return;
    }
    /* ۱.۲۷.۶۴ — موج ۳: بخش‌های پروندهٔ باز در پالت (گروه محلی) با hash مستقیم می‌روند */
    if (item.hash) {
      location.hash = item.hash;
      if (closePalette) closePalette();
      return;
    }
    const meta = ENTITY_META[item.type];
    if (!meta) return;
    location.hash = meta.href(item);
    if (closePalette) closePalette();
  }

  /* ۱.۲۷.۶۴ — موج ۳: وقتی پالت از درون یک پرونده باز می‌شود، بخش‌های همان پرونده بالای
     نتایج سراسری می‌آیند — ناوبری بدون خروج از پرونده */
  function localProfileSections() {
    const m = location.hash.match(/#\/students\/([0-9a-f-]{36})(?:\?.*)?$/);
    if (!m) return [];
    const base = `#/students/${m[1]}`;
    return [
      { type: 'profile-section', icon: 'brain', title: 'تفسیر بالینی', hash: `${base}?tab=clinical` }, // ۱.۲۷.۷۱ — دیپ‌لینک کلاسیک
      { type: 'profile-section', icon: 'user', title: 'اطلاعات پایه', hash: `${base}?tab=info` },
      { type: 'profile-section', icon: 'bell', title: 'پیگیری‌ها', hash: `${base}?tab=timeline&filter=followups` },
      { type: 'profile-section', icon: 'clock', title: 'تاریخچهٔ پرونده', hash: `${base}?tab=timeline` },
      { type: 'profile-section', icon: 'file', title: 'گزارش‌های خروجی', hash: `${base}?tab=timeline&filter=reports` },
      { type: 'profile-section', icon: 'calendar', title: 'جلسات', hash: `${base}?tab=sessions` },
      { type: 'profile-section', icon: 'clip', title: 'تمرین‌ها', hash: `${base}?tab=exercises` },
      { type: 'profile-section', icon: 'bot', title: 'ارتباطات', hash: `${base}?tab=comms` }
    ];
  }

  function renderEmpty(text) {
    results.replaceChildren(
      el('div', { class: 'gsearch__empty' }, icon('search', 20), el('span', {}, text))
    );
  }

  function renderItem({ node, iconName, title, sub, badge, actions, goTarget }) {
    flatItems.push(goTarget);
    node.append(
      el('span', { class: 'gsearch__item-icon' }, icon(iconName, 16)),
      el('span', { class: 'gsearch__item-main' },
        el('span', { class: 'gsearch__item-title' }, title,
          /* P1 — بج هدف مدخل کتابخانه (هم‌سطر عنوان؛ استایل badge سراسری، بدون CSS تازه) */
          badge ? el('span', { class: 'badge badge--neutral', style: { marginInlineStart: '6px' } }, badge) : null),
        sub ? el('span', { class: 'gsearch__item-sub' }, sub) : null
      ),
      /* ۱.۲۷.۷۳ — اکشن‌های مستقیم: کلیک روی آن‌ها از ناوبری ردیف جدا است */
      ...(actions ?? []).map((a) => el('span', {
        class: 'gsearch__act',
        role: 'button',
        title: a.label,
        'aria-label': a.label,
        onmousedown: (e) => { e.preventDefault(); e.stopPropagation(); a.hash ? go({ hash: a.hash }) : a.run(); }
      }, icon(a.icon, 13))),
      icon('chevL', 14)
    );
    return node;
  }

  function renderGroups(data) {
    flatItems = [];
    activeIndex = -1;
    const nodes = [];
    const groups = [...(data.groups ?? [])];
    /* ۱.۲۷.۷۳ (خواست کارفرما) — در پروندهٔ باز «اسم دانش‌آموز» بالای بخش‌های «همین پرونده»
       می‌آید؛ قبلاً برعکس بود. */
    const studentIdx = groups.findIndex((g) => g.type === 'student');
    const studentGroup = studentIdx >= 0 ? groups.splice(studentIdx, 1)[0] : null;
    const pushGroup = (group) => {
      const meta = ENTITY_META[group.type];
      if (!meta) return;
      nodes.push(el('div', { class: 'gsearch__group-label' }, icon(meta.iconName, 14), meta.label));
      for (const item of group.items) {
        nodes.push(renderItem({
          node: el('button', {
            type: 'button',
            class: 'gsearch__item',
            dataset: { index: String(flatItems.length) },
            onmousedown: (e) => { e.preventDefault(); go(item); },
            onmousemove: (e) => setActive(Number(e.currentTarget.dataset.index))
          }),
          iconName: meta.iconName,
          title: item.title,
          sub: itemSubtitle(item),
          actions: itemActions(item),
          goTarget: item
        }));
      }
    };
    if (studentGroup) pushGroup(studentGroup);
    const local = localProfileSections();
    if (local.length > 0) {
      nodes.push(el('div', { class: 'gsearch__group-label' }, icon('compass', 14), 'همین پرونده'));
      for (const item of local) {
        nodes.push(renderItem({
          node: el('button', {
            type: 'button',
            class: 'gsearch__item',
            dataset: { index: String(flatItems.length) },
            onmousedown: (e) => { e.preventDefault(); go(item); },
            onmousemove: (e) => setActive(Number(e.currentTarget.dataset.index))
          }),
          iconName: item.icon,
          title: item.title,
          sub: null,
          actions: [],
          goTarget: item
        }));
      }
    }
    for (const group of groups) pushGroup(group);
    if (flatItems.length === 0) {
      renderEmpty('نتیجه‌ای پیدا نشد — عبارت دیگری را امتحان کنید');
      return;
    }
    results.replaceChildren(...nodes);
    setActive(0);
  }

  function itemSubtitle(item) {
    if (item.type === 'staff') return ROLE_LABELS[item.subtitle] ?? null;
    if (item.type === 'school') return KIND_LABELS[item.subtitle] ?? item.subtitle ?? null;
    if (item.type === 'doc') return DOC_CATEGORY_LABELS[item.subtitle] ?? null; // 
    if (item.type === 'tag') {
      const n = Number.parseInt(item.subtitle ?? '', 10);
      return Number.isFinite(n) && n > 0 ? `${fa(n)} دانش‌آموز` : null;
    }
    return item.subtitle ?? null;
  }

  function fa(n) {
    return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  }

  async function run() {
    const q = input.value.trim();
    const mySeq = ++seq;
    if (q.length < 2) {
      renderEmpty('حداقل ۲ نویسه بنویسید…');
      return;
    }
    results.replaceChildren(el('div', { class: 'gsearch__loading' }, el('span', { class: 'spinner spinner--sm' })));
    /* P1 — ردیف‌های جستجوی قبلی از ناوبری کیبورد خارج؛ بخش کتابخانه هم روی شمارندهٔ تازه می‌نشیند */
    flatItems = [];
    activeIndex = -1;
    try {
      const res = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
      if (mySeq !== seq) return; // پاسخ کهنه
      renderGroups(res.data ?? {});
    } catch (err) {
      if (mySeq !== seq) return;
      renderEmpty(err.message || 'خطا در جستجو');
      return;
    }
    /* P1 — بخش «کتابخانهٔ مداخلات»: فیلتر سمت کلاینت روی نمایهٔ کش‌شدهٔ ماژول (بدون fetch تازه)؛
       پاسخ کهنه/پالت بسته → نمی‌نشیند. append پس از نتایج سرور — سطرها گروه‌بندی نمی‌شوند. */
    const entries = await loadLibraryEntryIndex();
    if (mySeq !== seq || !opened) return;
    appendLibrarySection(entries, q);
  }

  /* P1 — بخش واحد «کتابخانهٔ مداخلات» با حداکثر ۵ نتیجه (title/target برچسب، نرمال‌سازی فارسی)؛
     انتخاب → مودال ریدر با openEntryReaderByKey — هم‌سبک انتخاب‌های دیگر پالت */
  function appendLibrarySection(entries, q) {
    const matches = (Array.isArray(entries) ? entries : [])
      .filter((entry) => matchLibraryEntry(entry, q))
      .slice(0, 5);
    if (matches.length === 0) return;
    const emptyBox = results.querySelector('.gsearch__empty');
    if (emptyBox) emptyBox.remove(); // سرور چیزی پیدا نکرده بود اما کتابخانه دارد — پیام خالی حذف می‌شود
    const hadItems = flatItems.length > 0;
    const nodes = [el('div', { class: 'gsearch__group-label' }, icon('book', 14), 'کتابخانهٔ مداخلات')];
    for (const entry of matches) {
      nodes.push(renderItem({
        node: el('button', {
          type: 'button',
          class: 'gsearch__item',
          dataset: { index: String(flatItems.length) },
          onmousedown: (e) => { e.preventDefault(); go({ type: 'library-entry', key: entry.key }); },
          onmousemove: (e) => setActive(Number(e.currentTarget.dataset.index))
        }),
        iconName: 'book',
        title: String(entry.title ?? '') || String(entry.key ?? ''),
        sub: null,
        badge: entry.targetTitle ? String(entry.targetTitle) : null,
        actions: [],
        goTarget: { type: 'library-entry', key: entry.key }
      }));
    }
    results.append(...nodes);
    if (!hadItems) setActive(0); // تنها بخشِ نتایج همین است — اولین ردیف فعال می‌شود
  }

  input.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(run, 220);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const item = flatItems[activeIndex];
      if (item) go(item);
    }
  });

  const modal = openModal({
    title: 'جستجوی سراسری',
    body: [input, results, hintRow()],
    onClose: () => { opened = false; clearTimeout(debounce); seq++; }
  });
  closePalette = modal.close;
  modal.root.classList.add('modal--gsearch');

  /* ۱.۲۷.۶۴ — موج ۳: در پروندهٔ باز، بخش‌های «همین پرونده» بی‌درنگ و بدون تایپ دیده می‌شوند */
  if (localProfileSections().length > 0) renderGroups({ groups: [] });
  else renderEmpty('برای جستجو حداقل ۲ نویسه بنویسید…');
  setTimeout(() => input.focus(), 60);
}
