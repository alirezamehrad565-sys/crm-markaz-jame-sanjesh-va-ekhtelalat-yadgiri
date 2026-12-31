import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderTemplate } from '@core/notify';
// @ts-ignore — ورودی TS از مسیر مستقیم در vitest بارگذاری می‌شود
import { buildBotKeyboard } from '../application/notify/bot-commands';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

/* v1.30.24 — دو مکملِ موج آموزش مجازیِ v1.30.23 (طرح C):
   ۱) فرمان بات «آمار مجازی من» /vstats برای تحویل آمار پایانی به همکار؛
   ۲) یادآوری نوبت مجازی که دیگر «بیا مرکز» نمی‌گوید (ریسک ۳ طرح C). */

describe('مکمل‌های v1.30.24 روی موج آموزش مجازی — فرمان بات آمار و یادآوری مجازی', () => {
  it('کیبورد همکار دکمهٔ تازهٔ «آمار مجازی من» دارد؛ مهمان و والد دکمه را نمی‌گیرند', () => {
    const staff = buildBotKeyboard({ kind: 'staff', role: 'therapist' }) as string[][];
    const flat = staff.flat();
    expect(flat).toContain('آمار مجازی من');
    expect(staff.some((row) => row.includes('نوبت‌های من'))).toBe(true);
    const guest = buildBotKeyboard(null) as string[][];
    expect(guest.flat()).not.toContain('آمار مجازی من');
    const parent = buildBotKeyboard({ kind: 'student', role: null }) as string[][];
    expect(parent.flat()).not.toContain('آمار مجازی من');
    const manager = buildBotKeyboard({ kind: 'staff', role: 'manager' }) as string[][];
    expect(manager.flat()).toContain('آمار مجازی من');
  });

  it('وب‌هوک — اتحاد BotCommand با virtual_stats، مجموعهٔ برچسب‌ها و مسیر /vstats سیم است', () => {
    const webhook = read('src/core/notify/bale/webhook.ts');
    expect(webhook).toContain("kind: 'virtual_stats'");
    expect(webhook).toContain("const VSTATS_LABELS = new Set(['آمار مجازی من', 'آمار آموزش مجازی', 'آمار مجازی'])");
    expect(webhook).toContain("if (VSTATS_LABELS.has(menuText)) return { kind: 'virtual_stats', chatId: chatIdStr };");
    expect(webhook).toContain("case '/vstats':");
  });

  it('هندلر آمار — resolveOwner staff-فقط، منبع یکتا virtualStats سرویس نوبت‌ها و قالب virtual_stats_report', () => {
    const cmds = read('src/application/notify/bot-commands.ts');
    expect(cmds).toContain('async handleVirtualStatsCommand(chatId: string): Promise<BotReply>');
    expect(cmds).toContain("renderTemplate('bot_vstats_denied')");
    expect(cmds).toContain('appointments.virtualStats({ staffId: owner.ref_id, from: fromYmd, to: todayYmd })');
    expect(cmds).toContain("renderTemplate('virtual_stats_report'");
    expect(cmds).toContain('virtualSends');
    const svc = read('src/application/notify/service.ts');
    expect(svc).toContain('handleVirtualStatsCommand(chatId: string): Promise<BotReply>');
  });

  it('قالب آمار — چهار عدد با برچسب فارسی و سقف‌گذاری دقیقه در هندلر', () => {
    const text = renderTemplate('virtual_stats_report', {
      rangeLabel: '۳۰ روز اخیر',
      sessions: '۱۲',
      minutes: '۵۴۰',
      students: '۷',
      homeworkSent: '۸',
      extra: '۳ جلسهٔ حضوری هم در همین بازه برگزار شده است.',
      clinicName: 'مرکز نمونه'
    });
    expect(text).toContain('آمار آموزش مجازی شما — ۳۰ روز اخیر');
    expect(text).toContain('جلسات مجازی: ۱۲');
    expect(text).toContain('مجموع دقیقه: ۵۴۰');
    expect(text).toContain('درسنامه/تکلیف ارسال‌شده با بله: ۸');
    expect(text).toContain('۳ جلسهٔ حضوری هم در همین بازه برگزار شده است.');
  });

  it('دسترسی — غیر-همکار پاسخ static bot_vstats_denied می‌گیرد، نه خطا', () => {
    const deny = renderTemplate('bot_vstats_denied');
    expect(deny).toContain('همکاران مرکز');
    expect(deny).toContain('کد ملی');
  });

  it('یادآوری نوبت مجازی — پانوشت اتصال برخط جایگزین «بیا مرکز» می‌شود؛ حضوری رفتار کهن', () => {
    const virtual = renderTemplate('appointment_reminder', { studentName: 'آرش', dateYmd: '2030-01-07', timeLabel: '۱۱:۳۰', deliveryMode: 'virtual' });
    expect(virtual).toContain('مجازی');
    expect(virtual).toContain('لینک اتصال');
    expect(virtual).not.toContain('اگر نمی‌توانید در جلسه حاضر شوید');
    const inPerson = renderTemplate('appointment_reminder', { studentName: 'آرش', dateYmd: '2030-01-07', timeLabel: '۱۱:۳۰', deliveryMode: 'in_person' });
    expect(inPerson).toContain('اگر نمی‌توانید در جلسه حاضر شوید');
    expect(inPerson).not.toContain('مجازی');
    const legacy = renderTemplate('appointment_reminder', { studentName: 'آرش', dateYmd: '2030-01-07', timeLabel: '۱۱:۳۰' });
    expect(legacy).toContain('اگر نمی‌توانید در جلسه حاضر شوید'); // ردیف بدون mode = حضوری
  });

  it('پیلود یادآوری — deliveryMode از نوبت می‌آید (سیم‌کشی reminders.ts)', () => {
    const rem = read('src/application/notify/reminders.ts');
    expect(rem).toContain("deliveryMode: appointment.deliveryMode ?? 'in_person'");
  });
});
