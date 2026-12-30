import { describe, it, expect } from 'vitest';
// @ts-ignore
import { informantBadgeOf, toolSourceBadgeOf } from '../../public/assets/js/case-events.js';
// @ts-ignore
import { CONSTRUCT_LEVELS, constructLevelOf, buildFeedbackSheet } from '../../public/assets/js/feedback-sheet.js';
// @ts-ignore
import { followupOutcomeOf } from '../../public/assets/js/views/student-profile.js';
// @ts-ignore
import { docCaptionOf } from '../../public/assets/js/document-requests.js';
// @ts-ignore
import {
  sensoryModalitiesOf,
  anamnesisSignalRowOf,
  iqScreeningCardModel,
  probeTrendSeriesModel,
  PROBE_LIMITATION_FA,
  PROBE_TREND_EMPTY_FA,
  PROBE_TREND_KEYS
// @ts-ignore
} from '../../public/assets/js/profile/insights-cards.js';

const teacherPayload = (name: string) => ({ teacher_name: { value: name, label: 'نام معلم' } });

describe('برچسب پاسخ‌دهنده از داده واقعی (informantBadgeOf — قرارداد informantRole)', () => {
  it('والد، معلم و متخصص: برچسب نقش؛ نام معلم از فرم کنار برچسب می‌آید', () => {
    expect(informantBadgeOf({ informantRole: 'parent', informantId: 'chat-1' })).toEqual({ tone: 'accent', label: 'پاسخ والد' });
    expect(informantBadgeOf({ informantRole: 'teacher', informantId: 'chat-2', payload: teacherPayload('  خانم  رضایی ') })).toEqual({ tone: 'warning', label: 'پاسخ معلم: خانم رضایی' });
    expect(informantBadgeOf({ informantRole: 'teacher', informantId: 'chat-2' })).toEqual({ tone: 'warning', label: 'پاسخ معلم' });
    expect(informantBadgeOf({ informantRole: 'teacher', payload: { teacher_binding: { name: 'خانم موسوی', teacherId: 't-7' } } })).toEqual({ tone: 'warning', label: 'پاسخ معلم: خانم موسوی' });
    expect(informantBadgeOf({ informantRole: 'clinician', informantId: 'staff-9' })).toEqual({ tone: 'info', label: 'ثبت متخصص' });
  });

  it('نقش null یا ناشناخته: «منبع پاسخ نامشخص» — حتی با نشانه‌های قدیمی حدس زده نمی‌شود', () => {
    const legacyHints = { filledByChatId: 'chat-3', payload: teacherPayload('خانم احمدی') };
    expect(informantBadgeOf({ ...legacyHints, informantRole: null })).toEqual({ tone: 'neutral', label: 'منبع پاسخ نامشخص' });
    expect(informantBadgeOf({ ...legacyHints, informantRole: 'guardian' })).toEqual({ tone: 'neutral', label: 'منبع پاسخ نامشخص' });
    expect(informantBadgeOf({ informantRole: null })).toEqual({ tone: 'neutral', label: 'منبع پاسخ نامشخص' });
  });

  it('نقش غایب (استقرار قدیمی): حدس کهنه فقط با filledByChatId؛ بدون آن برچسبی نیست', () => {
    expect(informantBadgeOf({ filledByChatId: 'chat-4' })).toEqual({ tone: 'accent', label: 'پاسخ خانواده' });
    expect(informantBadgeOf({ filledByChatId: 'chat-4', payload: teacherPayload('آقای کریمی') })).toEqual({ tone: 'accent', label: 'پاسخ معلم: آقای کریمی' });
    expect(informantBadgeOf({ staffId: 'staff-1', payload: teacherPayload('آقای کریمی') })).toBeNull();
    expect(informantBadgeOf({})).toBeNull();
    expect(informantBadgeOf(null)).toBeNull();
  });
});

