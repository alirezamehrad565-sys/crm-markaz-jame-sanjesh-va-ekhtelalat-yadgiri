// درخت هدف‌های کتابخانهٔ کارت آماده و مداخلات — نسخهٔ v2 به زبان درمانگر (۴ ستون علمی)
// تصمیم بالینی: طبقه‌بندی علمی «در کد» نسخه‌پذیر است (گیت تست دارد)؛ نیازهای آزادِ روزمره
// همچنان با «برچسب دلخواه» (tags) پوشش داده می‌شود — ستون اختلال‌ها همان برچسب‌های dynamic است.
// هر کارت/مدخل می‌تواند به چند مهارت هدف متصل شود (پیوند چندبه‌چند در جدول پیوند).
// قانون پایداری v2 (تصمیم ثبت‌شده): کلیدهای موجود هرگز تغییر نمی‌کنند — فقط افزودن مجاز است؛
// تغییر متن (fa/hint) آزاد است، تغییر کلید ممنوع. هر برگ جدید باید مصرف‌کننده داشته باشد (گیت نگاشت).
// سند مرجع زبان درمانگر + قالب شش‌بخشی + نگاشت هدف↔مهارت: library-drafts/README.md

export interface FocusSkill {
  key: string;
  fa: string;
  hint: string; // راهنمای بالینی کوتاه — در tooltip و فرم اضافه‌کردن
}
export interface FocusDomain {
  key: string;
  fa: string;
  icon: string; // نام آیکون در ui.js PATHS
  skills: FocusSkill[];
}
export interface FocusPillar {
  key: string;
  fa: string;
  icon: string;
  domains: FocusDomain[];
}

