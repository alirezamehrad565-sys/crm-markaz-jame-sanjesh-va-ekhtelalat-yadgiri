// «کتابخانهٔ مداخلات» — سه چهره روی مسیر محصول: مهارت ← فعالیت ← اجرای جلسه
// لندینگ #/library: چهار گروه مهارتی (library-skills.js) با دو ردیف فیلتر اختیاری اختلال/پایه؛
// زیرعنوان حوزه‌ها و شمار «کارت آماده» از درخت GET /api/exercises/meta می‌آید و شکستش نرم است.
// صفحهٔ مهارت #/library/skill/<key>: بریف پنج‌بخشی از SKILL_CONTENT + فعالیت‌های مرتبط (مدخل‌های منتشرشده).
// صفحهٔ فعالیت #/library/<key>: قالب اجرا با دکمهٔ اصلی «اجرای جلسه» — پیکر دانش‌آموز در library-pick.js.
// ریدر مشترک renderEntryReader همان قالب اجرا را برای مودال پیکر/سرچ/بالینی ساده‌شده می‌سازد — یک منبع، دو مصرف‌کننده.
import { api, session, qs } from '../api.js';
import {
  el,
  icon,
  toastError,
  emptyState,
  skeletonState,
  errorState,
  loadingState
} from '../ui.js';
import { fa } from '../format.js';
import {
  LIBRARY_GROUPS,
  SKILL_CONTENT,
  DISORDER_LABELS,
  GRADE_LABELS,
  skillFa,
  skillsOfGroup,
  skillsInDisorder,
  skillsInGrade
} from '../library-skills.js';

// ─── منطق خالص (مستقل از DOM — آزمون src/__tests__/front-intervention-library-logic.test.ts) ───

// شش کلید قالب اجرا به‌ترتیب اجرا — هم‌نام LIBRARY_SECTION_KEYS سمت سرور
export const SECTION_KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family'];
export const SECTION_LABELS = {
  what: 'هدف',
  when: 'چه زمانی مناسب است',
  assess: 'بررسی وضعیت اولیه',
  how: 'روش اجرا — گام‌به‌گام',
  progress: 'ثبت پیشرفت',
  family: 'راهنمای خانواده'
};

/** پارس هش کتابخانه — سه چهره، خالص و مستقل از DOM (آزمون front-intervention-library-logic):
 * '#/library' یا '#/library?k=v' → { face: 'landing', listQuery } (لندینگ؛ query با decode امن)؛
 * '#/library/skill/<key>' → { face: 'skill', key } (صفحهٔ مهارت)؛
 * '#/library/<key>' → { face: 'entry', key } (صفحهٔ فعالیت؛ query پس از کلید نادیده گرفته می‌شود)؛
 * هر چیز دیگر → null: نمای دیگر، '#/library/' (کلید خالی)، '#/library/a/b' (بخش ناشناخته)،
 * '#/library/skill/' (کلید خالی)، پیشوند مشابه، رشتهٔ تهی/null.
 * هم‌قرارداد parseHash روتر: '#/' اختیاری است؛ '%'-ناقص خطا نمی‌پاشد. */
