# سند طراحی موج ۱.۲۷.۱۴۳ — بازطراحی فیلترها و کپی باشگاه ذهن

موج ۱۹ · عامل مالک: **A4 نمای بازی‌ها** · مخزن: `/home/z/my-project/repo` · پایه: ۱.۲۷.۱۴۰
فایل‌های در اختیار این طراحی: `public/assets/js/views/games.js` · `public/assets/js/views/session-mode.js` (فقط fallback میراث) · `src/__tests__/front-games-ui.test.ts`
مرجع قرارداد: `agent-ctx/wave-19-spec.md` §۱(بند ۶–۹) و §۶ — تصمیم‌های کارفرما **نهایی** است؛ این سند آن‌ها را تا سطح «کد بنویس» جزئی می‌کند و هیچ تصمیم تازه‌ای به عهدهٔ dev نمی‌گذارد.
سنگ‌بنای داده: `rehacom.js` (REHACOM_GROUPS، ARCADE_GAMES با ۴۶ ردیف، LEGACY_ARCADE_TITLES) و `sd-exercises.js` (SD_EXERCISES با ۴۰ ردیف؛ tier = 'A'|'B'|'C') — **هر دو فقط‌خواندنی برای A4**.

---

## ۰) تصمیم‌های قطعی این سند (D1 تا D۱۲ — بدون بازگشت)

| شناسه | تصمیم |
|---|---|
| **D1** | دو شمارندهٔ مجزا: شمارندهٔ بانک در نوار واحد (`data-count`، رشتهٔ «بازی») و شمارندهٔ باشگاه در نوار باشگاه (`data-sd-count`، رشتهٔ «تمرین»). یک شمارندهٔ ادغامی رد می‌شود چون دو واحد شمارش متفاوت («بازی/بسته» در برابر «تمرین») و دو کل متفاوت دارد؛ §۶ قرارداد رشتهٔ «۴۰ تمرین» را صریح لازمه. |
| **D2** | انتخاب گروه REHACOM **بالای کارت باشگاه** و در نوار واحد (`gmk-toolbar`) می‌نشیند — نه داخل بخش باشگاه. دلیل: §۱ بند ۸ «بانک و باشگاه هم‌زمان فیلتر شوند» و یک واژگان واحد؛ چیپ‌های گروهِ قدیمی باشگاه («همهٔ گروه‌های مرکز» + ۸ چیپ) **حذف کامل** می‌شوند. |
| **D3** | فهرست گزینه‌های سلکت گروه، **ثابت و کامل ۱۰ گروه REHACOM_GROUPS** است (نه دینامیک از ردیف‌های موجود). دلیل: واژگان پایدار، تست‌پذیری، نبود پرش گزینه‌ها هنگام تغییر بسته‌ها. گروهِ خالی در هر دو بخش → حالت خالی همان بخش (§۷). |
| **D4** | فیلتر گروه با **شناسهٔ گروه** (`state.group: string، '' = همه`) کار می‌کند، نه با عنوان؛ هر دو بخش با id مقایسه می‌کنند (`domainOfEntry(e).id` برای بانک، `e.group` برای باشگاه). سابقهٔ ذخیره‌شده هم id است — سازگاری کامل با کلید قدیمی. |
| **D5** | چیپ‌های درجهٔ شواهد، داخل **نوارِ خودِ باشگاه** (`gmk-sd__bar`) و دقیقاً جای چیپ‌های گروه قدیمی می‌نشینند: `[چیپ‌ها] [راهنمای درجه‌ها] [شمارندهٔ باشگاه]`. |
| **D6** | سربرگ‌های گروه باشگاه الگوی `gmk-cat` بانک را می‌گیرند اما با **شناسهٔ جداشده**: `gmk-cat-sd-<gid>` (بانک: `gmk-cat-<gid>`) تا هرگز دو عنصر با id یکسان در صفحه نباشد؛ پرش مسیر جلسه با اولویت برچسب sd به یکی از دو لنگر می‌رود. |
| **D7** | مرتب‌سازی درون‌گروه باشگاه: **درجهٔ شواهد (A→B→C) سپس نام فارسی** (`localeCompare(_, 'fa')`). |
| **D8** | پایداری (persistence): گروه مشترک زیر همان کلید قدیمی **`gmk_sd_domain`** (بدون مایگریشن؛ مقادیر قبلی id همان فضای جدید است)؛ درجهٔ شواهد زیر کلید تازهٔ **`gmk_sd_tier`** با مقادیر `'' | 'A' | 'AB'`. مقدار نامعتبر هر دو → `''`. |
| **D9** | بافتار جست‌وجوی بانک (`matchesBase`) با **عنوان گروه** هم گسترش می‌یابد تا جست‌وجوی واژگانِ گروه («حافظه»، «توجه»، …) در هر دو بخش رفتار یکسان داشته باشد. |
| **D10** | رفع نشتی متن: تول‌تیپ نشان شواهد امروز `مبنای علمی: undefined` می‌دهد (`ex.ref` در SD_EXERCISES وجود ندارد) — تول‌تیپ تازه = فقط برچسب کامل درجه (`SD_TIER_LABEL[ex.tier]`). |
| **D11** | هر دو شمارنده `aria-live="polite"` می‌گیرند تا تغییر نتیجهٔ فیلتر برای کاربر صفحه‌خوان اعلام شود. |
| **D12** | **فیلتر مدت (دقیقه) اضافه نمی‌شود**؛ مدت فقط واقعِ کارت می‌ماند (و در کاتالوگ راهنمای درمانگر A5). مجموعهٔ فیلترها عین §۱ بند ۸ است: جست‌وجو + گروه + باند سنی (بانک) + درجهٔ شواهد (باشگاه). |

---

## ۱) آناتومی نوار ابزار واحد

### ۱.۱ پاسخ به پرسش جای‌گیری

انتخاب گروه **بالای کارت باشگاه** می‌نشیند، در `gmk-toolbar` سراسری، بین پنل مسیر جلسه و بخش باشگاه — همان جایی که امروز نوار ابزار هست. ترتیب فرزندان `container` در `renderPackagesTab` (امروز L894) **دست‌نخورده** می‌ماند:

```
container.replaceChildren(pathWrap, toolbar.root, bandToggleWrap, sdWrap, listWrap);
```

پس نوار واحد به‌طور طبیعی بر هر دو بخشِ پایین خود (باشگاه `sdWrap` و بانک `listWrap`) اعمال می‌شود. چیپ‌های بانک‌محور (باند سنی) و چیپ‌های باشگاه‌محور (درجهٔ شواهد) در «بخش خودشان» می‌مانند تا وسوسهٔ فیلترِ متقاطع (سنی روی باشگاه / شواهد روی بانک) از راه DOM هم بسته شود.

### ۱.۲ طرح دقیق DOM (درخت عناصر با کلاس‌های gmk-*)

