# Trim verbose comments in intervention-library.js to respect chunk budget (raw bytes).
# Only comment text changes — no behavior change. Verifies each replacement applied exactly once.
import io, sys

P = '/home/z/my-project/public/assets/js/views/intervention-library.js'
s = io.open(P, encoding='utf-8').read()
orig = s

REPL = []

REPL.append((
"""// P2 لندینگ دسته‌بندی‌محور: چهرهٔ پیش‌فرض #/library شش کارت دستهٔ درمانی است (LIBRARY_CATEGORIES) که
// با «کارت‌های آمادهٔ مرتبط» بانک تمرین (GET /api/exercises با فیلتر focus/disorder) ترکیب می‌شود؛
// نمای دسته با hash پایدار #/library?cat=<key>، کارگاه گردش مدیریتی با ?tab=workshop باز می‌شود؛
// اتاق مطالعهٔ P1 با همین لندینگ ادغام شد (tab=reading قدیمی بی‌صدا به لندینگ می‌رود) و سطرهای
// اتاق-مطالعهٔ آن (readingRoomRows) حالا فهرست منتشرشده‌های هر دسته را می‌سازد.
""",
"""// P2 لندینگ دسته‌بندی‌محور: پیش‌فرض #/library شش کارت دسته (LIBRARY_CATEGORIES) + «کارت‌های آمادهٔ مرتبط» بانک تمرین؛
// نمای دسته #/library?cat=<key>، کارگاه ?tab=workshop؛ اتاق مطالعهٔ P1 با لندینگ ادغام شد (tab=reading → لندینگ)
// و سطرهای readingRoomRows آن حالا فهرست منتشرشده‌های هر دسته را می‌سازد.
"""))

REPL.append((
"""/** شش دستهٔ درمانی لندینگ — پوشش کامل ۲۲ هدف کاتالوگ (ALL_TARGETS_INCLUDING_REHAB در targets.ts)
 * بدون تکرار. انحراف ثبت‌شده از طرح: هدف «autism» (طیف اتیسم) که در فهرست دسته‌های طرح نیامده بود،
 * به دستهٔ «rehab» رفت — هم‌راستا با خانوادهٔ «رشد و حرکت» بانک کارت (fam_development: اتیسم،
 * هماهنگی و حرکت) تا پوشش ۲۲تایی بدون ساخت دستهٔ هفتم برقرار بماند. */
""",
"""/** شش دستهٔ لندینگ — پوشش کامل ۲۲ هدف کاتالوگ بدون تکرار؛ انحراف ثبت‌شده: «autism» که در طرح نیامده بود
 * به rehab رفت — هم‌راستا با خانوادهٔ «رشد و حرکت» بانک کارت (fam_development) — تا دستهٔ هفتم ساخته نشود. */
"""))

REPL.append((
"""/** فیلتر «کارت‌های آمادهٔ مرتبط» هر دسته روی GET /api/exercises — کلیدهای focus از درخت هدف بانک کارت
 * (src/domain/exercise-bank/focus.ts) و کلیدهای disorder از خانواده‌های ثابت DISORDER_FAMILIES همان فایل
 * (fam_learning/fam_attention/fam_behavior/fam_language/fam_development) است — کلید ستون/حوزه سمت سرور
 * با expandFocusKeys به خودش + زیرشاخه‌ها گسترش می‌یابد و کلید خانواده با expandDisorderSelection به
 * همهٔ برچسب‌های عضو. rehab در درخت هدف پوشش مهارتی ندارد → خانوادهٔ «رشد و حرکت» حکم می‌کند.
 * دو پارامتر با هم AND می‌شوند — هر دسته فقط یکی را می‌فرستد. */
""",
"""/** فیلتر کارت‌های آمادهٔ مرتبط هر دسته روی GET /api/exercises — focus از درخت هدف focus.ts (سرور به زیرشاخه‌ها
 * گسترش می‌دهد)، disorder از خانواده‌های ثابت DISORDER_FAMILIES (fam_*). rehab در درخت هدف مهارت ندارد →
 * fam_development («رشد و حرکت»). focus/disorder با هم AND می‌شوند — هر دسته فقط یکی می‌فرستد. */
"""))

REPL.append((
"""/** کلید دستهٔ یک هدف یا مدخل — ورودی رشتهٔ کلید هدف یا رکورد هدف (key) یا مدخل (targetKey/target_key)؛
 * ناشناخته → null. حواس: در رکورد مدخل «key» کلید خودِ مدخل است (lib-…) نه کلید هدف — پس targetKey
 * اول چک می‌شود. خالص و مستقل از DOM (آزمون front-intervention-library-logic). */
""",
"""/** کلید دستهٔ هدف/مدخل — رشتهٔ کلید، رکورد هدف (key) یا مدخل (targetKey اولویت دارد؛ «key» کلید خودِ مدخل است)؛ ناشناخته → null */
"""))