// ─── ستون ۱: مغز و پردازش اطلاعات — «مغز بچه اطلاعات را چه‌طور می‌گیرد، نگه می‌دارد و با آن کار می‌کند» ───
// متن راهنما به زبان روزمرهٔ درمانگر؛ اصطلاح علمی فقط در سند مرجع (library-drafts/README.md) با ارجاع می‌آید.
export const PILLAR_INFO: FocusPillar = {
  key: 'info',
  fa: 'مغز و پردازش اطلاعات',
  icon: 'brain',
  domains: [
    {
      key: 'attention',
      fa: 'توجه',
      icon: 'zap',
      skills: [
        { key: 'attention_sustained', fa: 'توجه پایدار', hint: 'روی یک کار چند دقیقه ماندن و ادامه دادن، بدون پرت‌شدن حواس' },
        { key: 'attention_selective', fa: 'توجه انتخابی', hint: 'جداکردن صدای هدف از شلوغی — مثل درس‌گوش‌دادن وسط کلاس پرصدا' },
        { key: 'attention_divided', fa: 'توجه دوگانه', hint: 'هم‌زمان مدیریت دو کار — مثل نوشتن با گوش‌دادن به توضیح معلم' }
      ]
    },
    {
      key: 'perception',
      fa: 'ادراک',
      icon: 'eye',
      skills: [
        { key: 'perception_visual', fa: 'ادراک دیداری', hint: 'دیدن تفاوت شکل‌های نزدیک به هم (ب/ت/ث، پ/چ) و تشخیص کامل شکل' },
        { key: 'perception_auditory', fa: 'ادراک شنیداری', hint: 'تشخیص صداهای نزدیک و شنیدن و شکستن صداهای داخل واژه' },
        { key: 'perception_visomotor', fa: 'هماهنگی چشم و دست', hint: 'چشم و دست با هم — قلم همان‌جا که می‌بیند؛ بازسازی الگو و کنترل مداد' }
      ]
    },
    {
      key: 'memory',
      fa: 'حافظه',
      icon: 'brain',
      skills: [
        { key: 'memory_working', fa: 'حافظهٔ کاری', hint: 'نگه‌داشتن چیزی در ذهن و هم‌زمان کار کردن با آن — مثل جمع ذهنی عددها' },
        { key: 'memory_shortterm', fa: 'نگهداری کوتاه', hint: 'یادماندن چیزی که همین الان دیده یا شنیده، تا لحظه‌ای بعد' },
        { key: 'memory_visual', fa: 'حافظهٔ دیداری', hint: 'یادماندن شکل حرف، الگو و موقعیت' },
        { key: 'memory_auditory', fa: 'حافظهٔ شنیداری', hint: 'یادماندن دستور و پیام شنیده‌شده — تا رسیدن به میز فراموش نکند' },
        { key: 'memory_sequence', fa: 'حافظهٔ ترتیبی', hint: 'یادماندن ردیف چیزها — ترتیب حروف، عددها و مراحل کار' },
        { key: 'memory_longterm', fa: 'تثبیت و یادماندن', hint: 'چند روز بعد هم بلد بودن — درس با مرور درست جا می‌افتد' }
      ]
    },
    {
      key: 'language',
      fa: 'زبان',
      icon: 'speech',
      skills: [
        { key: 'lang_phonology', fa: 'بازی با صداهای واژه', hint: 'پیداکردن صدای اول/وسط/آخر، شکستن و سرهم‌کردن واژه — پایهٔ اصلی خواندن' },
        { key: 'lang_ran', fa: 'نام‌بردن سریع', hint: 'سرعت یادآمدن و گفتن اسم چیزها — می‌داند ولی کند اسم می‌برد' },
        { key: 'lang_comprehension', fa: 'درک مطلب', hint: 'فهمیدن آنچه می‌شنود یا می‌خواند و توانستن تعریف‌کردنش' },
        { key: 'lang_expression', fa: 'ساختن جمله و بیان', hint: 'گفتن و نوشتن حرفش با جملهٔ کامل و مرتب' }
      ]
    },
    {
      key: 'spatial',
      fa: 'دیداری-فضایی',
      icon: 'compass',
      skills: [
        { key: 'spatial_relations', fa: 'روابط فضایی', hint: 'فهمیدن بالا/پایین، راست/چپ و جایگاه چیزها روی صفحه و خط' },
        { key: 'spatial_rotation', fa: 'چرخش ذهنی', hint: 'چرخاندن شکل در ذهن و دیدنش از زاویهٔ دیگر' },
        { key: 'spatial_maze', fa: 'مسیریابی فضایی', hint: 'پیداکردن راه در ماز و نقشه و دیدن تناسب و اندازه' }
      ]
    },
    {
      key: 'reasoning',
      fa: 'تفکر و استدلال',
      icon: 'sparkles',
      skills: [
        { key: 'reason_verbal', fa: 'استدلال کلامی', hint: 'فهمیدن رابطهٔ معناها — شباهت‌ها، مفهوم‌ها و قاعدهٔ پشت حرف‌ها' },
        { key: 'reason_nonverbal', fa: 'استدلال غیرکلامی', hint: 'با شکل‌ها فکر کردن — ادامه دادن الگو و پیداکردن قسمت گم‌شده' },
        { key: 'reason_problem', fa: 'حل مسئله', hint: 'شکستن مسئله به قسمت‌های کوچک، راه گذاشتن و عوض‌کردن راه اگر نشد' }
      ]
    },
    {
      key: 'pass',
      fa: 'پردازش ترتیبی و هم‌زمان',
      icon: 'timeline',
      skills: [
        { key: 'proc_successive', fa: 'کار ترتیبی', hint: 'دنبال‌کردن چیزهای پشت‌سرهم به همان ترتیب — صدا به صدا، گام به گام' },
        { key: 'proc_simultaneous', fa: 'کار هم‌زمان', hint: 'کنارهم‌گذاشتن قطعه‌ها برای دیدن یک کل — مثل دیدن شکل از چند تکه' }
      ]
    },
    {
      key: 'fluency',
      fa: 'سرعت و روانی',
      icon: 'trendingUp',
      skills: [
        { key: 'speed_processing', fa: 'سرعت پردازش', hint: 'گرفتن تصمیم‌های ساده، سریع و بدون گیر' },
        { key: 'fluency_auto', fa: 'روان شدن', hint: 'خواندن و نوشتن و حساب بدون فکر زیاد — وقتی خودکار شد، ذهن برای فهمیدن آزاد می‌شود' }
      ]
    }
  ]
};

