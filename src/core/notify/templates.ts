import { DEFAULT_CLINIC_NAME, faDigits, jalaliFullLabel } from '@core/shared';
import type { NotificationTemplateId, TemplateVars } from '@core/shared';

const UNKNOWN_TEMPLATE_FALLBACK = 'اطلاع‌رسانی سامانه مرکز';

export interface ScheduleEntry {
  timeLabel: string;
  title: string;
  subtitle?: string;
  cancelled?: boolean;
}

function line(parts: (string | undefined)[], separator = ' '): string {
  return parts.filter((p): p is string => Boolean(p && p.length > 0)).join(separator);
}

function roleHelp(title: string, rows: string[], footer: string[]): string {
  return [title, '', ...rows, '', ...footer].join('\n');
}

function scheduleEntryLines(entries: ScheduleEntry[]): string[] {
  return entries.map((e) => {
    const time = faDigits(e.timeLabel);
    const status = e.cancelled ? ' (لغوشده)' : '';
    const sub = e.subtitle ? ` — ${e.subtitle}` : '';
    return `${time}  ${e.title}${status}${sub}`;
  });
}

const DOC_FAILED_TEXT = 'دریافت فایل ناموفق بود — لطفاً دوباره بفرستید.\n\nاگر چند بار تکرار شد، با دفتر مرکز تماس بگیرید.';

