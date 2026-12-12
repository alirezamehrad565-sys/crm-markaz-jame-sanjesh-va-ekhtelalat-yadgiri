/* پنجرهٔ سنی و گیت چیدمان هم‌سن (موج ۱.۲۸.۱۹) — خالص و بدون وابستگی اجرایی به rehacom.js.
 * «تکمیل نردبان بر اساس سن پروفایل»: کف پنجرهٔ سنی هر بازی آرکید از minAge نخستین پلهٔ
 * نردبان خودش مشتق می‌شود و همین‌جا روی دستور جلسهٔ بی‌دادهٔ توصیه‌گر حاکم است — ردیف
 * آرکیدِ ناهم‌سن با نخستین هم‌گروهِ سازگارِ بی‌تکرار جانشین می‌شود و بی‌جانشین کنار می‌رود؛
 * ردیف kind و سن نامعلوم دست‌نخورده. هم‌ارز سمت مرورگر: public/assets/js/arcade-age-fit.js. */

export interface RecoCatalogEntry {
  ref: string;
  group: string;
  /** درجه شواهد فقط برای ۴۰ تمرین sd (۱=A پایه آزمون استاندارد / ۲=B پارادایم شناخته‌شده / ۳=C بازی الهام‌گرفته).
   *  هشت بازی قدیمی tier خودشان «گام نردبان توجه» است نه درجه شواهد → null تا با شواهد اشتباه نشود. */
  tier: 1 | 2 | 3 | null;
  ages: { min: number; max: number } | null;
  /** نماینده مدت = کف بازه minutes در rehacom.js (برای سنجش «کوتاه بودن» گرم‌کردن/خاتمه). */
  minutes: number;
}

/* کاتالوگ امتیازدهی = ۵۲ ردیف ARCADE_GAMES (rehacom.js) — ستون‌های group/tier/ages/minutes.
 * tier: هشت بازی قدیمی null؛ sd از ستون tier همان ردیف. ages/minutes هم‌بایت با rehacom.js.
 * آزمون پاریتی هر چهار ستون را ردیف‌به‌ردیف با rehacom.js می‌بندد. */
/* موج ۱.۲۸.۱۹ — کف پنجرهٔ سنی هفت بازی از خود نردبان مشتق شد (کفِ جدول LEVELS):
   نگهبان توجه/مسیر پیوند/دنبال‌رو/شولته/شولته چرخان/شمارش مکعب‌ها/ده‌ثانیه — هم‌بایت با rehacom.js.
   سه بازی بدون جدول minAge (حافظه مکان · آینه‌ها · قطار افکار) پنجرهٔ سند خود را نگه می‌دارند. */