// ─── ستون ۲: مدیریت خود — «مهار کردن، مرتب کردن، برنامه‌ریزی و رساندن کار به آخر» ───
export const PILLAR_EXEC: FocusPillar = {
  key: 'exec',
  fa: 'مدیریت خود',
  icon: 'board',
  domains: [
    {
      key: 'control',
      fa: 'مهار و خودتنظیمی',
      icon: 'shield',
      skills: [
        { key: 'ef_inhibition', fa: 'مهار تکانه', hint: 'یک لحظه فکر کردن قبل از عمل — رعایت «الان نه» و «اول گوش کن»' },
        { key: 'ef_emotion', fa: 'تنظیم هیجان', hint: 'تحمل شنیدن «نه» و شکست‌خوردن و بلد بودن آرام شدن' }
      ]
    },
    {
      key: 'organization',
      fa: 'سازماندهی',
      icon: 'archive',
      skills: [
        { key: 'ef_org_materials', fa: 'مرتب‌کردن وسایل و تکلیف', hint: 'مرتب نگه‌داشتن کیف، میز و برگه‌ها و رساندن تکلیف به مقصد' },
        { key: 'ef_org_thoughts', fa: 'مرتب‌کردن فکر و مطلب', hint: 'دسته‌بندی و مرتب‌کردن حرف و نوشته — از خلاصه‌گفتن تا نوشتن با ترتیب' }
      ]
    },
    {
      key: 'planning',
      fa: 'برنامه‌ریزی و زمان',
      icon: 'calendar',
      skills: [
        { key: 'ef_planning', fa: 'برنامه‌ریزی', hint: 'شکستن کار به گام‌های کوچک، پیش‌بینی موانع و چیدن ترتیب' },
        { key: 'ef_time', fa: 'مدیریت زمان', hint: 'فهمیدن زمان — یک کار چقدر طول می‌کشد و کی باید تمام شود' },
        { key: 'ef_initiation', fa: 'آغازگری', hint: 'شروع کردن کار بدون بهانه‌گیری و «بعداً»' }
      ]
    },
    {
      key: 'monitor',
      fa: 'پایش و انعطاف',
      icon: 'clipboard',
      skills: [
        { key: 'ef_monitoring', fa: 'خودپایشی', hint: 'چک کردن کار خودش وسط و آخر کار و دیدن خطا' },
        { key: 'ef_flexibility', fa: 'انعطاف فکری', hint: 'رفتن سراغ راه دیگر وقتی یک راه جواب نداد — تغییر با تغییر قاعده' },
        { key: 'ef_persistence', fa: 'پیگیری تا سرانجام', hint: 'بردن کار تا آخر با وجود مانع و حواس‌پرتی — نه رهاکردن ۸۰ درصدی' }
      ]
    }
  ]
};

// ─── ستون ۳ (نسخهٔ v2): یادگیری مدرسه — کارکردهای درسی که فعالیت‌های بانک مستقیم روی آن‌ها کار می‌کنند ───
// روانی و درک خواندن همان برگ‌های fluency_auto و lang_comprehension ستون ۱ است — دوتایی‌شدن مهارت ممنوع
// (یک خانه برای هر مهارت)؛ نگاشت هدف↔مهارت در library-drafts/README.md.
export const PILLAR_SCHOOL: FocusPillar = {
  key: 'school',
  fa: 'یادگیری مدرسه',
  icon: 'school',
  domains: [
    {
      key: 'reading',
      fa: 'خواندن',
      icon: 'book',
      skills: [
        { key: 'reading_decode', fa: 'واژه‌خوانی دقیق', hint: 'درست خواندن واژه با صدا-حرف، نه حدس از شکل کلی — واژه‌های بی‌قاعده هم بلد باشد' },
        { key: 'reading_multisyllable', fa: 'واژه‌های چندبخشی', hint: 'شکستن واژه‌های بلند به بخش‌ها و خواندن بخش‌به‌بخش سرهم' }
      ]
    },
    {
      key: 'writing',
      fa: 'نوشتن',
      icon: 'edit',
      skills: [
        { key: 'spelling', fa: 'املای واژه', hint: 'نوشتن درست دیکته — رساندن صدای واژه به حرف درست، بدون غلط تکراری' },
        { key: 'written_expr', fa: 'نوشتن جمله و متن', hint: 'رساندن ایده به جمله و بند مرتب — نوشته معنا بدهد و ادامه داشته باشد' },
        { key: 'handwriting_tidy', fa: 'تمیزی و خوانایی خط', hint: 'خط خوانا — اندازه و فاصلهٔ ثابت و روی خط، بدون زود خسته‌شدن دست' }
      ]
    },
    {
      key: 'math',
      fa: 'حساب',
      icon: 'board',
      skills: [
        { key: 'number_sense', fa: 'حس عدد', hint: 'فهمیدن مقدار — مقایسه، ترتیب و خط عددی، بدون شمارش انگشتی' },
        { key: 'calc_facts', fa: 'حقایق پایهٔ حساب', hint: 'جواب حفظی و سریع جمع و تفریق و ضرب‌های ساده' },
        { key: 'word_problems', fa: 'مسئلهٔ کلامی', hint: 'فهمیدن خواستهٔ جملهٔ مسئله و رسیدن به عمل حساب درست' }
      ]
    },
    {
      key: 'study',
      fa: 'مطالعه و امتحان',
      icon: 'clipboard',
      skills: [
        { key: 'study_review', fa: 'مرور و یادآوری', hint: 'مرور فاصله‌دار و خودآزمایی — نه فقط خواندن؛ یادآوری بدون برگه' },
        { key: 'test_taking', fa: 'مدیریت جلسهٔ امتحان', hint: 'خواندن کامل سؤال، چیدن وقت، عبور از سؤال سخت و برگشتن' }
      ]
    }
  ]
};