const STATIC_TEMPLATES = {
  bot_help: 'راهنمای بات:\n\nورود: کد ملی ۱۰ رقمی یا شماره همراه ۰۹… را بفرستید\n«نوبت‌های من» — نوبت‌های پیش‌روی شما\n/today — برنامه امروز شما\n/week — برنامه این هفته شما\n«پیگیری‌های من» — پیگیری‌های روی میز شما با دکمه انجام (همکاران)\n«حضور فرزند» — آمار حضور ۳۰ روز اخیر (والدین)\n«آخرین اخبار فرزند» — رویدادهای ۷ روز اخیر (والدین)\n/link CODE — اتصال با کد دریافتی از منشی (روش قبلی)\n/myid — نمایش شناسه این گفتگو (برای ثبت دستی)\n/help — همین راهنما',

  bot_link_invalid: 'کد اتصال معتبر نیست.\n\nکد رو از منشی مرکز دریافت کنید و دوباره تلاش کنید:\n/link CODE',

  bot_link_already: 'ℹ️ این کد قبلاً با همین گفتگو متصل شده است.\n\nهمین حالا منوی پایین چت در دسترس شماست.\nبرای قطع اتصال: دکمه «قطع اتصال» یا دستور /unlink',

  bot_identify_notfound: 'پرونده‌ای با این کد ملی/شماره پیدا نشد.\n\nکد ملی ۱۰ رقمی یا شماره همراه ۰۹… رو بفرستید،\nیا کد اتصال رو از منشی مرکز بگیرید:\n/link CODE',

  bot_identify_invalid: 'قالب شناسه درست نیست.\n\nکد ملی ۱۰ رقمی یا شماره همراه ۰۹… رو بفرستید.\nمثال: ۰۰۱۲۳۴۵۶۷۹ یا ۰۹۱۲۱۲۳۴۵۶۷',

  bot_identify_ambiguous: 'این شناسه بین چند کارمند مشترک است.\n\nلطفاً کد ملی خود را بفرستید.',

  bot_cancel_conflict: 'این نوبت همین الان در پنل تغییر کرده است.\n\n«نوبت‌های من» را دوباره بفرستید و از نو تلاش کنید.',

  bot_cancel_rejected: 'این نوبت به شما تعلق ندارد یا دیگر موجود نیست.\n\n«نوبت‌های من» را بفرستید تا فهرست به‌روز را ببینید.',

  bot_followup_rejected: 'این پیگیری به شما تعلق ندارد یا بسته شده است.\n\n«پیگیری‌های من» را بفرستید تا فهرست به‌روز را ببینید.',

  bot_followups_denied: 'این بخش برای همکاران مرکز است.\n\nاگر همکار مرکز هستید، کد ملی یا شماره خود را بفرستید تا گفتگوی شما متصل شود.',

  bot_vstats_denied: 'آمار آموزش مجازی فقط برای همکاران مرکز است.\n\nاگر همکار مرکز هستید، کد ملی یا شماره خود را بفرستید تا گفتگوی شما متصل شود.',

  bot_attendance_denied: 'این دستور برای والدین است.\n\nکد ملی فرزند یا شماره همراه ثبت‌شده را بفرستید تا گفتگو متصل شود.',

  bot_help_guest: roleHelp(
    'راهنمای بات:',
    [
      '«معرفی مرکز» — مرکز و مدل همکاری سه‌ضلعی',
      '«خدمات مرکز» — چهار خدمت اصلی',
      '«راه‌های ارتباطی» — تلفن دفتر و ساعات پاسخگویی',
      '«فایل‌های آموزشی» — فایل‌های عمومی مرکز',
      '«احراز هویت» — مسیرهای اتصال گفتگو',
      'یا: کد ملی ۱۰ رقمی / شماره همراه ۰۹… را بفرستید',
      '/link CODE — اتصال با کد دریافتی از منشی',
      '«آگاهی‌های اختلالات» — راهنمای اختلال‌ها (دستور /awareness)',
      '/myid — نمایش شناسه این گفتگو',
      '/help — همین راهنما'
    ],
    ['بعد از اتصال، دستورهای نقش شما فعال می‌شه و دکمه «قطع اتصال» هم اضافه می‌شه.']
  ),

  bot_help_office: roleHelp(
    'راهنمای بات — مدیر/منشی:',
    [
      '«نوبت‌های من» — نوبت‌های پیش‌روی شما (/today · /week)',
      '«پیگیری‌های من» — پیگیری‌های روی میز شما + دکمه انجام شد',
      '«کارت‌های آماده» — مرور کارت‌ها و فایل‌ها',
      '«فایل‌های آموزشی» — فایل‌های عمومی مرکز',
      'لغو نوبت خودتان — دکمه لغو زیر هر نوبت آینده',
      '«درباره مرکز» — معرفی مرکز',
      '«قطع اتصال» — خروج از نقش و قطع این گفتگو'
    ],
    [
      'مدیریت مرکز و گزارش‌ها در پنل وب انجام می‌شود؛',
      'این بات برای اطلاع‌رسانی و پیگیری شخصی است.'
    ]
  ),

  bot_help_therapist: roleHelp(
    'راهنمای بات — همکار (متخصص):',
    [
      '«نوبت‌های من» — نوبت‌های پیش‌روی شما (/today · /week)',
      '«پیگیری‌های من» — پیگیری‌های روی میز شما + دکمه انجام شد',
      '«کارت‌های آماده» — مرور کارت‌ها و فایل‌ها',
      '«فایل‌های آموزشی» — فایل‌های عمومی مرکز',
      'لغو نوبت خودتان — دکمه لغو زیر هر نوبت آینده',
      '«درباره مرکز» — معرفی مرکز',
      '«قطع اتصال» — خروج از نقش و قطع این گفتگو'
    ],
    ['پرونده دانش‌آموزان، ثبت گزارش و ارسال تکلیف از پنل وب انجام می‌شود.']
  ),

  bot_help_class: roleHelp(
    'راهنمای بات — معلم مدرسه:',
    [
      '«نوبت‌های کلاس من» — مراجعه‌های دانش‌آموزان کلاس شما (/today · /week)',
      '«فعالیت کلاس» — تکلیف‌های باز و تازه کلاس',
      '«کارت‌های آماده» — مرور کارت‌ها و فایل‌های آموزشی',
      '«آگاهی‌های اختلالات» — راهنمای اختلال‌ها (دستور /awareness)',
      '«درباره مرکز» — معرفی مرکز',
      '«قطع اتصال» — خروج از نقش و قطع این گفتگو'
    ],
    [
      'معرفی متقاضی جدید و مدیریت کلاس از پنل وب انجام می‌شه؛',
      'برای معرفی مورد جدید با دفتر مرکز تماس بگیرید.'
    ]
  ),

  bot_help_parent: roleHelp(
    'راهنمای بات — والدین:',
    [
      '«نوبت‌های دانش‌آموز من» — نوبت‌های پیش‌روی فرزندان (/today · /week)',
      '«تمرین‌های انجام‌نشده» — تکلیف‌های باز فرزندان',
      '«چک‌لیست‌های من» — چک‌لیست‌های منتظر پاسخ شما + نتایج قبلی',
      '«حضور فرزند» — آمار ۳۰ روز اخیر',
      '«آخرین اخبار فرزند» — رویدادهای ۷ روز اخیر هر فرزند',
      '«فایل‌های آموزشی» — فایل‌های عمومی مرکز',
      'ارسال نتیجه تکلیف — عکس یا فایل نتیجه رو همین‌جا بفرستید',
      '«درباره مرکز» — معرفی مرکز',
      '«قطع اتصال» — خروج از نقش و قطع این گفتگو'
    ],
    ['برای تغییر یا لغو نوبت با دفتر مرکز تماس بگیرید.']
  ),

  bot_unlink_confirm: 'قطع اتصال این گفتگو؟\n\nبا قطع اتصال:\n• اعلان‌ها و یادآوری‌ها دیگر به این گفتگو نمیاد\n• دستورهای نقش شما (نوبت‌ها، پیگیری‌ها، چک‌لیست‌ها و…) غیرفعال می‌شه\n\nبرای اتصال دوباره کافی است کد ملی/شماره همراه خود رو بفرستید یا /link CODE بزنید.',

  bot_unlink_done: 'اتصال این گفتگو قطع شد.\n\nاز این به بعد اعلانی دریافت نمی‌کنید.\nبرای شروع دوباره: کد ملی یا شماره همراه ثبت‌شده رو بفرستید، یا کد اتصال از دفتر مرکز بگیرید و /link CODE بزنید.',

  bot_unlink_not_connected: 'ℹ️ این گفتگو از قبل متصل نیست.\n\nبرای اتصال، کد ملی یا شماره همراه خود را بفرستید یا /link CODE بزنید.',

  bot_unlink_cancelled: 'انصراف دادید — اتصال سر جای خودش ماند.',

  bot_class_activity_denied: '«فعالیت کلاس» فقط برای معلمانِ متصل به کلاس فعال است.\n\nاگر معلم هستید، کد اتصال کلاس را از دفتر مرکز بگیرید و /link CODE بفرستید.',

  bot_exercise_denied: '«کارت‌های آماده» فقط برای همکاران مرکز و معلمان متصل است.\n\nهمکاران: کد ملی یا شماره خودتان را بفرستید تا گفتگو متصل شود.\nمعلمان: کد اتصال کلاس را از دفتر مرکز بگیرید و با /link CODE متصل شوید.',

  bot_exercise_disabled: 'کارت‌های آماده موقتاً غیرفعال است.\n\nبرای اطلاعات بیشتر با مدیر مرکز تماس بگیرید.',

  bot_exercise_empty: 'هنوز کارت آماده‌ای ثبت نشده است.\n\nکارت‌ها از پنل مدیریت (کارت‌های آماده) ساخته می‌شوند — فایل پیوست اختیاری است.',

  bot_case_events_disabled: 'سرویس رویدادها و گزارش‌های پرونده موقتاً در دسترس نیست.\n\nاز پنل مدیریت استفاده کنید یا با مدیر مرکز تماس بگیرید.',

  bot_doc_bad_type: 'این نوع فایل مجاز نیست — فقط عکس، PDF، Word، Excel و متن.\n\nلطفاً مدرک رو به‌صورت عکس یا PDF بفرستید.',

  bot_doc_too_large: 'حجم فایل بیش از ۵۱۲ کیلوبایت‌ه.\n\nلطفاً عکس رو با کیفیت کمتر بفرستید یا فقط صفحه‌های اصلی رو عکس بگیرید.',

  bot_doc_failed: DOC_FAILED_TEXT,

  bot_submission_no_pending: 'فعلاً تکلیف بازی برای شما ثبت نشده است.\n\nوقتی همکار مرکز یا معلم، تکلیفی از «بانک تمرین» برای فرزند شما بفرستد،\nمی‌توانید عکس یا فایل نتیجه را همین‌جا بفرستید.',

  bot_submission_unavailable: 'دریافت فایل در بات فعلاً فعال نیست.\n\nلطفاً نتیجه تمرین را در جلسه بعد همراه بیاورید یا با دفتر مرکز هماهنگ کنید.',

  bot_submission_failed: DOC_FAILED_TEXT,

  bot_submission_too_large: 'حجم فایل بیش از ۵۱۲ کیلوبایت است.\n\nلطفاً عکس را با کیفیت کمتر بفرستید یا فقط صفحه پاسخ‌ها را عکس بگیرید.',

  bot_submission_bad_type: 'این نوع فایل مجاز نیست — فقط عکس، PDF، Word، Excel و متن.\n\nلطفاً نتیجه تمرین را به‌صورت عکس یا PDF بفرستید.',

  bot_submission_denied: 'گفتگوی شما به پرونده دانش‌آموزی متصل نیست.\n\nکد اتصال خانواده را از دفتر مرکز بگیرید و همین‌جا بفرستید تا چت شما متصل شود.',

  bot_public_files_stale: 'این فهرست قدیمی شده است.\n\nیک بار دیگر «فایل‌های آموزشی» را بزنید تا فهرست تازه بیاید.',

  bot_file_unavailable: 'این فایل دیگر در دسترس نیست.\n\nممکن است تمرین ویرایش یا حذف شده باشد — با دفتر مرکز هماهنگ کنید.',

  bot_file_failed: 'ارسال فایل ناموفق بود.\n\nلطفاً چند لحظه بعد دوباره تلاش کنید؛ اگر نشد با دفتر مرکز تماس بگیرید.',

  bot_help_supervisor: roleHelp(
    'راهنمای بات — ناظر اداره:',
    [
      '«درباره مرکز» — معرفی مرکز',
      '«قطع اتصال» — خروج از نقش و قطع این گفتگو'
    ],
    ['گزارش‌های تجمیعی و شاخص‌های مرکز در پنل وب دیده می‌شود.']
  ),

  bot_auth_guide: 'احراز هویت و اتصال گفتگو\n\nمسیر ۱ (پیشنهادی): کد ملی ۱۰ رقمی یا شماره همراه ۰۹… رو همین‌جا بفرستید.\n   • والدین: کد ملی فرزند یا شماره ثبت‌شده ولیّ\n   • همکاران مدارس: اگر دانش‌آموزی رو به مرکز ارجاع بدید لینک اتصال برای شما پیامک می‌شه\n\nمسیر ۲: کد اتصال ۶ حرفی از دفتر مرکز بگیرید و بفرستید:\n/link CODE\n\nبعد از اتصال، منوی مخصوص نقش شما نصب می‌شه:\n• خانواده: نوبت‌ها، حضور، تکلیف‌ها\n• معلم مدرسه: برنامه کلاس، بانک تمرین، ثبت متقاضی\n\nهر پرونده خانواده فقط به یک گفتگو متصل می‌شه؛ برای انتقال به شماره جدید با دفتر مرکز تماس بگیرید.'
} satisfies Record<string, string>;