describe('برچسب مبدأ ابزار (toolSourceBadgeOf)', () => {
  it('متن غایب یا خالی: بدون برچسب — متن ساختگی ساخته نمی‌شود', () => {
    expect(toolSourceBadgeOf(null)).toBeNull();
    expect(toolSourceBadgeOf(undefined)).toBeNull();
    expect(toolSourceBadgeOf('   ')).toBeNull();
  });

  it('بند نخست منبع روی برچسب، متن کامل در راهنمای اشاره‌گر', () => {
    expect(toolSourceBadgeOf('Goodman 1997 — نسخه والد؛ باندهای کل برگه ۴–۱۷')).toEqual({
      label: 'مبدأ ابزار: Goodman 1997',
      title: 'Goodman 1997 — نسخه والد؛ باندهای کل برگه ۴–۱۷'
    });
  });

  it('بند نخست بلند کوتاه می‌شود و متن کامل دست‌نخورده می‌ماند', () => {
    const long = 'CBM خواندن: واژه درست در دقیقه (هنجار پنجاهم صدک) + خطا + کدگشایی واژه بی‌معنی (۲۰ مورد)';
    const badge = toolSourceBadgeOf(long)!;
    expect(badge.label.startsWith('مبدأ ابزار: CBM خواندن: واژه درست در دقیقه')).toBe(true);
    expect(badge.label.endsWith('…')).toBe(true);
    expect(badge.label.length).toBeLessThanOrEqual('مبدأ ابزار: '.length + 48);
    expect(badge.title).toBe(long);
  });

  it('فاصله‌های تکراری یک‌بار می‌شوند', () => {
    expect(toolSourceBadgeOf('  CBM   خواندن:  واژه درست در دقیقه ')).toEqual({ label: 'مبدأ ابزار: CBM خواندن: واژه درست در دقیقه', title: 'CBM خواندن: واژه درست در دقیقه' });
  });
});

describe('کلید سطح سازه هم‌نام با خروجی موتور (constructLevelOf)', () => {
  it('چهار سطح قراردادی موتور، بدون «ی» اضافه', () => {
    expect(Object.keys(CONSTRUCT_LEVELS)).toEqual(['پایین', 'مرزی', 'قابل‌توجه', 'هم‌گرا-بالا']);
    for (const key of Object.keys(CONSTRUCT_LEVELS)) expect(key).not.toContain('هم‌گرای');
  });

  it('«هم‌گرا-بالا»: خطر، پله سوم و جمله والدپسند', () => {
    expect(constructLevelOf('هم‌گرا-بالا')).toEqual({ badge: 'badge--danger', rank: 3, plain: 'به‌روشنی به توجه و کمک بیشتر نیاز دارد' });
    expect(constructLevelOf('پایین')).toEqual({ badge: 'badge--neutral', rank: 0, plain: '' });
    expect(constructLevelOf('مرزی').rank).toBe(1);
    expect(constructLevelOf('قابل‌توجه').rank).toBe(2);
  });

  it('سطح ناشناخته به پایین برمی‌گردد و جمله‌ای نمی‌سازد', () => {
    expect(constructLevelOf('هم‌گرای-بالا')).toEqual(CONSTRUCT_LEVELS['پایین']);
    expect(constructLevelOf(undefined).plain).toBe('');
  });

  it('برگه بازخورد: سطح واقعی موتور جمله ساده می‌گیرد', () => {
    const sheet = buildFeedbackSheet({
      student: { firstName: 'آوا', lastName: 'کریمی' },
      formulation: { constructs: [{ key: 'internalizing', level: 'هم‌گرا-بالا' }, { key: 'attention_exec', level: 'مرزی' }] },
      plan: null,
      todayLabel: '—'
    });
    const texts = sheet.sections.find((s: any) => s.key === 'findings').items.map((i: any) => i.text);
    expect(texts).toContain('گاهی نگرانی یا غمِ بیشتری نسبت به هم‌سن‌هایش نشان می‌دهد. (به‌روشنی به توجه و کمک بیشتر نیاز دارد)');
    expect(texts).toContain('تمرکز و پیگیری کارها برای او سخت‌تر از هم‌سن‌هایش است. (کمی نیاز به توجه دارد)');
  });
});

describe('نتیجه پیگیری در سطر تاریخچه (followupOutcomeOf)', () => {
  it('نتیجه و زمان تکمیل جدا می‌شوند؛ بدون هر دو چیزی نمایش داده نمی‌شود', () => {
    expect(followupOutcomeOf({ kind: 'followup', result: '  با خانواده   هماهنگ شد  ', completedAt: '2026-02-03T10:00:00.000Z' })).toEqual({ result: 'با خانواده هماهنگ شد', completedAt: '2026-02-03T10:00:00.000Z' });
    expect(followupOutcomeOf({ kind: 'followup', result: 'تماس گرفته شد' })).toEqual({ result: 'تماس گرفته شد', completedAt: null });
    expect(followupOutcomeOf({ kind: 'followup', completedAt: '2026-02-03T10:00:00.000Z' })).toEqual({ result: null, completedAt: '2026-02-03T10:00:00.000Z' });
  });

  it('نتیجه خالی یا رویداد غیرپیگیری: هیچ', () => {
    expect(followupOutcomeOf({ kind: 'followup', result: '   ', completedAt: null })).toBeNull();
    expect(followupOutcomeOf({ kind: 'followup' })).toBeNull();
    expect(followupOutcomeOf({ kind: 'appointment', result: 'متن' })).toBeNull();
    expect(followupOutcomeOf(null)).toBeNull();
  });
});