export const RECO_CATALOG: RecoCatalogEntry[] = [
  { ref: 'alertness-fa', group: 'attention', tier: null, ages: { min: 4, max: 15 }, minutes: 2 },
  { ref: 'vigilance-fa', group: 'attention', tier: null, ages: { min: 4, max: 15 }, minutes: 6 },
  /* موج ۱.۲۷.۱۷۶ — ردیف‌های ترمز/بساط بازار/ماهی/پیرامون با حذف بازی‌ها از کاتالوگ پیشنهاد رفتند */
  { ref: 'spatial-nback-fa', group: 'memory', tier: null, ages: { min: 7, max: 15 }, minutes: 5 },
  { ref: 'trail-fa', group: 'executive', tier: null, ages: { min: 4, max: 15 }, minutes: 4 },
  { ref: 'pursuit-rotor-fa', group: 'visualmotor', tier: null, ages: { min: 4, max: 12 }, minutes: 2 },
  { ref: 'pinball-recall-fa', group: 'memory', tier: null, ages: { min: 7, max: 15 }, minutes: 5 },
  { ref: 'train-of-thoughts-fa', group: 'attention', tier: null, ages: { min: 7, max: 15 }, minutes: 4 },
  { ref: 'sd-glance-fa', group: 'speed', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-path-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-reaction-fa', group: 'speed', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-reflex-fa', group: 'speed', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-binding-fa', group: 'attention', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-flanker-fa', group: 'attention', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-gonogo-fa', group: 'attention', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-msit-fa', group: 'attention', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-pilot-fa', group: 'attention', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-radar-fa', group: 'attention', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-digits-fa', group: 'memory', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-echo-fa', group: 'memory', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-grid-fa', group: 'memory', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-span-fa', group: 'memory', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-memoria-fa', group: 'memory', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-pairs-fa', group: 'memory', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-stories-fa', group: 'memory', tier: 2, ages: null, minutes: 3 },
  { ref: 'sd-vault-fa', group: 'memory', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-clash-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-sorting-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-switch-fa', group: 'executive', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-matrix-fa', group: 'spatial', tier: 2, ages: null, minutes: 3 },
  { ref: 'sd-nonogram-fa', group: 'spatial', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-rotate-fa', group: 'spatial', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-tangram-fa', group: 'spatial', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-crackTheCode-fa', group: 'numeric', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-game2048-fa', group: 'numeric', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-odd-fa', group: 'numeric', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-towers-fa', group: 'executive', tier: 1, ages: null, minutes: 3 },
  { ref: 'sd-anagrams-fa', group: 'reading', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-dots-fa', group: 'numeric', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-fluency-fa', group: 'reading', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-math-fa', group: 'numeric', tier: 1, ages: null, minutes: 2 },
  { ref: 'sd-reading-fa', group: 'reading', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-crossMove-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-dualTask-fa', group: 'visualmotor', tier: 2, ages: null, minutes: 2 },
  { ref: 'sd-rhythm-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-swipePattern-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  { ref: 'sd-tapSeq-fa', group: 'visualmotor', tier: 3, ages: null, minutes: 2 },
  /* موج ۱.۲۷.۱۶۰ — دو شولته تازه؛ هم‌بایت با rehacom.js (گروه/سن/مدت/درجه شواهد) */
  { ref: 'schulte-table-fa', group: 'attention', tier: 2, ages: { min: 4, max: 15 }, minutes: 2 },
  { ref: 'rotating-schulte-fa', group: 'attention', tier: 2, ages: { min: 4, max: 15 }, minutes: 3 },
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازه §۸ سند ممیزی (ستون‌ها هم‌بایت با rehacom.js) —
     موج ۱.۲۷.۱۷۶: ماهی درخشان و نگاه پیرامون بازنشسته شدند؛ پرش قورباغه پابرجاست */
  { ref: 'baby-animal-fa', group: 'memory', tier: 3, ages: { min: 4, max: 15 }, minutes: 2 },
  { ref: 'frog-memory-fa', group: 'memory', tier: 2, ages: { min: 4, max: 15 }, minutes: 3 },
  /* موج ۱.۲۷.۱۶۳ — کاندید میانه §۸ سند ممیزی (ستون‌ها هم‌بایت با rehacom.js) */
  { ref: 'counting-boxes-fa', group: 'numeric', tier: 2, ages: { min: 4, max: 15 }, minutes: 3 },
  { ref: 'challenge-10-seconds-fa', group: 'general', tier: 2, ages: { min: 4, max: 15 }, minutes: 2 }
];

/* موج ۱.۲۷.۱۵۸ — CL-6 سند نقد پله کودک: دو تمرین نامناسب ۶-۷ سال در چیدمان کودک کنار می‌روند
 * (§۵-۲ تکلیف دوگانه → ضربه دوطرفه؛ §۵-۶ تندخوانی → شکار واژه).
 * جانشین‌ها جایگزین کدشده نیستند — هم‌گروهِ همان قاعده امتیازدهی طبیعتاً جای آن‌ها می‌نشینند.
 * برای ۸+ هیچ چیز عوض نمی‌شود. این فهرست با UNSUITABLE_UNDER8 در rehacom.js هم‌ارز است — آزمون پاریتی می‌بندد. */
export const CHILD_LAYOUT_MAX_AGE = 7;

export const CHILD_LAYOUT_UNDER8_EXCLUDES: ReadonlySet<string> = new Set(['sd-dualTask-fa', 'sd-reading-fa']);

/* موج ۱.۲۹.۱ — جانشین سند CL-۶ برای دو تمرین «نامناسب ۶ تا ۷ سال» — هم‌بایت با UNSUITABLE_UNDER8
 * در rehacom.js: نخستِ جانشینِ ردیف از همین نقشه گرفته می‌شود و اگر مصرف‌شده بود،
 * طبیعی-اول هم‌گروه جای آن می‌نشیند (هم‌تا با ageLayoutOf در arcade-age-fit.js). */
export const CHILD_LAYOUT_UNDER8_INSTEAD_OF: Readonly<Record<string, string>> = {
  'sd-dualTask-fa': 'sd-tapSeq-fa',
  'sd-reading-fa': 'sd-fluency-fa'
};

export function isChildLayoutAge(ageYears: number | null): boolean {
  return Number.isInteger(ageYears) && (ageYears as number) <= CHILD_LAYOUT_MAX_AGE;
}

export function ageFits(ages: { min: number; max: number } | null, ageYears: number | null): boolean {
  if (!ages || ageYears === null || !Number.isFinite(ageYears)) return true;
  return ageYears >= ages.min && ageYears <= ages.max;
}

function catalogSubstituteOf(group: string, ageYears: number, used: Set<string>, insteadOf?: string | null): string | null {
  /* موج ۱.۲۹.۱ — ترجیح insteadOf (سند CL-۶؛ هم‌تا با آینهٔ فرانت): جانشینِ ردیفِ «نامناسب ۶ تا ۷ سال»
   * نخست از نقشهٔ سند گرفته می‌شود و اگر مصرف‌شده بود، طبیعی-اول هم‌گروه.
   * دو گذر: نخست بازی‌های با پنجرهٔ صریحِ هم‌سن (طراحی‌شده برای همین سن)، بعد تمرین‌های
   * بی‌پنجرهٔ باشگاه — تا جانشینِ کودکِ کوچک «بازی هم‌سنِ واقعی» باشد نه نخستین تمرین عمومی. */
  if (insteadOf && !used.has(insteadOf)) return insteadOf;
  for (const pass of [true, false] as const) {
    for (const c of RECO_CATALOG) {
      if (c.group !== group || used.has(c.ref)) continue;
      if (isChildLayoutAge(ageYears) && CHILD_LAYOUT_UNDER8_EXCLUDES.has(c.ref)) continue;
      if (pass ? !(c.ages && ageFits(c.ages, ageYears)) : c.ages !== null) continue;
      return c.ref;
    }
  }
  return null;
}

export interface RecipeItem {
  slot: 'warmup' | 'main' | 'closing';
  ref: string;
  type: 'arcade' | 'kind';
  reason_fa: string;
}

/* گیت پنجرهٔ سنی روی دستور جلسهٔ بی‌داده — همان قرارداد چیدمان پیشنهاد درمانگر
 * (ageLayoutOf در arcade-age-fit.js). */
export function ageFitRecipe(items: RecipeItem[], ageYears: number | null): RecipeItem[] {
  if (!Number.isInteger(ageYears)) return items;
  const age = ageYears as number;
  /* seed تزریقی (موج ۱.۲۹.۱): همهٔ refهای دستور پیش از حلقه مصرف‌اند — جانشین هرگز با
   * ref ردیف دیگری دوبل نمی‌شود (هم‌تا با prefill آینهٔ arcade-age-fit.js). */
  const used = new Set<string>();
  for (const item of items) {
    if (item.type === 'arcade') used.add(item.ref);
  }
  const out: RecipeItem[] = [];
  for (const item of items) {
    if (item.type !== 'arcade') { out.push(item); continue; }
    const entry = RECO_CATALOG.find((c) => c.ref === item.ref);
    const excluded = entry && isChildLayoutAge(age) && CHILD_LAYOUT_UNDER8_EXCLUDES.has(item.ref);
    if (!entry || (!excluded && ageFits(entry.ages, age))) { out.push(item); continue; }
    const sub = catalogSubstituteOf(entry.group, age, used, isChildLayoutAge(age) ? CHILD_LAYOUT_UNDER8_INSTEAD_OF[item.ref] : undefined);
    if (sub) {
      used.add(sub);
      out.push({ ...item, ref: sub });
    }
  }
  return out;
}