REPL.append((
"""/** شمار مدخل‌های هر دسته از سطرهای fetch صفحه‌ای مدخل‌ها (همهٔ وضعیت‌ها) — خروجی:
 * { [catKey]: { published, pending, draft } } — «pending» = در داوری؛ آرشیو شمرده نمی‌شود؛
 * مدخل با هدف خارج از کاتالوگ نادیده گرفته می‌شود. خالص و مستقل از DOM. */
""",
"""/** شمار مدخل هر دسته از fetch صفحه‌ای همهٔ وضعیت‌ها — { [catKey]: { published, pending, draft } }؛
 * pending = در داوری؛ آرشیو و هدف خارج از کاتالوگ شمرده نمی‌شود. */
"""))

REPL.append((
"""/** نما/تب فعال از hash query — اعتبارسنجی نرم، خالص و مستقل از DOM (آزمون front-intervention-library-logic):
 * cat معتبر → 'cat' (نمای دسته)؛ tab=workshop یا حضور فیلترهای کارگاه (status/target/target_key/q) →
 * 'workshop'؛ tab=reading (اتاق مطالعهٔ P1 — با لندینگ ادغام شد) و هر چیز دیگر → 'landing' (چهرهٔ پیش‌فرض دسته‌ها). */
""",
"""/** نما/تب از hash query با اعتبارسنجی نرم: cat معتبر → 'cat'؛ tab=workshop یا فیلترهای کارگاه (status/target/q) →
 * 'workshop'؛ tab=reading (ادغام‌شده در لندینگ) و بقیه → 'landing' (چهرهٔ پیش‌فرض دسته‌ها). */
"""))

REPL.append((
"""/* ─── P2 لندینگ: برچسب/آیکن فرمت کارت آماده + استایل گرید دسته‌ها ───
   برچسب‌ها آینهٔ FORMAT_LABELS/FORMAT_ICONS بانک کارت (views/exercises.js) است؛ import نشده تا
   این چانک lazy سبک بماند. استایل یک‌بار تزریق می‌شود (الگوی form-builder/screening)؛ همهٔ
   اندازه‌ها توکن fs/sp است — px فقط در نقطهٔ شکست گرید و مسیر minmax (هم‌الگوی بقیهٔ نماها). */
""",
"""/* P2 لندینگ: برچسب/آیکن فرمت کارت آماده — آینهٔ FORMAT_LABELS بانک کارت؛ import نشده تا چانک lazy سبک بماند.
   استایل یک‌بار تزریق می‌شود (الگوی form-builder)؛ اندازه‌ها توکن — px فقط در نقاط شکست گرید و minmax. */
"""))

REPL.append((
"""  /* P0 اتصال کتابخانه به UI — فیلترهای نما (status/target/q) از hash query seed می‌شوند
     (دیپ‌لینک #/library?status=published&target_key=…&q=…). برای سازگاری با لینک‌های بیرونی
     (library-pick: #/library?target=…) هر دو نام target خوانده می‌شود. اعتبارسنجی نرم:
     status بیرون از وضعیت‌های مجاز → '' (بدون ردّ سخت)؛ صفحه‌بندی عمداً در URL نیست.
     P2 سه-چهره با libraryTabOf: landing (پیش‌فرض دسته‌ها) / workshop (?tab=workshop یا فیلترها) /
     cat (?cat=<key>) — دیپ‌لینک‌های قدیمی پابرجا: ?tab=reading بی‌صدا به لندینگ می‌رود. */
""",
"""  /* فیلترها از hash query seed می‌شوند (دیپ‌لینک status/target/q + هر دو نام target؛ اعتبارسنجی نرم).
     P2 سه-چهره با libraryTabOf: landing (پیش‌فرض) / workshop (?tab=workshop یا فیلترها) / cat (?cat=<key>). */
"""))

REPL.append((
"""  /* هم‌گام‌سازی بی‌صدای hash query با فیلترها — replaceState رویداد hashchange نمی‌سازد (بدون trigger
     دستی تا لوپ رندر نشود). لندینگ hash بی‌پارامتر می‌ماند؛ cat در نمای دسته؛ status/q/target_key
     مالِ کارگاه‌اند. روی مونت فقط seed دسته نرمال می‌شود (کوچک‌نویسی) — بقیه همان قرارداد قبلی. */
""",
"""  /* هم‌گام‌سازی بی‌صدای hash با replaceState — لندینگ بی‌پارامتر؛ cat در دسته؛ status/q/target_key در کارگاه. */
"""))

REPL.append((
"""  /* ── P2 نمای دسته (?cat=<key>) — فهرست منتشرشده‌های دسته + کارت‌های آمادهٔ مرتبط ──
     سطرها همان سطر اتاق-مطالعهٔ P1 است (عنوان→ریدر، بج هدف/نسخه/ارجاع/کهنگی) — فقط منتشرشده‌ها؛
     fetch یک‌باره status=published و پالایش دسته با categoryOf (کلید مدخل سمت کلاینت). */
""",
"""  /* ── P2 نمای دسته (?cat=<key>) — سطرهای اتاق-مطالعهٔ P1 (عنوان→ریدر + بج هدف/نسخه/کهنگی)؛
     فقط منتشرشده‌ها: fetch یک‌باره status=published و پالایش دسته با categoryOf سمت کلاینت. */
"""))