```
<div class="gmk-pagehead …">                                ← سربرگ صفحه (کپی §۵-ردیف ۱)
<div class="tabs">بانک بازی‌ها | ارسال به دانش‌آموز | گزارش | حالت جلسه</div>   ← دست‌نخورده
<div>                                                       ← container تب packages
│
├─ <div>                                                    ← pathWrap — دست‌نخورده
│   └─ <details class="gmk-path"> … «مسیر جلسهٔ پیشنهادی» …
│
├─ <div class="gmk-toolbar">                                ← ★ نوار واحد (مشترک بانک + باشگاه)
│   ├─ <div class="gmk-toolbar__search">
│   │   └─ <input class="input" type="search" autocomplete="off"
│   │          placeholder="جست‌وجوی بازی یا تمرین…"
│   │          aria-label="جست‌وجوی بازی و تمرین">
│   ├─ <div class="gmk-toolbar__filters">
│   │   └─ <select class="select" aria-label="فیلتر گروه علمی مرکز"
│   │             title="بانک بازی‌ها و باشگاه ذهن هم‌زمان فیلتر می‌شوند">
│   │       ├─ <option value="">همهٔ گروه‌ها</option>
│   │       └─ <option value="{gid}">{title گروه}</option>   ← ×۱۰، عین ترتیب REHACOM_GROUPS
│   ├─ <div class="gmk-agetabs" role="group"
│   │       aria-label="انتخاب باند سنی برای بانک بازی‌ها">    ← فقط بانک اثر دارد
│   │   └─ <button class="gmk-agetab" data-band="{id}" aria-pressed>…</button> ×۵
│   └─ <span class="gmk-toolbar__count" data-count aria-live="polite">
│           «{fa(total)} بازی» | «{fa(shown)} از {fa(total)} بازی»</span>
│
├─ <div class="gmk-outband__wrap">…</div>                    ← دکمهٔ خارج از باند — دست‌نخورده (فقط بانک)
│
├─ <div class="gmk-sd">                                      ← ★ باشگاه ذهن
│   ├─ <div class="card gmk-card gmk-sd__intro">
│   │   ├─ <div class="gmk-card__head">
│   │   │   ├─ <span class="gmk-sd__brand" aria-hidden="true"> (svg برند)
│   │   │   └─ <div class="gmk-card__titlewrap">
│   │   │       ├─ <div class="gmk-card__title">باشگاه ذهن</div>
│   │   │       └─ <div class="gmk-sd-card__sub">زیرعنوان تازه</div>
│   │   ├─ <p class="gmk-card__desc">پاراگراف تازه (§۵-ردیف ۴)</p>
│   │   └─ <div class="gmk-card__actions">
│   │       ├─ <button class="btn btn--primary btn--sm" aria-label="اجرای باشگاه ذهن درون اپ">شروع باشگاه</button>
│   │       └─ <a class="btn btn--soft btn--sm" href="/arcade/therapist-guide/"
│   │              target="_blank" rel="noopener"
│   │              aria-label="راهنمای درمانگر در تب تازه">راهنمای درمانگر</a>
│   ├─ <div class="gmk-sd__bar">
│   │   ├─ <div class="gmk-sd__chips" role="group"
│   │   │       aria-label="فیلتر درجهٔ شواهد تمرین‌های باشگاه ذهن">
│   │   │   ├─ <button class="gmk-sd-chip" data-tier="" aria-pressed>همهٔ درجه‌ها</button>
│   │   │   ├─ <button class="gmk-sd-chip" data-tier="A" aria-pressed>فقط A</button>
│   │   │   └─ <button class="gmk-sd-chip" data-tier="AB" aria-pressed>A و B</button>
│   │   ├─ <span class="gmk-sd__legend">A آزمون استاندارد · B پارادایم شناخته‌شده · C بازی الهام‌گرفته</span>
│   │   └─ <span class="gmk-toolbar__count" data-sd-count aria-live="polite">
│   │           «۴۰ تمرین» | «{fa(n)} از ۴۰ تمرین»</span>
│   └─ deck | emptyState
│       ├─ <section class="gmk-group" id="gmk-cat-sd-{gid}">      ×k (فقط گروه‌های غیرخالی؛ ترتیب REHACOM_GROUPS)
│       │   ├─ <div class="gmk-group__head">
│       │   │   ├─ <span class="gmk-chip {g.cls || 'gmk-chip--d1'}">
│       │   │   │   ├─ <span class="gmk-chip__dot" aria-hidden="true">
│       │   │   │   └─ «{title گروه}»
│       │   │   └─ <span class="gmk-group__line" aria-hidden="true">
│       │   └─ <div class="gmk-deck gmk-sd__deck">
│       │       └─ <div class="card gmk-card gmk-sd-card" data-sd-ex="{id}" data-sd-group="{gid}"> ×n
│       └─ یا emptyState(icon 'search', «تمرینی با این فیلتر پیدا نشد», «گروه یا درجهٔ شواهد را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید.»)
│
└─ <div>                                                     ← listWrap — بانک
    ├─ <section class="gmk-group" id="gmk-cat-{gid}"> ×k …   ← ساختار امروز، دست‌نخورده
    └─ <details class="gmk-drafts"> (فقط مدیر)
```

### ۱.۳ رفتار دقیق کنترل‌های نوار واحد

| کنترل | رخداد | اثر | پایداری |
|---|---|---|---|
| جست‌وجو | `input` | `state.q = value.trim()` → `apply()` | بدون پایداری (رفتار امروز) |
| سلکت گروه | `change` | `state.group = value` → `sdPersist(state)` → `apply()`؛ **بانک و باشگاه هم‌زمان** | `localStorage['gmk_sd_domain']` |
| چیپ باند سنی | `click` | `state.band = b.id` → `apply()`؛ فقط `matchesFilters` بانک؛ sd با `ages:null` همیشه می‌گذرد | بدون پایداری (رفتار امروز) |
| چیپ درجهٔ شواهد | `click` | `sdState.tier = value ('' | 'A' | 'AB')` → `sdPersist(state)` → `apply()`؛ فقط بخش باشگاه | `localStorage['gmk_sd_tier']` |

منطق عطفی (AND) سراسری:
- **باشگاه**: `e.group === state.group (یا '')` AND `شرط درجه` AND `hay.includes(state.q)` — باند سنی در این منطق **حضور ندارد**.
- **بانک**: `matchesBase (گروه + جست‌وجو)` AND `bandHides (مگر showOut)` — درجهٔ شواهد در این منطق حضور ندارد.

### ۱.۴ حالت‌ها (resting / hover / focus / active / disabled)

| کنترل | resting | hover | focus-visible | active (انتخاب‌شده) | disabled |
|---|---|---|---|---|---|
| input جست‌وجو | `.input` پایه | قاعدهٔ سراسری `.input` | قاعدهٔ سراسری `:focus-visible` | — | هرگز disabled نمی‌شود |
| select گروه | `.select` پایه؛ `max-width:190px` از `.gmk-toolbar__filters .select` | قاعدهٔ سراسری | قاعدهٔ سراسری | گزینهٔ منتخب native | هرگز |
| `.gmk-agetab` | `surface-2` + حاشیهٔ `border` | `border-color: border-strong` + `color: text` (قاعدهٔ موجود L4558) | قاعدهٔ سراسری | `.gmk-agetab--on` (`primary-soft`) + `aria-pressed="true"` | هرگز |
| `.gmk-sd-chip` | `surface` + حاشیهٔ `border` + `text-2` | `border-color/color: accent-strong` (موجود L4625) | **قاعدهٔ تازه §۹-CSS**: `box-shadow: var(--focus-ring)` | `.gmk-sd-chip--on` (`accent-soft`) + `aria-pressed="true"` | هرگز |
| `.gmk-sd__legend` | `text-3` / `fs-xs` | — | — | — | متن ثابت، تعاملی نیست |

