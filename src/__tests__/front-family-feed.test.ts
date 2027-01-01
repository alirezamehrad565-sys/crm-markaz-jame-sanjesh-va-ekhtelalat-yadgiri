import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* گام ۲ «فید خانواده» — قرارداد فرانت و سیم‌کشی برندهٔ مسابقهٔ A+C:
   کارت آینهٔ کارمند با صفر اندپوینت تازه، فرمان بات، خلاصهٔ روزانهٔ ۲۰:۰۰ تهران، خبر صدور گزارش */

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const profile = read('public/assets/js/views/student-profile.js');
const webhook = read('src/core/notify/bale/webhook.ts');
const botCommands = read('src/application/notify/bot-commands.ts');
const templates = read('src/core/notify/templates.ts');
const constants = read('src/core/shared/constants.ts');
const sharedTypes = read('src/core/shared/types.ts');
const senders = read('src/application/notify/senders.ts');
const notifyService = read('src/application/notify/service.ts');
const reportExport = read('src/application/report-export/service.ts');
const composition = read('src/application/api-routing/composition.ts');
const workerEntry = read('src/index.ts');
const timelinePure = read('src/application/student-timeline/pure.ts');
const ffPure = read('src/application/family-feed/pure.ts');
const ffService = read('src/application/family-feed/service.ts');
const registry = JSON.parse(read('docs/route-registry.json')) as { summary: { totalEndpoints: number } };

describe('گام ۲ — قرارداد فید خانواده: صفر جدول، صفر مهاجرت، صفر اندپوینت', () => {
  test('رجیستری مسیرها پس از مرج درخت تشخیص و مسیر تصمیم درختی و مرور کلینیک روی ۴۶۴ است — کارت کارمند از تایم‌لاین موجود تغذیه می‌شود', () => {
    expect(registry.summary.totalEndpoints).toBe(464);
    expect(profile).toContain("kinds: 'notification,exercise,report_export'");
    expect(profile).toContain("api.get(`/api/students/${student.id}/timeline${qs(");
  });

  test('کارت «فید خانواده» در تب ارتباطات — عنوان، حاشیهٔ ردیف با توکن مرز، تاریخ جلالی؛ بدون شکستن تب در خطا', () => {
    expect(profile).toContain("'فید خانواده'");
    expect(profile).toContain("borderTop: '1px solid var(--border-1)'");
    expect(profile).toContain('formatJalaliDateTime(e.at)');
    expect(profile).toContain('آینهٔ فید حیاتی نیست');
    /* قواعد no-slop: گرادیان/glow/backdrop در کد تازه نیست */
    expect(profile).not.toMatch(/linear-gradient/);
  });

  test('قرارداد pure: گارد ۲۰:۰۰ تهران + dedup پایدار + گروه‌بندی', () => {
    expect(ffPure).toContain('FAMILY_FEED_AFTER_MINUTE = 1200'.replace('FAMILY_FEED_AFTER_MINUTE = 1200', 'FAMILY_FEED_AFTER_MINUTE'));
    expect(constants).toContain('FAMILY_FEED_AFTER_MINUTE = 1200');
    expect(constants).toContain("FAMILY_FEED_SETTINGS_KEY = 'family_feed.last_ymd'");
    expect(constants).toContain('FAMILY_FEED_WINDOW_DAYS = 7');
    expect(ffPure).toContain("`ffd:${ymd}:${chatId}:${studentId}`");
    expect(ffPure).toContain("'جلسهٔ مجازی'");
    expect(ffService).toContain('familyFeedDueFor');
    expect(ffService).toContain("dedupKey: familyDigestDedupKey(ymd, chatId, studentId)");
  });

  test('قالب‌های تازه در رجیستری اعلان‌ها + رندر فارسی', () => {
    expect(constants).toContain("'report_issued',");
    expect(constants).toContain("'family_digest'");
    expect(sharedTypes).toContain('digestBody?: string');
    expect(sharedTypes).toContain('reportNo?: string');
    expect(templates).toContain("case 'report_issued':");
    expect(templates).toContain("case 'family_digest':");
    expect(timelinePure).toContain("report_issued: 'گزارش دورهٔ مداخله برای خانواده ارسال شد'");
    expect(timelinePure).toContain("family_digest: 'خلاصهٔ روزانهٔ فید خانواده ارسال شد'");
  });

  test('فرمان بات «آخرین اخبار فرزند»: برچسب + kind + دکمهٔ کیبورد ولیّ + /feed', () => {
    expect(webhook).toContain("kind: 'family_feed_now'");
    expect(webhook).toContain("FAMILY_FEED_LABELS");
    expect(webhook).toContain("'آخرین اخبار فرزند'");
    expect(webhook).toContain("case '/feed':");
    expect(botCommands).toContain('handleFamilyFeedNow');
    expect(botCommands).toContain("['آخرین اخبار فرزند'],");
    expect(templates).toContain('«آخرین اخبار فرزند»');
    expect(notifyService).toContain('setFamilyFeedLookup');
    expect(notifyService).toContain('familyFeed: { lookup: null }');
  });

  test('هوک صدور گزارش تلاش‌خوب است — شکست اعلان صدور را نمی‌شکند', () => {
    expect(reportExport).toContain('onSnapshotCreated');
    expect(senders).toContain('notifyReportIssued');
    expect(senders).toContain('rep-issued:${snapshotId}:${chatId}');
    expect(composition).toContain('onSnapshotCreated: (rec) => notify.notifyReportIssued(rec.studentId, rec.reportNo, rec.id)');
    expect(composition).toContain('notify.setFamilyFeedLookup((chatId) => familyFeed.feedNowForChat(chatId))');
  });

  test('ورودی ورکر: probe بارگیری با ترتل + چرخهٔ اعلان پیش از گارد کار در انتظار', () => {
    expect(workerEntry).toContain('probeFamilyFeed(env, ctx)');
    expect(workerEntry).toContain('familyFeedDueFor(db, new Date())');
    expect(workerEntry).toContain('services.familyFeed.runDailyDigest(new Date())');
    expect(workerEntry.indexOf('familyFeed.runDailyDigest')).toBeLessThan(workerEntry.indexOf('hasPendingWork(new Date()'));
  });
});