export function parseLibraryHash(hash) {
  const raw = String(hash ?? '').replace(/^#\/?/, '');
  if (!raw.startsWith('library')) return null;
  const rest = raw.slice('library'.length);
  if (rest === '' || rest.startsWith('?')) {
    return { face: 'landing', listQuery: parseHashQuery(rest.startsWith('?') ? rest.slice(1) : '') };
  }
  if (!rest.startsWith('/')) return null; // مثل libraryfoo — نما یا مسیر دیگری است
  const segs = rest.slice(1).split('?')[0].split('/');
  if (segs.length === 1 && segs[0]) return { face: 'entry', key: safeDecode(segs[0]) };
  if (segs.length === 2 && segs[0] === 'skill' && segs[1]) return { face: 'skill', key: safeDecode(segs[1]) };
  return null;
}

function safeDecode(v) {
  try { return decodeURIComponent(v); } catch { return v; } // '%'-ناقص: مقدار خام — خطای URIError ندارد
}

function parseHashQuery(queryPart) {
  const query = {};
  if (!queryPart) return query;
  for (const pair of queryPart.split('&')) {
    const [k, v = ''] = pair.split('=');
    if (k) query[safeDecode(k)] = safeDecode(v);
  }
  return query;
}

/** چهرهٔ فعال از hash query — فقط سه مقدار 'landing' | 'skill' | 'entry' (آزمون front-intervention-library-logic).
 * ?skill=<key> → 'skill' و ?entry=<key> → 'entry' (هدایت نرم لندینگ به صفحهٔ خودش)؛
 * هر پارامتر قدیمی (cat/tab/status/target/target_key/q/…) و هر چیز نامعتبر → 'landing'. */
export function libraryTabOf(query) {
  const q = query && typeof query === 'object' ? query : {};
  if (String(q.skill ?? '').trim()) return 'skill';
  if (String(q.entry ?? '').trim()) return 'entry';
  return 'landing';
}

/** مجموعهٔ مهارت‌های هر مدخل — هر عضوِ ورودی یا آرایهٔ کلید است یا رکورد مدخل با skillKeys (فیلد سرویس)؛
 * شکل‌های ناساز → مجموعهٔ تهی. خروجی: آرایهٔ آرایهٔ رشتهٔ تمیز — خوراک skillRowsOf. */
export function skillSetsOfEntries(entries) {
  const list = Array.isArray(entries) ? entries : [];
  return list.map((e) => {
    const raw = Array.isArray(e) ? e : e && typeof e === 'object' ? e.skillKeys : null;
    return Array.isArray(raw) ? raw.map((k) => String(k ?? '').trim()).filter(Boolean) : [];
  });
}

/** سطرهای مهارت یک گروه برای لندینگ — خالص و مستقل از DOM (آزمون front-intervention-library-logic).
 * filters = { disorder?, grade? } — هر دو اختیاری و با هم AND؛ کلیک دوباره چیپ یعنی مقدار تهی (بدون فیلتر).
 * entrySkillSets از skillSetsOfEntries می‌آید؛ cardCounts همان focusFacets درخت هدف است ({ leafKey: n }).
 * خروجی به ترتیب SKILL_GROUPS گروه: { key, fa, entries, cards } — شمار صفر هم داخل سطر می‌ماند تا رندر شود. */
export function skillRowsOf(groupKey, filters = {}, entrySkillSets = [], cardCounts = {}) {
  const f = filters && typeof filters === 'object' ? filters : {};
  const disorder = String(f.disorder ?? '').trim();
  const gradeRaw = f.grade;
  const gradeNum = Number(gradeRaw);
  const hasGrade = gradeRaw !== null && gradeRaw !== undefined && gradeRaw !== ''
    && Number.isInteger(gradeNum) && gradeNum >= 0 && gradeNum <= 6;
  const byDisorder = disorder ? new Set(skillsInDisorder(disorder)) : null;
  const byGrade = hasGrade ? new Set(skillsInGrade(gradeNum)) : null;
  const sets = skillSetsOfEntries(entrySkillSets);
  const counts = cardCounts && typeof cardCounts === 'object' ? cardCounts : {};
  const rows = [];
  for (const key of skillsOfGroup(groupKey)) {
    if (byDisorder && !byDisorder.has(key)) continue;
    if (byGrade && !byGrade.has(key)) continue;
    rows.push({
      key,
      fa: skillFa(key),
      entries: sets.filter((s) => s.includes(key)).length,
      cards: Math.max(0, Number(counts[key]) || 0)
    });
  }
  return rows;
}

/** فعالیت‌های مرتبط یک مهارت — مدخل‌هایی که این برگ در skillKeysشان است؛
 * خروجی { key, title, targetTitle } به ترتیب ورودی؛ ورودی ناساز/کلید خالی → []. */
export function activitiesOfSkill(skillKey, entries) {
  const k = String(skillKey ?? '').trim();
  if (!k) return [];
  const list = Array.isArray(entries) ? entries : [];
  return list
    .filter((e) => Boolean(e) && typeof e === 'object'
      && Array.isArray(e.skillKeys) && e.skillKeys.includes(k)
      && Boolean(String(e.key ?? '').trim()))
    .map((e) => ({ key: String(e.key), title: String(e.title ?? ''), targetTitle: String(e.targetTitle ?? '') }));
}

/** گروه مهارتی یک برگ — رکورد LIBRARY_GROUPS (key/fa/desc)؛ ناشناخته → null */
export function groupOfSkill(skillKey) {
  const k = String(skillKey ?? '').trim();
  for (const g of LIBRARY_GROUPS) {
    if (skillsOfGroup(g.key).includes(k)) return g;
  }
  return null;
}

/** نقشهٔ برگ → حوزهٔ فارسی از درخت meta ({ [leafKey]: domainFa }) — خالص (آزمون front-intervention-library-logic).
 * فقط برگ‌هایی نگاشت می‌شوند که کلیدشان در SKILL_CONTENT هست؛ برگ‌های ستون‌های برچسبی
 * (اختلال/پایه — کلیدشان شناسهٔ برچسب است نه مهارت) خودبه‌خود بیرون می‌مانند. ورودی ناساز → {} */
export function skillDomainMapOf(tree) {
  const map = {};
  const pillars = Array.isArray(tree) ? tree : [];
  for (const px of pillars) {
    if (!px || typeof px !== 'object') continue;
    for (const d of Array.isArray(px.domains) ? px.domains : []) {
      if (!d || typeof d !== 'object' || !String(d.fa ?? '').trim()) continue;
      for (const lf of Array.isArray(d.leaves) ? d.leaves : []) {
        const k = String(lf?.key ?? '').trim();
        if (k && SKILL_CONTENT[k]) map[k] = String(d.fa);
      }
    }
  }
  return map;
}

/** زیرعنوان حوزه‌های یک گروه — نام حوزه‌های یکتا به ترتیب مهارت‌های گروه؛ نقشهٔ خالی/ناساز → [] */
export function domainsOfGroup(groupKey, domainMap) {
  const map = domainMap && typeof domainMap === 'object' ? domainMap : {};
  const seen = [];
  for (const k of skillsOfGroup(groupKey)) {
    const d = String(map[k] ?? '').trim();
    if (d && !seen.includes(d)) seen.push(d);
  }
  return seen;
}

/** بج کهنگی شش‌ماهه — فقط برای مصرف‌کنندهٔ بیرونی (جعبهٔ پیشنهاد مسیر در پروندهٔ دانش‌آموز) نگه داشته شده؛
 * stale پاسخ سرور حکم دارد؛ غایب بودنش از ageDays > staleAfterDays نتیجه می‌شود (پیش‌فرض ۱۸۰ روز).
 * خروجی { label, cls } فقط با کلاس‌های بج موجود و ارقام فارسی. */
export function freshnessBadgeOf(meta = {}) {
  const { stale = null, ageDays = null, staleAfterDays = 180 } = meta ?? {};
  const limitRaw = Number(staleAfterDays);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.round(limitRaw) : 180;
  const age = Number(ageDays); // حواس: Number(null/'') = ۰ — نبودِ سن باید قبل از تبدیل گارد شود
  const hasAge = ageDays != null && String(ageDays).trim() !== '' && Number.isFinite(age) && age >= 0;
  const isStale = stale === true || (hasAge && age > limit);
  if (isStale) return { label: `کهنه — بیش از ${fa(limit)} روز از انتشار`, cls: 'badge--warning' };
  return { label: hasAge ? `به‌روز — ${fa(Math.round(age))} روز از انتشار` : 'به‌روز', cls: 'badge--success' };
}

function canUse() {
  return Boolean(session.user && ['manager', 'therapist'].includes(session.user.role));
}

/* ─── استایل سه چهره — یک‌بار تزریق می‌شود (الگوی form-builder)؛ اندازه‌ها توکن، px فقط min-height ─── */

const LIB_CSS = `
.libland{display:flex;flex-direction:column;gap:var(--sp-3)}
.libchips{display:flex;flex-wrap:wrap;gap:var(--sp-2);align-items:center}
.libfilters{display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-3) var(--sp-4)}
.libfilters__row{display:flex;flex-wrap:wrap;gap:var(--sp-2);align-items:center}
.libfilters__name{font-size:var(--fs-sm);color:var(--text-3);min-width:44px}
.libfilters .chip{cursor:pointer}
.libfilters .chip.is-active{border-color:var(--primary);background:var(--primary-soft);color:var(--primary)}
.libgroup{display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-4)}
.libgroup__title{font-size:var(--fs-lg);font-weight:700}
.libskills{display:flex;flex-wrap:wrap;gap:var(--sp-2)}
.libskill{display:inline-flex;align-items:center;gap:var(--sp-2);padding:var(--sp-2) var(--sp-3);border-radius:var(--radius-full);background:var(--surface-2);border:1px solid var(--border);color:inherit;text-decoration:none;min-height:36px}
@media (hover:hover){.libskill:hover{border-color:var(--primary)}}
.libskill:focus-visible{box-shadow:var(--focus-ring)}
.libskill__name{font-weight:600;font-size:var(--fs-sm)}
.libsec{display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-3) var(--sp-4)}
.libsec__label{display:flex;align-items:center;gap:var(--sp-2);font-weight:700;color:var(--primary)}
.libsec summary{cursor:pointer;display:flex;align-items:center;gap:var(--sp-2);font-weight:700;color:var(--primary);min-height:44px}
.librow{display:flex;gap:var(--sp-3);align-items:center;justify-content:space-between;flex-wrap:wrap;padding:var(--sp-3);color:inherit;text-decoration:none;min-height:44px}
@media (hover:hover){.librow:hover{border-color:var(--primary)}}
.librow:focus-visible{box-shadow:var(--focus-ring)}
`;
let libCssDone = false;
function ensureLibCss() {
  if (libCssDone) return;
  libCssDone = true;
  const style = document.createElement('style');
  style.textContent = LIB_CSS;
  document.head.appendChild(style);
}

/* ─── رندر مشترک قالب اجرا ─── */

/** چیپ مهارت‌های هدف مدخل — هر چیپ به صفحهٔ مهارت می‌رود؛ مدخل بی‌مهارت → [] */
function skillsChipsOf(entry) {
  const keys = Array.isArray(entry?.skillKeys) ? entry.skillKeys : [];
  return keys
    .filter((k) => typeof k === 'string' && k.trim())
    .map((k) => el('a', {
      class: 'chip',
      href: `#/library/skill/${encodeURIComponent(k)}`,
      title: `${skillFa(k)} — صفحهٔ مهارت`
    }, skillFa(k)));
}

/** بخش‌های قالب اجرا به‌ترتیب SECTION_KEYS — فقط بخش‌های پرمحتوا رندر می‌شوند (بدون متن جای‌نگه‌داشتن)؛
 * «راهنمای خانواده» جمع‌شوندهٔ نرم است (details). */
function sectionsZoneOf(entry) {
  const sec = entry?.sections && typeof entry.sections === 'object' ? entry.sections : {};
  const out = [];
  for (const k of SECTION_KEYS) {
    const text = typeof sec[k] === 'string' ? sec[k].trim() : '';
    if (!text) continue;
    const body = el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, text);
    if (k === 'family') {
      out.push(el('details', { class: 'card libsec' },
        el('summary', {}, icon('users', 14), SECTION_LABELS[k]),
        body));
    } else {
      out.push(el('section', { class: 'card libsec' },
        el('div', { class: 'libsec__label' }, SECTION_LABELS[k]),
        body));
    }
  }
  return out;
}

