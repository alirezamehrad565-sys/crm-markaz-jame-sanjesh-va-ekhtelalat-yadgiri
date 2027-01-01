import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const TESTS = join(__dirname, '.');

function countSourcePins(): { total: number; files: number } {
  let total = 0;
  let files = 0;
  for (const name of readdirSync(TESTS).sort()) {
    if (!/^front-.*\.test\.ts$/.test(name)) continue;
    const src = readFileSync(join(TESTS, name), 'utf8');
    files += 1;
    const srcVars = new Set<string>();
    for (const m of src.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:read|readFileSync)\s*\(([^)]*)\)/g)) {
      const arg = m[2];
      if (arg.includes('public/assets') || arg.includes('components.css') || /join\(JS/.test(arg)) {
        srcVars.add(m[1]);
      }
    }
    for (const m of src.matchAll(/expect\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\.\s*(?:not\.)?(?:toMatch|toContain)\s*\(/g)) {
      if (srcVars.has(m[1])) total += 1;
    }
    for (const m of src.matchAll(/expect\(\s*(?:read|readFileSync)\s*\([^)]*public\/assets[^)]*\)\s*\)\s*\.\s*(?:not\.)?(?:toMatch|toContain)\s*\(/g)) {
      total += 1;
    }
  }
  return { total, files };
}