### ۱.۵ چیدمان RTL

جهت از `<html dir="rtl">` به ارث می‌رسد؛ همهٔ flexها `flex-wrap` دارند و ترتیب دیدنی (راست‌به‌چپ) این است:

- **نوار واحد**: `[جست‌وجو] → [سلکت گروه] → [چیپ‌های باند سنی] → [شمارندهٔ بانک در انتهای چپ]`. جست‌وجو `flex: 1 1 220px` (کش‌دار)، سلکت `max-width:190px`، چیپ‌ها `flex: 0 1 auto` با اسکرول افقی مجاز (`overflow-x:auto` موجود)، شمارنده `flex:none`.
- **نوار باشگاه**: `[چیپ‌های درجه] → [راهنمای درجه‌ها] → [شمارندهٔ باشگاه]`. `.gmk-sd__chips` همان `flex: 1` امروز را نگه می‌دارد تا legend و شمارنده به انتهای خط (چپ) رانده شوند؛ در عرض کم، همه با `flex-wrap` (موجود در `.gmk-sd__bar`) می‌شکنند — اول چیپ‌ها، بعد legend، بعد شمارنده.
- ارقام شمارنده‌ها با `fa()` فارسی‌نما؛ صفر حرف لاتین در رشته‌های روبه‌کاربر.

---

## ۲) فیلتر درجهٔ شواهد (فقط باشگاه)

### ۲.۱ جای دقیق

داخل سربرگ بخش باشگاه — در `gmk-sd__bar`، دقیقاً جای چیپ‌های گروه قدیمی ( games.js L563-566 ). ساختار نوار به ترتیب DOM: گروه چیپ‌ها (role=group) → legend → شمارنده. این نوار **بیرون** کارت معرفی (`gmk-sd__intro`) می‌ماند تا هنگام تغییر فیلتر، کارت معرفی ثابت بماند و فقط deck جایگزین شود.

### ۲.۲ سه چیپ و مقادیر

| برچسب دیدنی | مقدار | گزارهٔ پالایش |
|---|---|---|
| «همهٔ درجه‌ها» | `''` | همیشه true |
| «فقط A» | `'A'` | `e.tier === 'A'` |
| «A و B» | `'AB'` | `e.tier !== 'C'` |

- کلاس دکمه‌ها همان `gmk-sd-chip` (زبان دیدنی چیپ‌های قدیمی حفظ می‌شود) + `gmk-sd-chip--on` روی چیپ فعال + `aria-pressed` دوحالتی.
- دقیقاً **یک** چیپ در هر لحظه فعال است (radio-semantics با دکمه‌های aria-pressed — الگوی موجود `gmk-agetab`).

### ۲.۳ راهنمای درون‌خطی (legend)

`<span class="gmk-sd__legend">A آزمون استاندارد · B پارادایم شناخته‌شده · C بازی الهام‌گرفته</span>`
— عین جملهٔ پایانی پاراگراف کارت معرفی؛ همیشه دیدنی است (نه tooltip، نه aria-hidden) چون تنها شرحِ همیشگیِ درجه‌ها کنار اهرم فیلتر است. legend روی تلفن به خط خودش می‌شکند.

### ۲.۴ برهم‌کنش با جست‌وجو + گروه + سن

```
دیدنی(تمرین) = تطابق‌گروه (state.group) ∧ تطابق‌درجه (sdState.tier) ∧ تطابق‌جست‌وجو (state.q)
باند سنی: هیچ اثری روی باشگاه ندارد (ages:null → ageFitsBand همیشه true)؛
جای توضیح این رفتار، چیپ «همهٔ سنین» روی خود کارت است (§۴).
```

شمارندهٔ باشگاه (`data-sd-count`) همیشه حاصل همین سه‌تایی است. گروهی که بعد از پالایش صفر کارت دارد، **اصلاً رندر نمی‌شود** (نه سربرگ خالی).

### ۲.۵ کد اسکلت (عیناً پیاده شود)

```js
const SD_CLUB_TIER_KEY = 'gmk_sd_tier';
const SD_TIER_FILTERS = ['', 'A', 'AB'];
const SD_TIER_RANK = { A: 0, B: 1, C: 2 };

function sdLoadGroup() {
  try { const v = localStorage.getItem(SD_CLUB_DOMAIN_KEY) ?? '';
        return v && REHACOM_GROUP_BY_ID[v] ? v : ''; } catch (e) { return ''; }
}
function sdLoadTier() {
  try { const v = localStorage.getItem(SD_CLUB_TIER_KEY) ?? '';
        return SD_TIER_FILTERS.includes(v) ? v : ''; } catch (e) { return ''; }
}
const sdState = { tier: sdLoadTier() };          // فقط tier؛ group به state مشترک رفت
function sdPersist(state) {
  try {
    localStorage.setItem(SD_CLUB_DOMAIN_KEY, state.group);
    localStorage.setItem(SD_CLUB_TIER_KEY, sdState.tier);
  } catch (e) { /* بی‌اهمیت */ }
}
```

```js
/* داخل sdClubSection(state, onFilter, goSession) — جایگزین بلوک chips امروز (L513-525) */
const tierChips = [
  { v: '',   label: 'همهٔ درجه‌ها' },
  { v: 'A',  label: 'فقط A' },
  { v: 'AB', label: 'A و B' }
].map((t) => el('button', {
  class: 'gmk-sd-chip' + (sdState.tier === t.v ? ' gmk-sd-chip--on' : ''), type: 'button',
  dataset: { tier: t.v }, 'aria-pressed': String(sdState.tier === t.v),
  onclick: () => { sdState.tier = t.v; sdPersist(state); onFilter(); }
}, t.label));

const filtered = SD_EXERCISES.filter((e) => {
  if (state.group && e.group !== state.group) return false;
  if (sdState.tier === 'A' && e.tier !== 'A') return false;
  if (sdState.tier === 'AB' && e.tier === 'C') return false;
  if (!q) return true;
  const hay = `${e.name} ${e.id} ${domTitle(e.domain)} ${groupTitle(e.group)} ${e.ref ?? ''}`;
  return hay.includes(q);
});
```

---

## ۳) گروه‌بندی دک باشگاه

### ۳.۱ الگوی سربرگ — هم‌الگوی بانک با id جداشده

هر گروهِ غیرخالی یک `section.gmk-group` با `id="gmk-cat-sd-{gid}"` می‌گیرد؛ سربرگ = `gmk-chip {g.cls || 'gmk-chip--d1'}` (نقطه + عنوان گروه) + `gmk-group__line` — **بدون شمارش، بدون کد RehaCom، بدون ردیف درجه** (منفی‌پین‌های موجود §۶ تست را نمی‌شکند). ترتیب گروه‌ها = ترتیب رسمی `REHACOM_GROUPS`. deck درون‌گروهی: `gmk-deck gmk-sd__deck`.

### ۳.۲ مرتب‌سازی درون‌گروه