// ─── ستون ۴ (نسخهٔ v2): انگیزه و تاب‌آوری — همراهِ پنهان یادگیری ───
// بدون باور به خود، آرامش و تحمل، هر تمرینی بعد از چند هفته می‌شکند؛ هدف‌های بی‌انگیزگی،
// اضطراب امتحان و عادت مطالعهٔ کاتالوگ حالا برگ مهارتی دارند که کارت‌ها به آن وصل می‌شوند.
export const PILLAR_HEART: FocusPillar = {
  key: 'heart',
  fa: 'انگیزه و تاب‌آوری',
  icon: 'heart',
  domains: [
    {
      key: 'motivation',
      fa: 'انگیزه و باور به خود',
      icon: 'sparkles',
      skills: [
        { key: 'motivation_learning', fa: 'انگیزهٔ یادگیری', hint: 'خواستن یادگیری — شروع کار درسی با میل و دیدن موفقیت‌های کوچک' },
        { key: 'academic_selfesteem', fa: 'خودپندارهٔ تحصیلی', hint: 'باور «من می‌توانم یاد بگیرم» — دیدن خودش با توانایی‌ها، نه فقط اشتباه‌ها' },
        { key: 'effort_belief', fa: 'باور به تلاش', hint: 'فهمیدن اینکه بهتر شدن با تمرین می‌آید — دیدن رشد خودش با نمونه‌های تاریخ‌دار' }
      ]
    },
    {
      key: 'calm',
      fa: 'آرامش',
      icon: 'shield',
      skills: [
        { key: 'test_calm', fa: 'آرام‌شدن در امتحان', hint: 'حفظ آرامش سر امتحان — قفل نشدن و یاد آمدن بلدها' },
        { key: 'math_calm', fa: 'آرام‌شدن سر حساب', hint: 'نترسیدن و قفل نشدن جلوی حساب — شروع با ملموس و قدم‌به‌قدم' }
      ]
    },
    {
      key: 'coping',
      fa: 'تحمل و همراهی',
      icon: 'heart',
      skills: [
        { key: 'frustration_tolerance', fa: 'تحمل ناکامی در یادگیری', hint: 'ادامه دادن کار بعد از اشتباه — «بلد نیستم» پایان کار نیست' },
        { key: 'help_seeking', fa: 'درخواست کمک درست‌وقت', hint: 'پرسیدن و کمک گرفتن به‌موقع — به‌جای انکار و قایم‌کردن' }
      ]
    }
  ]
};

// ─── ستون ۳ منو («اختلال‌ها»): برچسب‌های dynamic دیتابیس داخل خانواده‌های بالینی ثابت ───
// برچسب اختلال دادهٔ آزاد کاربر است (سقف محتوایی ندارد)؛ خانواده‌ها چارچوب بالینی ثابت‌اند که
// هر برچسب را با قاعدهٔ تطبیق متنی به یکی از خانواده‌ها می‌برند — برچسب ناشناخته به «سایر» می‌رود.
export interface DisorderFamily {
  key: string;
  fa: string;
  icon: string; // نام آیکون در ui.js PATHS
  hint: string; // راهنمای بالینی کوتاه — tooltip ردیف خانواده
  match: RegExp[]; // قاعدهٔ تطبیق نام برچسب → خانواده (اولین تطبیق برنده است)
}

export const DISORDER_FAMILY_OTHER_KEY = 'fam_other';

