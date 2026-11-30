// «کتابخانهٔ مداخلات» — چهار چهرهٔ تو‌در‌تو روی مسیر محصول: مهارت ← فعالیت ← اجرای جلسه
// لندینگ #/library: چهار پنل گروهی با عمق سه‌بعدی CSS (hover + ورود پلکانی) و سه شمارندهٔ دقیق
// (مهارت‌ها از SKILL_GROUPS، فعالیت‌ها از مدخل‌های منتشرشده، بازی‌ها از GAME_GROUPS)؛
// نشان درونی هر پنل از حوزه‌های درخت GET /api/exercises/meta می‌آید و شکستش نرم است.
// صفحهٔ گروه #/library/group/<key>: راهنمای درمانگر + مطلب خانواده (کپی/اشتراک) + مهارت‌ها با
// فیلتر اختلال/پایه + فعالیت‌های ساخت‌یافته + تمرین‌های بانک کارت (focus=برگ‌های گروه) + بازی‌های نگاشت‌شده.
// صفحهٔ مهارت #/library/skill/<key>: بریف پنج‌بخشی از SKILL_CONTENT + فعالیت‌های مرتبط (مدخل‌های منتشرشده).
// صفحهٔ فعالیت #/library/<key>: قالب اجرا با دکمهٔ اصلی «اجرای جلسه» و دکمهٔ نرم «تجربهٔ میدان» —
// مودال تجربه در library-feedback.js با import داینامیک در هندلرها می‌آید (الگوی lazy — بودجهٔ boot دست نمی‌خورد).
// ریدر مشترک renderEntryReader همان قالب اجرا را برای مودال پیکر/سرچ/بالینی ساده‌شده می‌سازد — یک منبع، دو مصرف‌کننده.
import { api, session, qs } from '../api.js';
import {
  el,
  icon,
  toast,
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
// محتوای گروه‌ها و نگاشت بازی‌ها — وابستهٔ استاتیکِ داخل همین چانک تنبل (import تازه‌ای به گراف بوت اضافه نمی‌شود)
import {
  GAME_GROUPS,
  GAME_KIND_LABELS,
  groupContentOf,
  gamesOfGroup
} from '../library-content.js';

// ─── منطق خالص (مستقل از DOM — آزمون src/__tests__/front-intervention-library-logic.test.ts) ───

// شش کلید قالب اجرا به‌ترتیب اجرا — هم‌نام LIBRARY_SECTION_KEYS سمت سرور
export const SECTION_KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family'];
export const SECTION_LABELS = {
  what: 'هدف',
  when: 'چه زمانی مناسب است',
  assess: 'بررسی وضعیت اولیه',
  how: 'روش اجرا',
  progress: 'ثبت پیشرفت',
  family: 'راهنمای خانواده'
};

// آیکن هر گروه — فقط نام‌های تعریف‌شده در ui.js (گرِید آیکن)؛ ناشناخته به «book» می‌افتد
const GROUP_ICONS = { info: 'brain', exec: 'compass', school: 'school', heart: 'heart' };

/** پارس هش کتابخانه — چهار چهرهٔ تو‌در‌تو، خالص و مستقل از DOM (آزمون front-intervention-library-logic):
 * '#/library' یا '#/library?k=v' → { face: 'landing', listQuery } (لندینگ؛ query با decode امن)؛
 * '#/library/group/<key>' → { face: 'group', key } (صفحهٔ گروه)؛
 * '#/library/skill/<key>' → { face: 'skill', key } (صفحهٔ مهارت)؛
 * '#/library/<key>' → { face: 'entry', key } (صفحهٔ فعالیت؛ query پس از کلید نادیده گرفته می‌شود)؛
 * هر چیز دیگر → null: نمای دیگر، '#/library/' (کلید خالی)، '#/library/a/b' (بخش ناشناخته)،
 * '#/library/group/' (کلید خالی)، '#/library/skill/a/b' (عمق اضافه)، پیشوند مشابه، رشتهٔ تهی/null.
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
  if (segs.length === 2 && segs[0] === 'group' && segs[1]) return { face: 'group', key: safeDecode(segs[1]) };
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
 * شکل‌های ناساز → مجموعهٔ تهی. خروجی: آرایهٔ آرایهٔ رشتهٔ تمیز — خوراک skillRowsOf و panelStatsOf. */
export function skillSetsOfEntries(entries) {
  const list = Array.isArray(entries) ? entries : [];
  return list.map((e) => {
    const raw = Array.isArray(e) ? e : e && typeof e === 'object' ? e.skillKeys : null;
    return Array.isArray(raw) ? raw.map((k) => String(k ?? '').trim()).filter(Boolean) : [];
  });
}

/** سطرهای مهارت یک گروه برای صفحهٔ گروه — خالص و مستقل از DOM (آزمون front-intervention-library-logic).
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

/** فعالیت‌های ساخت‌یافتهٔ یک گروه — مدخل‌هایی که دست‌کم یک مهارتشان در گروه است (آزمون front-intervention-library-logic).
 * خروجی به ترتیب ورودی: { key, title, targetTitle, skills } که skills شمار مهارت‌های همان گروه در مدخل است؛
 * مدخل بی‌کلید پایدار/بی‌فیلد مهارت و ورودی ناساز حذف می‌شوند؛ گروه ناشناخته → []. */
export function entryRowsOfGroup(groupKey, entries) {
  const keys = skillsOfGroup(groupKey);
  if (!keys.length) return [];
  const list = Array.isArray(entries) ? entries : [];
  return list
    .filter((e) => Boolean(e) && typeof e === 'object'
      && Array.isArray(e.skillKeys)
      && Boolean(String(e.key ?? '').trim())
      && e.skillKeys.some((k) => keys.includes(k)))
    .map((e) => ({
      key: String(e.key),
      title: String(e.title ?? ''),
      targetTitle: String(e.targetTitle ?? ''),
      skills: e.skillKeys.filter((k) => keys.includes(k)).length
    }));
}

/** نرمال‌سازی آیتم‌های GET /api/exercises به سطر رندر صفحهٔ گروه (آزمون front-intervention-library-logic).
 * هر آیتم title/description/format/tags دارد (شکل سرویس: tags آرایهٔ { id, name } یا رشته).
 * خروجی: { id, title, desc, format, tags } — توضیح تک‌فاصله‌شده، بج‌ها بدون رشتهٔ تهی؛
 * آیتم بی‌id (کلید رندر و contentKey تجربهٔ میدان) و ورودی ناساز حذف می‌شوند؛ ورودی تهی → []. */
export function exerciseRowsNormalize(items) {
  const list = Array.isArray(items) ? items : [];
  return list
    .filter((x) => Boolean(x) && typeof x === 'object' && Boolean(String(x.id ?? '').trim()))
    .map((x) => ({
      id: String(x.id),
      title: String(x.title ?? ''),
      desc: String(x.description ?? '').replace(/\s+/g, ' ').trim(),
      format: String(x.format ?? ''),
      tags: (Array.isArray(x.tags) ? x.tags : [])
        .map((t) => (t && typeof t === 'object' ? String(t.name ?? '').trim() : String(t ?? '').trim()))
        .filter(Boolean)
    }));
}

/** بازی‌های نگاشت‌شدهٔ یک گروه به سطر رندر (آزمون front-intervention-library-logic).
 * خروجی به ترتیب کلیدهای GAME_GROUPS: { kind, label, benefit, useHint }؛ گروه ناشناخته/بی‌نگاشت → []. */
export function gamesRowsOfGroup(groupKey) {
  return gamesOfGroup(groupKey).map((kind) => ({
    kind,
    label: GAME_KIND_LABELS[kind] ?? kind,
    benefit: String(GAME_GROUPS[kind]?.benefit ?? '').trim(),
    useHint: String(GAME_GROUPS[kind]?.useHint ?? '').trim()
  }));
}

/** متن آمادهٔ «کپی برای ارسال» مطلب خانوادهٔ گروه (آزمون front-intervention-library-logic).
 * از GROUP_CONTENT[g].family: عنوان + پاراگراف‌ها + گام‌های شماره‌دار با ارقام فارسی —
 * متنی که با navigator.clipboard یا navigator.share یک‌جا ارسال می‌شود.
 * گروه ناشناخته یا خانوادهٔ بی‌محتوا (اسکلت) → رشتهٔ تهی — بخش و دکمه‌ها رندر نمی‌شوند. */
export function familyTextOf(groupKey) {
  const c = groupContentOf(groupKey);
  const fam = c && typeof c.family === 'object' && c.family ? c.family : null;
  const title = String(fam?.title ?? '').trim();
  const body = Array.isArray(fam?.body) ? fam.body.map((b) => String(b ?? '').trim()).filter(Boolean) : [];
  const steps = Array.isArray(fam?.steps) ? fam.steps.map((s) => String(s ?? '').trim()).filter(Boolean) : [];
  if (!title && !body.length && !steps.length) return '';
  const lines = [];
  if (title) lines.push(title);
  if (body.length) lines.push('', ...body);
  if (steps.length) {
    lines.push('');
    steps.forEach((s, i) => lines.push(`${fa(i + 1)}. ${s}`));
  }
  return lines.join('\n').trim();
}

/** کلیدهای برگ (مهارت‌های) یک گروه از درخت meta برای کوئری focus بانک کارت‌ها (آزمون front-intervention-library-logic).
 * فقط برگ‌های ستون هم‌نام گروه که کلیدشان در SKILL_GROUPS گروه هست جمع می‌شوند — ترتیب گروه حفظ می‌شود
 * و برگ‌های ستون‌های برچسبی (اختلال/پایه) خودبه‌خود بیرون می‌مانند.
 * درخت غایب/ناساز → کلیدهای گروه از library-skills (همان برگ‌های درخت، یک منبع)؛ گروه ناشناخته → []. */
export function groupFocusKeysOf(tree, groupKey) {
  const keys = skillsOfGroup(groupKey);
  if (!keys.length) return [];
  const found = new Set();
  const pillars = Array.isArray(tree) ? tree : [];
  for (const p of pillars) {
    if (!p || typeof p !== 'object' || String(p.key ?? '') !== String(groupKey)) continue;
    for (const d of Array.isArray(p.domains) ? p.domains : []) {
      if (!d || typeof d !== 'object') continue;
      for (const lf of Array.isArray(d.leaves) ? d.leaves : []) {
        const k = String(lf?.key ?? '').trim();
        if (k && keys.includes(k)) found.add(k);
      }
    }
  }
  if (found.size) return keys.filter((k) => found.has(k));
  return [...keys];
}

/** آمار سه‌شمارندهٔ پنل هر گروه در لندینگ (آزمون front-intervention-library-logic):
 * مهارت‌ها = SKILL_GROUPS[g].length، فعالیت‌ها = مدخل‌هایی که دست‌کم یک مهارتشان در گروه است،
 * بازی‌ها = gamesOfGroup(g).length. ورودی ناساز نرم — گروه ناشناخته → هر سه صفر. */
export function panelStatsOf(groupKey, entrySkillSets = []) {
  const keys = skillsOfGroup(groupKey);
  const sets = skillSetsOfEntries(entrySkillSets);
  return {
    skills: keys.length,
    entries: keys.length ? sets.filter((s) => s.some((k) => keys.includes(k))).length : 0,
    games: gamesOfGroup(groupKey).length
  };
}

/** نشان درونی پنل گروه در لندینگ — حس «تو در تو»: تا سه نام حوزهٔ گروه از نقشهٔ درخت؛
 * نقشهٔ غایب/خالی → نام فارسی دو-سه مهارت برجستهٔ گروه (همیشه چیزی برای نشان‌دادن هست). گروه ناشناخته → [] */
export function panelHintsOf(groupKey, domainMap = {}) {
  const domains = domainsOfGroup(groupKey, domainMap).slice(0, 3);
  if (domains.length) return domains;
  return skillsOfGroup(groupKey)
    .slice(0, 3)
    .map((k) => skillFa(k))
    .filter(Boolean);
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

function canUse() {
  return Boolean(session.user && ['manager', 'therapist'].includes(session.user.role));
}

/* ─── استایل چهار چهره — یک‌بار تزریق می‌شود (الگوی form-builder)؛ اندازه‌ها توکن، px فقط min-height ─── */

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
.librefs{display:flex;flex-direction:column;gap:var(--sp-1);margin:0;padding:0;list-style:none;color:var(--text-3);font-size:var(--fs-sm);overflow-wrap:anywhere}
.librow{display:flex;gap:var(--sp-3);align-items:center;justify-content:space-between;flex-wrap:wrap;padding:var(--sp-3);color:inherit;text-decoration:none;min-height:44px}
@media (hover:hover){.librow:hover{border-color:var(--primary)}}
.librow:focus-visible{box-shadow:var(--focus-ring)}
.librow__main{min-width:0;flex:1 1 280px;display:flex;flex-direction:column;gap:var(--sp-1)}
.libacts{display:flex;flex-wrap:wrap;gap:var(--sp-2);align-items:center}
.libsoft{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);flex-wrap:wrap;padding:var(--sp-3) var(--sp-4)}
/* — پنل‌های گروه لندینگ: عمق سه‌بعدی CSS + ورود پلکانی؛ رنگ‌مایهٔ هر گروه با دو توکن hue — */
.libpanels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-4);perspective:1400px}
.libpanel{position:relative;display:flex;flex-direction:column;border-radius:var(--radius-lg);background:var(--surface);border:1px solid var(--border);color:inherit;text-decoration:none;overflow:hidden;box-shadow:var(--shadow-2),var(--shadow-1);transition:transform var(--slow) var(--ease),box-shadow var(--slow) var(--ease);animation:libpanel-in .55s var(--ease) both}
.libpanel:nth-child(2){animation-delay:90ms}
.libpanel:nth-child(3){animation-delay:180ms}
.libpanel:nth-child(4){animation-delay:270ms}
@keyframes libpanel-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@media (hover:hover){.libpanel:hover{transform:translateY(-6px) rotateX(2.5deg) rotateY(-2.5deg);box-shadow:var(--shadow-lg),var(--shadow-2)}}
.libpanel:focus-visible{box-shadow:var(--focus-ring)}
.libhue--info{--hue-a:var(--primary);--hue-b:var(--info)}
.libhue--exec{--hue-a:var(--accent);--hue-b:var(--primary)}
.libhue--school{--hue-a:var(--success);--hue-b:var(--info)}
.libhue--heart{--hue-a:var(--warning);--hue-b:var(--accent)}
.libpanel__hue{position:relative;min-height:56px;display:flex;align-items:center;padding:var(--sp-2) var(--sp-4);background:linear-gradient(115deg,var(--hue-a),var(--hue-b))}
.libpanel__hue::after{content:"";position:absolute;inset:0;background:radial-gradient(140px 70px at 85% -20%,rgba(255,255,255,.22),transparent 70%);pointer-events:none}
.libpanel__ico{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:var(--radius-full);background:var(--surface);color:var(--hue-a);box-shadow:var(--shadow-1)}
.libpanel__body{display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-4)}
.libpanel__title{font-size:var(--fs-lg);font-weight:700;color:var(--text)}
.libpanel__desc{font-size:var(--fs-sm);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
.libpanel__hints{display:flex;flex-wrap:wrap;gap:var(--sp-2)}
.libpanel__hint{padding:var(--sp-1) var(--sp-3);border-radius:var(--radius-full);background:var(--surface-2);border:1px solid var(--border);font-size:var(--fs-xs);color:var(--text-3)}
.libpanel__stats{display:flex;gap:var(--sp-5);border-top:1px solid var(--border);padding-top:var(--sp-2);margin-top:var(--sp-1)}
.libpanel__stat{display:flex;flex-direction:column;gap:2px}
.libpanel__stat b{font-size:var(--fs-lg);color:var(--text)}
.libpanel__stat span{font-size:var(--fs-xs);color:var(--text-3)}
/* — سربرگ صفحهٔ گروه — */
.libghead{display:flex;align-items:center;gap:var(--sp-3)}
.libghead__ico{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:var(--radius-lg);background:linear-gradient(115deg,var(--hue-a),var(--hue-b));color:var(--surface);box-shadow:var(--shadow-1)}
/* — موبایل: تک‌ستونه و بدون transform — */
@media (max-width:640px){
  .libpanels{grid-template-columns:1fr;perspective:none}
  .libpanel{animation:none;transition:none}
  .libpanel:hover{transform:none}
}
/* — کاهش حرکت: انیمیشن ورود و هاور سه‌بعدی خاموش — */
@media (prefers-reduced-motion:reduce){
  .libpanel{animation:none;transition:none}
}
@media (prefers-reduced-motion:reduce) and (hover:hover){
  .libpanel:hover{transform:none}
}
`;
let libCssDone = false;
function ensureLibCss() {
  if (libCssDone) return;
  libCssDone = true;
  const style = document.createElement('style');
  style.textContent = LIB_CSS;
  document.head.appendChild(style);
}

/* ─── رندر مشترک قالب اجرا و دکمه‌های نرم ─── */

/** فهرست گلوله‌ای نرم — گام‌های راهنما/مطلب خانواده */
function listItems(items) {
  return el('ul',
    { style: { margin: '0', paddingInlineStart: 'var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } },
    ...items.map((t) => el('li', {}, String(t))));
}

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

/** بلوک «پشتوانهٔ علمی» مدخل — همان رشته‌های references گیت انتشار، جمع‌شوندهٔ نرم (details) و کم‌رنگ؛
 * مدخل بی‌ارجاع بلوک نمی‌گیرد. الگو عین بخش خانواده در sectionsZoneOf است. */
function referencesZoneOf(entry) {
  const refs = (Array.isArray(entry?.references) ? entry.references : [])
    .map((r) => String(r ?? '').trim())
    .filter(Boolean);
  if (!refs.length) return null;
  return el('details', { class: 'card libsec' },
    el('summary', {}, icon('book', 14), `پشتوانهٔ علمی (${fa(refs.length)})`),
    el('ul', { class: 'librefs' }, ...refs.map((t) => el('li', {}, t))));
}

/** «اجرای جلسه» — مرحلهٔ ۳ مسیر محصول؛ پیکر دانش‌آموز در library-pick.js با import داینامیک lazy می‌آید. */
async function openSessionExecutionOf(entry) {
  try {
    const { openSessionExecution } = await import('../library-pick.js');
    openSessionExecution(entry);
  } catch (err) { toastError(err); }
}

/** «تجربهٔ میدان» — مودال ثبت/فهرست تجربهٔ درمانگر روی هر محتوا (فعالیت/تمرین/بازی/مطلب خانواده)؛
 * ماژول library-feedback.js با import داینامیک فقط روی کلیک می‌آید — بودجهٔ boot دست‌نخورده. */
async function openFieldExperience(opts) {
  try {
    const { openExperienceModal } = await import('../library-feedback.js');
    openExperienceModal(opts);
  } catch (err) { toastError(err); }
}

/** دکمهٔ نرم تجربهٔ میدان — یک شکل، پنج مصرف (entry/skill/exercise/game/family) */
function expBtnEl({ kind, contentKey, title }) {
  return el('button', {
    class: 'btn btn--soft btn--sm',
    type: 'button',
    title: 'ثبت و دیدن تجربهٔ اجرای واقعی همکاران',
    onclick: () => openFieldExperience({ kind, contentKey, title })
  }, icon('note', 13), 'تجربهٔ میدان');
}

/** توضیح کوتاه کارت تمرین — تک‌فاصله؛ تا ~۱۴۰ نویسه روی آخرین جملهٔ کامل بریده می‌شود
 * (هیچ جملهٔ کاملی تا ۱۴۰ نبود → همان برش سخت قدیمی). پایان جمله = نقطه/علامت سؤال/تعجب/سه‌نقطه
 * که بلافاصله پس از آن فاصله یا انتهای متن بیاید — نقطهٔ اعشار («۱.۵») جمله‌پایان شمرده نمی‌شود. */
function shortDescOf(desc) {
  const t = String(desc ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= 140) return t;
  const head = t.slice(0, 140);
  const m = head.match(/[\s\S]*[.!?؟…](?=\s|$)/); // گرسنگا — تا آخرین پایان جملهٔ کامل پیش از ۱۴۰
  return m ? `${m[0]}…` : `${head.trimEnd()}…`;
}

/* ─── ریدر مدخل — قرارداد مشترک مصرف‌کننده‌ها (library-pick/global-search/clinical-insights) ───
   renderEntryReader(entry, opts):
   • entry — رکورد کامل مدخل (از فهرست یا by-key)؛ غایب/بی‌id → حالت «مدخل پیدا نشد»
   • opts = { container, contextBack, pageFace } اختیاری — container: محتوای آن replaceChildren می‌شود؛
     contextBack: تابع بازگشت یا هش مقصد → دکمهٔ بازگشت بالای قالب؛
     pageFace: صفحهٔ کامل فعالیت است (روت #/library/<key>) → دکمهٔ اصلی «اجرای جلسه» + دکمهٔ نرم
     «تجربهٔ میدان» (kind='entry')؛ در مودال به‌جایش دکمهٔ نرم «صفحهٔ کامل فعالیت» می‌آید.
   • رندر: عنوان + چیپ مهارت‌های هدف + شش بخش قالب اجرا (راهنمای خانواده جمع‌شونده)
     + پشتوانهٔ علمی جمع‌شوندهٔ کم‌رنگ (رشته‌های references — بی‌ارجاع رندر نمی‌شود).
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
    const refsZone = referencesZoneOf(cur);
    const entryKey = String(cur.key ?? '').trim();
    const cta = pageFace
      ? el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
          el('button', { class: 'btn btn--primary', type: 'button', onclick: () => openSessionExecutionOf(cur) },
            icon('zap', 15), 'اجرای جلسه'),
          entryKey ? expBtnEl({ kind: 'entry', contentKey: entryKey, title: String(cur.title ?? '') }) : null)
      : (entryKey
        ? el('a', {
            class: 'btn btn--soft btn--sm',
            href: `#/library/${encodeURIComponent(entryKey)}`,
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
        : null,
      refsZone // پس از بلوک شش‌بخشی — بی‌ارجاع null است و پالایش می‌شود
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
   دکمهٔ نرم «تجربهٔ میدان» با kind='skill' (کلید مهارت = contentKey) کنار کارت‌های آماده در سربرگ؛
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
  // دکمهٔ تجربهٔ میدان بیرون cardsSlot می‌ماند — جایگزینی fetch بعدی فقط کارت‌ها را عوض می‌کند
  const headActs = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
    expBtnEl({ kind: 'skill', contentKey: key, title: String(meta.fa ?? key) }),
    cardsSlot);
  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, String(meta.fa ?? key)),
      descEl),
    headActs);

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
          el('div', { class: 'librow__main' },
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

/* ─── چهرهٔ «گروه»: صفحهٔ گروه — روت #/library/group/:key (بالای روت مهارت در app.js ثبت می‌شود) ───
   چهار ستون گروه در یک صفحه: راهنمای درمانگر و مطلب خانواده از GROUP_CONTENT (بخش بی‌محتوا رندر نمی‌شود)،
   مهارت‌ها با دو فیلتر AND، فعالیت‌های ساخت‌یافته از مدخل‌های منتشرشده، تمرین‌ها از بانک کارت با
   focus=برگ‌های گروه از درخت meta، بازی‌ها از نگاشت GAME_GROUPS — همه با پیام نرم خالی/خطا. */
export async function renderGroupPage(container, ctx = null) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'کتابخانهٔ مداخلات برای مدیر و درمانگر فعال است.' }));
    return;
  }
  ensureLibCss();
  const key = String(ctx?.params?.key ?? '').trim();
  const group = LIBRARY_GROUPS.find((g) => g.key === key) ?? null;
  const back = el('a', { class: 'btn btn--ghost btn--sm', href: '#/library', style: { textDecoration: 'none', alignSelf: 'flex-start', minHeight: '44px' } },
    icon('chevR', 14), 'همهٔ گروه‌ها');
  const root = el('div', { class: 'lib-reader', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });
  container.replaceChildren(root);
  if (!group) {
    root.replaceChildren(back, emptyState({
      iconName: 'book',
      title: 'گروه پیدا نشد',
      hint: 'کتابخانه چهار گروه دارد — از لندینگ کتابخانه یکی را انتخاب کنید.'
    }));
    return;
  }
  const content = groupContentOf(key);

  const head = el('div', { class: 'page-head' },
    el('div', { class: `libghead libhue--${key}` },
      el('span', { class: 'libghead__ico' }, icon(GROUP_ICONS[key] ?? 'book', 24)),
      el('div', {},
        el('div', { class: 'page-head__title' }, group.fa),
        el('div', { class: 'page-head__desc' }, group.desc))));

  const blocks = [];

  /* — ستون ۱: راهنمای درمانگر — پاراگراف بدنه + گام‌ها؛ گروه بی‌محتوا (اسکلت) بخش نمی‌گیرد — */
  const notice = content?.notice && typeof content.notice === 'object' ? content.notice : null;
  const noticeBody = Array.isArray(notice?.body) ? notice.body.map((t) => String(t ?? '').trim()).filter(Boolean) : [];
  const noticeSteps = Array.isArray(notice?.steps) ? notice.steps.map((t) => String(t ?? '').trim()).filter(Boolean) : [];
  if (noticeBody.length || noticeSteps.length) {
    blocks.push(el('section', { class: 'card libsec' },
      el('div', { class: 'libsec__label' }, icon('book', 14), String(notice?.title ?? '').trim() || 'راهنمای درمانگر'),
      ...noticeBody.map((t) => el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, t)),
      noticeSteps.length ? listItems(noticeSteps) : null));
  }

  /* — ستون ۲: مطلب برای ارسال به خانواده — کپی/اشتراک + تجربهٔ میدان — */
  const famText = familyTextOf(key);
  if (famText) {
    const family = content.family;
    const famTitle = String(family?.title ?? '').trim() || 'مطلب برای ارسال به خانواده';
    const familyBody = Array.isArray(family?.body) ? family.body.map((t) => String(t ?? '').trim()).filter(Boolean) : [];
    const familySteps = Array.isArray(family?.steps) ? family.steps.map((t) => String(t ?? '').trim()).filter(Boolean) : [];
    const copyBtn = el('button', {
      class: 'btn btn--soft btn--sm', type: 'button', title: 'متن کامل برای ارسال در کلیپ‌بورد',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(famText);
          toast('مطلب خانواده کپی شد — آمادهٔ ارسال.');
        } catch (err) { toastError(err); }
      }
    }, icon('copy', 14), 'کپی برای ارسال');
    const shareBtn = typeof navigator.share === 'function'
      ? el('button', {
          class: 'btn btn--soft btn--sm', type: 'button', title: 'ارسال با برنامهٔ اشتراک دستگاه',
          onclick: () => { navigator.share({ title: famTitle, text: famText }).catch(() => {}); } // انصراف کاربر خطا نیست
        }, icon('send', 14), 'اشتراک‌گذاری')
      : null;
    blocks.push(el('section', { class: 'card libsec' },
      el('div', { class: 'libsec__label' }, icon('users', 14), famTitle),
      ...familyBody.map((t) => el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, t)),
      familySteps.length ? listItems(familySteps) : null,
      el('div', { class: 'libacts', style: { marginTop: 'var(--sp-1)' } },
        copyBtn, shareBtn, expBtnEl({ kind: 'family', contentKey: key, title: famTitle }))));
  }

  /* — ستون ۳: مهارت‌ها — دو ردیف فیلتر AND + سطرها با شمار فعالیت و کارت آماده — */
  const state = { disorder: '', grade: null };
  let loaded = false;
  let liveSets = [];
  let liveCounts = {};
  const skillsZone = el('div', { class: 'libskills' }, loadingState('در حال دریافت مهارت‌ها…'));
  const filterBox = el('div', { class: 'libfilters', style: { padding: '0' } });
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
      el('div', { class: 'libfilters__row' },
        el('span', { class: 'libfilters__name' }, 'اختلال'),
        ...Object.keys(DISORDER_LABELS).map((k) => chipBtn(DISORDER_LABELS[k], state.disorder === k,
          () => { state.disorder = state.disorder === k ? '' : k; drawFilters(); drawSkills(); },
          'فیلتر اختلال — اختیاری'))),
      el('div', { class: 'libfilters__row' },
        el('span', { class: 'libfilters__name' }, 'پایه'),
        ...Object.keys(GRADE_LABELS).map((g) => {
          const n = Number(g);
          return chipBtn(GRADE_LABELS[g], state.grade === n,
            () => { state.grade = state.grade === n ? null : n; drawFilters(); drawSkills(); },
            'فیلتر پایه تحصیلی — اختیاری');
        })));
  }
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
  function drawSkills() {
    if (!loaded) return; // پیش از رسیدن مدخل‌ها اسکلت نرم می‌ماند
    const rows = skillRowsOf(key, state, liveSets, liveCounts);
    if (!rows.length) {
      skillsZone.replaceChildren(emptyState({
        iconName: 'filter',
        title: 'با این فیلترها مهارتی پیدا نشد',
        hint: 'یکی از فیلترهای اختلال یا پایه را بردارید تا فهرست کامل مهارت‌های گروه بیاید.',
        actionLabel: 'برداشتن فیلترها',
        onAction: () => { state.disorder = ''; state.grade = null; drawFilters(); drawSkills(); }
      }));
      return;
    }
    skillsZone.replaceChildren(...rows.map(skillChipEl));
  }
  blocks.push(el('section', { class: 'card libsec' },
    el('div', { class: 'libsec__label' }, icon('grid', 14), 'مهارت‌ها'),
    el('div', { class: 'cell-sub' }, 'فیلتر اختیاری — دو ردیف با هم AND می‌شوند؛ کلیک دوباره چیپ آن را برمی‌دارد'),
    filterBox,
    skillsZone));

  /* — ستون ۴: فعالیت‌های ساخت‌یافته — مدخل‌های گروه از fetch نرم — */
  const actsZone = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
    loadingState('در حال دریافت فعالیت‌ها…'));
  blocks.push(el('section', { class: 'card libsec' },
    el('div', { class: 'libsec__label' }, icon('checklist', 14), 'فعالیت‌های ساخت‌یافته'),
    actsZone));

  /* — تمرین‌ها — کارت‌های بانک با focus=برگ‌های گروه از درخت meta — */
  const exZone = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
    loadingState('در حال دریافت تمرین‌ها…'));
  blocks.push(el('section', { class: 'card libsec' },
    el('div', { class: 'libsec__label' }, icon('layers', 14), 'تمرین‌ها'),
    exZone,
    el('div', { style: { display: 'flex', justifyContent: 'flex-end', paddingTop: 'var(--sp-1)' } },
      el('a', { class: 'btn btn--soft btn--sm', href: '#/exercises', style: { textDecoration: 'none' }, title: 'فهرست کامل و جست‌وجو در بانک کارت‌ها' },
        icon('layers', 13), 'همهٔ کارت‌های آماده'))));

  /* — بازی‌ها — نگاشت نوع‌بازی‌های مرکز به این گروه — */
  const gameRows = gamesRowsOfGroup(key);
  blocks.push(el('section', { class: 'card libsec' },
    el('div', { class: 'libsec__label' }, icon('gamepad', 14), 'بازی‌ها'),
    gameRows.length
      ? el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
          ...gameRows.map((row) => el('div', { class: 'card librow' },
            el('div', { class: 'librow__main' },
              el('b', {}, row.label),
              row.benefit ? el('div', { class: 'cell-sub' }, row.benefit) : null,
              row.useHint ? el('div', { class: 'cell-sub', style: { color: 'var(--text-3)' } }, row.useHint) : null),
            expBtnEl({ kind: 'game', contentKey: row.kind, title: row.label }))),
          el('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
            el('a', { class: 'btn btn--soft btn--sm', href: '#/games', style: { textDecoration: 'none' }, title: 'ماژول بازی‌ها' },
              icon('gamepad', 13), 'بازی‌ها')))
      : el('div', { class: 'cell-sub' }, 'برای این گروه هنوز بازی‌ای نگاشت نشده.')));

  root.replaceChildren(back, head, el('div', { class: 'libland' }, ...blocks));
  drawFilters();

  async function loadLive() {
    const [entriesRes, metaRes] = await Promise.allSettled([
      api.get(`/api/library/entries${qs({ status: 'published', page: 1, page_size: 100 })}`),
      api.get('/api/exercises/meta')
    ]);
    if (!root.isConnected) return;
    const items = entriesRes.status === 'fulfilled' ? (entriesRes.value?.data?.items ?? []) : [];
    liveSets = skillSetsOfEntries(items);
    if (metaRes.status === 'fulfilled') {
      const m = metaRes.value?.data ?? {};
      liveCounts = m.focusFacets?.counts ?? m.focusFacets ?? {};
    }
    loaded = true;
    drawSkills();
    if (entriesRes.status === 'rejected') {
      actsZone.replaceChildren(errorState(entriesRes.reason, loadLive));
    } else {
      const rows = entryRowsOfGroup(key, items);
      actsZone.replaceChildren(...(rows.length
        ? rows.map((a) => el('a', {
            class: 'card librow',
            href: `#/library/${encodeURIComponent(a.key)}`,
            title: 'قالب اجرای فعالیت'
          },
            el('div', { class: 'librow__main' },
              el('b', {}, a.title || a.key),
              a.targetTitle ? el('div', { class: 'exb-grades', style: { marginTop: 'var(--sp-2)' } },
                el('span', { class: 'badge badge--neutral' }, icon('target', 12), a.targetTitle)) : null,
              a.skills ? el('div', { class: 'libchips', style: { marginTop: 'var(--sp-1)' } },
                el('span', { class: 'badge badge--neutral' }, `${fa(a.skills)} مهارت هدف`)) : null),
            icon('chevL', 14)))
        : [el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0' } },
            'برای این گروه هنوز فعالیتی ثبت نشده است.')]));
    }
    // تمرین‌ها — برگ‌های گروه از درخت meta؛ شکست درخت نرم است (کلیدهای گروه از library-skills همان برگ‌هایند)
    const focusKeys = groupFocusKeysOf(metaRes.status === 'fulfilled' ? metaRes.value?.data?.taxonomyTree : null, key);
    try {
      const res = await api.get(`/api/exercises${qs({ focus: focusKeys.join(','), published: true, page: 1, page_size: 100 })}`);
      if (!exZone.isConnected) return;
      const rows = exerciseRowsNormalize(res.data?.items ?? []);
      exZone.replaceChildren(...(rows.length
        ? rows.map((r) => el('div', { class: 'card librow' },
            el('div', { class: 'librow__main' },
              el('b', {}, r.title),
              r.desc ? el('div', { class: 'cell-sub' }, shortDescOf(r.desc)) : null,
              r.tags.length ? el('div', { class: 'libchips' },
                ...r.tags.slice(0, 2).map((t) => el('span', { class: 'badge badge--neutral' }, t)),
                r.tags.length > 2 ? el('span', { class: 'badge badge--neutral' }, `+${fa(r.tags.length - 2)}`) : null) : null),
            expBtnEl({ kind: 'exercise', contentKey: r.id, title: r.title })))
        : [el('div', { class: 'cell-sub', style: { padding: 'var(--sp-2) 0' } },
            'برای این گروه هنوز کارت آماده‌ای نگاشت نشده است.')]));
    } catch {
      if (!exZone.isConnected) return;
      exZone.replaceChildren(el('div', { class: 'cell-sub', style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
        'خواندن تمرین‌های این گروه ناموفق بود.',
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: loadLive }, icon('refresh', 13), 'تلاش دوباره')));
    }
  }
  loadLive();
}