```js
rows.sort((a, b) =>
  (SD_TIER_RANK[a.tier] - SD_TIER_RANK[b.tier]) || a.name.localeCompare(b.name, 'fa'));
```
یعنی در هر گروه اول تمرین‌های A، بعد B، بعد C؛ هم‌درجه‌ها الفبای فارسی. توزیع امروز: سرعت ۳ · توجه ۶ · حافظه ۸ · اجرایی ۶ · فضایی ۴ · عدد ۵ · خواندن ۳ · دیداری‌حرکتی ۵ = ۴۰ (A=۲۰، B=۱۳، C=۷).

### ۳.۳ کد اسکلت deck باشگاه

```js
function sdGroupedDeck(filtered, goSession) {
  const byGroup = new Map();
  for (const e of filtered) {
    const g = REHACOM_GROUP_BY_ID[e.group] ?? REHACOM_GROUP_BY_ID.general;
    if (!byGroup.has(g.id)) byGroup.set(g.id, { g, rows: [] });
    byGroup.get(g.id).rows.push(e);
  }
  const wrap = el('div', {});
  for (const g of REHACOM_GROUPS) {                 // ترتیب رسمی؛ گروه خالی رد می‌شود
    const bucket = byGroup.get(g.id);
    if (!bucket) continue;
    const rows = [...bucket.rows].sort((a, b) =>
      (SD_TIER_RANK[a.tier] - SD_TIER_RANK[b.tier]) || a.name.localeCompare(b.name, 'fa'));
    wrap.appendChild(el('section', { class: 'gmk-group', id: `gmk-cat-sd-${g.id}` },
      el('div', { class: 'gmk-group__head' },
        el('span', { class: `gmk-chip ${g.cls || 'gmk-chip--d1'}` },
          el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), g.title),
        el('span', { class: 'gmk-group__line', 'aria-hidden': 'true' })),
      el('div', { class: 'gmk-deck gmk-sd__deck' },
        rows.map((e) => sdCard(e, goSession)))));
  }
  return wrap;
}
```

### ۳.۴ شمارنده و حالت‌های خالی

- شمارندهٔ باشگاه ( متن ثابت، فقط عدد عوض می‌شود ):
  - بدون هیچ فیلتر فعال: **«۴۰ تمرین»** (`filtered.length === SD_EXERCISES.length`).
  - با هر فیلتر فعال: **«{fa(filtered.length)} از ۴۰ تمرین»** — منطق و رشتهٔ امروزِ L527-529 عیناً حفظ می‌شود.
- دکٔ خالی باشگاه (سربرگ‌های گروه + نوار چیپ‌ها می‌مانند، فقط deck جایگزین می‌شود):
  - عنوان: **«تمرینی با این فیلتر پیدا نشد»** (icon 'search')
  - راهنما: **«گروه یا درجهٔ شواهد را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید.»**
- حالت خالی بانک دست‌نخورده می‌ماند جز راهنما (§۵-ردیف ۱۸) که با فیلتر گروهِ تازه هم‌راستا می‌شود.

### ۳.۵ پرش مسیر جلسه به لنگرهای گروه (رفع تداخل id)

```js
function resolveRef(rec) {
  if (rec.type === 'arcade') {
    const game = ARCADE_GAMES.find((x) => x.slug === rec.ref);
    if (!game) {
      /* موج ۱.۲۷.۱۴۳ — عنوان میراث نتایج/پیش‌نویس‌های قدیمی؛ اول نقشهٔ میراث، بعد کاتالوگ زنده */
      return { present: false, legacyTitle: LEGACY_ARCADE_TITLES[rec.ref] ?? null,
               groupId: null, groupTitle: '', type: rec.type, ref: rec.ref };
    }
    const d = REHACOM_GROUP_BY_ID[game.group] ?? FALLBACK_DOMAIN;
    return { present: true, title: game.titleFa, sd: game.slug.startsWith('sd-'),
             groupId: d.id, groupTitle: d.title, type: rec.type, ref: rec.ref };
  }
  /* … شاخهٔ pkg امروز دست‌نخورده (sd: false پیش‌فرض) … */
}

function jumpToGroup(gid, preferClub) {
  if (!gid) return;
  const bank = document.getElementById(`gmk-cat-${gid}`);
  const club = document.getElementById(`gmk-cat-sd-${gid}`);
  (preferClub ? (club ?? bank) : (bank ?? club))
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
```
در `pathPanel`: `href: \`#gmk-cat-${res.sd ? 'sd-' : ''}${res.groupId}\`` و `jumpToGroup(res.groupId, res.sd)`. fallback دوسویه تضمین می‌کند وقتی فیلتر جاری لنگرِ مبدأ را حذف کرده، کاربر به لنگرِ همان گروه در بخش دیگر می‌رسد.

---

## ۴) تغییرات واقعِ کارت sd

1. **چیپ تازهٔ «همهٔ سنین»** در `gmk-card__facts` — جای دقیق: بلافاصله بعد از نشان شواهد، قبل از مدت. ترتیب نهایی facts:
   `چیپ گروه مرکز` → `نشان شواهد (شواهد A/B/C)` → `«همهٔ سنین»` → `مدت`.
   ```js
   el('span', { class: 'gmk-fact' }, icon('student', 12), 'همهٔ سنین')
   ```
   (هم‌آیکون با سنِ کارت‌های بانک `icon('student', 12)` — هم‌خانوادهٔ دیدنی.)
2. **نشان شواهد تول‌تیپ می‌گیرد ولی درست** (رفع D10):
   ```js
   el('span', { class: `gmk-sd-tier gmk-sd-tier--${ex.tier}`, title: tierLabel }, `شواهد ${ex.tier}`)
   ```
   متن دیدنی «شواهد A» و کلاس رنگی tier--A/B/C دست‌نخورده.
3. **نقش واقعِ مدت — بدون تغییر**: `sdMinutesText(ex.minutes)` («حدود ۲ دقیقه» / «۱ تا ۲ دقیقه») با `icon('clock', 12)` می‌ماند؛ نقشش برآورد دوز جلسه است و طبق D12 اهرم فیلتر نمی‌شود (دامنهٔ sd فقط ۱-۵ دقیقه است و قدرت تفکیک ندارد؛ کاتالوگ درمانگرِ A5 مدت را کامل منتشر می‌کند).
4. بقیهٔ آناتومی کارت (head/fig/sub/actions و دو دکمهٔ «شروع تمرین» و «افزودن به جلسه») **دست‌نخورده**.

---

## ۵) جدول کپی نهایی — منبع یگانهٔ dev و پین‌های تست

هر ردیف عیناً string-replacement است. «کد» = تغییر داخل کامنت/ویژگی غیردیدنی.