/** «اجرای جلسه» — مرحلهٔ ۳ مسیر محصول؛ پیکر دانش‌آموز در library-pick.js با import داینامیک lazy می‌آید. */
async function openSessionExecutionOf(entry) {
  try {
    const { openSessionExecution } = await import('../library-pick.js');
    openSessionExecution(entry);
  } catch (err) { toastError(err); }
}

/* ─── ریدر مدخل — قرارداد مشترک مصرف‌کننده‌ها (library-pick/global-search/clinical-insights) ───
   renderEntryReader(entry, opts):
   • entry — رکورد کامل مدخل (از فهرست یا by-key)؛ غایب/بی‌id → حالت «مدخل پیدا نشد»
   • opts = { container, contextBack, pageFace } اختیاری — container: محتوای آن replaceChildren می‌شود؛
     contextBack: تابع بازگشت یا هش مقصد → دکمهٔ بازگشت بالای قالب؛
     pageFace: صفحهٔ کامل فعالیت است (روت #/library/<key>) → دکمهٔ اصلی «اجرای جلسه»؛ در مودال
     به‌جایش دکمهٔ نرم «صفحهٔ کامل فعالیت» می‌آید (location.hash = '#/library/<key>').
   • رندر: عنوان + چیپ مهارت‌های هدف + شش بخش قالب اجرا (راهنمای خانواده جمع‌شونده).
   • خروجی همیشه ریشهٔ ریدر است — رفتار یکسان برای صفحهٔ مدخل و مودال بالینی. */