export const DISORDER_FAMILIES: DisorderFamily[] = [
  {
    key: 'fam_learning',
    fa: 'ناتوانی‌های یادگیری',
    icon: 'book',
    hint: 'نارساخوانی، نارسانویسی، نارساریاضی و دیرآموز — اختلال‌های مشخص یادگیری تحصیلی',
    match: [/یادگیری/, /دیرآموز/, /نارساخوان/, /نارسانویس/, /نارساریاض/, /دیسلکسی|دیس‌لکسی/, /دیسگرافی|دیس‌گرافی/, /دیسکالکولی|دیس‌کالکولی/, /خوانی/, /نویسی/, /ریاض/, /حساب/]
  },
  {
    key: 'fam_attention',
    fa: 'توجه و فزون‌کنشی',
    icon: 'zap',
    hint: 'بیش‌فعالی/کم‌توجهی و اختلال‌های توجه — هم‌راستا با ستون کارکردهای اجرایی',
    match: [/توجه/, /فعالی/, /ADHD/i]
  },
  {
    key: 'fam_behavior',
    fa: 'رفتار و هیجان',
    icon: 'shield',
    hint: 'نافرمانی، رفتار چالشی و اختلال‌های هیجانی-اضطرابی',
    match: [/نافرمانی/, /رفتار/, /ODD/i, /اضطراب/, /خلق/, /ترس/]
  },
  {
    key: 'fam_language',
    fa: 'گفتار و زبان',
    icon: 'speech',
    hint: 'اختلال زبان، بیان و کلام — پیش‌نیاز پردازش کلامی',
    match: [/گفتار/, /زبانی/, /بیان/, /کلام/, /تلفظ/, /لالی/]
  },
  {
    key: 'fam_development',
    fa: 'رشد و حرکت',
    icon: 'activity',
    hint: 'طیف اتیسم، هماهنگی حرکتی و اختلال‌های دورهٔ رشد',
    match: [/اتیسم/, /طیف/, /هماهنگی/, /حرکت/, /موتور/, /رشد/]
  }
];

/** کلید خانوادهٔ هر برچسب اختلال — اولین تطبیق برنده است؛ ناشناخته → «سایر» */
export function disorderFamilyOf(name: string): string {
  const n = String(name ?? '');
  for (const fam of DISORDER_FAMILIES) {
    if (fam.match.some((re) => re.test(n))) return fam.key;
  }
  return DISORDER_FAMILY_OTHER_KEY;
}

export function isDisorderFamilyKey(key: string): boolean {
  return key === DISORDER_FAMILY_OTHER_KEY || DISORDER_FAMILIES.some((f) => f.key === key);
}

export interface DisorderTreeTag {
  id: string;
  name: string;
}
export interface DisorderTreeFamily {
  key: string;
  fa: string;
  icon: string;
  hint: string;
  tags: DisorderTreeTag[];
}

/**
 * درخت ستون اختلال‌ها برای meta: خانواده‌های ثابت به ترتیب بالینی + «سایر» فقط اگر عضو دارد.
 * خانوادهٔ خالی نمایش داده نمی‌شود تا درخت همیشه پرمحتوا بماند.
 */
export function buildDisorderTree(disorderTags: DisorderTreeTag[]): DisorderTreeFamily[] {
  const list = Array.isArray(disorderTags) ? disorderTags : [];
  const tree: DisorderTreeFamily[] = [];
  for (const fam of DISORDER_FAMILIES) {
    const members = list.filter((t) => disorderFamilyOf(t.name) === fam.key);
    if (members.length > 0) tree.push({ key: fam.key, fa: fam.fa, icon: fam.icon, hint: fam.hint, tags: members });
  }
  const others = list.filter((t) => disorderFamilyOf(t.name) === DISORDER_FAMILY_OTHER_KEY);
  if (others.length > 0) {
    tree.push({ key: DISORDER_FAMILY_OTHER_KEY, fa: 'سایر اختلال‌ها', icon: 'puzzle', hint: 'برچسب‌های اختلالی خارج از خانواده‌های بالا', tags: others });
  }
  return tree;
}

/**
 * گسترش انتخاب ستون اختلال‌ها به شناسهٔ برچسب — آینهٔ expandFocusKeys:
 * کلید خانواده → همهٔ برچسب‌های عضو؛ شناسهٔ برچسب → خودش (فقط شناسه‌های شناخته‌شده)؛ بدون تکرار.
 * خروجی به ترتیب ورودی برچسب‌ها پایدار است؛ خروجی خالی یعنی هیچ شرطی به فیلتر اضافه نشود.
 */