REPL.append((
"""  /* کارت آمادهٔ مرتبط — کلیک به #/exercises می‌رود؛ نماها یک رکورد کامل کارت می‌خواهند و
     renderExercises فیلتر از query نمی‌پذیرد، پس لینک بی‌query است (قرارداد طرح). */
""",
"""  /* کارت آمادهٔ مرتبط → #/exercises — renderExercises فیلتر از query نمی‌پذیرد، پس لینک بی‌query است. */
"""))

REPL.append((
"""        focus: (f.focus ?? []).join(',') || undefined, // کلید ستون/حوزه — سرور به زیرشاخه‌ها گسترش می‌دهد
        disorder: f.disorder || undefined, // کلید خانوادهٔ اختلال (fam_*) — فقط برای rehab
""",
"""        focus: (f.focus ?? []).join(',') || undefined,
        disorder: f.disorder || undefined, // فقط rehab — fam_development
"""))

REPL.append((
"""  /* ── P2 لندینگ دسته‌ها — چهرهٔ پیش‌فرض: ردیف باریک کارگاه + شش کارت دستهٔ درمانی ──
     شمار مدخل منتشرشده/در داوری هر دسته از همان fetch صفحه‌ای مدخل‌ها می‌آید (categoryCounts)؛
     برای مدیر بج پیش‌نویس هم. خطای این fetch حیاتی نیست — کارت‌ها بدون شمارنده می‌مانند. */
""",
"""  /* ── P2 لندینگ — ردیف باریک کارگاه + شش کارت دسته؛ شمارنده‌ها از fetch صفحه‌ای مدخل‌ها (categoryCounts)؛
     خطای آن حیاتی نیست — کارت‌ها بدون شمارنده می‌مانند. */
"""))

REPL.append((
"""  /* ── سربرگ و نوار فیلتر (یک‌بار مونت می‌شوند؛ mutationها فقط ناحیهٔ داده را تازه می‌کنند) ──
     سربرگ برای هر سه چهره مشترک است؛ توضیح زیر عنوان با چهره هماهنگ می‌شود و در کارگاه لینک
     بازگشت به دسته‌ها هم می‌گیرد. «مدخل تازه» در هر چهره بعد از ذخیره چهرهٔ فعال را تازه می‌کند. */
""",
"""  /* سربرگ مشترک سه چهره — توضیح زیر عنوان با چهره هماهنگ؛ در کارگاه لینک بازگشت به دسته‌ها دارد. */
"""))

REPL.append((
"""  /* مونت چهرهٔ فعال — لندینگ: ردیف کارگاه + گرید دسته‌ها؛ کارگاه: نوار فیلتر + فهرست؛ دسته: سرِ دسته.
     ناحیه‌های چهره‌های دیگر ساخته می‌شوند ولی مونت نمی‌شوند (شنونده‌هایشان فعال نمی‌شوند)؛
     مونت با آرایهٔ پالایش‌شده — replaceChildren(null) در DOM معنای رشتهٔ «null» دارد نه حذف نود. */
""",
"""  /* مونت چهرهٔ فعال با آرایهٔ پالایش‌شده — replaceChildren(null) در DOM رشتهٔ «null» می‌گذارد نه حذف نود. */
"""))

REPL.append((
"""      ].filter(Boolean)); // replaceChildren(null) در DOM رشتهٔ «null» می‌گذارد — پالایش الزامی است
      return;
    }""",
"""      ].filter(Boolean)); // پالایش null — ببین مونت
      return;
    }"""))

REPL.append((
"""    ].filter(Boolean)); // replaceChildren(null) در DOM رشتهٔ «null» می‌گذارد — پالایش الزامی است
  }""",
"""    ].filter(Boolean)); // پالایش null — ببین مونت
  }"""))

REPL.append((
"""      ].filter(Boolean)); // replaceChildren(null) در DOM رشتهٔ «null» می‌گذارد — پالایش الزامی است
    } catch {""",
"""      ].filter(Boolean)); // پالایش null — ببین مونت
    } catch {"""))

REPL.append((
"""        ].filter(Boolean)); // replaceChildren(null) در DOM رشتهٔ «null» می‌گذارد — پالایش الزامی است""",
"""        ].filter(Boolean)); // پالایش null — ببین مونت"""))

failed = []
for old, new in REPL:
    if s.count(old) != 1:
        failed.append((s.count(old), old[:70].replace('\n', ' ')))
        continue
    s = s.replace(old, new)

if failed:
    for c, head in failed:
        print(f'COUNT={c}: {head}')
    sys.exit(1)

io.open(P, 'w', encoding='utf-8').write(s)
print(f'OK  {len(orig)} -> {len(s)} bytes (utf8 chars)')