| # | مکان | کهنه (عیناً) | تازه (عیناً) | نوع |
|---|---|---|---|---|
| ۱ | games.js:L940 (page-head desc) | `بانک بازی‌ها بر پایهٔ کاتالوگ RehaCom و سلسله‌مراتب توجه — ارسال، گزارش و حالت جلسه در تب‌های بعدی.` | `تشخیص هدف، چیدن جلسه و پیگیری پیشرفت — کاتالوگ بر پایهٔ گروه‌های علمی مرکز و درجهٔ شواهد.` | متن |
| ۲ | games.js:L545 | `باشگاه سیناپس‌دوجو` | `باشگاه ذهن` | متن |
| ۳ | games.js:L546 | `کاتالوگ کامل تمرین‌های شناختی و دوسویه — متن و فونت فارسی، بدون تغییر در خود بازی‌ها` | `تمرین‌های شناختی فارسی‌سازی‌شده برای کودکان — اجرا در جلسهٔ درمانگر و ثبت نتیجه در پرونده.` | متن |
| ۴ | games.js:L550 | `۴۰ تمرین بر پایهٔ پارادایم‌های شناختی شناخته‌شده (فلنکر، استروپ، کورسی، ن‌پشت، برج لندن و…)، دسته‌بندی‌شده در گروه‌های علمی مرکز با درجه‌بندی شواهد (A آزمون استاندارد / B پارادایم شناخته‌شده / C بازی الهام‌گرفته). از طریق جلسهٔ درمانگر برای دانش‌آموز صادر می‌شود و نتیجه‌اش در موتور ثبت نتایج و پروفایل دانش‌آموز می‌نشیند.` | `۴۰ تمرین بر پایهٔ پارادایم‌های شناختی شناخته‌شده (فلنکر، استروپ، کورسی و…) در ۸ گروه علمی مرکز. هر تمرین از طریق جلسه برای کودک صادر می‌شود، نتیجه‌اش در پرونده می‌نشیند و روند جلسه‌به‌جلسه در کارت «گزارش پیشرفت» پرونده دیده می‌شود. درجهٔ شواهد: A آزمون استاندارد · B پارادایم شناخته‌شده · C بازی الهام‌گرفته.` | متن |
| ۵ | games.js:L553 (aria دکمهٔ شروع باشگاه) | `اجرای باشگاه سیناپس‌دوجو درون اپ` | `اجرای باشگاه ذهن درون اپ` | aria |
| ۶ | games.js:L556 (title پخش‌کننده) | `'باشگاه سیناپس‌دوجو'` | `'باشگاه ذهن'` | متن |
| ۷ | games.js:L559 (href لینک راهنما) | `href: '/play/sd/guide.html'` | `href: '/arcade/therapist-guide/'` | href |
| ۸ | games.js:L560 (aria لینک راهنما) | `راهنمای تمرین‌های سیناپس‌دوجو در تب تازه` | `راهنمای درمانگر در تب تازه` | aria |
| ۹ | games.js:L560 (برچسب دیدنی) | `راهنمای کامل` | `راهنمای درمانگر` | متن |
| ۱۰ | games.js:L564 (aria نوار چیپ‌ها) | `فیلتر گروه علمی مرکز برای تمرین‌های سیناپس‌دوجو` | `فیلتر درجهٔ شواهد تمرین‌های باشگاه ذهن` | aria |
| ۱۱ | games.js:L513-525 (آرایهٔ chips) | چیپ‌های گروه: `'همهٔ گروه‌های مرکز'` + ۸ عنوان گروه (کامل حذف) | چیپ‌های درجه: `'همهٔ درجه‌ها'` · `'فقط A'` · `'A و B'` (§۲.۵) | متن |
| ۱۲ | games.js:L535 (عنوان خالی باشگاه) | `با این فیلتر تمرینی پیدا نشد` | `تمرینی با این فیلتر پیدا نشد` | متن |
| ۱۳ | games.js:L536 (راهنمای خالی باشگاه) | `گروه را روی «همهٔ گروه‌های مرکز» برگردانید یا واژهٔ جست‌وجو را ساده‌تر کنید.` | `گروه یا درجهٔ شواهد را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید.` | متن |
| ۱۴ | games.js:L581 (placeholder جست‌وجو) | `جست‌وجوی نام بازی…` | `جست‌وجوی بازی یا تمرین…` | متن |
| ۱۵ | games.js:L582 (aria جست‌وجو) | `جست‌وجوی بازی` | `جست‌وجوی بازی و تمرین` | aria |
| ۱۶ | games.js:L586 (aria سلکت) | `فیلتر حوزهٔ شناختی` | `فیلتر گروه علمی مرکز` | aria |
| ۱۷ | games.js:L587 (گزینهٔ اول) | `همهٔ حوزه‌ها` | `همهٔ گروه‌ها` | متن |
| ۱۸ | games.js:L586 (title سلکت — تازه) | — | `بانک بازی‌ها و باشگاه ذهن هم‌زمان فیلتر می‌شوند` | title |
| ۱۹ | games.js:L619 (aria باند سنی) | `انتخاب باند سنی` | `انتخاب باند سنی برای بانک بازی‌ها` | aria |
| ۲۰ | games.js:L885 (راهنمای خالی بانک) | `باند سنی را روی همهٔ سن‌ها برگردانید یا فیلترها را ساده‌تر کنید.` | `گروه یا باند سنی را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید.` | متن |
| ۲۱ | games.js:L476 (تول‌تیپ نشان شواهد) | `` `${tierLabel} — مبنای علمی: ${ex.ref}` `` | `` tierLabel `` (رفع «undefined») | title |
| ۲۲ | games.js:new (چیپ کارت sd — تازه) | — | `همهٔ سنین` | متن |
| ۲۳ | games.js:new (legend — تازه) | — | `A آزمون استاندارد · B پارادایم شناخته‌شده · C بازی الهام‌گرفته` | متن |
| ۲۴ | games.js:L29 (کامنت سر فایل) | `درجهٔ شواهد علمی تمرین‌های سیناپس‌دوجو …` | `درجهٔ شواهد علمی تمرین‌های باشگاه ذهن …` | کامنت |
| ۲۵ | games.js:L732 (کامنت) | `… در بخش «باشگاه سیناپس‌دوجو» رندر می‌شوند …` | `… در بخش «باشگاه ذهن» رندر می‌شوند …` | کامنت |

**رشته‌هایی که عمداً عوض نمی‌شوند** (پین‌های موجود نباید بشکنند): عنوان صفحهٔ «بازی‌ها — میز درمانگر»، برچسب چهار تب، «شروع باشگاه»، «شروع تمرین»، «افزودن به جلسه»، `شواهد ${ex.tier}`، رشته‌های شمارندهٔ بانک «بازی» و باشگاه «تمرین»، عنوان خالی بانک «با این فیلترها بازی‌ای پیدا نشد»، رشته‌های outband، «مسیر جلسهٔ پیشنهادی»، «چیدن این مسیر در جلسه»، `پیش‌نویس‌ها و در بازبینی (${fa(draftPkgs.length)})`، کل `gmk_session_draft` و قالب آیتم‌های draft.

**یادداشت برند برای ناظر (بیرون از مالکیت A4):** ستون `reha` ردیف‌های sd در `rehacom.js` هنوز «سیناپس‌دوجو (کپی وفادار)» است؛ این مقدار فقط در بافتار جست‌وجوی بانک (که sd را ندارد) و کاتالوگ درمانگر A5 سطح می‌یابد. پیشنهاد: در پیش‌همگام‌سازی ناظر به «باشگاه ذهن (کپی وفادار)» تغییر کند؛ A4 حق ویرایش rehacom.js ندارد.

---

## ۶) فهرست پین‌های تست — `src/__tests__/front-games-ui.test.ts`

### ۶.۱ پین‌های کهنه که باید به‌روز شوند

