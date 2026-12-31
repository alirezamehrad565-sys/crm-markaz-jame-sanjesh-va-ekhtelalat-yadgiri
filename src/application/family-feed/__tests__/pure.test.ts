import { describe, it, expect } from 'vitest';
import {
  shouldFireFamilyFeed,
  feedDayBounds,
  feedWindowYmds,
  familyDigestDedupKey,
  renderFamilyDigestBody,
  renderFeedArchive,
  sessionFeedLine,
  exerciseSentFeedLine,
  exerciseSubmittedFeedLine,
  gameResultFeedLine,
  reportIssuedFeedLine,
  attendanceFeedLabel,
  gameEndStateFa,
  feedTimeIso
} from '../pure';
import type { FamilyFeedEvent } from '../pure';

/* گام ۲ «فید خانواده» — قرارداد خالص برندهٔ مسابقهٔ A+C؛ همهٔ توابع بدون D1 آزمون می‌شوند */

const ev = (kind: FamilyFeedEvent['kind'], timeIso: string, line: string): FamilyFeedEvent => ({ kind, timeIso, line });

describe('گام ۲ — گارد ساعت ارسال خلاصهٔ روزانه (۲۰:۰۰ تهران)', () => {
  it('قبل از ۲۰:۰۰ تهران نمی‌سوزد', () => {
    expect(shouldFireFamilyFeed(new Date('2026-12-31T15:00:00Z'), null)).toBe(false); /* ۱۸:۳۰ تهران */
  });

  it('بعد از ۲۰:۰۰ تهران و بدون نگه‌دارنده می‌سوزد', () => {
    expect(shouldFireFamilyFeed(new Date('2026-12-31T17:30:00Z'), null)).toBe(true); /* ۲۱:۰۰ تهران */
  });

  it('همان روزِ ارسال‌شده دوباره نمی‌سوزد', () => {
    expect(shouldFireFamilyFeed(new Date('2026-12-31T17:30:00Z'), '2026-12-31')).toBe(false);
  });

  it('روزِ تازهٔ تهران دوباره می‌سوزد (پشتیبانی صبح فردا)', () => {
    expect(shouldFireFamilyFeed(new Date('2026-12-31T17:30:00Z'), '2026-12-30')).toBe(true);
  });
});

describe('گام ۲ — بازهٔ روز تهران و پنجرهٔ آرشیو', () => {
  it('بازهٔ UTC یک روز تهران = ۲۰:۳۰ روز قبل تا ۲۰:۲۹:۵۹.۹۹۹', () => {
    const b = feedDayBounds('2026-12-31');
    expect(b.start).toBe('2026-12-30T20:30:00.000Z');
    expect(b.end).toBe('2026-12-31T20:29:59.999Z');
  });

  it('پنجرهٔ آرشیو ۷ روزه از کهن به تازه', () => {
    const days = feedWindowYmds('2026-12-31');
    expect(days.length).toBe(7);
    expect(days[0]).toBe('2026-12-25');
    expect(days[6]).toBe('2026-12-31');
  });

  it('کلید dedup پایدار: روز، چت و دانش‌آموز', () => {
    expect(familyDigestDedupKey('2026-12-31', '7603', 'st-1')).toBe('ffd:2026-12-31:7603:st-1');
  });
});

