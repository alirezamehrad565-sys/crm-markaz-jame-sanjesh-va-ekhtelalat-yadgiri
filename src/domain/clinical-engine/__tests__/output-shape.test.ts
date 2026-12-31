import { describe, it, expect } from 'vitest';
import { ACTION_PRIORITY_PATTERNS, MISSING_DATA_PATTERNS, prioritizeFa } from '../output-shape';

const RED_LINE = 'خط قرمز — مسیر ناتوانی هوشی: هوش‌بهر کل ۷۰ یا کمتر همراه انطباق روزمره «پایین» است؛ پرونده برای ارجاع تخصصی علامت خورد — پلن چک‌لیست رفتاری پیشنهاد نمی‌شود.';
const ID_NEXT = 'مسیر ناتوانی هوشی (ID) فعال شده است — «ارجاع» به متخصص تخصصی پیش از هر پلن آموزشی؛ فرضیه دیرآموزی تقویت نمی‌شود.';
const SEM_NOTE = 'هوش‌بهر کل ۷۱–۷۵ همراه انطباق روزمره «پایین» است — با احتساب خطای استاندارد اندازه‌گیری وکسلر (SEM حدود ۳ نمره)، ناتوانی هوشی رد نمی‌شود؛ ارزیابی تخصصی انطباق و مشورت ارجاع لازم است.';
const HEARING = 'ارجاع برای ارزیابی شنوایی';
const RULING = 'پیش از جمع‌بندی «نارساخوانی»: مالک استثنایی (نقص حسی) را رد یا تأیید کنید.';
const MONITOR = 'نیم‌رخ هوشی در «مرز پایین» با شاخص‌های یکنواخت است — بدون برچسب تشخیصی، پایش دوره‌ای (شش‌ماهه) پیشنهاد می‌شود.';
const SCHOOL = 'اجتناب از مدرسه در SCARED گزارش شده — با معلم و خانواده درباره موقعیت مدرسه صحبت کنید.';
const MISSING_PROBE = 'پروب روانی‌خواندن هنوز گرفته نشده است.';
const MISSING_TOOL = 'چک‌لیست دشواری خواندن — فرم خانواده و معلم (ملاک‌های DSM) هنوز ارسال/ثبت نشده است.';
const MISSING_BIRTHDATE = 'تاریخ تولد دانش‌آموز ثبت نشده است — ملاک A هماهنگی حرکتی (DCDQ) با مرزِ گروه سنی مقایسه نشد؛ تاریخ تولد را در پرونده ثبت کنید.';
const NO_DATA = 'هنوز داده کافی برای فرضیه نیست — SDQ (والد/معلم) و شرح حال ساخت‌یافته را کامل کنید.';

describe('output-shape — الگوهای اولویت', () => {
  it('الگوها به ترتیب خط قرمز، ارجاع، مالک استثنایی/رد یا تأیید و اعلان‌های دادهٔ ناقص در انتها', () => {
    expect(ACTION_PRIORITY_PATTERNS).toEqual(['خط قرمز', 'ارجاع', 'مالک استثنایی', 'رد یا تأیید']);
    expect(MISSING_DATA_PATTERNS).toEqual(['هنوز', 'ثبت نشده']);
    const all = [NO_DATA, MISSING_BIRTHDATE, SCHOOL, RULING, SEM_NOTE, HEARING, ID_NEXT, RED_LINE, MONITOR, MISSING_TOOL, MISSING_PROBE];
    expect(prioritizeFa(all, all.length)).toEqual([
      RED_LINE,
      SEM_NOTE, HEARING, ID_NEXT,
      RULING,
      SCHOOL, MONITOR,
      NO_DATA, MISSING_BIRTHDATE, MISSING_TOOL, MISSING_PROBE
    ]);
    expect(prioritizeFa(all, all.length)).toHaveLength(all.length);
  });
});

