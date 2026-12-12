/* موج ۱.۲۸.۱۹ — «تکمیل نردبان بر اساس سن پروفایل»: پنجرهٔ سنی و گیت چیدمان هم‌سن.
 * منبع یگانهٔ گیت «فقط بازی هم‌سن و هم‌توان» روی چیدمان پیشنهاد؛ کاتالوگ بازی‌ها و
 * نقشهٔ «نامناسب ۶ تا ۷ سال» از rehacom.js می‌آید — توابع فقط در زمان فراخوانی به
 * آن bindingها دست می‌زنند، پس چرخهٔ ایمن ماژول است. منوی درمانگر آزاد است؛ این
 * گیت فقط پیشنهاد را هم‌سن می‌کند. */

import { ARCADE_GAMES, unsuitableUnder8EntryOf } from './rehacom.js';

/* خوانش خالص پنجرهٔ سنی یک اسلاگ — تمرین باشگاه و اسلاگ ناشناخته پنجره ندارند. */
export function ageWindowOf(slug) {
  const row = arcadeRowOf(slug);
  return row && row.ages ? row.ages : null;
}

function arcadeRowOf(slug) {
  if (typeof slug !== 'string' || !slug) return null;
  for (const g of ARCADE_GAMES) {
    if (g.slug === slug) return g;
  }
  return null;
}

function ageFitsWindow(window, ageYears) {
  if (!window || !Number.isInteger(ageYears)) return true;
  return ageYears >= window.min && ageYears <= window.max;
}

/* نخستین بازی سازگار با سن در همان گروهِ علمی که در چیدمان تکرار نشود؛ دو گذر —
   نخست بازی‌های با پنجرهٔ صریحِ هم‌سن (طراحی‌شده برای همین سن)، بعد تمرین‌های بی‌پنجرهٔ
   باشگاه؛ برای کودک ≤۷ دو تمرین «نامناسب ۶ تا ۷ سال» هم از جانشینی کنار می‌روند. */
function ageFitSubstituteOf(group, ageYears, usedRefs) {
  for (const windowed of [true, false]) {
    for (const g of ARCADE_GAMES) {
      if (g.group !== group || usedRefs.has(g.slug)) continue;
      if (windowed ? !(g.ages && ageFitsWindow(g.ages, ageYears)) : g.ages !== null) continue;
      if (ageYears <= 7 && unsuitableUnder8EntryOf(g.slug)) continue;
      return g.slug;
    }
  }
  return null;
}

/* CL-6 + موج ۱.۲۸.۱۹: چیدمان سن‌گوش ردیف‌های مسیر — برای کودک ≤۷ دو اسلاگ «نامناسب ۶ تا ۷ سال»
   با جانشین سند می‌نشینند؛ و برای هر سن معلوم، ردیف آرکیدِ ناهم‌سن با هم‌گروهِ سازگار جابه‌جا
   می‌شود. ورودی جهش نمی‌کند؛ اگر هیچ ردیفی عوض نشود خروجی همان ورودی است (بی‌کپی). */
export function ageLayoutOf(rows, ageYears) {
  if (!Array.isArray(rows) || !Number.isInteger(ageYears)) return rows;
  const out = [];
  const usedRefs = new Set();
  let changed = false;
  for (const row of rows) {
    const entry = unsuitableUnder8EntryOf(row && row.ref);
    if (entry && ageYears <= 7) {
      changed = true;
      if (!entry.insteadOf) continue;
      usedRefs.add(entry.insteadOf);
      out.push(Object.assign({}, row, { ref: entry.insteadOf }));
      continue;
    }
    const game = arcadeRowOf(row && row.ref);
    if (game && game.ages && !ageFitsWindow(game.ages, ageYears)) {
      changed = true;
      const sub = ageFitSubstituteOf(game.group, ageYears, usedRefs);
      if (sub) {
        usedRefs.add(sub);
        out.push(Object.assign({}, row, { ref: sub }));
      }
      continue;
    }
    if (row && row.ref) usedRefs.add(row.ref);
    out.push(row);
  }
  return changed ? out : rows;
}
