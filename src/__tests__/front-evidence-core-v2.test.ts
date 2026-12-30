import { describe, it, expect } from 'vitest';
// @ts-ignore
import { informantBadgeOf, toolSourceBadgeOf } from '../../public/assets/js/case-events.js';
// @ts-ignore
import { CONSTRUCT_LEVELS, constructLevelOf, buildFeedbackSheet } from '../../public/assets/js/feedback-sheet.js';
// @ts-ignore
import { followupOutcomeOf } from '../../public/assets/js/views/student-profile.js';
// @ts-ignore
import { docCaptionOf } from '../../public/assets/js/document-requests.js';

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