| تست فعلی (خط) | تغییر لازم |
|---|---|
| «نوار ابزار بانک…» (L28-31) | regex تازه: `'جست‌وجوی بازی و تمرین'` … `'فیلتر گروه علمی مرکز'` … `'همهٔ گروه‌ها'` … `'data-count': ''` … ساختار `gmk-toolbar__filters' }, groupSel), ageBarEl, count`. منفی‌های L30 عیناً بماند. |
| «فعالیت‌های مستقل سطح صفر…» (L99-117) | نام تست → «کارت arcade برای شش بازی زندهٔ قدیمی…»؛ حلقهٔ اسلاگ (L109-114) → فهرست ۴۶تایی §۶.۳؛ **حذف `memory-match-fa` از انتظارها**؛ نگه‌داشتن `window.open` منفی و `target: '_blank', rel: 'noopener'` مثبت؛ افزودن: `href: '/arcade/therapist-guide/'` و `'راهنمای درمانگر'` و منفی `/play/sd/guide.html` و منفی `'راهنمای کامل'`. |
| «هر فعالیت مستقل تیر…» (L140-154) | حذف خط `bySlug['memory-match-fa']` (L144)؛ افزودن `expect(bySlug['spatial-nback-fa'].titleFa).toBe('حافظهٔ مکان')`؛ حلقه‌ها عیناً بماند (با ۴۶ ردیف معتبرند). |
| «قرارداد بازنشستگی منطقی…» (L187-201) | وارونه‌سازی کامل (§۶.۴): چهار اسلاگ retired **غایب** در `ARCADE_GAMES`؛ `R.LEGACY_ARCADE_TITLES` دقیقاً چهار کلید با پسوند «(بازنشسته)»؛ refs مسیر بدون retired و شامل چهار جایگزین sd (این دو خط عیناً می‌ماند). |
| «نوار باند سنی…» (L227-233) | در regex L228: `'aria-label': 'انتخاب باند سنی برای بانک بازی‌ها'`؛ در L230: `const state = { q: '', group: sdLoadGroup(), band: 'all', showOut: false }`؛ بقیهٔ regexهای matchesFilters/outband عیناً. |
| «پنل مسیر جلسه…» (L235-237) | href پین به `` href: `#gmk-cat-${res.sd ? 'sd-' : ''}${res.groupId}` `` به‌روز شود؛ بقیهٔ عبارت‌ها عیناً. |
| «حالت خالی فیلترها…» (L271-274) | `toContain('گروه یا باند سنی را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید')`؛ منفی قدیمی بماند؛ افزودن منفی `'گروه را روی «همهٔ گروه‌های مرکز» برگردانید'`. |
| پین CSS (L62-85) | در for-loop کلاس‌ها دو کلاس تازه: `'.gmk-sd__legend'` و `'.gmk-sd__bar'`؛ بقیهٔ کلاس‌های موجود عیناً. |

### ۶.۲ پین‌های کهنه که بدون تغییر می‌مانند

L11-15 (چهار تب)، L17-20 (سلسله‌مراتب کارت)، L22-26 (gmk-ltr)، L33-35 (توابع گروه‌بندی بانک)، L37-44، L46-60 (کنسول)، L87-92، L94-97، L127-138 (ترتیب گروه‌ها)، L156-165 (KIND_TIER_ROLE)، L167-185 (مسیر باندی)، L203-212 (باندها)، L216-225 (تب جلسه + draft)، L239-269 (ترتیب درون‌دسته، کارت‌ها، پیش‌نویس‌ها، شمارندهٔ «بازی»).

### ۶.۳ پین‌های تازه (describe تازه: «باشگاه ذهن و نوار واحد فیلتر — موج ۱.۲۷.۱۴۳»)

**T1 — کاتالوگ ۴۶تایی و میراث**
```ts
const EXPECTED_46 = [ /* ۶ قدیمی */ 'alertness-fa','vigilance-fa','stop-signal-fa','spatial-nback-fa','trail-fa','pursuit-rotor-fa',
/* ۴۰ باشگاه */ 'sd-glance-fa','sd-path-fa','sd-reaction-fa','sd-reflex-fa','sd-binding-fa','sd-flanker-fa','sd-gonogo-fa','sd-msit-fa',
'sd-pilot-fa','sd-radar-fa','sd-digits-fa','sd-echo-fa','sd-grid-fa','sd-span-fa','sd-memoria-fa','sd-pairs-fa','sd-stories-fa','sd-vault-fa',
'sd-clash-fa','sd-sorting-fa','sd-switch-fa','sd-matrix-fa','sd-nonogram-fa','sd-rotate-fa','sd-tangram-fa','sd-crackTheCode-fa','sd-game2048-fa',
'sd-odd-fa','sd-resources-fa','sd-towers-fa','sd-anagrams-fa','sd-dots-fa','sd-fluency-fa','sd-math-fa','sd-reading-fa','sd-crossMove-fa',
'sd-dualTask-fa','sd-rhythm-fa','sd-swipePattern-fa','sd-tapSeq-fa' ];
expect(R.ARCADE_GAMES.map(g => g.slug)).toEqual(EXPECTED_46);        // طول ۴۶ + هم‌ترتیبی types.ts
expect(R.ARCADE_GAMES.some(g => g.retired === true)).toBe(false);    // صفر retired
expect(Object.keys(R.LEGACY_ARCADE_TITLES)).toEqual(['2048-fa','tangram-fa','tower-fa','memory-match-fa']);
expect(R.LEGACY_ARCADE_TITLES['2048-fa']).toBe('عددخانه (بازنشسته)');
expect(R.LEGACY_ARCADE_TITLES['memory-match-fa']).toBe('جفت‌یاب چهره‌ها (بازنشسته)');
/* هر ۴۰ ردیف sd: desc یکسان و بی‌جارگون */
for (const g of R.ARCADE_GAMES.filter(g => g.slug.startsWith('sd-')))
  expect(g.desc).toBe('تمرین باشگاه ذهن — نتیجه از طریق جلسهٔ درمانگر در پرونده می‌نشیند.');
```

**T2 — برند و کپی باشگاه ذهن** (روی `gamesView`)
```ts
expect(gamesView).toContain("'باشگاه ذهن'");                       // عنوان کارت
expect(gamesView).toContain("'تشخیص هدف، چیدن جلسه و پیگیری پیشرفت — کاتالوگ بر پایهٔ گروه‌های علمی مرکز و درجهٔ شواهد.'");
expect(gamesView).toContain("'تمرین‌های شناختی فارسی‌سازی‌شده برای کودکان — اجرا در جلسهٔ درمانگر و ثبت نتیجه در پرونده.'");
expect(gamesView).toContain("'اجرای باشگاه ذهن درون اپ'");
expect(gamesView).toContain("'راهنمای درمانگر در تب تازه'");
expect(gamesView).toMatch(/icon\('book', 14\), 'راهنمای درمانگر'/);
expect(gamesView).toMatch(/href: '\/arcade\/therapist-guide\/', target: '_blank', rel: 'noopener'/);
expect(gamesView).not.toContain('باشگاه سیناپس‌دوجو');
expect(gamesView).not.toContain('/play/sd/guide.html');
expect(gamesView).not.toContain("'راهنمای کامل'");
```