describe('پیام همراه مدرک دریافتی (docCaptionOf)', () => {
  it('متن پیام خانواده بریده می‌شود؛ خالی یعنی هیچ', () => {
    expect(docCaptionOf({ caption: '  چند نمونه املای ماه اخیر  ' })).toBe('چند نمونه املای ماه اخیر');
    expect(docCaptionOf({ caption: '' })).toBeNull();
    expect(docCaptionOf({ caption: '  ' })).toBeNull();
    expect(docCaptionOf({})).toBeNull();
    expect(docCaptionOf(null)).toBeNull();
  });
});

describe('الگوی مجرای چیپ حسی (sensoryModalitiesOf)', () => {
  it('دو مجرا یا بیشتر بالا → چندمجرا + یادآوری بررسی زمینهٔ حسی', () => {
    const payload = {
      sound: { value: 'حساسیت آزارنده', label: 'صدا' },
      light: { value: 'بدون حساسیت', label: 'نور' },
      touch: { value: 'حساسیت جزئی', label: 'لمس' }
    };
    const m = sensoryModalitiesOf(payload);
    expect(m.patternLabel).toBe('الگوی چندمجرا');
    expect(m.elevated).toEqual(['صدا', 'لمس']);
    expect(m.reminder).toBe('بررسی زمینهٔ حسی');
  });

  it('یک مجرای بالا → تک‌مجرا؛ هیچ مجرای بالا → بدون الگو و بدون یادآوری', () => {
    const one = sensoryModalitiesOf({ light: { value: 'حساسیت جزئی', label: 'نور' }, sound: { value: 'بدون حساسیت', label: 'صدا' }, touch: { value: 'بدون حساسیت', label: 'لمس' } });
    expect(one.patternLabel).toBe('الگوی تک‌مجرا');
    expect(one.elevated).toEqual(['نور']);
    expect(one.reminder).toBe('بررسی زمینهٔ حسی');
    const none = sensoryModalitiesOf({ sound: { value: 'بدون حساسیت', label: 'صدا' }, light: { value: 'بدون حساسیت', label: 'نور' }, touch: { value: 'بدون حساسیت', label: 'لمس' } });
    expect(none.patternLabel).toBe('بدون مجرای برجسته');
    expect(none.elevated).toEqual([]);
    expect(none.reminder).toBeNull();
  });

  it('بدون چیپ ثبت‌شده → بدون الگو؛ دادهٔ ناقص هم پاسخ سالم می‌دهد', () => {
    expect(sensoryModalitiesOf({})).toEqual({ elevated: [], patternLabel: null, reminder: null });
    expect(sensoryModalitiesOf(null)).toEqual({ elevated: [], patternLabel: null, reminder: null });
    expect(sensoryModalitiesOf({ sound: { value: 'حساسیت آزارنده', label: 'صدا' } }).patternLabel).toBe('الگوی تک‌مجرا');
  });
});

describe('سطرهای کارت نشانه‌های شرح‌حال (anamnesisSignalRowOf)', () => {
  it('چهار سطح ۰/۰٫۳۳/۰٫۶۷/۱ → سالم/کم/متوسط/زیاد با بج و درصد نوار', () => {
    const mk = (value: number, fa: string) => ({ domain: 'academic', key: 'k', value, source: 'anamnesis', fa });
    expect(anamnesisSignalRowOf(mk(0, 'رویداد بحرانی اخیر: نه'))).toEqual({ head: 'رویداد بحرانی اخیر', fa: 'رویداد بحرانی اخیر: نه', levelLabel: 'سالم', pct: 0, badgeCls: 'badge--success' });
    expect(anamnesisSignalRowOf(mk(0.33, 'نوشتن و املا: کم'))).toMatchObject({ head: 'نوشتن و املا', levelLabel: 'کم', pct: 33, badgeCls: 'badge--neutral' });
    expect(anamnesisSignalRowOf(mk(0.67, 'خواندن: متوسط'))).toMatchObject({ head: 'خواندن', levelLabel: 'متوسط', pct: 67, badgeCls: 'badge--warning' });
    expect(anamnesisSignalRowOf(mk(1, 'ریاضی: زیاد — نگران\u200cکننده'))).toMatchObject({ head: 'ریاضی', levelLabel: 'زیاد', pct: 100, badgeCls: 'badge--error' });
  });

  it('مقادیر میانی قرارداد (۰٫۵ و ۰٫۷۵) در همان سبد سطح می‌نشینند', () => {
    expect(anamnesisSignalRowOf({ value: 0.5, fa: 'نشانه جسمانی صبحگاهی: گاهی' })!.levelLabel).toBe('کم');
    expect(anamnesisSignalRowOf({ value: 0.75, fa: 'رویداد بحرانی اخیر: بله — برای خانواده' })!.levelLabel).toBe('متوسط');
  });

  it('ورودی نامعتبر → هیچ سطری ساخته نمی‌شود', () => {
    expect(anamnesisSignalRowOf(null)).toBeNull();
    expect(anamnesisSignalRowOf({ value: 'x', fa: 'متن' })).toBeNull();
    expect(anamnesisSignalRowOf({ value: 1, fa: 12 })).toBeNull();
    expect(anamnesisSignalRowOf({ value: 1 })).toBeNull();
  });
});