export function renderEntryReader(entry, opts = null) {
  const { container = null, contextBack = null, pageFace = false } = opts ?? {};
  const backGo = typeof contextBack === 'function'
    ? contextBack
    : (contextBack ? () => { location.hash = String(contextBack); } : null);
  const root = el('div', { class: 'lib-reader', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });
  const cur = entry && typeof entry === 'object' ? entry : null;

  function backBar() {
    return el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => backGo?.() },
      icon('chevR', 14), 'بازگشت');
  }

  function draw() {
    if (!cur || !cur.id) {
      root.replaceChildren(...[
        backGo ? backBar() : null,
        emptyState({ iconName: 'book', title: 'مدخل پیدا نشد', hint: 'رکورد مدخل در دسترس نیست — شاید نشانی کلید اشتباه است.' })
      ].filter(Boolean)); // پالایش null — replaceChildren متنِ «null» نمی‌سازد
      return;
    }
    const chips = skillsChipsOf(cur);
    const sections = sectionsZoneOf(cur);
    const cta = pageFace
      ? el('button', { class: 'btn btn--primary', type: 'button', onclick: () => openSessionExecutionOf(cur) },
          icon('zap', 15), 'اجرای جلسه')
      : (String(cur.key ?? '').trim()
        ? el('a', {
            class: 'btn btn--soft btn--sm',
            href: `#/library/${encodeURIComponent(cur.key)}`,
            style: { textDecoration: 'none', minHeight: '44px' },
            title: 'قالب اجرا با دکمهٔ اجرای جلسه'
          }, 'صفحهٔ کامل فعالیت', icon('chevL', 13))
        : null);
    root.replaceChildren(...[
      backGo ? backBar() : null,
      el('div', { class: 'page-head', style: { marginTop: 'var(--sp-2)' } },
        el('div', {},
          el('div', { class: 'page-head__title' }, String(cur.title ?? '')),
          cur.targetTitle ? el('div', { class: 'page-head__desc' }, String(cur.targetTitle)) : null,
          chips.length ? el('div', { class: 'libchips', style: { marginTop: 'var(--sp-2)' } }, ...chips) : null),
        cta ? el('div', { style: { display: 'flex', alignItems: 'center' } }, cta) : null),
      sections.length
        ? el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } }, ...sections)
        : null
    ].filter(Boolean)); // پالایش null — replaceChildren متنِ «null» نمی‌سازد
  }

  if (container) container.replaceChildren(root);
  draw();
  return root;
}