describe('گیت بهداشت گیت‌های فرانت (testing-002 — بند «توقف پین آرایشی»)', () => {
  it('سقف پین‌های متنِ سورس فرانت: ۱۲۳۲ — تنها کاهش مجاز است (ratchet)', () => {
    const { total, files } = countSourcePins();
    expect(files).toBeGreaterThanOrEqual(60);
    expect(
      total,
      `پین‌های متنِ سورس فرانت: ${total} (سقف مجاز ۱۲۳۲؛ مبنا ۱۲۲۰ + ۱۲ پین دور ۶ «بازنشستگی نسل قدیم ابزارها»: برگهٔ تازهٔ front-retire-v2 (یازده پین قراردادی: نبودِ کارت‌های پروب v1 و openProbeModal و PROBE_AREAS در clinical-insights، سیم‌کشی probeTypeKeys به PROBE_V2_AREAS، حضور کلیدهای v2 در DIFF_META و SPECIFIC_KEYS و PLAN_TOOL_PLAIN و KEY_CATEGORY، برچسب پنج کلید v2 و چک‌لیست ساختاریافته و اتیسم) و بازتراش پین therapy-line به PROBE_V2_AREAS — رفتاری‌شدن رندر کارت‌ها به SPA کامل نیاز دارد — و پیش‌تر: مبنا ۱۲۱۵ + ۵ پین دور ۴ «بستن حلقه‌های مداخله لاین B»: برگه‌های تازهٔ front-game-evidence (کارت دایجست جلسهٔ بازی با بج «خارج از لاین تشخیص»، مسیر فقط‌خواندنی game-evidence، حالت خطا با تلاش مجدد و سیم‌کشی تنبل در clinical-insights)، front-probe-goal (برچسب جهت کمتربهتر/بیشتربهتر، خط هدف، هشدار سقف/کف، لینک گزارش مدرسه)، front-exercise-bridge (چیپ پل نرم تمرین chip_bridge_exercise و دکمهٔ انتقال به بانک) و front-my-survey-feedback (بازخورد بی‌نام خانواده‌ها برای درمانگر در آمار من) — رفتاری‌شدن رندر کارت‌ها به SPA کامل نیاز دارد — و پیش‌تر: مبنا ۱۱۹۲ + ۲۳ پین موج ۳ موتور تحلیل — برگهٔ تازهٔ front-evidence-drawer (کشوی منشأ شواهد، بج هم‌خوانی و پنل تصمیم متخصص): چهار پین امضای export ماژول، پین‌های رشته کلیدی فارسی، پین بدنه POST تصمیم، پین سیم‌کشی import در clinical-insights و سقف خطی با منطق گیت کمپلکسیتی، و پین ممنوعیت innerHTML روی داده API — رفتاری‌شدن رندر کشو به SPA کامل نیاز دارد؛ شمارش خالص بیست‌وسه قطعه تازه — و پیش‌تر: مبنا ۱۱۹۱ + ۱ پین دور دوم no-slop-ui «حلقهٔ ثابت الان» در front-ux-pro-max: پالس بی‌پایان wdNowRing حذف و به حلقهٔ ثابت (opacity ۰٫۳۵) تبدیل شد؛ پین کهنهٔ کلیدفریم بازتراش شد به دو قطعه — نات‌متچ برگشت کلیدفریم پالس + پین حلقهٔ ثابت — شمارش خالص یک قطعه تازه ساخت — و پیش‌تر: مبنا ۱۱۸۸ + ۳ پین موج بهینه‌سازی منابع «داشبورد اعتبارسنجی تنبل»: بازتراش پین معماری قدیمی بردار در front-validation-m6 — پین قدیمیِ تودرتوی isManager?part(getValidationKpis) حذف و چهار قطعه تازه ساخته شد: نات‌متچ نبودِ getValidationKpis در بردار KPI (سمت سرور جدا شد) + سه پین قرارداد بارگذاری تنبل کلاینت (تابع loadValidationZone و دو endpoint مستقل /api/validation-kpis و /api/case-audits) — رندر تنبلِ پس از نقاشی رفتاری‌شدنی به DOM کامل SPA نیاز دارد و کش اثرانگشت‌دار سمت سرور در e2e-validation رفتاری آزموده شد — و پیش‌تر: مبنا ۱۱۸۵ + ۳ پین موج ۱.۳۰.۶ «موج ۴ ضد-slop — پین الگوی حالت خالی»: سه قطعه پین قراردادی در برگهٔ تازهٔ front-empty-state (امضای کمکی emptyState در ui.js با دکمهٔ primary، قرارداد CSS ستون وسط‌چین .empty و فاصلهٔ توکنی کنش، پین کمّی فراخوانی‌ها) — حالت خالی «متن + کنش» قرارداد design.md §۷.۱-۱۱ شد؛ بازتراش رفتاری به DOM کامل نیاز دارد و ممنوعیت حالتِ لخت با پارسر عمق‌آکولاد در همان برگه آزموده می‌شود — و پیش‌تر: مبنا ۱۱۸۵ + ۱ پین موج ۱.۳۰.۲ «مناسب‌سازی درمانگر — حذف کتابخانه باتری از فرم‌ها و پرسش‌نامه‌ها»: بازتراش پین مبدأ ابزار در front-infra-m5 به دو نات‌متچ تازه تبدیل شد (نبودِ متن نمایشی «مبدأ ابزار:» در کارت‌ها و نبودِ عنوان بخش «کتابخانه باتری» در نمای فرم‌ها) — رفتاری‌شدن به SPA کامل نیاز دارد و نگهبان نبودِ ردیف‌های فنی در شناسنامه رفتاری آزموده می‌شود (front-form-groups-logic) — و پیش‌تر: مبنا ۱۱۸۱ + ۴ پین موج ۱.۲۹.۳ «مراحل ۵–۷ رودمپ ارائه — UX نمایش و استحکام روز ارائه»: چهار قطعه پین خالص در دو برگهٔ تازه — front-presentation-ux (آینهٔ گیت تازهٔ presentation-ux: نگهبان نبودِ عرض ثابت بزرگ بیرون max-width و هستی و سخت‌گیری ratchet پیلود اولیه و lazyView در رجیستری) و front-pwa-day-of (قرارداد sw.js روز ارائه: نسخهٔ کش shell-v هم‌ارز APP_VERSION و fallback ناوبری آفلاین) — رفتاری‌شدن هر دو به SPA کامل و مرورگر/سرویس‌ورکر واقعی نیاز دارد و ادعاهای سنگین همان ادعاها در خود گیت presentation-ux با ratchet سقف پیلود آزموده می‌شوند؛ بقیهٔ تست‌های موج (سید دموی چندسن، بکاپ/بازیابی، تروتتل) رفتاری‌اند و در شمارش نمی‌آیند — و پیش‌تر: مبنا ۱۱۸۴ − ۳ پین موج ۱.۲۸.۱۸ − ۳ پین موج ۱.۲۸.۱۸ «سن‌محور — آغاز از پلهٔ هم‌سن»: پروندهٔ front-child-grade-2817 با زنجیره grade→age (ایمپورت child-grade و سقف تولدسپس‌پایه در childAgeOf و دو برداشت پایهٔ pickStudent/live) حذف شد چون فرمان کارفرما «سن دانش‌آموز رو از پروفایلش داریم... شاید نیازی به لایه پایه تحصیلی تو بخش بازی ها نیست» بود؛ چهار پین سن‌محور تازه در front-child-age-first-2818 جای آن نشست: خوانش تنها از تاریخ تولد در childAgeOf + نگهبان نبودِ gradeAgeOf و نبودِ مسیر child-grade + برداشت پروفایلی پایه که فقط دادهٔ دانش‌آموز است نه سنِ نردبان — و پیش‌تر: مبنا ۱۱۷۷ + ۷ پین موج ۱.۲۸.۱۷ «نردبان پایه‌محور — همه گروه‌های سنی و همه پایه‌ها» در front-child-grade-2817: زنجیره grade→age — ایمپورت child-grade و سقف تولدسپس‌پایه در childAgeOf، برداشت پایه از pickStudent و resolveChildName و ذخیره/بازیابی live؛ سه پین سقف سن‌گوش درون‌روند در trail/frog/counting که رفتاری‌شدنشان به DOM کامل نیاز دارد؛ و پین‌های همگامی levelMax اسکیمای نُه بازی عمیق‌شده — و پیش‌تر: مبنا ۱۱۷۶ + ۱ پین موج ۱.۲۸٫۱۰ «همسانی برد هدف و برد بازی در برج‌ها — رفع آینهٔ RTL» — پین LTR برد درون‌کارت هدف .tower-goal در front-rtl-stage: کارت هدف در گروه :is راست‌به‌چپ است و برد کوچک جهت را ارث می‌برد و ردیف میله‌ها نسبت به برد بازی (پین LTR وندور روی .stage) آینه می‌شد؛ برچسب فارسی کارت همچنان rtl می‌ماند و پین LTR وندور روی خود .stage بازتراش نمی‌شود؛ رفتاری‌شدن به SPA کامل وندور نیاز دارد و اثبات زندهٔ هشت‌پذیره در scripts/qa-browser-towers-mirror.mjs است — و پیش‌تر: مبنا ۱۱۶۱ + ۲ پین خالص موج ۱.۲۸٫۲ «بستن هشت ایراد ظاهری کارفرما و غور موتور تحلیل» — بازتراش سه پین سورس با بازطراحی کاتالوگ و فول‌اسکرین جلسه: پین حذف کارت مسیر (نات‌متچ تازه gmk-path در front-games-ui)، پین شمارش یکپارچه setCount دومتغیری، پین تخریب ران با fsBtn در front-session-mode؛ سه قطعه کهنه بازتراش شدند و دو قطعه خالص ساختند — و پیش‌تر: مبنا ۱۱۳۴ + ۲ پین موج ۱۵۹ «کارنامه تلاش کودک» — پین یک‌لینکی سیم‌کشی: بازصادره renderEffortCard از child-motivation.js در progress-panel (رفع باگ runtime زنجیره سه‌کارت پروفایل: m.renderEffortCard is not a function) + پین نات‌متچ نگهبانِ بی‌چرخگی ایمپورت (child-motivation.js هرگز از progress-panel ایمپورت نمی‌کند) در front-progress-panel؛ قلم مرزی کلاس gmk-effort__line--boundary رفتاری با هارنس مینی‌DOM در front-child-effort آزموده شد و در شمارش نمی‌آید — و پیش‌تر: مبنا ۱۰۴۱ + موج ۱.۲۷.۱۵۷ «فلوی جلسه، اجراگر خانواده و همسان‌سازی کاتالوگ» — ۸ پین خالص تازه: پین‌های یک‌لینکی مودال خانواده در front-session-mode به‌جای زنجیره چندپینِ حذف‌شده از front-games-ui، پین CSS موبایل pickrow، پین‌های runPlanOf/مکث/پشتوانه بارگذاری قاب، پین‌های اجراگر fam-session رفتاری‌اند و در شمارش نمی‌آیند، دو پین نوت‌متچ حذف درجه شواهد در front-games-ui یک قطعه ساخته‌اند، پین‌های برچسب‌ساز sessionItemLabel در front-session-item-labels شامل re-export و plan-cards) — و پیش‌تر: مبنا ۱۰۳۹ + ۲ پین موج ۱.۲۷.۱۵۲ «قطع کد مرده DC-1» — پین نات‌متچ تازه زنجیره بازنشسته در front-games-ui (ده نام تابع حذف‌شده در یک نات‌متچ) + پین تازه not.toContain(renderPrescriptionsTab)؛ پین M4 بازنویسی شد اما شمارش خالص دو قطعه تازه ساخت — و پیش‌تر: مبنا ۱۰۳۷ + ۲ پین موج ۱.۲۷.۱۵۱ «تفکیک دو فلو پروفایل» — پین بازنویسی‌شده ترتیب فرزندان front-progress-panel با متن تازه جداکننده + دو پین contain تازه front-profile-registry («تکلیف تمرین» و «بازی‌های تعاملی»)؛ نام‌گذاری قدیمی رفتاری آزموده نمی‌شود چون خود متن عوض شده — و پیش‌تر: مبنا ۱۰۳۱ + ۶ پین موج ۱.۲۷.۱۵۰ «بازی‌های تعاملی» — سه پین بازنویسی‌شده front-games-ui (سه تب به‌جای چهار، مودال جزئیات با افزودن به جلسه به‌جای ارسال، نات‌متچ ارسال) + دو پین تازه زنجیره لینک خانواده در front-session-mode (مودال openFamilyLinkModal و ریل familyBtn) + دو قطعه تازه در regexهای بازنویسی‌شده؛ سیم‌کشی رندر مودال رفتاری‌شدنی نیست و به DOM کامل نیاز دارد — و پیش‌تر: مبنا ۱۰۲۹ + ۲ پین موج ۱.۲۷.۱۴۹ «ارسال تمرین مستقل» — دو زنجیره واحد به‌جای ده پین: زنجیره کنسول از ایمپورت کاتالوگ تا مودال QR لینک خانه و زنجیره نمای بازی‌ها از جزئیات بسته تا دکمه ارسال کارت مستقل؛ سیم‌کشی رندر مودال رفتاری‌شدنی نیست و به DOM کامل نیاز دارد — و پیش‌تر: مبنا ۱۰۲۱ + ۸ پین موج همسان‌سازی «بازی/تمرین» — بازنویسی پین‌های متنی front-games-ui/front-progress-panel/front-session-mode با واژه‌های تازه (کاتالوگ تمرین‌ها، مدیریت تمرین، گزارش تمرین، تمرین مستقل) چون regexهای چندقطعه‌ای وضعتان بازتراش خوردند و هر بازتراش یک قطعه پین تازه ساخت؛ نام‌گذاری قدیمی رفتاری آزموده نمی‌شود چون خود متن عوض شده است — و پیش‌تر: مبنا ۱۰۱۲ + ۹ پین موج شناسنامه شناختی/بانک تک‌نسخه‌ای در front-games-ui — دیتا و قواعد به‌صورت رفتاری در M1/M2 با import مستقیم rehacom آزموده می‌شوند؛ نُه پینِ جاافتاده سیم‌کشی رندر است که رفتاری‌شدنش به DOM کامل و API نیاز دارد: فراخوانی latestPackageOf در fetch تب بانک، سه mindChipsOf روی سه سازنده کارت، نوار mindBar در زنجیره replaceChildren، سه شاخه mindPasses در دو پالایش بانک/باشگاه، کلید پایداری gmk_sd_mind و مرز نام‌گذاری قدیمی — و پیش‌تر: مبنا ۱۰۱۰ + ۲ پین موج «بازی مستقیم و un-slop کروم» در front-session-mode — فیکس «افزودن به جلسه» کارت بسته: شاخه fallback kind→pkg با kinds.includes و گارد d.type === 'kind' — و پیش‌تر: مبنا ۱۰۰۳ + ۳ پین موج یکدست‌سازی کارت‌ها در front-games-ui — لانچ درون‌اپی arcadeCard با openGamePlayer/arcadePlayerSrc، ممنوعیت window.open و استثنای لینک راهنما — و + ۴ پین تبدیل پنجره دم slice(-18000) به جست‌وجوی تمام‌فایل در front-ux-pro-max برای قواعد لمسی sess-note/ot-skill/wgrid/exb-dom پس از رشد views.css در همان موج. پیش‌تر: مبنا ۹۹۴ پس از چرخه ۳ + ۷ پین رگرسیون P1/P2 موج ۲-D4 — کرش searchInput، مسیر #/login، خروج تک‌مرحله‌ای و CTA ابری — که رفتاری‌شدنی نیستند: رندر نما به DOM کامل نیاز دارد و app.js با side-effect ایمپورت می‌شود؛ برچسب/متن طرح درمان رفتاری آزموده شد + ۲ پین قرارداد تازه موج ۵ پل نتیجه arcade در front-session-mode — خط نتیجه completed و برچسب «بدون ثبت نتیجه — فقط اجرا» که با regex پین شده‌اند). پین تازه سورس ممنوع — توابع/ثابت را export و رفتاری بیازمایید (الگوی front-*-logic.test.ts)؛ اگر سقف را تغییر داده‌اید این ثابت را به همان عدد تازه تغییر دهید — و پیش‌تر: مبنا ۱۱۳۶ + ۲۵ پین موج ۱.۲۷.۱۷۵ «بسته کوتاه مرحله‌محور» در front-session-mode: پین‌های سقف نرم شش و هشدارهای نرم (تک‌تمرین/بدون بلوک اصلی/بیش از پیشنهاد)، چیپ‌های پله واقعی با باند هم‌نوار سرور و کاتالوگ /api/games/stages، چهار قالب آماده و دکمه کپی جلسه قبل با کلید per-کودک، بدنه نشست و صف نتایج با stage_id، و مودال افزودن با برش دوم هم‌kind.`
    ).toBeLessThanOrEqual(1232);
  });

  it('ممنوعیت ① — پینِ مُهر نسخه در سند/سورس («بازنگری ۱.۲۷.۴۱» الگوی حذف‌شده)', () => {
    for (const name of readdirSync(TESTS).sort()) {
      if (!/^front-.*\.test\.ts$/.test(name)) continue;
      const src = readFileSync(join(TESTS, name), 'utf8');
      for (const m of src.matchAll(/(?:toMatch|toContain)\(\s*[`'"]([^`'"]*)[`'"]/g)) {
        expect(name, `پین مُهر نسخه در ${name}: «${m[1].slice(0, 60)}» — آرایشی است`).not.toContain('بازنگری');
      }
    }
  });

  it('ممنوعیت ② — پینِ مثبتِ مکانیک import (`from …`) در سورس فرانت؛ منفی‌پین‌های گاردِ حذف ماژول مجازند', () => {
    for (const name of readdirSync(TESTS).sort()) {
      if (!/^front-.*\.test\.ts$/.test(name)) continue;
      const src = readFileSync(join(TESTS, name), 'utf8');
      expect(src, `${name}: پین مثبت مسیر import آرایشی است`).not.toMatch(/(?<!\.not\.)\btoMatch\(\s*[`'"]?from '/);
      expect(src, `${name}: پین مثبت مسیر import آرایشی است`).not.toMatch(/(?<!\.not\.)\btoContain\(\s*[`'"]?from '/);
      expect(src, `${name}: پین مثبت مسیر import آرایشی است`).not.toMatch(/(?<!\.not\.)toMatch\([^)]*from '\\?\.\\?\.\//);
    }
  });

  it('ممنوعیت ③ — پینِ مارکر کامنتِ نسخه‌دار (/* ۱.۲۷.…) در regex گیت', () => {
    for (const name of readdirSync(TESTS).sort()) {
      if (!/^front-.*\.test\.ts$/.test(name)) continue;
      const src = readFileSync(join(TESTS, name), 'utf8');
      expect(src).not.toMatch(/toMatch\([^)]*\\\*\s*۱\.۲۷/);
    }
  });

  it('چهار ویو بزرگ در سوئیت اجرا می‌شوند — فایل‌های رفتاری سیم‌اند', () => {
    for (const view of ['appointments', 'student-profile', 'exercises', 'clearbook']) {
      const f = join(TESTS, `front-${view}-logic.test.ts`);
      const src = readFileSync(f, 'utf8');
      expect(src).toContain(`views/${view}.js`);
      expect(src.length).toBeGreaterThan(2000);
    }
  });
});