**T3 — نوار واحد مشترک**
```ts
expect(gamesView).toContain("const state = { q: '', group: sdLoadGroup(), band: 'all', showOut: false }");
expect(gamesView).toContain("const SD_CLUB_DOMAIN_KEY = 'gmk_sd_domain'");
expect(gamesView).toContain("const SD_CLUB_TIER_KEY = 'gmk_sd_tier'");
expect(gamesView).toMatch(/'aria-label': 'فیلتر گروه علمی مرکز'[\s\S]*'همهٔ گروه‌ها'/);
expect(gamesView).toMatch(/title: 'بانک بازی‌ها و باشگاه ذهن هم‌زمان فیلتر می‌شوند'/);
expect(gamesView).toMatch(/placeholder: 'جست‌وجوی بازی یا تمرین…'[\s\S]*'aria-label': 'جست‌وجوی بازی و تمرین'/);
expect(gamesView).toMatch(/if \(state\.group && domain\.id !== state\.group\) return false;[\s\S]*domain\.title\}`/); // بافتار جست‌وجو شامل عنوان گروه
```

**T4 — چیپ‌های درجهٔ شواهد**
```ts
expect(gamesView).toMatch(/'همهٔ درجه‌ها'[\s\S]*'فقط A'[\s\S]*'A و B'/);
expect(gamesView).toContain('A آزمون استاندارد · B پارادایم شناخته‌شده · C بازی الهام‌گرفته');
expect(gamesView).toContain("'aria-label': 'فیلتر درجهٔ شواهد تمرین‌های باشگاه ذهن'");
expect(gamesView).toMatch(/sdState\.tier === 'A' && e\.tier !== 'A'[\s\S]*sdState\.tier === 'AB' && e\.tier === 'C'/);
expect(gamesView).toMatch(/const SD_TIER_FILTERS = \['', 'A', 'AB'\]/);
```

**T5 — گروه‌بندی و شمارندهٔ باشگاه**
```ts
expect(gamesView).toMatch(/id: `gmk-cat-sd-\$\{g\.id\}`/);
expect(gamesView).toMatch(/SD_TIER_RANK\[a\.tier\] - SD_TIER_RANK\[b\.tier\][\s\S]*localeCompare\(b\.name, 'fa'\)/);
expect(gamesView).toMatch(/class: 'gmk-deck gmk-sd__deck'/);
expect(gamesView).toMatch(/`\$\{fa\(filtered\.length\)\} از \$\{fa\(SD_EXERCISES\.length\)\} تمرین`/);
expect(gamesView).toContain('تمرینی با این فیلتر پیدا نشد');
expect(gamesView).toContain('گروه یا درجهٔ شواهد را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید.');
```

**T6 — کارت sd**
```ts
expect(gamesView).toMatch(/icon\('student', 12\), 'همهٔ سنین'/);
expect(gamesView).toMatch(/title: tierLabel \}, `شواهد \$\{ex\.tier\}`/);
expect(gamesView).not.toMatch(/مبنای علمی: \$\{ex\.ref\}/);          // نشتی undefined بسته شد
```

**T7 — میراث و پرش دو‌لنگره**
```ts
expect(gamesView).toMatch(/LEGACY_ARCADE_TITLES\[rec\.ref\] \?\? null/);
expect(gamesView).toMatch(/function jumpToGroup\(gid, preferClub\)[\s\S]*gmk-cat-sd-\$\{gid\}/);
```

**T8 — a11y شمارنده‌ها**
```ts
expect(gamesView).toMatch(/data-count.*aria-live|'aria-live': 'polite'/);
```

### ۶.۴ متن جایگزین تستِ بازنشستگی (عیناً)

```ts
test('قرارداد حذف واقعی: چهار بازی تکراری از کاتالوگ خارج‌اند و فقط با نقشهٔ میراث نام می‌گیرند', () => {
  const RETIRED = ['2048-fa', 'tangram-fa', 'tower-fa', 'memory-match-fa'];
  const SD_REPLACEMENTS = ['sd-towers-fa', 'sd-tangram-fa', 'sd-game2048-fa', 'sd-memoria-fa'];
  expect(R.ARCADE_GAMES.length).toBe(46);
  for (const slug of RETIRED) {
    expect(R.ARCADE_GAMES.some((g) => g.slug === slug)).toBe(false);   // حذف واقعی، نه پرچم
    expect(Object.keys(R.LEGACY_ARCADE_TITLES)).toContain(slug);
    expect(R.LEGACY_ARCADE_TITLES[slug].endsWith('(بازنشسته)')).toBe(true);
  }
  expect(Object.keys(R.LEGACY_ARCADE_TITLES).length).toBe(4);
  const refs = Object.values(R.PATHWAY_SUGGEST).flat().map((r) => r.ref);
  for (const slug of RETIRED) expect(refs).not.toContain(slug);
  for (const ref of SD_REPLACEMENTS) expect(refs).toContain(ref);
});
```

**هم‌گام‌سازی بیرونی (خارج از این فایل):** `front-session-mode.test.ts` / `front-pathway-logic.test.ts` فقط در حد حذف چهار بازی و پذیرش `LEGACY_ARCADE_TITLES` در resolveRef/matchResult هم‌گام می‌شوند؛ `arcadeGameTitleOf` در `student-profile.js` مالِ A3 است — فقط هماهنگی، نه ویرایش توسط A4.

---

## ۷) حالت‌های مرزی (رفتار تعریف‌شده — dev تصمیم نمی‌گیرد)

1. **گروه با صفر آیتم بانک ولی تمرین باشگاه** (مثلاً «خواندن و آگاهی واجی» در نصبی بدون بستهٔ خواندن): بانک → حالت خالی خودش (عنوان «با این فیلترها بازی‌ای پیدا نشد» + راهنمای تازهٔ §۵-۲۰)، شمارندهٔ بانک «۰ از N بازی»، outband بدون دکمه؛ باشگاه → deck گروه‌بندی‌شدهٔ عادی با شمارندهٔ خودش. هر دو بخش هر دو دیدنی می‌مانند؛ هیچ بخشی دیگری را نمی‌بندد.
2. **گروه با صفر تمرین باشگاه ولی آیتم بانک** («خانواده و پایبندی»، «عمومی» — باشگاه این دو گروه را ندارد): باشگاه → کارت معرفی + نوار چیپ‌ها + `emptyState` («تمرینی با این فیلتر پیدا نشد»)؛ بانک عادی. legend و شمارندهٔ باشگاه می‌مانند («۰ از ۴۰ تمرین»).
3. **گروه خالی در هر دو بخش**: هر دو حالت خالی هم‌زمان؛ سلکت خودش گزینه را نگه می‌دارد (بدون ریست خودکار) — خروج از وضعیت با دست کاربر است.
4. **جست‌وجوی فقط‌عنوانِ گروه** (مثلاً «حافظه»): با D9 بافتار بانک هم عنوان گروه را دارد → کارت‌های حافظهٔ بانک + کارت spatial-nback می‌آیند و باشگاه ۸ تمرین گروه حافظه را می‌دهد؛ رفتار دو بخش هم‌واژگان می‌شود. (نکته: «کارت‌های حافظه» و «حافظهٔ داستان» با نام هم می‌آیند؛ ازدحام خیر — شمارندهٔ هر بخش جدا می‌گوید.)
5. **باند سنی ۴-۶ سال با باشگاه دیدنی**: بانک فقط چراغ واکنش و دنبال‌رو (fit) را نشان می‌دهد؛ دکمهٔ «نمایشِ ۴ بازیِ خارج از این باند سنی» ظاهر می‌شود (فقط بانک‌شماری: نگهبان، ترمز، حافظهٔ مکان، مسیر پیوند). باشگاه: هر ۴۰ تمرین با چیپ «همهٔ سنین» می‌مانند و شمارندهٔ باشگاه تغییر نمی‌کند — این **خودِ توضیح** است، نه بی‌توجهی. پرش مسیر باند ۴-۶ (refs شامل sd-memoria-fa) به لنگر `gmk-cat-sd-memory` می‌رود (D6).
6. **ترتیب فوکوس کیبورد** (یک Tabِ خطی، برابر ترتیب DOM):
   `summary مسیر جلسه → input جست‌وجو → select گروه → ۵ چیپ باند سنی → [دکمهٔ outband اگر هست] → برند/دکمهٔ «شروع باشگاه» → لینک «راهنمای درمانگر» → ۳ چیپ درجه → کارت‌های باشگاه (در هر گروه: دکمهٔ شروع، دکمهٔ افزودن) → کارت‌های بانک (شروع، افزودن، منوی مدیریت) → summary پیش‌نویس‌ها`.
   همهٔ اهرم‌ها عنصر native اند؛ حلقهٔ فوکوس چیپ‌های درجه با قاعدهٔ تازهٔ `:focus-visible` (§۹) هم‌تراز بقیهٔ اپ می‌شود. `aria-pressed` روی هر دو خانوادهٔ چیپ، `role="group"` روی هر دو دسته، `aria-live="polite"` روی دو شمارنده.
7. **موبایل (≤720px)**: نقطهٔ شکست تازه ساخته نمی‌شود؛ در 720px قواعد `max-width: 920px` فعال‌اند — نوار واحد دو ردیفه می‌شود (جست‌وجو تمام‌عرض؛ ردیف دوم: سلکت + باند سنی + شمارندهٔ بانک)، نوار باشگاه با `flex-wrap` می‌شکند (چیپ‌ها → legend → شمارنده)، deckها به `minmax(280px,1fr)` می‌روند؛ در ≤640px همهٔ کارت‌ها تک‌ستونه، سلکت `flex:1 1 40%` و legend به خط خودش؛ دکمه‌ها و چیپ‌ها روی `pointer:coarse` به ۴۸px می‌رسند (قواعد موجود). هیچ rule تازه‌ای برای موبایل لازم نیست.
8. **مقدار ذخیرهٔ خراب**: `gmk_sd_domain` با id ناموجود → `''`؛ `gmk_sd_tier` با مقدار خارج از `['','A','AB']` → `''` (sdLoad* §۲.۵). localStorage معلول → پیش‌فرض‌ها.

---

## ۸) آنچه عمداً تغییر نمی‌کند (حفاظت از جریان جلسه)

- **ساختار چهار تب** («بانک بازی‌ها / ارسال به دانش‌آموز / گزارش / حالت جلسه») و منطق `initialTab`/دیپ‌لینک `?child` و `?session=1`.
- **آناتومی کارت بانک** (pkgCard/arcadeCard): head/desc/facts/actions، چیپ نقش، چیپ پلهٔ توجه، نشان تناسب سنی `gmk-card--agefit/--dim`، منوی «مدیریت بازی».
- **دو CTA همهٔ کارت‌ها**: «شروع تمرین» (پخش‌کنندهٔ درون‌اپ) و «افزودن به جلسه» + قرارداد `gmk_session_draft` و پرش `#/games?session=1` — دست‌نخورده.
- **پنل مسیر جلسه** (`gmk-path`): سه اسلات، برچسب باند، «چیدن این مسیر در جلسه» — فقط href/jump به لنگرهای D6 وصل می‌شود.
- **دکمهٔ outband، پیش‌نویس‌های مدیر، شمارندهٔ بانک، معرفی بسته‌های خالی**.
- **فیلتر نقش/پلهٔ توجه در بانک اضافه نمی‌شود** (§۱ بند ۸؛ چیپ پله فقط روی کارت‌های توجه می‌ماند) و **فیلتر مدت اضافه نمی‌شود** (D12).
- فایل‌های `rehacom.js`، `types.ts`، `sd-exercises.js`، `games-console.js`، `student-profile.js`، `views.css` (جز دلتای §۹ که با هماهنگی ناظر اعمال می‌شود).