export function expandDisorderSelection(keys: string[], disorderTags: DisorderTreeTag[]): string[] {
  const byId = new Map((Array.isArray(disorderTags) ? disorderTags : []).map((t) => [t.id, t]));
  const out = new Set<string>();
  for (const k of Array.isArray(keys) ? keys : []) {
    if (!k) continue;
    if (isDisorderFamilyKey(k)) {
      for (const t of byId.values()) {
        if (disorderFamilyOf(t.name) === k) out.add(t.id);
      }
    } else if (byId.has(k)) {
      out.add(k);
    }
  }
  return [...byId.keys()].filter((id) => out.has(id));
}

// ─── ستون ۴ درخت واحد: «پایه تحصیلی» — همان الگوی اختلال‌ها ───
// حوزه‌های تحصیلی «در کد» نسخه‌پذیرند؛ اعضا برچسب‌های dynamic با category=grade هستند.
// قاعدهٔ تطبیق متنی (اولین تطبیق برنده)؛ برچسب ناشناخته به «سایر پایه‌ها»ی پویا می‌رود.
// به تصمیم کاربر، کلینیک فقط پیش‌دبستانی تا ششم دبستان را پوشش می‌دهد؛
// دوره‌های متوسطهٔ اول/دوم حذف شدند و برچسب‌های seed آن‌ها با مهاجرت 0084 از DB پاک شد.
// برچسب پایهٔ خارج از این دامنه (اگر روزی ساخته شود) خودکار زیر «سایر پایه‌ها» می‌رود.
export interface GradeBand {
  key: string;
  fa: string;
  icon: string; // نام آیکون در ui.js PATHS
  hint: string; // راهنمای کوتاه — tooltip ردیف حوزه
  match: RegExp[]; // قاعدهٔ تطبیق نام برچسب پایه → حوزه (اولین تطبیق برنده است)
}

export const GRADE_BAND_OTHER_KEY = 'band_other';

export const GRADE_BANDS: GradeBand[] = [
  {
    key: 'band_preschool',
    fa: 'پیش‌دبستانی',
    icon: 'heart',
    hint: 'آماده‌سازی پیش از دبستان — پیش‌نیازهای آوایی، دیداری-حرکتی و مفاهیم پایه',
    match: [/پیش.?دبستانی/, /مهدکودک/]
  },
  {
    key: 'band_primary',
    fa: 'دبستان — اول تا ششم',
    icon: 'book',
    hint: 'دورهٔ ابتدایی — جای اصلی مداخله‌های خواندن، نوشتن و حساب',
    // قاعدهٔ تطبیق = زیررشتهٔ ساده (سبک \b با خط فارسی کار نمی‌کند)؛ اولین تطبیق برنده است
    match: [/اول/, /دوم/, /سوم/, /چهارم/, /پنجم/, /ششم/, /ابتدایی/]
  }
];

/** حوزهٔ هر برچسب پایه — اولین تطبیق برنده است؛ ناشناخته → «سایر پایه‌ها» */
export function gradeBandOf(name: string): string {
  const n = String(name ?? '');
  for (const band of GRADE_BANDS) {
    if (band.match.some((re) => re.test(n))) return band.key;
  }
  return GRADE_BAND_OTHER_KEY;
}

export function isGradeBandKey(key: string): boolean {
  return key === GRADE_BAND_OTHER_KEY || GRADE_BANDS.some((b) => b.key === key);
}

export interface GradeTreeTag {
  id: string;
  name: string;
}
export interface GradeTreeBand {
  key: string;
  fa: string;
  icon: string;
  hint: string;
  tags: GradeTreeTag[];
}

/**
 * درخت ستون پایه تحصیلی برای درخت واحد: حوزه‌های ثابت به ترتیب دوره + «سایر پایه‌ها» فقط اگر عضو دارد.
 * حوزهٔ خالی نمایش داده نمی‌شود تا درخت همیشه پرمحتوا بماند (آینهٔ buildDisorderTree).
 */
export function buildGradeTree(gradeTags: GradeTreeTag[]): GradeTreeBand[] {
  const list = Array.isArray(gradeTags) ? gradeTags : [];
  const tree: GradeTreeBand[] = [];
  for (const band of GRADE_BANDS) {
    const members = list.filter((t) => gradeBandOf(t.name) === band.key);
    if (members.length > 0) tree.push({ key: band.key, fa: band.fa, icon: band.icon, hint: band.hint, tags: members });
  }
  const others = list.filter((t) => gradeBandOf(t.name) === GRADE_BAND_OTHER_KEY);
  if (others.length > 0) {
    tree.push({ key: GRADE_BAND_OTHER_KEY, fa: 'سایر پایه‌ها', icon: 'puzzle', hint: 'برچسب‌های پایه خارج از دوره‌های بالا', tags: others });
  }
  return tree;
}

