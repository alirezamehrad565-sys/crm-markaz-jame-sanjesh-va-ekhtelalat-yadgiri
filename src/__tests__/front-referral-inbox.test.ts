import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('گیت فرانت ۱.۲۷.۳۸ — صندوق ورودی در لیست انتظار + آرشیو + متن‌ها + بات', () => {
  const view = read('public/assets/js/views/referral-inbox.js');
  const waitlist = read('public/assets/js/waitlist.js');
  const app = read('public/assets/js/app.js');
  const archiveForm = read('public/assets/js/archive-form.js');
  const referralPage = read('src/domain/waitlist/referral-page.ts');
  const guidePage = read('src/domain/waitlist/guide-page.ts');
  const schemas = read('src/core/shared/schemas.ts');
  const waitRoutes = read('src/domain/waitlist/routes.ts');
  const webhook = read('src/core/notify/bale/webhook.ts');
  const botCommands = read('src/application/notify/bot-commands.ts');
  const templates = read('src/core/notify/templates.ts');
  const exbRoutes = read('src/domain/exercise-bank/routes.ts');
  const exbTypes = read('src/domain/exercise-bank/types.ts');
  const exbService = read('src/domain/exercise-bank/service.ts');

  it('① صندوق ورودی: تب دومِ لیست انتظار — بدون آیتم مستقل منو و بدون badge قدیمی', () => {
    expect(waitlist).toContain("import { renderReferralInbox } from './views/referral-inbox.js'");
    expect(waitlist).toContain('renderReferralInbox(inboxZone, { embedded: true, onCount: (n) => {');
    expect(waitlist).toContain("'صندوق ورودی'");
    expect(app).not.toContain('#/referral-inbox');
    expect(app).not.toContain('nav__badge--referrals');
    expect(app).not.toContain('updateReferralsBadge');
    expect(view).toContain('const embedded = opts.embedded === true');
    expect(view).toContain("opts.onCount?.(rows.filter((r) => r.status === 'new').length)");
  });

  it('② «افزودن به آرشیو» از صندوق — پیش‌پُر از معرفی در فرم آرشیو', () => {
    expect(view).toContain("import { openArchiveStudentForm } from '../archive-form.js'");
    expect(view).toContain("'افزودن به آرشیو'");
    expect(view).toContain('initial: {');
    expect(view).toContain("full_name: r.firstName ?? ''");
    expect(archiveForm).toContain('const pre = initial && !student ? initial : null');
    expect(archiveForm).toContain("preName[0] ?? ''");
    expect(archiveForm).toContain('meta.schools.find((s) => s.active && s.name === pre.school_text)');
    expect(archiveForm).toContain('ثبت در آرشیو — از معرفی صندوق ورودی');
    expect(archiveForm).toContain('/^\\d{8}$/.test(String(pre?.birth_date ?? \'\'))');
  });

  it('③ صفحه‌های آگاهی: محاوره‌ای، بدون تذکر تکراری «تشخیص»، با لینک فایل راهنما', () => {
    expect(referralPage).toContain("g:'delayed'");
    expect(referralPage).toContain("g:'learning-disorder'");
    expect(referralPage).toContain("g:'intellectual'");
    expect(referralPage).toContain('href="/public/guide/\'+a.g');
    expect(referralPage).toContain('فایل راهنمای کامل‌تر این دسته');
    expect(referralPage).not.toContain('تشخیصش کارِ ماست');
    expect(referralPage).not.toContain('شما تشخیص نمی‌دید');
    expect(referralPage).not.toContain('تشخیص کار ماست');
    expect(referralPage).toContain('گام‌های کوچیک‌تر');
    expect(referralPage).toContain('مغزش فقط یه مسیر رو متفاوت پردازش می‌کنه');
    expect(referralPage).toContain('انتظارِ واقع‌بینانه');
  });

  it('⑤ جعبهٔ «لینک عمومی معرفی» برای اشتراک در گروه‌ها — مطلق، کپی‌پذیر، بدون توکن (۱.۲۷.۴۴)', () => {
    expect(view).toContain('لینک عمومی معرفی به مرکز');
    expect(view).toContain("String(res.public_base_url ?? '').trim() || location.origin");
    expect(view).toContain('/public/referral');
    expect(view).toContain('navigator.clipboard.writeText');
    expect(view).toContain("document.execCommand('copy')");
    expect(view).toContain('shareCard');
    expect(waitRoutes).toContain('public_base_url: opts?.publicBaseUrl ?? null');
    expect(read('src/application/api-routing/routes.ts')).toContain(
      'registerWaitlistRoutes(app, services.waitlist, { publicBaseUrl: deps.publicBaseUrl ?? null })'
    );
    const shareIdx = view.indexOf('shareUrl()');
    expect(view.slice(shareIdx, shareIdx + 120)).not.toContain('token');
    expect(botCommands).toContain("+ '/public/referral';");
    expect(botCommands).not.toMatch(/refWebLink[^\n]*token=/);
  });

  it('⑥ دو فیلد وضعیت خانوادهٔ معلم + موقعیت صندوق + هماهنگی پالت فرم با سایت (۱.۲۷.۴۶)', () => {
    expect(referralPage).toContain('همکاری خانواده');
    expect(referralPage).toContain('سطح مالی و فرهنگی خانواده');
    expect(referralPage).toContain("famPills(FC_LEVELS,'fcp'");
    expect(referralPage).toContain("famPills(LIV_LEVELS,'lvp'");
    expect(referralPage).toContain('family_cooperation:r.coop, family_liv:r.liv');
    expect(schemas).toContain('family_liv: z.enum(REFERRAL_FAMILY_LEVELS).nullish()');
    expect(schemas).toContain("if (v.role !== 'teacher') return;");
    expect(view).toContain("liv: { low: 'مالی‌فرهنگی: کم‌برخوردار'");
    expect(view).toContain("['cooperation', 'liv', 'culture', 'finance']");
    expect(view).toContain('سطح مالی و فرهنگی خانواده');
    expect(view).toContain('همکاری زیاد خانواده');
    expect(view).toContain("r.familyContext?.finance === 'low' || r.familyContext?.liv === 'low'");
    expect(waitRoutes).toContain('parsedReferral.error.issues[0]?.message');
    expect(referralPage).toContain(':root{--bg:#F7F3EA');
    expect(referralPage).toContain('linear-gradient(135deg,#0D72A8 0%,#0A5D8A 100%)');
  });

  it('③ راهنمای عمومی سه‌دسته سرو می‌شود — همان قرارداد /public/referral', () => {
    expect(waitRoutes).toContain("app.get('/public/guide/:slug'");
    expect(waitRoutes).toContain('GUIDE_SLUGS as readonly string[]).includes(slug)');
    expect(waitRoutes).toContain("import { GUIDE_SLUGS, renderGuidePage } from './guide-page'");
    expect(guidePage).toContain("GUIDE_SLUGS = ['delayed', 'learning-disorder', 'intellectual']");
    expect(guidePage).toContain('/public/referral');
    expect(guidePage).not.toContain('تشخیص کار ماست');
    expect(guidePage).toContain('همهٔ خدمات مرکز رایگانه');
  });

  it('④ بات: دکمهٔ «تمرین‌ها و کارت‌ها» + لینک صفحهٔ عمومی بانک محتوا', () => {
    expect(webhook).toContain('ACTIVITIES_LABELS');
    expect(webhook).toContain("'تمرین‌ها و کارت‌ها'");
    expect(webhook).toContain("kind: 'activities'");
    expect(botCommands).toContain("['تمرین‌ها و کارت‌ها']");
    expect(botCommands).toContain("case 'activities'");
    expect(botCommands).toContain('handleActivitiesCommand');
    expect(botCommands).toContain('/public/activities');
    expect(botCommands).toContain('مرور تمرین‌ها و کارت‌های آمادهٔ مرکز');
    expect(templates).toContain("case 'bot_activities'");
    expect(exbRoutes).toContain("app.get('/public/activities'");
    expect(exbRoutes).toContain('renderActivitiesPage');
    expect(exbTypes).toContain('listPublicActivities(): Promise<PublicActivityItem[]>;');
    expect(exbService).toContain('async listPublicActivities()');
    expect(exbService).toContain('WHERE e.published = 1 AND e.deleted_at IS NULL');
  });
});