describe('کارت غربالگری هوش (iqScreeningCardModel)', () => {
  it('نمره با گرد شدن فارسی + نتیجه + تناقض به مدل کارت می‌آید', () => {
    const m = iqScreeningCardModel({ score: 104.4, verdictLabel: 'گروه عادی (همسن)', recordedAt: '2026-10-02T06:00:00.000Z', contradictionFa: 'تناقض: …' });
    expect(m).toEqual({ scoreText: '۱۰۴', verdictLabel: 'گروه عادی (همسن)', recordedAt: '2026-10-02T06:00:00.000Z', contradictionFa: 'تناقض: …' });
    expect(iqScreeningCardModel({ score: null, verdictLabel: 'گروه دیرآموز (مرزی)', recordedAt: null, contradictionFa: null })).toMatchObject({ scoreText: null, verdictLabel: 'گروه دیرآموز (مرزی)' });
  });

  it('بدون نمره و بدون نتیجه → کارت پنهان می‌ماند', () => {
    expect(iqScreeningCardModel(null)).toBeNull();
    expect(iqScreeningCardModel({ score: null, verdictLabel: null, recordedAt: null, contradictionFa: null })).toBeNull();
    expect(iqScreeningCardModel(undefined)).toBeNull();
  });
});

describe('مدل نمودار روند پروب (probeTrendSeriesModel)', () => {
  it('دو نقطه معتبر → روند؛ سری v2 سطر تخمین داخلی می‌گیرد', () => {
    const m = probeTrendSeriesModel({
      key: 'ce-probe-read-v2',
      metricLabel: 'واژه درست در دقیقه',
      points: [
        { eventId: 'e1', takenAt: '2026-10-01T08:00:00.000Z', value: 60 },
        { eventId: 'e2', takenAt: '2026-10-05T08:00:00.000Z', value: 75 }
      ]
    });
    expect(m.hasTrend).toBe(true);
    expect(m.title).toBe('واژه درست در دقیقه');
    expect(m.limitation).toBe(PROBE_LIMITATION_FA);
    expect(m.points).toHaveLength(2);
    expect(m.points[0].y).toBe(60);
    expect(m.points[1].x).toMatch(/[۰-۹]/);
  });

  it('یک نقطه یا نقاط بی‌عدد → بدون روند با پیام «دو اجرا»؛ کلید v1 سطر تخمین ندارد', () => {
    const one = probeTrendSeriesModel({ key: 'ce-probe-read-v1', metricLabel: 'واژه درست در دقیقه', points: [{ eventId: 'e1', takenAt: '2026-10-01T08:00:00.000Z', value: 60 }] });
    expect(one.hasTrend).toBe(false);
    expect(one.limitation).toBeNull();
    const broken = probeTrendSeriesModel({ key: 'ce-probe-calc-v2', metricLabel: 'ارقام درست در دو دقیقه', points: [{ eventId: 'e1', takenAt: 'x', value: 'NaN' }, { eventId: 'e2', takenAt: 'y', value: 12 }] });
    expect(broken.hasTrend).toBe(false);
    expect(broken.limitation).toBe(PROBE_LIMITATION_FA);
    expect(broken.points.map((p: { y: number }) => p.y)).toEqual([12]);
    expect(probeTrendSeriesModel(null).hasTrend).toBe(false);
    expect(probeTrendSeriesModel({}).points).toEqual([]);
    expect(PROBE_TREND_EMPTY_FA).toBe('دو اجرا برای روند لازم است');
    expect(PROBE_TREND_KEYS).toContain('ce-probe-read-v1');
    expect(PROBE_TREND_KEYS).toContain('ce-probe-read-v2');
    expect(PROBE_TREND_KEYS).not.toContain('ce-scared-p-v2');
  });
});