/* ─── چهرهٔ ۱: لندینگ — روت #/library ───
   چهار پنل گروهی در گرید ۲×۲ (موبایل تک‌ستونه) با عمق سه‌بعدی CSS: هاور perspective + چرخش ملایم +
   بالاآمدن و ورود پلکانی؛ روی prefers-reduced-motion و موبایل transformها خاموش می‌شوند.
   هر پنل: آیکن + نام گروه + توضیح یک‌خطی + سه شمارندهٔ دقیق + نشان درونی (حوزه‌ها/مهارت‌های برجسته).
   کلیک پنل → #/library/group/<key>. زیر پنل‌ها نوار نرم پیوند به ماژول کارت‌ها (موازی‌کاری — دست‌نخورده).
   دیپ‌لینک‌های قدیمی (?cat=… و امثالش) بی‌صدا لندینگ می‌مانند و ?skill=<key> / ?entry=<key>
   به صفحهٔ خودشان هدایت نرم می‌شوند. */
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
  try {
    const res = await api.get('/api/exercises/meta');
    domainMap = skillDomainMapOf(res.data?.taxonomyTree);
  } catch { /* درخت حیاتی نیست — نشان درونی پنل‌ها به نام مهارت‌های برجستهٔ گروه می‌افتد */ }

  const sets = skillSetsOfEntries(items);
  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'کتابخانهٔ مداخلات'),
      el('div', { class: 'page-head__desc' }, 'مسیر کار: مهارت ← فعالیت ← اجرای جلسه')));

  const stat = (value, label) => el('div', { class: 'libpanel__stat' }, el('b', {}, value), el('span', {}, label));
  const grid = el('div', { class: 'libpanels' });
  for (const g of LIBRARY_GROUPS) {
    const s = panelStatsOf(g.key, sets);
    const hints = panelHintsOf(g.key, domainMap);
    grid.append(el('a', {
      class: `libpanel libhue--${g.key}`,
      href: `#/library/group/${encodeURIComponent(g.key)}`,
      title: `${g.fa} — صفحهٔ گروه`,
      'aria-label': `${g.fa}: ${fa(s.skills)} مهارت، ${fa(s.entries)} فعالیت و ${fa(s.games)} بازی`
    },
      el('div', { class: 'libpanel__hue' },
        el('span', { class: 'libpanel__ico' }, icon(GROUP_ICONS[g.key] ?? 'book', 22))),
      el('div', { class: 'libpanel__body' },
        el('b', { class: 'libpanel__title' }, g.fa),
        el('div', { class: 'libpanel__desc' }, g.desc),
        hints.length ? el('div', { class: 'libpanel__hints' }, ...hints.map((h) => el('span', { class: 'libpanel__hint' }, h))) : null,
        el('div', { class: 'libpanel__stats' },
          stat(fa(s.skills), 'مهارت'),
          stat(fa(s.entries), 'فعالیت'),
          stat(fa(s.games), 'بازی')))));
  }

  const softBar = el('div', { class: 'card libsoft' },
    el('div', { class: 'cell-sub' }, 'تمرین‌ها و کارت‌های آماده در ماژول کارت‌ها ادامه دارد — فهرست کامل، جست‌وجو و فیلتر آن‌جاست.'),
    el('a', { class: 'btn btn--soft', href: '#/exercises', style: { textDecoration: 'none', minHeight: '44px' }, title: 'بانک کارت‌های آماده' },
      icon('layers', 15), 'کارت‌های آماده'));

  container.replaceChildren(head, grid, softBar);
}