describe('output-shape — prioritizeFa', () => {
  it('خط قرمز حتی اگر آخرین عضو باشد نخست می‌آید', () => {
    const flags = [HEARING, 'چک‌لیست دشواری خواندن: آیتم rA1', 'چک‌لیست دشواری خواندن: آیتم rA2', 'چک‌لیست دشواری خواندن: آیتم rA3', RED_LINE];
    expect(prioritizeFa(flags, flags.length)[0]).toBe(RED_LINE);
    expect(prioritizeFa([NO_DATA, MISSING_TOOL, RED_LINE], 3)).toEqual([RED_LINE, NO_DATA, MISSING_TOOL]);
  });

  it('پرچم خط قرمز با سقف ۱۰ از فهرست بیرون نمی‌افتد', () => {
    const lowValue = Array.from({ length: 10 }, (_, i) => `چک‌لیست دشواری خواندن: آیتم rA${i + 1}`);
    const raw = [...lowValue, RED_LINE];
    expect(raw.slice(0, 10)).not.toContain(RED_LINE);
    const out = prioritizeFa(raw, 10);
    expect(out).toHaveLength(10);
    expect(out[0]).toBe(RED_LINE);
    expect(out.slice(1)).toEqual(lowValue.slice(0, 9));
  });

  it('داخل هر گروه ترتیب درج حفظ می‌شود', () => {
    expect(prioritizeFa([SEM_NOTE, HEARING, ID_NEXT], 3)).toEqual([SEM_NOTE, HEARING, ID_NEXT]);
    expect(prioritizeFa([ID_NEXT, HEARING, SEM_NOTE], 3)).toEqual([ID_NEXT, HEARING, SEM_NOTE]);
    expect(prioritizeFa([SCHOOL, MONITOR, RED_LINE], 3)).toEqual([RED_LINE, SCHOOL, MONITOR]);
    expect(prioritizeFa([MISSING_TOOL, NO_DATA, MISSING_PROBE, HEARING], 4)).toEqual([HEARING, MISSING_TOOL, NO_DATA, MISSING_PROBE]);
  });

  it('اعلان‌های دادهٔ ناقص حتی اگر نخست درج شده باشند آخر می‌مانند', () => {
    expect(prioritizeFa([NO_DATA, MISSING_PROBE, SCHOOL, HEARING], 4)).toEqual([HEARING, SCHOOL, NO_DATA, MISSING_PROBE]);
    expect(prioritizeFa([MISSING_BIRTHDATE, RULING], 2)).toEqual([RULING, MISSING_BIRTHDATE]);
  });

  it('عضو بی‌الگو بین گروه‌های اقدام و دادهٔ ناقص می‌نشیند و ترتیب درج خود را نگه می‌دارد', () => {
    expect(prioritizeFa([SCHOOL, NO_DATA, MONITOR, RULING], 4)).toEqual([RULING, SCHOOL, MONITOR, NO_DATA]);
    expect(prioritizeFa([SCHOOL, MONITOR], 2)).toEqual([SCHOOL, MONITOR]);
  });

  it('عضوی که هم الگوی اقدام و هم الگوی دادهٔ ناقص دارد، الگوی اقدام می‌برد', () => {
    expect(prioritizeFa([RULING, 'ارجاع لازم است — تاریخ تولد ثبت نشده است'], 2)[0]).toBe('ارجاع لازم است — تاریخ تولد ثبت نشده است');
    expect(prioritizeFa([NO_DATA, 'مالک استثنایی هنوز بررسی نشده'], 2)[0]).toBe('مالک استثنایی هنوز بررسی نشده');
  });

  it('سقف رعایت می‌شود؛ سقف صفر یا منفی → []؛ سقف بزرگ‌تر از طول → همه', () => {
    expect(prioritizeFa([NO_DATA, RED_LINE, HEARING], 2)).toEqual([RED_LINE, HEARING]);
    expect(prioritizeFa([NO_DATA, RED_LINE], 0)).toEqual([]);
    expect(prioritizeFa([NO_DATA, RED_LINE], -1)).toEqual([]);
    expect(prioritizeFa([HEARING, RED_LINE], 99)).toEqual([RED_LINE, HEARING]);
  });

  it('ورودی خالی → []؛ ورودی تغییر نمی‌کند؛ تکراری‌ها حذف نمی‌شوند', () => {
    expect(prioritizeFa([], 8)).toEqual([]);
    expect(prioritizeFa([], 0)).toEqual([]);
    const input = [NO_DATA, RED_LINE];
    const out = prioritizeFa(input, 8);
    expect(out).not.toBe(input);
    expect(input).toEqual([NO_DATA, RED_LINE]);
    expect(prioritizeFa([HEARING, HEARING], 8)).toEqual([HEARING, HEARING]);
  });
});