// ─── گسترش انتخاب ستون پایه تحصیلی به شناسهٔ برچسب (فیلتر GET /api/exercises?grade=) ───
// آینهٔ expandDisorderSelection: کلید دوره → همهٔ برچسب‌های عضو؛ شناسهٔ برچسب → خودش
// (فقط شناسه‌های شناخته‌شده)؛ بدون تکرار و پایدار به ترتیب ورودی برچسب‌ها.
export function expandGradeSelection(keys: string[], gradeTags: GradeTreeTag[]): string[] {
  const byId = new Map((Array.isArray(gradeTags) ? gradeTags : []).map((t) => [t.id, t]));
  const out = new Set<string>();
  for (const k of Array.isArray(keys) ? keys : []) {
    if (!k) continue;
    if (isGradeBandKey(k)) {
      for (const t of byId.values()) {
        if (gradeBandOf(t.name) === k) out.add(t.id);
      }
    } else if (byId.has(k)) {
      out.add(k);
    }
  }
  return [...byId.keys()].filter((id) => out.has(id));
}

// ─── درخت واحد طبقه‌بندی کارت: ستون‌های علمی + ستون‌های برچسبی، یک شکل ───
// «برچسب‌ها» و «درخت هدف» دو منبعِ یک درخت واحدند (تصمیم):
// ستون‌های علمی (info/exec/school/heart) برگ‌شان کلید هدف است؛ ستون‌های dynamic (disorder/grade) برگ‌شان شناسهٔ برچسب.
// ذخیره‌سازی تفکیک‌شده می‌ماند: کلید علمی → exercise_focus_links · شناسهٔ برچسب → exercise_tags.
export interface TaxonomyLeaf {
  key: string; // کلید مهارت هدف یا شناسهٔ برچسب — یکتا در کل درخت
  fa: string;
  hint?: string;
  tagId?: string; // ستون‌های dynamic — برگ = برچسب واقعی DB
}
export interface TaxonomyDomain {
  key: string; // کلید حوزه/خانواده — برای ستون dynamic انتخاب خانواده یعنی همهٔ برگ‌ها
  fa: string;
  icon: string;
  hint?: string;
  leaves: TaxonomyLeaf[];
}
export interface TaxonomyPillar {
  key: string;
  fa: string;
  icon: string;
  source: 'focus' | 'tag'; // مقصد ذخیره: کلید هدف (focus) یا شناسهٔ برچسب (tagIds)
  domains: TaxonomyDomain[];
}

export interface TaxonomySources {
  disorderTags: DisorderTreeTag[];
  gradeTags: GradeTreeTag[];
}

/** درخت واحد برای meta — ترتیب: مغز و پردازش، مدیریت خود، یادگیری مدرسه، انگیزه و تاب‌آوری، اختلال‌ها، پایه تحصیلی */
export function buildTaxonomyTree(sources: TaxonomySources): TaxonomyPillar[] {
  const disorder = buildDisorderTree(sources.disorderTags ?? []);
  const grade = buildGradeTree(sources.gradeTags ?? []);
  const focusPillars: TaxonomyPillar[] = FOCUS_TREE.map((p) => ({
    key: p.key,
    fa: p.fa,
    icon: p.icon,
    source: 'focus' as const,
    domains: p.domains.map((d) => ({
      key: d.key,
      fa: d.fa,
      icon: d.icon,
      leaves: d.skills.map((s) => ({ key: s.key, fa: s.fa, hint: s.hint }))
    }))
  }));
  const tagPillar = (key: string, fa: string, icon: string, families: { key: string; fa: string; icon: string; hint: string; tags: { id: string; name: string }[] }[]): TaxonomyPillar => ({
    key,
    fa,
    icon,
    source: 'tag' as const,
    domains: families.map((f) => ({
      key: f.key,
      fa: f.fa,
      icon: f.icon,
      hint: f.hint,
      leaves: f.tags.map((t) => ({ key: t.id, fa: t.name, tagId: t.id }))
    }))
  });
  return [
    ...focusPillars,
    tagPillar('disorder', 'اختلال‌ها', 'puzzle', disorder),
    tagPillar('grade', 'پایه تحصیلی', 'school', grade)
  ];
}