type StaticTemplateId = keyof typeof STATIC_TEMPLATES;

function isStaticTemplateId(id: NotificationTemplateId): id is StaticTemplateId {
  return Object.hasOwn(STATIC_TEMPLATES, id);
}

export function renderTemplate(id: NotificationTemplateId, vars: TemplateVars = {}): string {
  if (isStaticTemplateId(id)) return STATIC_TEMPLATES[id];
  const clinic = vars.clinicName?.trim() || DEFAULT_CLINIC_NAME;

  switch (id) {
    case 'appointment_reminder':
      return [
        'یادآوری نوبت',
        '',
        line([vars.studentName, 'عزیز،']),
        `نوبت شما در ${clinic} برای تاریخ ${vars.dateYmd ?? '—'} ساعت ${vars.timeLabel ?? '—'} ثبت شده است.`,
        vars.staffName ? `متخصص: ${vars.staffName}` : undefined,
        /* طرح C — جلسهٔ مجازی: «حضور در مرکز» معنا ندارد؛ پانوشت اتصال برخط جایگزین می‌شود */
        vars.deliveryMode === 'virtual'
          ? 'این جلسه به‌صورت «مجازی» برگزار می‌شود — لینک اتصال پیش از موعد از همین گفتگو برای شما ارسال می‌شود.'
          : undefined,
        vars.deliveryMode === 'virtual' ? undefined : 'اگر نمی‌توانید در جلسه حاضر شوید، لطفاً از طریق دفتر مرکز خبر بدهید.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'appointment_created':
      return [
        'نوبت جدید ثبت شد',
        '',
        line([vars.studentName, 'عزیز،']),
        `نوبت شما در ${clinic} برای ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')} ثبت شد.`,
        vars.staffName ? `متخصص: ${vars.staffName}` : undefined,
        '',
        'یادآوری نوبت، چند ساعت قبل از موعد برای شما ارسال می‌شه.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'appointment_cancelled':
      return [
        'لغو نوبت',
        '',
        line([vars.studentName, 'عزیز،']),
        `نوبت شما در ${clinic} برای ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')} لغو شد.`,
        '',
        'برای هماهنگی نوبت جدید با دفتر مرکز تماس بگیرید.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'appointment_changed':
      return [
        'تغییر زمان نوبت',
        '',
        line([vars.studentName, 'عزیز،']),
        `نوبت شما در ${clinic} از ${vars.oldDateYmd ? jalaliFullLabel(vars.oldDateYmd) : '—'} ساعت ${faDigits(vars.oldTimeLabel ?? '—')}`,
        `به ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')} تغییر یافت.`,
        vars.staffName ? `متخصص: ${vars.staffName}` : undefined
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'staff_appointment_created':
      return [
        'نوبت جدید برای شما ثبت شد',
        '',
        `زمان: ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')}`,
        vars.studentsLine ? `دانش‌آموزان: ${vars.studentsLine}` : undefined,
        vars.extra ? vars.extra : undefined
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'staff_appointment_changed':
      return [
        'زمان یکی از نوبت‌های شما تغییر کرد',
        '',
        `زمان قبلی: ${vars.oldDateYmd ? jalaliFullLabel(vars.oldDateYmd) : '—'} ساعت ${faDigits(vars.oldTimeLabel ?? '—')}`,
        `زمان جدید: ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')}`,
        vars.studentsLine ? `دانش‌آموزان: ${vars.studentsLine}` : undefined
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'staff_appointment_cancelled':
      return [
        'یکی از نوبت‌های شما لغو شد',
        '',
        `زمان: ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')}`,
        vars.studentsLine ? `دانش‌آموزان: ${vars.studentsLine}` : undefined
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'bot_welcome':
      return [
        `سلام! به سامانه ${clinic} خوش اومدید.`,
        '',
        'برای دیدن نوبت‌ها و دریافت یادآوری، گفتگوی خودتون رو متصل کنید:',
        'اگه والد دانش‌آموز ما یا درمانگر مرکز هستید کد ملی ۱۰ رقمی یا شماره همراه ۰۹… خود رو همین‌جا بفرستید.',
        'اگر همکارِ معلم ما در مدارس هستید لطفاً لینک ورود رو از مرکز بگیرید.',
        '',
        'راهنما: /help'
      ].join('\n');

    case 'bot_link_success':
      return [
        'اتصال با موفقیت انجام شد.',
        '',
        line(['پرونده:', vars.studentName]),
        'از این به بعد یادآوری نوبت‌ها برای این گفتگو ارسال می‌شه.',
        vars.extra ? `\n${vars.extra}` : undefined
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'bot_myid':
      return [
        'شناسه این گفتگو:',
        vars.chatId ?? '—',
        '',
        'این عدد را در صورت نیاز به منشی مرکز اعلام کنید.'
      ].join('\n');

    case 'announcement':
      return [
        `${vars.announcementTitle ?? 'اعلان'}`,
        '',
        vars.extra?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l) => l !== '').join('\n');

    case 'attendance_absent':
      return [
        'اطلاع‌رسانی غیبت',
        '',
        line([vars.studentName, 'در جلسه', vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—', `ساعت ${faDigits(vars.timeLabel ?? '—')}`]),
        `حضور نداشت.`,
        '',
        'اگه خواستید برای هماهنگی جلسه جایگزین با مرکز تماس بگیرید.'
      ].filter((l) => l !== '').join('\n');

    case 'staff_attendance_nudge':
      return [
        'یادآور حضور و غیاب',
        '',
        vars.extra ?? '',
        '',
        'از پنل مدیریت، بخش «حضور و غیاب» تکمیل کنید.'
      ].filter((l) => l !== '').join('\n');

    case 'teacher_appointment_created':
      return [
        'اطلاع‌رسانی مراجعه دانش‌آموز',
        '',
        line([vars.studentName, 'از کلاس', vars.className, 'در تاریخ', vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—', `ساعت ${faDigits(vars.timeLabel ?? '—')}`]),
        line(['به', clinic, 'مراجعه دارد.']),
        vars.staffName ? `متخصص: ${vars.staffName}` : undefined,
        '',
        'برای مشاهده برنامه کامل کلاس خود /today و /week را بفرستید.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'teacher_appointment_changed':
      return [
        'تغییر زمان مراجعه دانش‌آموز',
        '',
        line([vars.studentName, 'از کلاس', vars.className]),
        `زمان قبلی: ${vars.oldDateYmd ? jalaliFullLabel(vars.oldDateYmd) : '—'} ساعت ${faDigits(vars.oldTimeLabel ?? '—')}`,
        `زمان جدید: ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')}`,
        vars.staffName ? `متخصص: ${vars.staffName}` : undefined
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'teacher_appointment_cancelled':
      return [
        'لغو مراجعه دانش‌آموز',
        '',
        line([vars.studentName, 'از کلاس', vars.className, 'در تاریخ', vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—', `ساعت ${faDigits(vars.timeLabel ?? '—')}`]),
        'لغو شد.',
        '',
        'برای هماهنگی جلسه جایگزین با مرکز در تماس باشید.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'teacher_report':
      return [
        'گزارش مرکز',
        '',
        line([vars.studentName ? `درباره ${vars.studentName}` : undefined, vars.className ? `(کلاس ${vars.className})` : undefined]),
        '',
        vars.extra?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l) => l !== '').join('\n');

    case 'family_report':
      return [
        'پیام مرکز',
        '',
        vars.studentName ? `درباره ${vars.studentName}` : undefined,
        '',
        vars.extra?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l) => l !== undefined && l !== '').join('\n');

    case 'bot_identify_staff':
      return [
        'اتصال انجام شد.',
        '',
        line(['همکار مرکز:', vars.name]),
        vars.roleLine,
        '',
        '«نوبت‌های من» را بفرستید تا نوبت‌های پیش‌روی شما را با امکان لغو ببینید.',
        'برنامه کامل: /today و /week'
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'bot_identify_students':
      return [
        'اتصال انجام شد.',
        '',
        vars.extra ?? '',
        '',
        '«نوبت‌های من» را بفرستید تا آخرین زمان نوبت‌های تنظیم‌شده را ببینید.',
        'یادآوری نوبت‌ها هم برای همین گفتگو ارسال می‌شود.',
        'برنامه کامل: /today و /week'
      ].join('\n');

    case 'bot_cancel_ask':
      return [
        'لغو این نوبت؟',
        '',
        line(['زمان:', vars.dateYmd, `ساعت ${faDigits(vars.timeLabel ?? '—')}`]),
        vars.studentNames ? line(['دانش‌آموزان:', vars.studentNames]) : undefined,
        '',
        'با لغو، به خانواده دانش‌آموز به‌صورت خودکار اطلاع داده می‌شود.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'bot_cancel_success':
      return [
        'نوبت لغو شد.',
        '',
        line(['زمان:', vars.dateYmd, `ساعت ${faDigits(vars.timeLabel ?? '—')}`]),
        vars.studentNames ? line(['دانش‌آموزان:', vars.studentNames]) : undefined,
        '',
        'به خانواده اطلاع داده شد.'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'todo_assigned':
      return [
        'کار جدید برای شما',
        '',
        `«${vars.taskTitle ?? '—'}»`,
        vars.extra ? vars.extra : undefined,
        '',
        'مشاهده و تکمیل: پنل مدیریت ← داشبورد ← «کارهای من»'
      ].filter((l): l is string => l !== undefined).join('\n');

    case 'generic':
      return vars.extra?.trim() || UNKNOWN_TEMPLATE_FALLBACK;

    case 'digest_staff':
      return [
        `برنامه امروز شما — ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'}`,
        '',
        vars.extra?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l) => l !== '').join('\n');

    case 'digest_family':
      return [
        `نوبت‌های امروز شما — ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'}`,
        '',
        vars.extra?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l) => l !== '').join('\n');

    case 'digest_class':
      return [
        `مراجعه‌های امروز کلاس شما — ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'}`,
        '',
        vars.extra?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l) => l !== '').join('\n');

    case 'followup_nudge':
      return [
        'یادآور پیگیری',
        '',
        vars.extra?.trim() || '',
        '',
        'مرکز اقدام (پیگیری‌ها) را از پنل مدیریت دنبال کنید یا «پیگیری‌های من» را در همین بات بفرستید.'
      ].filter((l) => l !== '').join('\n');

    case 'reassessment_due':
      return [
        '⏰ یادآور بازسنجی مسیر مداخله',
        '',
        `مسیر فعال پرونده «${vars.studentName ?? '—'}» به پنجره بازسنجی ۴–۶ هفته‌ای رسیده است.`,
        `تاریخ بازسنجی: ${vars.dueYmd ?? '—'}`,
        '',
        'در تب «تفسیر بالینی» پروفایل، وضعیت مسیر را بازنگری کنید: تمدید، تغییر هدف یا بستن مسیر.'
      ].filter((l) => l !== '').join('\n');

    case 'bot_followup_done':
      return [
        'پیگیری انجام شد.',
        '',
        `«${vars.taskTitle ?? '—'}»`
      ].join('\n');

    case 'bot_about': {
      const about = vars.aboutText?.trim();
      if (about) {
        return [`${clinic}`, 'درباره مرکز', '', about].join('\n');
      }
      return [
        `${clinic}`,
        'درباره مرکز',
        '',
        'این مرکز با هدف پایش و پشتیبانی کودکان دبستانی و پیش‌دبستانی چهار خدمت اصلی رو کنار هم ارائه می‌کنه:',
        '• سنجش و غربالگری — ارزیابی‌های رشدی، گفتار، هوش و یادگیری برای شناخت به‌موقع نیاز هر دانش‌آموز.',
        '• توان‌بخشی — جلسات درمانگران (گفتاردرمانی، کاردرمانی، روان‌شناسی و…) بر پایه پرونده الکترونیک و برنامه فردی.',
        '• آموزش — توانمندسازی خانواده، معلمان مدارس و همکاران مرکز با کارگاه‌ها و دفاتر آموزشی.',
        '• مداخله بهنگام رشدی — پیگیری و مداخله زودهنگام، پیش از آنکه مشکل رشد کند.',
        '',
        'آدرس: سروستان، خیابان جمهوری، کوچه ۳.',
        '',
        'نوبت و پیگیری: با دفتر مرکز تماس بگیرید، یا از منوی معرفی دانش‌آموز همین ربات استفاده کنید و درخواست نوبت بدید.',
        '/help — دیدن امکانات این بات بر اساس نقش شما'
      ].join('\n');
    }

    case 'waitlist_slot_freed':
      return [
        'یک نوبت خالی شد:',
        '',
        `${vars.staffName ?? '—'} — ${vars.dateYmd ? jalaliFullLabel(vars.dateYmd) : '—'} ساعت ${faDigits(vars.timeLabel ?? '—')}`,
        vars.extra?.trim() || '',
        '',
        'لیست انتظار را از پنل وب دنبال کنید.'
      ].filter((l) => l !== '').join('\n');

    case 'homework_assigned':
      return [
        `تکلیف جدید — ${vars.studentName ?? 'دانش‌آموز'} عزیز،`,
        '',
        vars.extra?.trim() || '',
        '',
        'بعد از انجام تمرین، نتیجه رو برای دفتر مرکز بفرستید یا در جلسه بعد همراه بیاورید.',
        `${clinic} — پیام خودکار دفتر`
      ].filter((l) => l !== '').join('\n');

    case 'bot_exercise_sent':
      return [
        `تکلیف برای «${vars.studentName ?? 'دانش‌آموز'}» ثبت شد.`,
        '',
        vars.extra?.trim() || ''
      ].filter((l) => l !== '').join('\n');

    case 'bot_checklist_link':
      return [
        'چک‌لیست سنجش',
        '',
        vars.studentName ? `درباره: ${vars.studentName}` : undefined,
        vars.extra?.trim() || undefined,
        '',
        'بعد از ثبت پاسخ، نتیجه به‌طور خودکار برای درمانگر مرکز میاد.'
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'bot_teacher_checklist_link':
      return [
        'فرم مشاهده کلاس — فرم معلم',
        '',
        vars.teacherName ? `${vars.teacherName} سلام ` : 'سلام ',
        vars.studentName ? `درباره دانش‌آموز: ${vars.studentName}` : undefined,
        vars.extra?.trim() || undefined,
        '',
        'پاسخ‌ها با نام شما روی پرونده دانش‌آموز ثبت می‌شه و مستقیم برای درمانگر مرکز میاد.',
        'پیشاپیش از وقتی که می‌گذارید ممنونیم '
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'homework_returned':
      return [
        'نتیجه تکلیف بازگشت',
        '',
        `دانش‌آموز: ${vars.studentName ?? '—'}`,
        `تمرین: ${vars.exerciseTitle ?? '—'}`,
        vars.extra?.trim() || '',
        '',
        'فایل نتیجه توی پرونده دانش‌آموز (تایم‌لاین) ثبت شد.'
      ].filter((l) => l !== '').join('\n');

    case 'doc_request_sent':
      return [
        'درخواست مدارک',
        '',
        vars.studentName ? `${vars.studentName} عزیز، سلام ` : 'سلام ',
        vars.extra?.trim() || '',
        '',
        'کافی است عکس یا فایل رو همین‌جا توی همین گفتگو بفرستید؛',
        `مستقیم به پرونده ${vars.studentName ?? 'دانش‌آموز'} در ${clinic} ضمیمه می‌شود.`
      ].filter((l) => l !== undefined && l !== '').join('\n');

    case 'bot_doc_received':
      return [
        `${vars.title ?? 'فایل'} شما به دستمون رسید و به پرونده ${vars.studentName ?? 'دانش‌آموز'} ضمیمه شد.`,
        '',
        'ممنون از همراهی شما '
      ].join('\n');

    case 'bot_submission_received':
      return [
        `نتیجه تمرین «${vars.exerciseTitle ?? '—'}» دریافت شد.`,
        '',
        'به دفتر مرکز خبر داده شد — ممنون از پیگیری شما '
      ].join('\n');

    case 'bot_contact': {
      const phone = (vars.phone ?? '').trim();
      const head = phone
        ? `شماره تماس ${clinic}:\n${phone}`
        : `شماره تماس ${clinic} هنوز در سامانه ثبت نشده است.`;
      return [
        head,
        '',
        'پاسخگویی: شنبه تا چهارشنبه در ساعات اداری'
      ].join('\n');
    }

    case 'bot_activities': {
      const actLink = (vars.actLink ?? '').trim();
      const refLink = (vars.refLink ?? '').trim();
      const head = `تمرین‌ها و کارت‌های آماده ${clinic}`;
      const lines = [
        head,
        '',
        'مرکز مجموعه‌ای از کاربرگ‌ها، بازی‌ها و راهنماهای تمرینی آماده و بازبینی‌شده دارد؛ این صفحه فهرست عمومی تمرین‌هاست؛ عنوان‌ها، برچسب‌ها و راهنمای استفاده:',
        '',
        actLink,
        '',
        'فایل هر تمرین پس از طرح درمان یا اتصال بات، مستقیم در همین گفت‌وگو برایتان ارسال می‌شود.'
      ];
      if (refLink) lines.push('', 'هنوز معرفی نکرده‌اید؟ فرم کوتاه معرفی:', refLink);
      return lines.join('\n');
    }

    case 'bot_public_files': {
      const list = (vars.list ?? '').trim();
      const mode = vars.mode ?? 'guest';
      const head = `فایل‌های آموزشی ${clinic}`;
      if (mode === 'staff' || mode === 'class') {
        return [head, '', 'برای مرور کارت‌ها، «کارت‌های آماده» رو باز کنید؛', 'با انتخاب هر کارت، همه فایل‌هایش یکجا برایتان فرستاده می‌شه.'].join('\n');
      }
      if (mode === 'guest') {
        return [head, '', 'فایل تکلیف‌ها و تمرین‌ها بعد از ثبت تکلیف، مستقیم توی همین گفتگو برایتان ارسال می‌شه.', '', 'برای اتصال، کد ملی یا شماره خودتون رو بفرستید.'].join('\n');
      }
      if (mode === 'parent_empty') {
        return [head, '', 'فعلاً فایلی برای تمرین‌های باز فرزندتان نداریم.', 'فایل تکلیف‌های بعدی، همراه پیام تکلیف برایتان ارسال می‌شه.'].join('\n');
      }
      return [head, '', 'روی هر تمرین بزنید تا فایلش همین‌جا فرستاده شود:', '', list].filter((l) => l !== '').join('\n');
    }

    case 'bot_file_sent':
      return `فایل «${vars.filename ?? 'تمرین'}» برایتان فرستاده شد.`;

    case 'bot_family_link_denied':
      return [
        'این پرونده از قبل به یک گفتگوی دیگر وصله.',
        '',
        'برای اتصال با شماره جدید، با دفتر مرکز تماس بگیرید؛ همکاران ما بعد از تأیید، کد اتصال تازه برایتان می‌سازند.',
        `(${clinic})`
      ].join('\n');

    case 'bot_services':
      return [
        `خدمات ${clinic}`,
        '',
        '۱) سنجش و غربالگری — ارزیابی‌های رشدی، گفتار، حرکتی و یادگیری برای شناخت به‌موقع نیاز هر دانش‌آموز',
        '۲) آموزش — توانمندسازی خانواده، معلمان مدارس و همکاران با کارگاه‌ها و دفاتر آموزشی',
        '۳) توان‌بخشی — جلسات درمانگران (گفتاردرمانی، کاردرمانی، روان‌شناسی و…) بر پایه پرونده الکترونیک و برنامه فردی',
        '۴) مداخله بهنگام رشدی — پیگیری و مداخله زودهنگام، پیش از آنکه مشکل رشد کند',
        '',
        'ثبت‌نام و نوبت‌دهی: با دفتر مرکز تماس بگیرید (دکمه «راه‌های ارتباطی»).'
      ].join('\n');

    case 'bot_pending_homework':
      return [
        `تکلیف‌های باز شما (${clinic})`,
        '',
        vars.list ?? '—',
        '',
        'بعد از انجام تمرین، عکس یا فایل نتیجه رو همین‌جا بفرستید تا توی پرونده ثبت بشه.'
      ].join('\n');

    case 'bot_class_activity':
      return [
        `فعالیت کلاس — ${vars.className ?? ''} (${clinic})`,
        '',
        vars.list ?? '—',
        '',
        'پس از اتصال، برای خروج از نقش دکمه «قطع اتصال» در پایین گفتگو است.'
      ].join('\n');

    case 'bot_checklist_result':
      return [
        'نتیجه چک‌لیست ثبت شد',
        '',
        `چک‌لیست: ${vars.formTitle ?? '—'}`,
        vars.studentName ? `دانش‌آموز: ${vars.studentName}` : undefined,
        `امتیاز: ${vars.score ?? '—'}${vars.band ? ` — ${vars.band}` : ''}`,
        '',
        'نتیجه تحلیل‌شده در تایم‌لاین پرونده دانش‌آموز نشست.'
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'homework_graded':
      return [
        'تکلیف شما تصحیح شد',
        '',
        vars.exerciseTitle ? `تمرین: ${vars.exerciseTitle}` : undefined,
        '',
        vars.feedback?.trim() || 'بازخورد درمانگر ثبت شد.',
        '',
        'برای تمرین‌های بعدی با همان دقت ادامه دهید.'
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    /* موج D-4 «ارسال بازی به دانش‌آموز» — خط‌های پیام (عنوان بازی‌ها، لینک‌ها، مهلت و یادداشت) از سرویس بازی‌ها در extra می‌آید */
    case 'game_sent':
      return [
        'بازی تمرینی جدید',
        '',
        vars.studentName ? `برای ${vars.studentName}` : undefined,
        '',
        vars.extra?.trim() || '',
        '',
        'لینک‌ها موقت‌اند — همان روز بازشان کنید؛ نتیجه به‌طور خودکار برای درمانگر مرکز میاد.',
        `${clinic} — پیام خودکار دفتر`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'game_result_reported':
      return [
        'نتیجهٔ بازی تمرینی ثبت شد',
        '',
        line([vars.studentName, vars.gameTitle ? `«${vars.gameTitle}»` : undefined]),
        `وضعیت: ${vars.endStateFa ?? '—'}`,
        vars.score ? `امتیاز: ${vars.score}` : undefined,
        '',
        'پیشرفت در پروندهٔ دانش‌آموز ثبت می‌شود؛ درمانگر در جلسهٔ بعد پیگیری می‌کند.',
        `— ${clinic}`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    /* فید خانواده (گام ۲) — خبر فوری صدور گزارش دوره + خلاصهٔ روزانهٔ ۲۰:۰۰ تهران؛
       بدنهٔ خلاصه از renderFamilyDigestBody می‌آید (یک منبع حقیقت با آینهٔ کارمند). */
    case 'report_issued':
      return [
        'گزارش دورهٔ مداخله صادر شد',
        '',
        line([vars.studentName, vars.reportNo ? `شماره گزارش: ${faDigits(vars.reportNo)}` : undefined]),
        '',
        'نسخهٔ قطعی با کد اصالت در جلسهٔ بعد به شما ارائه می‌شود؛ سوال‌تان را با درمانگر در میان بگذارید.',
        `— ${clinic}`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'family_digest':
      return [
        `خلاصهٔ امروز «${vars.studentName || '—'}» — ${vars.dateLabel || ''}`,
        '',
        vars.digestBody?.trim() || '',
        '',
        `— ${clinic}`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    /* روز تعطیلی حضوری (۱.۳۰.۲۳ — طرح C) — خبر تبدیل گروهی روز به مجازی و بازگشت به حضوری؛
       فهرست ادغامی «فرزند — ساعت» در studentNames می‌آید (یک پیام به‌ازای هر گفتگوی خانواده) */
    case 'day_virtual':
      return [
        'جلسات این روز به‌صورت مجازی برگزار می‌شود',
        '',
        vars.studentNames?.trim() || '',
        `تاریخ: ${vars.dateLabel || ''}`,
        '',
        'مرکز در این روز تعطیلی حضوری است و جلسات به‌صورت مجازی برگزار می‌شود؛ درسنامه و تکلیف جلسه از طریق همین ربات برای شما ارسال می‌شود.',
        `— ${clinic}`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    case 'day_virtual_revert':
      return [
        'بازگشت جلسات این روز به حضوری',
        '',
        vars.studentNames?.trim() || '',
        `تاریخ: ${vars.dateLabel || ''}`,
        '',
        'تعطیلی حضوری برداشته شد؛ جلسات این روز طبق برنامهٔ قبلی در مرکز برگزار می‌شود.',
        `— ${clinic}`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    /* طرح C — آمار پایانی آموزش مجازی همکار (فرمان بات «آمار مجازی من») */
    case 'virtual_stats_report':
      return [
        `آمار آموزش مجازی شما — ${vars.rangeLabel ?? '—'}`,
        '',
        `جلسات مجازی: ${vars.sessions ?? '۰'}${vars.students ? ` · دانش‌آموز: ${vars.students}` : ''}${vars.minutes ? ` · مجموع دقیقه: ${vars.minutes}` : ''}`,
        `درسنامه/تکلیف ارسال‌شده با بله: ${vars.homeworkSent ?? '۰'}`,
        '',
        vars.extra?.trim() || '',
        `— ${clinic}`
      ].filter((l): l is string => l !== undefined && l !== '').join('\n');

    default: {
      const never: never = id;
      return String(never);
    }
  }
}

export function renderScheduleMessage(opts: {
  title: string;
  entries: ScheduleEntry[];
  clinicName?: string;
}): string {
  const clinic = opts.clinicName?.trim() || DEFAULT_CLINIC_NAME;
  const head = [opts.title, `(${clinic})`, ''].join(' ');

  if (opts.entries.length === 0) {
    return `${head.trim()}\n\nموردی برای این بازه ثبت نشده است.`;
  }

  return [head.trim(), '', ...scheduleEntryLines(opts.entries)].join('\n');
}

export function renderDigestBody(entries: ScheduleEntry[]): string {
  if (entries.length === 0) return 'موردی برای امروز ثبت نشده است.';
  return scheduleEntryLines(entries).join('\n');
}

export interface FollowupListItem {
  id: string;
  title: string;
  dueLabel: string | null;
}

export interface FollowupListGroups {
  overdue: FollowupListItem[];
  today: FollowupListItem[];
  week: FollowupListItem[];
  future: FollowupListItem[];
  open: FollowupListItem[];
}

export function renderFollowupsMessage(opts: {
  title: string;
  groups: FollowupListGroups;
  clinicName?: string;
}): string {
  const clinic = opts.clinicName?.trim() || DEFAULT_CLINIC_NAME;
  const head = `${opts.title} (${clinic})`;
  const { overdue, today, week, future, open } = opts.groups;
  const total = overdue.length + today.length + week.length + future.length + open.length;

  if (total === 0) {
    return `${head}\n\nپیگیری بازی روی میز شما نیست.`;
  }

  const sections: string[] = [head, ''];
  const emit = (mark: string, label: string, items: FollowupListItem[]): void => {
    if (items.length === 0) return;
    sections.push(`${mark ? mark + ' ' : ''}${label} (${faDigits(String(items.length))}):`);
    for (const it of items) {
      sections.push(`• ${it.title}${it.dueLabel ? ` — مهلت: ${it.dueLabel}` : ''}`);
    }
    sections.push('');
  };

  emit('', 'عقب‌افتاده', overdue);
  emit('', 'امروز', today);
  emit('', 'این هفته', week);
  if (future.length > 0) {
    sections.push(`▫️ ${faDigits(String(future.length))} پیگیری برای بعد از این هفته.`);
    sections.push('');
  }
  emit('', 'بدون مهلت', open);

  if (sections[sections.length - 1] === '') sections.pop();
  return sections.join('\n');
}

export interface AttendanceChildSummary {
  name: string;
  present: number;
  absent: number;
  pending: number;
  cancelled: number;
}

export function renderAttendanceSummary(opts: {
  title: string;
  children: AttendanceChildSummary[];
  clinicName?: string;
}): string {
  const clinic = opts.clinicName?.trim() || DEFAULT_CLINIC_NAME;
  const head = `${opts.title} (${clinic})`;

  if (opts.children.length === 0) {
    return `${head}\n\nپرونده‌ای به این گفتگو متصل نیست.`;
  }

  const lines = opts.children.map((c) => {
    const parts = [`حاضر ${faDigits(String(c.present))}`, `غایب ${faDigits(String(c.absent))}`];
    if (c.pending > 0) parts.push(`بدون ثبت ${faDigits(String(c.pending))}`);
    if (c.cancelled > 0) parts.push(`لغو ${faDigits(String(c.cancelled))}`);
    return `• ${c.name}: ${parts.join(' · ')}`;
  });
  return [head, '', ...lines].join('\n');
}