---

## ۹) پیوست — دلتای CSS و ترتیب اجرا

### دلتای `views.css` (بلوک `gmk-sd*` — دو قاعده، هیچ rule حذفی)

```css
/* موج ۱.۲۷.۱۴۳ — راهنمای درجه‌های شواهد کنار چیپ‌های باشگاه ذهن */
.gmk-sd__legend { color: var(--text-3); font-size: var(--fs-xs); line-height: var(--lh-ui); }
/* حلقهٔ فوکوس هم‌تراز کنوانسیون اپ روی چیپ‌های تعاملی باشگاه */
.gmk-sd-chip:focus-visible { box-shadow: var(--focus-ring); }
```
مالکیت: `views.css` در جدول موج فقط برای بخش `gmk-pr*` به A3 سپرده شده؛ این دو خط باید با اجازهٔ ناظر (یا همراه A3) اعمال شود — هر دو rule در انتهای بلوک `gmk-sd*` فعلی (بعد از L4635) می‌نشینند.

### ترتیب پیشنهادی اجرا برای dev (A4)

1. import `LEGACY_ARCADE_TITLES` از rehacom.js (L9-24) + ثابت‌ها و توابع بارگیری §۲.۵ + حذف `sdState.group` قدیمی (L446، L571-577).
2. `pkgToolbar`: سلکت گروه (id) با title تازه + جست‌وجوی تازه؛ حذف محاسبهٔ `domains` (L736-740).
3. `matchesBase` با `state.group` + عنوان گروه در بافتار (D9).
4. `sdCard`: چیپ «همهٔ سنین» + تول‌تیپ درجه (D10).
5. `sdClubSection`: چیپ‌های درجه + legend + شمارنده + پالایش سه‌تایی + `sdGroupedDeck` (§۳.۳) + خالی‌حالت‌های §۵.
6. `resolveRef`/`jumpToGroup` میراث و دو‌لنگره (§۳.۵) + href مسیر.
7. کپی‌ها عین جدول §۵ + کامنت‌ها.
8. پین‌های §۶ + گیت‌ها: `npx tsc`، `vitest run src/__tests__/front-games-ui.test.ts`، `qa:games`، `smoke:games`.
9. دلتای §۹-CSS با هماهنگی ناظر.

**سنجهٔ پذیرش نهایی این طراحی**: با گروه «حافظه» + درجهٔ «فقط A» + جست‌وجوی «حافظه»، باشگاه دقیقاً ۵ کارت از ۸ تمرین گروه حافظه (فقط Aها) در یک سربرگ «حافظه» با ترتیب الفبایی نشان می‌دهد — جفت‌ها → رقم‌های آخر → فراخنای ارقام → پژواک (شنیداری) → شبکهٔ نور — شمارندهٔ باشگاه «۵ از ۴۰ تمرین» است، بانک بی‌تأثیر از درجه کارت‌های حافظهٔ خود را می‌دهد، و با باند «۴ تا ۶ سال» هیچ تمرین باشگاهی از دک حذف نمی‌شود.