// نسخهٔ v2 (تصمیم ثبت‌شدهٔ بیس اسکیل): ۴ ستون علمی — دو ستون قدیمی با کلید ثابت + دو ستون تازهٔ v2 (یادگیری مدرسه، انگیزه و تاب‌آوری).
// ستون‌های اختلال‌ها و پایه تحصیلی (برچسبی) در buildTaxonomyTree به این چهار ستون اضافه می‌شوند.
export const FOCUS_TREE: FocusPillar[] = [PILLAR_INFO, PILLAR_EXEC, PILLAR_SCHOOL, PILLAR_HEART];

type KeyEntry =
  | { kind: 'pillar'; pillar: FocusPillar }
  | { kind: 'domain'; pillar: FocusPillar; domain: FocusDomain }
  | { kind: 'skill'; pillar: FocusPillar; domain: FocusDomain; skill: FocusSkill };

const KEY_INDEX: Map<string, KeyEntry> = (() => {
  const map = new Map<string, KeyEntry>();
  for (const p of FOCUS_TREE) {
    map.set(p.key, { kind: 'pillar', pillar: p });
    for (const d of p.domains) {
      map.set(d.key, { kind: 'domain', pillar: p, domain: d });
      for (const s of d.skills) map.set(s.key, { kind: 'skill', pillar: p, domain: d, skill: s });
    }
  }
  return map;
})();

/** همهٔ کلیدهای مجاز — ستون‌ها، حوزه‌ها و مهارت‌های برگ */
export function allFocusKeys(): string[] {
  return [...KEY_INDEX.keys()];
}

export function isValidFocusKey(key: string): boolean {
  return KEY_INDEX.has(key);
}

/** برچسب فارسی هر کلید (برای خطاهای اعتبارسنجی و بج‌ها) */
export function focusLabel(key: string): string | undefined {
  const e = KEY_INDEX.get(key);
  if (!e) return undefined;
  if (e.kind === 'skill') return e.skill.fa;
  if (e.kind === 'domain') return e.domain.fa;
  return e.pillar.fa;
}

/**
 * گسترش هر کلید به «خودش + همهٔ مهارت‌های برگ زیرمجموعه‌اش»:
 * انتخاب ستون = خود ستون و همهٔ مهارت‌ها؛ انتخاب حوزه = خودش و مهارت‌هایش؛ انتخاب مهارت = خودش.
 * کارت می‌تواند در هر سطحی (ستون/حوزه/مهارت) متصل شده باشد؛ گسترش خودکلید، پوشش آن را تضمین می‌کند.
 * خروجی به ترتیب درخت (برای پرس‌وجوی پایدار) و بدون تکرار.
 */
export function expandFocusKeys(keys: string[]): string[] {
  const out = new Set<string>();
  for (const k of keys) {
    const e = KEY_INDEX.get(k);
    if (!e) continue;
    out.add(k);
    if (e.kind === 'domain') {
      for (const s of e.domain.skills) out.add(s.key);
    } else if (e.kind === 'pillar') {
      for (const d of e.pillar.domains) {
        out.add(d.key);
        for (const s of d.skills) out.add(s.key);
      }
    }
  }
  // ترتیب درختی پایدار — کلیدهای ذخیره‌شده می‌توانند ستون/حوزه/مهارت باشند (خودکلید حفظ می‌شود)
  return allFocusKeys().filter((k) => out.has(k));
}

export function allSkillKeys(): string[] {
  return FOCUS_TREE.flatMap((p) => p.domains.flatMap((d) => d.skills.map((s) => s.key)));
}

/** مرتب‌سازی کلیدهای ذخیره‌شدهٔ یک کارت به ترتیب درخت (بدون افزودن یا حذف عضو) */
export function sortFocusKeys(keys: string[]): string[] {
  const set = new Set(keys);
  return allFocusKeys().filter((k) => set.has(k));
}

// نگاشت backfill برچسب‌های موجود → مهارت هدف (در مهاجرت 0083 به‌کار رفته؛ این ثابت برای گاه‌شمار و تست هم‌خوانی است)
export const FOCUS_BACKFILL_BY_TAG_NAME: Record<string, string> = {
  'حافظهٔ فعال': 'memory_working',
  'حافظهٔ کاری': 'memory_working',
  'دقت و تمرکز': 'attention_sustained',
  'هماهنگی حرکتی': 'perception_visomotor',
  'تنظیم رفتار': 'ef_inhibition',
  'روخوانی': 'fluency_auto',
  'درک مطلب': 'lang_comprehension',
  'توجه': 'attention_sustained'
};