describe('گام ۲ — خط‌های رویداد فارسی', () => {
  it('جلسه: حضور/تأخیر/غیبت/بی‌ثبت + حالت مجازی', () => {
    expect(sessionFeedLine({ staffName: 'خانم رحیمی', attendance: 'present', deliveryMode: 'in_person' })).toBe('جلسه با خانم رحیمی — حضور ثبت شد');
    expect(sessionFeedLine({ staffName: 'خانم رحیمی', attendance: 'late', deliveryMode: null })).toBe('جلسه با خانم رحیمی — با تأخیر حاضر شد');
    expect(sessionFeedLine({ staffName: null, attendance: 'absent', deliveryMode: null })).toBe('جلسه — غایب بود');
    expect(sessionFeedLine({ staffName: 'خانم رحیمی', attendance: null, deliveryMode: 'virtual' })).toBe('جلسهٔ مجازی با خانم رحیمی — در انتظار ثبت حضور');
    expect(attendanceFeedLabel('pending')).toBe('در انتظار ثبت حضور');
  });

  it('تمرین: ارسال/تحویل با جای‌گزین عنوان خالی', () => {
    expect(exerciseSentFeedLine('روخوانی کلمات')).toBe('تکلیف «روخوانی کلمات» ارسال شد');
    expect(exerciseSubmittedFeedLine('  ')).toBe('تحویل تکلیف «تمرین» ثبت شد');
  });

  it('بازی: وضعیت پایان + امتیاز فارسی', () => {
    expect(gameEndStateFa('completed')).toBe('کامل شد');
    expect(gameEndStateFa('aborted')).toBe('نیمه‌کاره');
    expect(gameResultFeedLine({ gameTitle: 'شمارش جعبه‌ها', endState: 'completed', score: 12 })).toBe('بازی «شمارش جعبه‌ها» کامل شد — امتیاز ۱۲');
    expect(gameResultFeedLine({ gameTitle: 'شمارش جعبه‌ها', endState: 'partial', score: 0 })).toBe('بازی «شمارش جعبه‌ها» نیمه‌کاره');
  });

  it('گزارش: شماره با ارقام فارسی', () => {
    expect(reportIssuedFeedLine('1405-0047')).toBe('گزارش دورهٔ مداخله صادر شد — شماره ۱۴۰۵-۰۰۴۷');
  });

  it('نرمال‌سازی ساعت ردیف‌های datetime اسکیولایت به ISO', () => {
    expect(feedTimeIso('2026-12-31 20:00:00')).toBe('2026-12-31T20:00:00Z');
    expect(feedTimeIso('2026-12-31T20:00:00Z')).toBe('2026-12-31T20:00:00Z');
    expect(feedTimeIso('2026-12-31T20:00:00')).toBe('2026-12-31T20:00:00Z');
  });
});

describe('گام ۲ — بدنهٔ خلاصه و آرشیو', () => {
  it('روز بی‌رویداد → بدنهٔ تهی (پیام ساخته نمی‌شود)', () => {
    expect(renderFamilyDigestBody([])).toBe('');
  });

  it('گروه‌بندی: جلسه‌ها / تمرین و بازی / گزارش‌ها؛ داخل گروه تازه‌ترین اول', () => {
    const body = renderFamilyDigestBody([
      ev('session', '2026-12-31T08:30:00Z', 'جلسه با خانم رحیمی — حضور ثبت شد'),
      ev('session', '2026-12-31T06:00:00Z', 'جلسهٔ مجازی با خانم رحیمی — حضور ثبت شد'),
      ev('exercise_sent', '2026-12-31T07:00:00Z', 'تکلیف «روخوانی» ارسال شد'),
      ev('game_result', '2026-12-31T09:00:00Z', 'بازی «شمارش جعبه‌ها» کامل شد — امتیاز ۱۲'),
      ev('report_issued', '2026-12-31T10:00:00Z', 'گزارش دورهٔ مداخله صادر شد — شماره ۱۴۰۵-۰۰۴۷')
    ]);
    const lines = body.split('\n');
    expect(lines[0]).toBe('جلسه‌ها:');
    expect(lines[1]).toContain('۱۲:۰۰'); /* 08:30Z = ۱۲:۰۰ تهران — تازه‌ترین جلسه اول */
    expect(lines[2]).toContain('۰۹:۳۰'); /* 06:00Z = ۰۹:۳۰ تهران */
    expect(lines[4]).toBe('تمرین و بازی:');
    expect(lines[5]).toContain('بازی'); /* 12:30Z بازی — بعد از تمرین 10:30Z */
    expect(lines[8]).toBe('گزارش‌ها:');
    expect(body).toContain('• گزارش دورهٔ مداخله صادر شد');
  });

  it('آرشیو ۷ روزه: روز بی‌رویداد حذف، پیام خالی محترمانه', () => {
    const empty = renderFeedArchive({
      studentName: 'آوا',
      days: [{ ymd: '2026-12-31', dateLabel: 'پنجشنبه ۱۰ دی ۱۴۰۵', events: [] }],
      clinicName: 'مرکز آزمون'
    });
    expect(empty).toContain('رویداد تازه‌ای برای «آوا» ثبت نشده است');

    const withDay = renderFeedArchive({
      studentName: 'آوا',
      days: [{ ymd: '2026-12-31', dateLabel: 'پنجشنبه ۱۰ دی ۱۴۰۵', events: [ev('session', '2026-12-31T08:30:00Z', 'جلسه با خانم رحیمی — حضور ثبت شد')] }],
      clinicName: 'مرکز آزمون'
    });
    expect(withDay).toContain('آخرین اخبار «آوا» — ۷ روز اخیر');
    expect(withDay).toContain('پنجشنبه ۱۰ دی ۱۴۰۵ —');
    expect(withDay).toContain('— مرکز آزمون');
  });
});