/* ─── چهرهٔ ۳: صفحهٔ فعالیت — روت #/library/:key (ثبت در app.js با همان چانک؛ الگوی دو-export docs.js) ───
   کلید پایدار lib-<target>-<۸> از ctx.params می‌آید و با GET /api/library/entries/by-key/:key fetch می‌شود؛
   ۴۰۴/خطا → errorState با دکمهٔ «بازگشت به کتابخانه»؛ سپس قالب اجرا (renderEntryReader با pageFace). */
export async function renderLibraryEntryPage(container, ctx = null) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'کتابخانهٔ مداخلات برای مدیر و درمانگر فعال است.' }));
    return;
  }
  const key = String(ctx?.params?.key ?? '').trim();
  const errorBox = (err) => {
    // ۴۰۴ → بدون «تلاش مجدد» (کلید همین است)؛ فقط بازگشت به لندینگ. خطای دیگر → تلاش مجدد + بازگشت
    const box = errorState(err, err?.status === 404 ? null : () => renderLibraryEntryPage(container, ctx));
    box.append(el('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => { location.hash = '#/library'; } },
      icon('chevR', 14), 'بازگشت به کتابخانه'));
    return box;
  };
  let entry = null;
  if (key) {
    try {
      const res = await api.get(`/api/library/entries/by-key/${encodeURIComponent(key)}`);
      entry = res?.data ?? null;
    } catch (err) {
      container.replaceChildren(errorBox(err));
      return;
    }
  }
  if (!entry || !entry.id) {
    container.replaceChildren(errorBox(Object.assign(new Error(`مدخلی با کلید «${key || '—'}» در کتابخانه پیدا نشد — کلید مدخل lib-<target>-<۸> است`), { status: 404 })));
    return;
  }
  renderEntryReader(entry, { container, contextBack: '#/library', pageFace: true });
}

/* ─── چهرهٔ ۲: صفحهٔ مهارت — روت #/library/skill/:key (بالای روت مدخل در app.js ثبت می‌شود — ترتیب مهم است) ───
   بریف پنج‌بخشی از SKILL_CONTENT همان کلید — فقط بخش‌های پرمحتوا (محتوای مهارت‌ها در حال پر شدن است)؛
   فعالیت‌های مرتبط و حوزه/کارت آماده با fetch نرم بعد از رندر می‌آیند. */
export async function renderSkillPage(container, ctx = null) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'کتابخانهٔ مداخلات برای مدیر و درمانگر فعال است.' }));
    return;
  }
  const key = String(ctx?.params?.key ?? '').trim();
  const meta = key ? SKILL_CONTENT[key] ?? null : null;
  const root = el('div', { class: 'lib-reader', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });
  const back = el('a', { class: 'btn btn--ghost btn--sm', href: '#/library', style: { textDecoration: 'none', alignSelf: 'flex-start', minHeight: '44px' } },
    icon('chevR', 14), 'همهٔ مهارت‌ها');
  if (!meta) {
    root.replaceChildren(back, emptyState({
      iconName: 'book',
      title: 'مهارت پیدا نشد',
      hint: 'کلید مهارت از درخت هدف بانک کارت‌های آماده است — از لندینگ کتابخانه یکی را انتخاب کنید.'
    }));
    container.replaceChildren(root);
    return;
  }
  ensureLibCss();
  const group = groupOfSkill(key);
  const descEl = el('div', { class: 'page-head__desc' }, group?.fa ?? '');
  const cardsSlot = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } });
  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, String(meta.fa ?? key)),
      descEl),
    cardsSlot);

  const listItems = (items) => el('ul',
    { style: { margin: '0', paddingInlineStart: 'var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } },
    ...items.map((t) => el('li', {}, String(t))));
  const brief = (label, body) => el('section', { class: 'card libsec' },
    el('div', { class: 'libsec__label' }, label), body);

  const activitiesList = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
    loadingState('در حال دریافت فعالیت‌ها…'));

  const definition = typeof meta.definition === 'string' ? meta.definition.trim() : '';
  const signs = Array.isArray(meta.signs) ? meta.signs.filter((x) => typeof x === 'string' && x.trim()) : [];
  const assessment = Array.isArray(meta.assessment) ? meta.assessment.filter((x) => typeof x === 'string' && x.trim()) : [];
  const progress = meta.progress && typeof meta.progress === 'object' ? meta.progress : null;
  const metric = progress && typeof progress.metric === 'string' ? progress.metric.trim() : '';
  const progressHow = progress && typeof progress.how === 'string' ? progress.how.trim() : '';

  const blocks = [];
  if (definition) blocks.push(brief('تعریف کوتاه', el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, definition)));
  if (signs.length) blocks.push(brief('چه زمانی به آن توجه کنیم؟', listItems(signs)));
  if (assessment.length) blocks.push(brief('ارزیابی', listItems(assessment)));
  blocks.push(brief('فعالیت‌های مرتبط', activitiesList));
  if (metric || progressHow) {
    blocks.push(brief('ثبت پیشرفت', el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } },
      metric ? el('p', { style: { margin: '0' } }, el('b', {}, 'سنجه: '), metric) : null,
      progressHow ? el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, progressHow) : null)));
  }

  root.replaceChildren(back, head, el('div', { class: 'libland' }, ...blocks));
  container.replaceChildren(root);

  async function loadLive() {
    const [entriesRes, metaRes] = await Promise.allSettled([
      api.get(`/api/library/entries${qs({ status: 'published', page: 1, page_size: 100 })}`),
      api.get('/api/exercises/meta')
    ]);
    if (!activitiesList.isConnected) return;
    if (entriesRes.status === 'rejected') {
      activitiesList.replaceChildren(errorState(entriesRes.reason, loadLive));
      return;
    }
    const activities = activitiesOfSkill(key, entriesRes.value?.data?.items ?? []);
    activitiesList.replaceChildren(...(activities.length
      ? activities.map((a) => el('a', {
          class: 'card librow',
          href: `#/library/${encodeURIComponent(a.key)}`,
          title: 'قالب اجرای فعالیت'
        },
          el('div', { style: { minWidth: 0, flex: '1 1 280px' } },
            el('b', {}, a.title || a.key),
            a.targetTitle ? el('div', { class: 'exb-grades', style: { marginTop: 'var(--sp-2)' } },
              el('span', { class: 'badge badge--neutral' }, icon('target', 12), a.targetTitle)) : null),
          icon('chevL', 14)))
      : [el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0' } },
          'برای این مهارت هنوز فعالیتی ثبت نشده است.')]));
    if (metaRes.status !== 'fulfilled') return; // حوزه/کارت آماده نرم می‌افتد — سربرگ با گروه می‌ماند
    const m = metaRes.value?.data ?? {};
    const domainFa = skillDomainMapOf(m.taxonomyTree)[key] ?? null;
    if (descEl.isConnected) {
      descEl.textContent = [group?.fa, domainFa ? `حوزه: ${domainFa}` : null].filter(Boolean).join(' · ');
    }
    const counts = m.focusFacets?.counts ?? m.focusFacets ?? {};
    const cards = Math.max(0, Number(counts[key]) || 0);
    if (cards > 0 && cardsSlot.isConnected) {
      cardsSlot.replaceChildren(el('a', {
        class: 'btn btn--soft',
        href: '#/exercises',
        style: { textDecoration: 'none', minHeight: '44px' },
        title: `${fa(cards)} کارت آماده در بانک کارت‌ها`
      }, icon('layers', 15), 'کارت‌های آمادهٔ این مهارت', el('span', { class: 'badge badge--neutral' }, fa(cards))));
    }
  }
  loadLive();
}

/* ─── چهرهٔ ۱: لندینگ — روت #/library ───
   چهار گروه مهارتی به‌صورت بخش درون‌خطی؛ دو ردیف فیلتر اختیاری (اختلال/پایه — AND، کلیک دوباره = برداشتن)؛
   هر مهارت: برچسب fa + «n فعالیت» (شمار مدخل‌های دارای این برگ در skillKeys) + «n کارت آماده»
   (focusFacets درخت meta — صفر هم رندر می‌شود). شکست fetch درخت نرم است: زیرعنوان حوزه‌ها می‌افتد؛
   نتیجهٔ خالی فیلتر پیام نرم دارد. دیپ‌لینک‌های قدیمی (?cat=… و امثالش) بی‌صدا لندینگ می‌مانند و
   ?skill=<key> / ?entry=<key> به صفحهٔ خودشان هدایت نرم می‌شوند. */
export async function renderInterventionLibrary(container, ctx = null) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'کتابخانهٔ مداخلات برای مدیر و درمانگر فعال است.' }));
    return;
  }
  container.replaceChildren(skeletonState('cards', 3)); // اسکلت فقط برای سوارشدن نما
  ensureLibCss();

  const seedQuery = ctx?.query && typeof ctx.query === 'object' ? ctx.query : {};
  const seedTab = libraryTabOf(seedQuery);
  const seedKey = String(seedQuery[seedTab] ?? '').trim();
  if ((seedTab === 'skill' || seedTab === 'entry') && seedKey) {
    location.hash = seedTab === 'skill'
      ? `#/library/skill/${encodeURIComponent(seedKey)}`
      : `#/library/${encodeURIComponent(seedKey)}`;
    return;
  }

  let items = [];
  try {
    const res = await api.get(`/api/library/entries${qs({ status: 'published', page: 1, page_size: 100 })}`);
    items = res.data?.items ?? [];
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderInterventionLibrary(container, ctx)));
    return;
  }
  let domainMap = {};
  let cardCounts = {};
  try {
    const res = await api.get('/api/exercises/meta');
    domainMap = skillDomainMapOf(res.data?.taxonomyTree);
    cardCounts = res.data?.focusFacets?.counts ?? res.data?.focusFacets ?? {};
  } catch { /* درخت حیاتی نیست — زیرعنوان حوزه‌ها می‌افتد و فهرست مهارت‌ها تخت می‌ماند */ }

  const sets = skillSetsOfEntries(items);
  const state = { disorder: '', grade: null };

  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'کتابخانهٔ مداخلات'),
      el('div', { class: 'page-head__desc' }, 'مسیر کار: مهارت ← فعالیت ← اجرای جلسه')));

  const filterBox = el('div', { class: 'card libfilters' });
  function chipBtn(label, active, onToggle, title) {
    return el('button', {
      type: 'button',
      class: `chip${active ? ' is-active' : ''}`,
      'aria-pressed': String(active),
      style: { cursor: 'pointer' },
      onclick: onToggle,
      title
    }, label);
  }
  function drawFilters() {
    filterBox.replaceChildren(
      el('div', { class: 'cell-sub' }, 'فیلتر اختیاری — دو ردیف با هم AND می‌شوند؛ کلیک دوباره چیپ آن را برمی‌دارد'),
      el('div', { class: 'libfilters__row' },
        el('span', { class: 'libfilters__name' }, 'اختلال'),
        ...Object.keys(DISORDER_LABELS).map((k) => chipBtn(DISORDER_LABELS[k], state.disorder === k,
          () => { state.disorder = state.disorder === k ? '' : k; drawFilters(); draw(); },
          'فیلتر اختلال — اختیاری'))),
      el('div', { class: 'libfilters__row' },
        el('span', { class: 'libfilters__name' }, 'پایه'),
        ...Object.keys(GRADE_LABELS).map((g) => {
          const n = Number(g);
          return chipBtn(GRADE_LABELS[g], state.grade === n,
            () => { state.grade = state.grade === n ? null : n; drawFilters(); draw(); },
            'فیلتر پایه تحصیلی — اختیاری');
        })));
  }

  const zone = el('div', { class: 'libland' });
  function skillChipEl(row) {
    return el('a', {
      class: 'libskill',
      href: `#/library/skill/${encodeURIComponent(row.key)}`,
      title: `${row.fa} — صفحهٔ مهارت`,
      'aria-label': `${row.fa}: ${fa(row.entries)} فعالیت و ${fa(row.cards)} کارت آماده`
    },
      el('span', { class: 'libskill__name' }, row.fa),
      el('span', { class: 'badge badge--neutral' }, `${fa(row.entries)} فعالیت`),
      el('span', { class: `badge ${row.cards > 0 ? 'badge--success' : 'badge--neutral'}` }, `${fa(row.cards)} کارت آماده`));
  }
  function draw() {
    const blocks = [];
    let shown = 0;
    for (const g of LIBRARY_GROUPS) {
      const rows = skillRowsOf(g.key, state, sets, cardCounts);
      if (!rows.length) continue;
      shown += rows.length;
      const domains = domainsOfGroup(g.key, domainMap);
      blocks.push(el('section', { class: 'card libgroup' },
        el('div', {},
          el('b', { class: 'libgroup__title' }, g.fa),
          el('div', { class: 'cell-sub' }, g.desc)),
        domains.length ? el('div', { class: 'cell-sub' }, `حوزه‌ها: ${domains.join('، ')}`) : null,
        el('div', { class: 'libskills' }, ...rows.map(skillChipEl))));
    }
    if (!shown) {
      blocks.push(emptyState({
        iconName: 'filter',
        title: 'با این فیلترها مهارتی پیدا نشد',
        hint: 'یکی از فیلترهای اختلال یا پایه را بردارید تا فهرست کامل مهارت‌ها بیاید.',
        actionLabel: 'برداشتن فیلترها',
        onAction: () => { state.disorder = ''; state.grade = null; drawFilters(); draw(); }
      }));
    }
    zone.replaceChildren(...blocks);
  }

  drawFilters();
  container.replaceChildren(head, filterBox, zone);
  draw();
}
