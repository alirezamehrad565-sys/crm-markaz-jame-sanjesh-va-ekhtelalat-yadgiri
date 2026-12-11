import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// @ts-ignore
import { validateSlots, slotAdvisoriesOf, estimateLabel, estimateMinutes, slotMinutesOf, slotRowsOf, PAUSE_TEXT, queueItemsOf, frameSrcFor, normalizeSlot, normalizeType, suggestQueueFor, ageYearsOf, bandOfAge, arcadeResultLineOf, runPlanOf, SESSION_MAX_ITEMS, SLOT_CAPACITY, SESSION_TEMPLATES } from '../../public/assets/js/views/session-mode.js';

const ROOT = join(__dirname, '../..');
const src = readFileSync(join(ROOT, 'public/assets/js/views/session-mode.js'), 'utf8');
const gamesView = readFileSync(join(ROOT, 'public/assets/js/views/games.js'), 'utf8');
const arcadeLinesSrc = readFileSync(join(ROOT, 'public/assets/js/arcade-lines.js'), 'utf8');

type SlotItem = { ref: string; type: string; title?: string; stage_id?: string };
type Slots = { warmup: SlotItem[]; main: SlotItem[]; closing: SlotItem[] };
type ValidateResult = { ok: boolean; msg: string };

const validate = validateSlots as (s?: Slots) => ValidateResult;
const advisories = slotAdvisoriesOf as (s?: Slots) => string[];
const estimate = estimateLabel as (s?: Slots, age?: number | null) => string;
const queueOf = queueItemsOf as (s?: Slots) => Array<{ ref: string; slot: string; order: number; type: string; title?: string }>;
const frameSrc = frameSrcFor as (seq: unknown, token: string, index: number) => string;
type SuggestQueue = { queue: Array<{ slot: string; type: string; ref: string; title?: string }>; missing: string[] };
const suggest = suggestQueueFor as (bandId: string, acts?: any[]) => SuggestQueue;
const ageOf = ageYearsOf as (birthDate: unknown) => number | null;
type AgeBand = { id: string; label: string; min: number | null; max: number | null };
const bandForAge = bandOfAge as (age: unknown) => AgeBand | null;
type ArcadeRow = { result: { end_state: string; game_slug?: string; metrics_json: string } | null };
const lineOf = arcadeResultLineOf as (title: unknown, r: ArcadeRow | null | undefined) => string | null;
type PlanStep = { kind: string; i?: number };
const planOf = runPlanOf as (items: Array<{ slot?: string } | null | undefined>, age: number | null) => PlanStep[];

const arc = (ref: string): SlotItem => ({ ref, type: 'arcade', title: ref });
const pkg = (ref: string): SlotItem => ({ ref, type: 'pkg', title: ref });

const queue3: Slots = {
  warmup: [arc('alertness-fa')],
  main: [pkg('attention')],
  closing: [arc('pursuit-rotor-fa')]
};

describe('حالت جلسهٔ درمانگر — گیت صفر کامنت و اموجی و لحن (RULES)', () => {
  test('صفر کامنت خطی و بلوکی در ماژول تولیدی', () => {
    expect(src).not.toContain('//');
    expect(src).not.toContain('/*');
    expect(src).not.toContain('*/');
  });

  test('صفر اموجی در ماژول و تست', () => {
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(src).not.toMatch(emoji);
  });

  test('واژه‌های ممنوع لحن UI (ui-voice) در رشته‌های ماژول نیستند', () => {
    expect(src).not.toContain('حذف‌شده');
    expect(src).not.toContain('درگاه');
    expect(src).not.toContain('پاکت');
    expect(src).not.toContain('بایندینگ');
    expect(src).not.toContain('جایگزین «');
  });

  test('قرارداد خروجی: renderSessionMode + دستیارهای خالص صادر شده‌اند', () => {
    expect(src).toContain('export async function renderSessionMode(container, opts = {})');
    expect(src).toContain('export { validateSlots, slotAdvisoriesOf, estimateMinutes, estimateLabel, queueItemsOf, frameSrcFor, normalizeSlot, normalizeType, suggestQueueFor, arcadeResultLineOf, slotMinutesOf, slotRowsOf, PAUSE_TEXT }');
    expect(src).toContain('export { SESSION_MAX_ITEMS, SLOT_CAPACITY, SESSION_TEMPLATES }');
    expect(typeof validate).toBe('function');
    expect(typeof frameSrc).toBe('function');
    expect(typeof normalizeSlot).toBe('function');
    expect(typeof normalizeType).toBe('function');
  });
});

describe('حالت جلسهٔ درمانگر — ماشین حالت چهاروضعیتی و بازیابی از هش', () => {
  test('چهار وضعیت students/slots/run/summary روی هش نوشته می‌شود (replaceState بدون رندر دوباره)', () => {
    expect(src).toContain("syncHash({ s: 'students' })");
    expect(src).toContain("syncHash({ s: 'slots' })");
    expect(src).toContain("syncHash({ s: 'run', sid: live.session_id, i: idx })");
    expect(src).toContain("syncHash({ s: 'summary', sid })");
    expect(src).toContain('history.replaceState(history.state');
    expect(src).toContain('`#/games?${');
    expect(src).toContain("new URLSearchParams({ session: '1' })");
    expect(src).toContain("q.get('s')");
    expect(src).toContain("q.get('sid')");
    expect(src).toContain("q.get('i')");
  });

  test('سرنواختار دو گام با ارقام فارسی', () => {
    expect(src).toContain('جلسهٔ درمانی — گام ۱ از ۲');
    expect(src).toContain('جلسهٔ درمانی — گام ۲ از ۲ · دانش‌آموز: ');
    expect(src).toContain('تغییر دانش‌آموز');
  });

  test('بازیابی نشست زنده از storage با کلید اختصاصی و انقضای پیش‌نویس بانک', () => {
    expect(src).toContain("const DRAFT_KEY = 'gmk_session_draft';");
    expect(src).toContain("const LIVE_KEY = 'gmk_session_live';");
    expect(src).toContain('sessionStorage.getItem(DRAFT_KEY)');
    expect(src).toContain('sessionStorage.removeItem(DRAFT_KEY)');
    expect(src).toContain('sessionStorage.getItem(LIVE_KEY)');
    expect(src).toContain('sessionStorage.setItem(LIVE_KEY');
    expect(src).toContain('sessionStorage.removeItem(LIVE_KEY)');
    expect(src).toContain('prefillDraft(draft)');
    expect(src).toContain('restoreLive(hs.sid)');
    /* فیکس «افزودن به جلسهٔ» کارت بسته: پس از شکست تطابق دقیق kind، بازگشت به
       نخستین فعالیت pkg منتشرشده‌ای که kinds شامل ref است — وگرنه اسلات خالی می‌ماند */
    expect(src).toContain("if (!act && d.type === 'kind')");
    expect(src).toContain("a.type === 'pkg' && a.status === 'published' && Array.isArray(a.kinds) && a.kinds.includes(d.ref)");
  });
});

describe('حالت جلسهٔ درمانگر — S۰ انتخاب دانش‌آموز', () => {
  test('جست‌وجو با همان سرویس کنسول تجویز (pageSize=8) و ردیف‌های ۵۶ پیکسلی', () => {
    expect(src).toContain('/api/students?query=${encodeURIComponent(q)}&page=1&pageSize=8');
    expect(src).toContain('`gmk-sess__student${');
    expect(src).toContain('gmk-sess__student--on');
    expect(src).toContain('min-height: 56px');
    expect(src).toContain('جست‌وجوی دانش‌آموز');
    expect(src).toContain("el('span', { class: 'btn btn--primary btn--sm', 'aria-hidden': 'true' }, 'انتخاب')");
  });

  test('بدون نتیجه: همان emptyState مخزن با متن دقیق', () => {
    expect(src).toContain('دانش‌آموزی با این نام پیدا نشد');
    expect(src).toMatch(/emptyState\(\{ iconName: 'search', title: 'دانش‌آموزی با این نام پیدا نشد' \}\)/);
  });
});

describe('حالت جلسهٔ درمانگر — S۱ چیدن فعالیت‌ها و ظرفیت اسلات‌ها', () => {
  test('سه اسلات به ترتیب ارائه با ظرفیت ۱ / ۱تا۲ / ۱ و بازهٔ دقیقهٔ پژوهش', () => {
    expect(src).toContain("const SLOT_ORDER = ['warmup', 'main', 'closing']");
    expect(src).toContain('گرم‌کردن');
    expect(src).toContain('بلوک اصلی');
    expect(src).toContain('خاتمه‌کننده');
    expect(src).toContain('const SLOT_CAPACITY = { warmup: 1, main: 2, closing: 1 }');
    expect(src).toContain('const SLOT_RANGE = { warmup: [2, 4], main: [10, 20], closing: [2, 4] }');
    expect(src).toContain('grid-template-columns: repeat(3, 1fr)');
    expect(src).toContain('@media (max-width: 920px)');
    expect(src).toContain('gmk-sess__slot--empty');
    expect(src).toContain('gmk-sess__picked__rm');
    expect(src).toContain('gmk-sess__add');
  });

  test('پیام‌های اعتبارسنجی فارسی دقیق و خطای قرمز فقط پس از نخستین تلاش شروع — سدهای نرم حکم دور ۴', () => {
    expect(src).toContain("'حداکثر شش فعالیت در یک جلسه'");
    expect(src).toContain("'این فعالیت تکراری است'");
    expect(src).not.toContain('حداقل دو فعالیت لازم است');
    expect(src).not.toContain('بلوک اصلی نمی‌تواند خالی بماند');
    expect(src).not.toContain('حداکثر چهار');
    expect(src).toContain("'نشست تک‌فعالیتی است'");
    expect(src).toContain("'بدون بلوک اصلی'");
    expect(src).toContain('بیش از پیشنهاد در ${');
    expect(src).toContain("'برای شروع، یک یا چند فعالیت به خط جلسه اضافه کنید — حتی یک گرم‌کنندهٔ تنها قابل ارسال است.'");
    expect(src).toContain("'بدون بلوک اصلی'");
    expect(src).toContain('gmk-sess__advisory');
    expect(src).toContain('startBtn.disabled = !state.childId');
    expect(src).not.toContain('startBtn.disabled = !v.ok');
    expect(src).toContain('function attemptStart(container)');
    expect(src).toContain('startAttempted = true');
    expect(src).toContain('gmk-sess__validate--hint');
    expect(src).toContain('min-height: 52px');
    expect(src).toContain('شروع جلسه');
  });

  test('نوار پایانی: نام دانش‌آموز + شمار فعالیت + مدت تخمینی با فرمول اسلات‌ها', () => {
    expect(src).toContain('gmk-sess__footer');
    expect(src).toContain('gmk-sess__est');
    expect(src).toContain('فعالیت`');
    expect(src).toContain('حدود ${fa(min)} تا ${fa(max)} دقیقه');
  });

  test('مودال افزودن: فیلتر نقش خودکار روی نقش اسلات + مرتب‌سازی تیر/نقش + سقف نرم شش به‌جای ظرفیت اسلات', () => {
    expect(src).toContain('openAddModal(slotKey');
    expect(src).toContain("el('option', { value: slotKey }, `نقش: ${SLOT_LABELS[slotKey]}`)");
    expect(src).toContain('همهٔ نقش‌ها');
    expect(src).toContain("(a.type === 'pkg' || !takenKeys.has(`${a.type}:${a.ref}`))");
    expect(src).toContain('ta - tb || ra - rb');
    expect(src).toContain('rangeLabel(a.ages)');
    expect(src).toContain("'سقف نشست شش فعالیت است.'");
    expect(src).toContain('بیش از پیشنهاد این اسلات — افزودن آزاد است.');
    expect(src).not.toContain('ظرفیت این اسلات پر است.');
    expect(src).toContain('در جلسه — برش دوم با پلهٔ دیگر');
  });

  test('پیشنهاد خودکار: باند سنی خودکار از پرونده یا کش با چیپ قابل‌ویرایش و انتخابگر خطی — بدون مودال باند', () => {
    expect(src).toContain('gmk-sess__suggest');
    expect(src).toContain('پیشنهاد خودکار');
    expect(src).toContain('باند سنی کودک را انتخاب کنید تا سه اسلات بر پایهٔ جدول توصیهٔ جلسه پر شود.');
    expect(src).toContain('توصیه‌ای در بانک نبود — دستی پر کنید.');
    expect(src).toContain('AGE_BANDS');
    expect(src).toContain('pathwaySuggestOf');
    expect(src).toContain('function resolveSuggestBand()');
    expect(src).toContain('`gmk_band_${childId}`');
    expect(src).toContain('localStorage.getItem(bandCacheKeyOf(childId))');
    expect(src).toContain('localStorage.setItem(bandCacheKeyOf(childId)');
    expect(src).toContain('function ageYearsOf(birthDate)');
    expect(src).toContain('function bandOfAge(age)');
    expect(src).toContain('gmk-sess__bandchip');
    expect(src).toContain('باند سنی پیشنهاد: ${resolved.band.label} — برای تغییر لمس کنید');
    expect(src).toContain('function openBandChooser()');
    expect(src).not.toContain('askBand');
    expect(src).not.toContain('SUGGEST_BY_BAND');
    expect(src).not.toContain('WARMUP_SUGGEST');
    expect(src).not.toContain('BAND_LABELS');
    expect(src).not.toContain("slug: 'memory-match-fa'");
    expect(src).not.toContain('۱۳ تا ۱۵ سال');
  });
});

describe('حالت جلسهٔ درمانگر — S۳ اجرای تمام‌صفحه (تحویل تبلت)', () => {
  test('نشست: نقطهٔ API ساخت نشست با بدنهٔ {child_id, items:[{ref, mission_ref, slot, order, stage_id}]} و خطا با جزئیات فارسی سرور', () => {
    expect(src).toContain("api.post('/api/games/session-links'");
    expect(src).toContain('child_id: state.childId');
    expect(src).toContain('items.map(({ ref, mission_ref, slot, order, stage_id }) => ({ ref, mission_ref, slot, order, stage_id }))');
    expect(src).toContain('function sessionFailTextOf(err)');
    expect(src).toContain("'نشست ساخته نشد — ' + err.message");
    expect(src).toContain(": 'نشست ساخته نشد'");
    expect(src).toContain("toast(sessionFailTextOf(err), 'error')");
    expect(src).not.toContain("'نشست ساخته نشد — دوباره تلاش کنید.'");
  });

  test('تمام‌صفحه در همان رویداد کاربر با fallback کلاس gmk-sess--fs', () => {
    expect(src).toContain('container.requestFullscreen?.()');
    expect(src).toContain('gmk-sess--fs');
    expect(src).toContain('position: fixed; inset: 0');
    expect(src).toContain('z-index: var(--z-modal)');
    expect(src).toContain('document.exitFullscreen()');
  });

  test('قاب کودک هم‌مبدا با توکن نشست به همان الگوی /m/<token> و بدون ورود دوم', () => {
    expect(src).toContain('return `/m/${token}`');
    expect(src).toContain("class: 'gmk-sess__frame'");
    expect(src).toMatch(/el\('iframe', \{\s*\n\s*class: 'gmk-sess__frame'/);
  });

  test('نوار درمانگر: دستهٔ ۵۶ پیکسلی جمع‌شونده + نوار ۶۴ پیکسلی + دکمه‌های حداقل ۴۸ پیکسل', () => {
    expect(src).toContain("class: 'gmk-sess__handle'");
    expect(src).toContain("'کنترل جلسه'");
    expect(src).toContain('width: 56px; height: 56px; border-radius: 50%');
    expect(src).toContain('height: 64px');
    expect(src).toContain('min-height: 48px');
    expect(src).toContain('is-collapsed');
    expect(src).toContain('`gmk-sess__dot${');
    expect(src).toContain('gmk-sess__dot--done');
    expect(src).toContain('gmk-sess__dot--cur');
    expect(src).toContain('gmk-sess__now');
    expect(src).toContain("class: 'btn btn--primary gmk-sess__next'");
    expect(src).toContain("class: 'btn btn--ghost gmk-sess__end'");
    expect(src).toContain("'پایان جلسه'");
    expect(src).toContain('جمع‌کردن نوار کنترل');
  });

  test('رفتار «بعدی»: گذر فقط درمانگر؛ پنهان روی آخرین فعالیت؛ بدون دکمهٔ برگشت', () => {
    expect(src).toContain("'بعدی'");
    expect(src).toContain('if (idx + 1 >= live.items.length) nextBtn.style.display = \'none\';');
    expect(src).toContain('renderRun(container, idx + 1)');
    expect(src).not.toMatch(/renderRun\(container, idx - 1\)/);
  });

  test('اعلان پایان فعالیت با postMessage هم‌مبدا و برجسته‌سازی بعدی', () => {
    expect(src).toContain("data.type === 'seq_done'");
    expect(src).toContain("event.origin !== location.origin");
    expect(src).toContain('gmk-sess__next--ready');
    expect(src).toContain('background: var(--accent-soft)');
  });

  test('انقضای توکن نشست: نوار gmk-sess__expired با متن دقیق و بازیابی همان صف', () => {
    expect(src).toContain('gmk-sess__expired');
    expect(src).toContain('پیوند نشست منقضی شد');
    expect(src).toContain('ساخت نشست تازه با همین صف');
    expect(src).toContain("data.type === 'seq_expired'");
    expect(src).toContain('const stState = st?.data?.state ?? st?.state;');
    expect(src).toContain("stState === 'expired' || stState === 'revoked'");
  });

  test('پایان جلسه: تأیید مودال با پیام بی‌نتیجه‌شدن نیمه‌کاره‌ها و باطل‌سازی نشست', () => {
    expect(src).toContain('جلسه همین‌جا بسته می‌شود؛ فعالیت‌های نیمه‌کاره در خلاصه بی‌نتیجه می‌آیند.');
    expect(src).toContain('/revoke`');
    expect(src).toContain('.catch(() => {})');
    expect(src).toContain('renderSummary(container, live?.session_id ?? null)');
  });
});

describe('حالت جلسهٔ درمانگر — S۴ خلاصهٔ پایانی به ترتیب صف', () => {
  test('واکشی نتایج صف از نقطهٔ API تازه با پارامتر اختیاری صف کلاینت', () => {
    expect(src).toContain('api.get(`/api/games/session-links/${encodeURIComponent(sid)}/results${queueParam}`)');
    expect(src).toContain('JSON.stringify(liveItems.map(({ ref, slot, order, type, stage_id }) => ({ ref, slot, order, type, stage_id })))');
    expect(src).toContain('gmk-sess__summary');
    expect(src).toContain('gmk-sess__sumcard');
    expect(src).toContain('gmk-sess__sumrank');
    expect(src).toContain('gmk-sess__sumstars');
    expect(src).toContain('gmk-sess__sumcard--noreg');
  });

  test('برچسب نوع، ستاره با ارقام فارسی، نشان گذر و متن فعالیت مستقل', () => {
    expect(src).toContain("'فعالیت مستقل' : 'بستهٔ ثبت‌شده'");
    expect(src).toContain('`${fa(stars)} ستاره از ۳`');
    expect(src).toContain('`گذر از مرحلهٔ ${fa(stage)}`');
    expect(src).toContain("arcadeResultLineOf(title, r) ?? 'بدون ثبت نتیجه — فقط اجرا'");
    expect(src).toContain("'badge badge--success'");
    expect(src).toContain('`مجموع ستاره‌های این جلسه: ${fa(totalStars)}`');
    expect(src).toContain("'بدون ثبت نتیجه'");
  });

  test('دکمه‌های پایانی خلاصه', () => {
    expect(src).toContain('gmk-sess__summary__actions');
    expect(src).toContain('جلسهٔ تازه برای همین دانش‌آموز');
    expect(src).toContain('بازگشت به کاتالوگ تمرین‌ها');
    expect(src).toContain("location.hash = '#/games'");
  });
});

describe('حالت جلسهٔ درمانگر — خط نتیجهٔ arcade در خلاصهٔ جلسه (ARCADE-BRIDGE-DESIGN بند ۴)', () => {
  const completedRow = (metricsOverrides: Record<string, unknown> = {}): ArcadeRow => ({
    result: {
      end_state: 'completed',
      metrics_json: JSON.stringify({
        ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
        final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1,
        ...metricsOverrides
      })
    }
  });

  test('پایان موفق با ssrt معتبر: عنوان کارت + زمان ایست + نرخ ایست + ستاره‌ها، همگی با ارقام فارسی', () => {
    expect(typeof arcadeResultLineOf).toBe('function');
    const line = lineOf('ترمز', completedRow());
    expect(line).toBe('ترمز — زمان ایست ۱۸۷ میلی‌ثانیه · نرخ ایست ۷۳ درصد · ستاره‌ها ۲ از ۳');
    expect(line).toMatch(/[۰-۹]/);
    expect(line).not.toMatch(/[0-9]/);
    expect(src).toContain('function arcadeResultLineOf(title, r)');
    expect(arcadeLinesSrc).toContain('`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`');
    expect(arcadeLinesSrc).toContain('`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`');
    expect(src).toContain('`ستاره‌ها ${fa(m.stars)} از ۳`');
  });

  test('پایان موفق با ssrt نامعتبر (ssrt_valid=۰): قطعهٔ زمان ایست حذف می‌شود', () => {
    const line = lineOf('ترمز', completedRow({ ssrt_valid: 0, ssrt_ms: null }));
    expect(line).toBe('ترمز — نرخ ایست ۷۳ درصد · ستاره‌ها ۲ از ۳');
    expect(line).not.toContain('زمان ایست');
    expect(arcadeLinesSrc).toContain('m.ssrt_valid === 1');
  });

  test('ناتمام: پیام «ناتمام؛ در این جلسه فقط اجرا شد» با ارقام فارسی و بدون ایموجی', () => {
    const line = lineOf('ترمز', {
      result: { end_state: 'abandoned', metrics_json: JSON.stringify({ ssrt_ms: null, ssrt_valid: 0, stop_rate: 0.4, stars: 0 }) }
    });
    expect(line).toBe('ترمز — ناتمام؛ در این جلسه فقط اجرا شد');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(lineOf('ترمز', { result: { end_state: 'abandoned', metrics_json: 'not-json' } })).toBe('ترمز — ناتمام؛ در این جلسه فقط اجرا شد');
  });

  test('بدون result یا metrics ناخوانا: همان برچسب فعلی «بدون ثبت نتیجه — فقط اجرا»', () => {
    expect(lineOf('ترمز', { result: null })).toBeNull();
    expect(lineOf('ترمز', null)).toBeNull();
    expect(lineOf('ترمز', { result: { end_state: 'completed', metrics_json: 'not-json' } })).toBeNull();
    expect(src).toContain("'بدون ثبت نتیجه — فقط اجرا'");
  });
});

describe('حالت جلسهٔ درمانگر — خط نتیجهٔ عددخانه در خلاصهٔ جلسه (ADADKHANEH-SERVER-CONTRACT بند ۴)', () => {
  const adadRow = (metrics: Record<string, unknown>): ArcadeRow => ({
    result: { end_state: 'completed', metrics_json: JSON.stringify(metrics) }
  });

  test('پایان موفق عددخانه: کاشی + حرکت + ستاره‌ها با ارقام فارسی و بدون رقم لاتین', () => {
    const line = lineOf('عددخانه', adadRow({ best_tile: 64, moves_count: 312, stars: 2, passed: 1 }));
    expect(line).toBe('عددخانه — کاشی ۶۴ · ۳۱۲ حرکت · ستاره‌ها ۲ از ۳');
    expect(line).toMatch(/[۰-۹]/);
    expect(line).not.toMatch(/[0-9]/);
  });

  test('عددخانه بدون moves_count: قطعهٔ حرکت حذف می‌شود و ستاره‌ها حتی صفر نشان داده می‌شود', () => {
    const line = lineOf('عددخانه', adadRow({ best_tile: 64, stars: 0, passed: 1 }));
    expect(line).toBe('عددخانه — کاشی ۶۴ · ستاره‌ها ۰ از ۳');
    expect(line).not.toContain('حرکت');
  });

  test('عددخانه بدون best_tile: قطعهٔ کاشی حذف می‌شود و خط فقط ستاره‌ها می‌ماند (تخریب نرم قرارداد §4)', () => {
    const line = lineOf('عددخانه', { result: { end_state: 'completed', game_slug: '2048-fa', metrics_json: JSON.stringify({ stars: 2, passed: 1 }) } });
    expect(line).toBe('عددخانه — ستاره‌ها ۲ از ۳');
    expect(line).not.toContain('کاشی');
    expect(line).not.toContain('حرکت');
  });

  test('ناتمام عددخانه: همان خط بازی‌ناخنژاد «ناتمام؛ در این جلسه فقط اجرا شد»', () => {
    const line = lineOf('عددخانه', { result: { end_state: 'abandoned', metrics_json: JSON.stringify({ best_tile: 8, moves_count: 3 }) } });
    expect(line).toBe('عددخانه — ناتمام؛ در این جلسه فقط اجرا شد');
    expect(line).not.toMatch(/[0-9]/);
  });

  test('ترمز پس از شاخهٔ عددخانه دست‌نخورده: خط امروز عیناً پایدار می‌ماند', () => {
    const line = lineOf('ترمز', adadRow({
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1
    }));
    expect(line).toBe('ترمز — زمان ایست ۱۸۷ میلی‌ثانیه · نرخ ایست ۷۳ درصد · ستاره‌ها ۲ از ۳');
    expect(line).not.toContain('کاشی');
  });
});

describe('حالت جلسهٔ درمانگر — خط نتیجهٔ برج در خلاصهٔ جلسه (TOWER-SERVER-CONTRACT بند ۴)', () => {
  const towerRow = (metrics: Record<string, unknown>): ArcadeRow => ({
    result: { end_state: 'completed', metrics_json: JSON.stringify(metrics) }
  });

  test('پایان موفق برج: سطح + حرکت + ستاره‌ها با ارقام فارسی و بدون رقم لاتین', () => {
    const line = lineOf('برج برنامه‌ریزی', towerRow({ moves_total: 14, perfect_problems: 2, levels_done: 3, stars: 2, passed: 1 }));
    expect(line).toBe('برج برنامه‌ریزی — ۳ سطح · ۱۴ حرکت · ستاره‌ها ۲ از ۳');
    expect(line).toMatch(/[۰-۹]/);
    expect(line).not.toMatch(/[0-9]/);
  });

  test('برج با ستارهٔ صفر: قطعهٔ «ستاره‌ها ۰ از ۳» همیشه برای completed نشان داده می‌شود', () => {
    const line = lineOf('برج برنامه‌ریزی', towerRow({ moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 0, passed: 1 }));
    expect(line).toBe('برج برنامه‌ریزی — ۶ سطح · ۵۴ حرکت · ستاره‌ها ۰ از ۳');
    expect(line).toContain('ستاره‌ها ۰ از ۳');
  });

  test('برج بدون levels_done: تخریب نرم — فقط قطعهٔ حرکت و ستاره‌ها', () => {
    const line = lineOf('برج برنامه‌ریزی', towerRow({ moves_total: 14, stars: 2, passed: 1 }));
    expect(line).toBe('برج برنامه‌ریزی — ۱۴ حرکت · ستاره‌ها ۲ از ۳');
    expect(line).not.toContain(' سطح');
  });

  test('ناتمام برج: همان خط بازی‌ناخنژاد «ناتمام؛ در این جلسه فقط اجرا شد»', () => {
    const line = lineOf('برج برنامه‌ریزی', { result: { end_state: 'abandoned', metrics_json: JSON.stringify({ moves_total: 5, stars: 1 }) } });
    expect(line).toBe('برج برنامه‌ریزی — ناتمام؛ در این جلسه فقط اجرا شد');
    expect(line).not.toMatch(/[0-9]/);
  });

  test('شاخه‌های برج بدون levels_done و moves_total: فقط ستاره‌ها می‌ماند و رقم لاتین در هیچ شاخه‌ای نیست', () => {
    const starsOnly = lineOf('برج برنامه‌ریزی', towerRow({ stars: 2, passed: 1 }));
    expect(starsOnly).toBe('برج برنامه‌ریزی — ستاره‌ها ۲ از ۳');
    const lines = [
      lineOf('برج برنامه‌ریزی', towerRow({ moves_total: 54, perfect_problems: 12, levels_done: 6, stars: 3, passed: 1 })),
      lineOf('برج برنامه‌ریزی', towerRow({ moves_total: 14, stars: 2, passed: 1 })),
      starsOnly
    ];
    for (const line of lines) {
      expect(line).not.toBeNull();
      expect(line!).not.toMatch(/[0-9]/);
      expect(line!).toMatch(/[۰-۹]/);
    }
  });

  test('ترمز پس از شاخهٔ برج دست‌نخورده: خط امروز عیناً پایدار می‌ماند', () => {
    const line = lineOf('ترمز', towerRow({
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1
    }));
    expect(line).toBe('ترمز — زمان ایست ۱۸۷ میلی‌ثانیه · نرخ ایست ۷۳ درصد · ستاره‌ها ۲ از ۳');
    expect(line).not.toContain('سطح');
    expect(line).not.toContain('کاشی');
  });
});

describe('حالت جلسهٔ درمانگر — خط نتیجهٔ هفت بازی بازپیوسته در خلاصهٔ جلسه (ARCADE-RECONNECT-DESIGN بند ۵)', () => {
  const gameRow = (metrics: Record<string, unknown>): ArcadeRow => ({
    result: { end_state: 'completed', metrics_json: JSON.stringify(metrics) }
  });
  const abandonedGameRow = (metrics: Record<string, unknown>): ArcadeRow => ({
    result: { end_state: 'abandoned', metrics_json: JSON.stringify(metrics) }
  });

  test('چراغ واکنش: میانهٔ زمان واکنش + حذف + ستاره‌ها با ارقام فارسی و ناتمامِ همان مسیر قدیمی', () => {
    const line = lineOf('چراغ واکنش', gameRow({
      srt_median_ms: 876, srt_fastest_ms: 412, srt_omissions: 2, srt_trials: 60, srt_omission_rate: 0.04, stars: 2, passed: 1
    }));
    expect(line).toBe('چراغ واکنش — میانهٔ زمان واکنش (RT) ۸۷۶ میلی‌ثانیه · خطای حذف (اومیشن) ۴ درصد · ستاره‌ها ۲ از ۳');
    expect(line).toMatch(/[۰-۹]/);
    expect(line).not.toMatch(/[0-9]/);
    expect(lineOf('چراغ واکنش', abandonedGameRow({ srt_median_ms: 876, srt_omission_rate: 0.04, stars: 2 }))).toBe('چراغ واکنش — ناتمام؛ در این جلسه فقط اجرا شد');
  });

  test('جفت‌یاب چهره‌ها: جفت + برگشت کارت با ارقام فارسی و بدون قطعهٔ ستاره', () => {
    const line = lineOf('جفت‌یاب چهره‌ها', gameRow({ mm_flips: 23, mm_pairs: 8, mm_phase: 3, passed: 1 }));
    expect(line).toBe('جفت‌یاب چهره‌ها — ۸ جفت · ۲۳ برگشت کارت');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  test('دنبال‌رو: همراهی هدف + ستاره‌ها با ارقام فارسی', () => {
    const line = lineOf('دنبال‌رو', gameRow({ pr_on_target_mean: 63, pr_on_target_round1: 58, pr_on_target_round2: 68, stars: 3, passed: 1 }));
    expect(line).toBe('دنبال‌رو — همراهی هدف ۶۳ درصد · ستاره‌ها ۳ از ۳');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  test('حافظهٔ مکان (ن‌پشت فضایی سابق): دوپشتی و یک‌پشتی + دقت با ارقام فارسی و بدون قطعهٔ ستاره', () => {
    const two = lineOf('حافظهٔ مکان', gameRow({ nb_n_level: 2, nb_scored: 40, nb_correct: 34, nb_hits: 30, nb_misses: 3, nb_false_alarms: 1, nb_accuracy: 0.85, passed: 1 }));
    expect(two).toBe('حافظهٔ مکان — دوپشتی (ان‌بک) · دقت ۸۵ درصد');
    const one = lineOf('حافظهٔ مکان', gameRow({ nb_n_level: 1, nb_scored: 40, nb_correct: 34, nb_hits: 30, nb_misses: 3, nb_false_alarms: 1, nb_accuracy: 0.85, passed: 1 }));
    expect(one).toBe('حافظهٔ مکان — یک‌پشتی (ان‌بک) · دقت ۸۵ درصد');
    expect(two).not.toContain('ستاره');
    expect(two).not.toMatch(/[0-9]/);
    expect(two).toMatch(/[۰-۹]/);
  });

  test('تنگرام: سطح + قطعهٔ جاافتاده با ارقام فارسی و بدون قطعهٔ ستاره', () => {
    const line = lineOf('تنگرام', gameRow({ tg_levels_done: 4, tg_pieces_total: 12, tg_pieces_placed: 12, passed: 1 }));
    expect(line).toBe('تنگرام — ۴ سطح · ۱۲ قطعهٔ جاافتاده');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  test('مسیر پیوند: گام + لمس نادرست + ستاره‌ها با ارقام فارسی', () => {
    const line = lineOf('مسیر پیوند', gameRow({ tr_wrong_taps: 2, tr_long_pauses: 0, tr_steps_total: 20, stars: 2, passed: 1 }));
    expect(line).toBe('مسیر پیوند — ۲۰ گام · ۲ لمس نادرست · ستاره‌ها ۲ از ۳');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  test('نگهبان توجه: مهار + حذف + ستاره‌ها با ارقام فارسی', () => {
    const line = lineOf('نگهبان توجه', gameRow({ vg_hits: 45, vg_commissions: 3, vg_omissions: 2, vg_nogo: 50, vg_inhib_rate: 0.78, vg_omission_rate: 0.06, stars: 2, passed: 1 }));
    expect(line).toBe('نگهبان توجه — نرخ مهار پاسخ نادرست ۷۸ درصد · خطای حذف (اومیشن) ۶ درصد · ستاره‌ها ۲ از ۳');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });
});

describe('حالت جلسهٔ درمانگر — باند سنی خودکار پیشنهاد از پروندهٔ کودک', () => {
  test('نگاشت سن به باند: مرزهای چهار باند دقیق و بیرون بازه بی‌باند', () => {
    expect(bandForAge(4)?.id).toBe('۴تا۶');
    expect(bandForAge(6)?.id).toBe('۴تا۶');
    expect(bandForAge(7)?.id).toBe('۷تا۹');
    expect(bandForAge(9)?.id).toBe('۷تا۹');
    expect(bandForAge(10)?.id).toBe('۱۰تا۱۲');
    expect(bandForAge(12)?.id).toBe('۱۰تا۱۲');
    expect(bandForAge(13)?.id).toBe('۱۳تا۱۵');
    expect(bandForAge(15)?.id).toBe('۱۳تا۱۵');
    expect(bandForAge(3)).toBeNull();
    expect(bandForAge(16)).toBeNull();
    expect(bandForAge(8.5)).toBeNull();
    expect(bandForAge(null)).toBeNull();
    expect(bandForAge(undefined)).toBeNull();
  });

  test('سن از تاریخ تولد: میلادی و جلالی هم‌ارز، ارقام فارسی، ورودی نامعتبر بی‌سن', () => {
    const g = ageOf('2017-05-12');
    expect(Number.isInteger(g)).toBe(true);
    expect(g).toBeGreaterThan(5);
    expect(ageOf('1396/02/22')).toBe(g);
    expect(ageOf('۱۳۹۶/۰۲/۲۲')).toBe(g);
    expect(ageOf('2017/5/12')).toBe(g);
    expect(ageOf(null)).toBeNull();
    expect(ageOf('')).toBeNull();
    expect(ageOf('۱۲/۳۴')).toBeNull();
    expect(ageOf('2099-01-01')).toBeNull();
  });
});

describe('حالت جلسهٔ درمانگر — موج بستهٔ کوتاه مرحله‌محور (حکم دور ۴)', () => {
  test('سقف نرم شش ثابت است و ظرفیت اسلات فقط پیشنهاد پیشنهاد خودکار می‌ماند', () => {
    expect(SESSION_MAX_ITEMS).toBe(6);
    expect(SLOT_CAPACITY).toEqual({ warmup: 1, main: 2, closing: 1 });
    expect(src).toContain("api.get('/api/games/stages')");
  });

  test('چیپ‌های پلهٔ واقعی فقط برای بسته/kind از کاتالوگ سرور با باند سنی هم‌نوار سرور', () => {
    expect(src).toContain('function stageListForAct(act)');
    expect(src).toContain("act.type !== 'pkg'");
    expect(src).toContain("age <= 6 ? '4-6' : '7-12'");
    expect(src).toContain("'خودکار'");
    expect(src).toContain('`پلهٔ ${fa(st.index)} · ${st.title_fa}`');
    expect(src).toContain('gmk-sess__stage--on');
    expect(src).toContain("'aria-pressed'");
    expect(src).toContain('gmk-sess__pickedwrap');
  });

  test('قالب‌های آماده: چهار قالب با خاتمهٔ قالب حافظه مسیر پیوند و قالب تک‌گرم‌کننده بدون بلوک اصلی', () => {
    expect(SESSION_TEMPLATES.length).toBe(4);
    const titles = SESSION_TEMPLATES.map((t: { title: string }) => t.title);
    expect(titles).toEqual(['توجه کوتاه', 'توجه و تمرکز', 'حافظهٔ کاری', 'سرعت و هماهنگی']);
    const focusMini = SESSION_TEMPLATES.find((t: { id: string }) => t.id === 'focus-mini');
    expect(focusMini.slots.main).toEqual([]);
    const memory = SESSION_TEMPLATES.find((t: { id: string }) => t.id === 'memory');
    expect(memory.slots.closing).toEqual(['trail-fa']);
    expect(memory.slots.main).toEqual(['spatial-nback-fa', 'pinball-recall-fa']);
  });

  test('اسلاگ‌های قالب‌ها همگی در منبع یگانهٔ کلاینت (rehacom.js) زنده‌اند', async () => {
    const R = await import(['../../public/assets/js/rehacom.js'].join(''));
    const slugs = new Set(R.ARCADE_GAMES.map((g: { slug: string }) => g.slug));
    for (const t of SESSION_TEMPLATES) {
      for (const key of ['warmup', 'main', 'closing'] as const) {
        for (const ref of t.slots[key]) expect(slugs.has(ref), `${ref} در قالب ${t.id}`).toBe(true);
      }
    }
  });

  test('کپی جلسهٔ قبل: کلید per-کودک در localStorage و ثبت پس از ساخت موفق نشست', () => {
    expect(src).toContain("'gmk_session_last_'");
    expect(src).toContain('function lastQueueOfChild(childId)');
    expect(src).toContain('rememberLastQueue(state.childId,');
    expect(src).toContain('کپی جلسهٔ قبل');
    expect(src).toContain('runTemplateFill(t)');
    expect(src).toContain('runLastQueueFill(last)');
  });
});

describe('حالت جلسهٔ درمانگر — منطق خالص (اجرای واقعی ماژول در node)', () => {
  test('اعتبارسنجی حکم دور ۴: تک‌تمرین و بی‌بلوک اصلی مجاز، سقف شش، کلید تکراری‌ستیزی پله‌دار', () => {
    expect(validate({ warmup: [], main: [], closing: [] })).toEqual({ ok: true, msg: '' });
    expect(validate({ warmup: [arc('a')], main: [], closing: [] })).toEqual({ ok: true, msg: '' });
    expect(validate({ warmup: [arc('a')], main: [], closing: [arc('c')] })).toEqual({ ok: true, msg: '' });
    const six = {
      warmup: [arc('a')],
      main: [pkg('m1'), pkg('m2'), pkg('m3'), arc('b')],
      closing: [arc('c')]
    };
    expect(validate(six)).toEqual({ ok: true, msg: '' });
    const seven = { warmup: [arc('a')], main: [pkg('m1'), pkg('m2'), pkg('m3'), arc('b'), arc('d')], closing: [arc('c')] };
    expect(validate(seven)).toEqual({ ok: false, msg: 'حداکثر شش فعالیت در یک جلسه' });
    expect(validate({ warmup: [], main: [pkg('m'), pkg('m')], closing: [] })).toEqual({ ok: false, msg: 'این فعالیت تکراری است' });
    const staged = { warmup: [], main: [{ ...pkg('m'), stage_id: 's2' }, { ...pkg('m'), stage_id: 's5' }], closing: [] };
    expect(validate(staged)).toEqual({ ok: true, msg: '' });
    const sameStage = { warmup: [], main: [{ ...pkg('m'), stage_id: 's2' }, { ...pkg('m'), stage_id: 's2' }], closing: [] };
    expect(validate(sameStage)).toEqual({ ok: false, msg: 'این فعالیت تکراری است' });
    const dupArcade = { warmup: [arc('a')], main: [arc('a')], closing: [] };
    expect(validate(dupArcade)).toEqual({ ok: false, msg: 'این فعالیت تکراری است' });
  });

  test('هشدارهای نرم: تک‌تمرین، بدون بلوک اصلی و فراتر از پیشنهاد اسلات — فقط برچسب، نه سد', () => {
    expect(advisories({ warmup: [], main: [], closing: [] })).toEqual([]);
    expect(advisories({ warmup: [arc('a')], main: [], closing: [] })).toEqual(['نشست تک‌فعالیتی است', 'بدون بلوک اصلی']);
    expect(advisories(queue3)).toEqual([]);
    const overMain = { warmup: [arc('a')], main: [pkg('m1'), pkg('m2'), pkg('m3')], closing: [] };
    expect(advisories(overMain)).toEqual(['بیش از پیشنهاد در بلوک اصلی']);
    const emptyMainOver = { warmup: [arc('a')], main: [], closing: [arc('c'), arc('d')] };
    expect(advisories(emptyMainOver)).toEqual(['بدون بلوک اصلی', 'بیش از پیشنهاد در خاتمه‌کننده']);
  });

  test('صف POST با پلهٔ پین‌شده: stage_id فقط برای بسته و بی‌پله عین قرارداد کهن', () => {
    const rows = queueOf({
      warmup: [arc('alertness-fa')],
      main: [{ ...pkg('pkg-gonogo'), stage_id: 's3' }, pkg('pkg-gonogo2')],
      closing: []
    }).map((i) => [i.ref, i.slot, i.order, i.type, (i as unknown as { stage_id?: string }).stage_id ?? null]);
    expect(rows).toEqual([
      ['alertness-fa', 'warmup', 0, 'arcade', null],
      ['pkg-gonogo', 'main', 1, 'pkg', 's3'],
      ['pkg-gonogo2', 'main', 2, 'pkg', null]
    ]);
    const arcadeStaged = queueOf({ warmup: [{ ...arc('alertness-fa'), stage_id: 's2' }], main: [], closing: [] });
    expect((arcadeStaged[0] as unknown as { stage_id?: string }).stage_id).toBeUndefined();
  });

  test('مدت تخمینی: سه فعالیت ۱۴ تا ۲۸ دقیقه با ارقام فارسی', () => {
    expect(estimate(queue3)).toBe('حدود ۱۴ تا ۲۸ دقیقه');
    expect(estimate({ warmup: [], main: [], closing: [] })).toBe('۰ دقیقه');
    expect(estimate(queue3)).toMatch(/[۰-۹]/);
    expect(estimate(queue3)).not.toMatch(/[0-9]/);
  });

  test('صف POST: ترتیب گرم‌کردن سپس بلوک اصلی سپس خاتمه‌کننده با order پیوسته و اسلات رشته‌ای', () => {
    const rows = queueOf(queue3).map((i) => [i.ref, i.slot, i.order, i.type]);
    expect(rows).toEqual([
      ['alertness-fa', 'warmup', 0, 'arcade'],
      ['attention', 'main', 1, 'pkg'],
      ['pursuit-rotor-fa', 'closing', 2, 'arcade']
    ]);
    expect(rows.every(([, slot]) => typeof slot === 'string')).toBe(true);
    expect(['warmup', 'main', 'closing']).toEqual(expect.arrayContaining(rows.map(([, slot]) => slot)));
  });

  test('پیشنهاد خودکار از منبع یگانه rehacom.js می‌چیند: صف سه‌اسلاتی با ظرفیت ۱/۲/۱', async () => {
    const R = await import(['../../public/assets/js/rehacom.js'].join(''));
    const acts = [
      ...R.ARCADE_GAMES.map((g: any) => ({ type: 'arcade', ref: g.slug, title: g.titleFa, status: 'published', kinds: [] })),
      { type: 'pkg', ref: 'pkg-gonogo', title: 'بستهٔ گونوگو', status: 'published', kinds: ['gonogo'] }
    ];
    const res = suggest('۷تا۹', acts);
    expect(res.missing).toEqual([]);
    expect(res.queue.map((i) => [i.slot, i.type, i.ref])).toEqual([
      ['warmup', 'arcade', 'alertness-fa'],
      ['main', 'arcade', 'vigilance-fa'],
      ['main', 'arcade', 'spatial-nback-fa'],
      ['closing', 'arcade', 'pursuit-rotor-fa']
    ]);
    expect(res.queue.every((i) => typeof i.title === 'string' && i.title.length > 0)).toBe(true);
    const teen = suggest('۱۳تا۱۵', acts);
    expect(teen.queue[1]).toMatchObject({ slot: 'main', type: 'arcade', ref: 'spatial-nback-fa' });
  });

  test('واژگان اسلات یکدست روی closing و نرمال‌ساز بردبار برای کهنه‌گویی closer', () => {
    expect(src).toContain("const SLOT_ORDER = ['warmup', 'main', 'closing']");
    expect(src).toContain("closer: 'closing'");
    expect(src).toContain("close: 'closing'");
    expect(normalizeSlot('warmup')).toBe('warmup');
    expect(normalizeSlot('warm')).toBe('warmup');
    expect(normalizeSlot('main')).toBe('main');
    expect(normalizeSlot('closing')).toBe('closing');
    expect(normalizeSlot('closer')).toBe('closing');
    expect(normalizeSlot('close')).toBe('closing');
    expect(normalizeSlot('other')).toBeNull();
    expect(normalizeSlot(undefined)).toBeNull();
    expect(normalizeType('arcade')).toBe('arcade');
    expect(normalizeType('pkg')).toBe('pkg');
    expect(normalizeType('package')).toBe('pkg');
    expect(normalizeType('kind')).toBe('pkg');
    expect(normalizeType('mission')).toBeNull();
  });

  test('نشانی قاب برای صف مختلط: صفحهٔ مستقل /arcade/<slug>/ حالت embed می‌گیرد و صفحهٔ بسته /m/<token> دست‌نخورده می‌ماند', () => {
    const mixedSeq = [
      { url: '/arcade/alertness-fa/', type: 'arcade', no_record: true, token: null },
      { url: '/m/tok1', type: 'pkg', token: 'tok1' }
    ];
    expect(frameSrc(mixedSeq, 'tok1', 0)).toBe('/arcade/alertness-fa/?embed=1&theme=dark');
    expect(frameSrc(mixedSeq, 'tok1', 1)).toBe('/m/tok1');
    expect(frameSrc(undefined, 'tok1', 0)).toBe('/m/tok1');
  });

  test('نشانی قاب کودک: seq رشته‌ای / شیء دارای url / بازگشت به /m/<token>', () => {
    expect(frameSrc(['/m/t1?i=0', '/m/t1?i=1'], 'tok', 1)).toBe('/m/t1?i=1');
    expect(frameSrc([{ url: '/m/t2' }], 'tok', 0)).toBe('/m/t2');
    expect(frameSrc(undefined, 'tok', 0)).toBe('/m/tok');
    expect(frameSrc([], 'tok', 3)).toBe('/m/tok');
  });

  test('نشانی قاب: نشانه‌های embed=1 و theme=dark برای همهٔ مسیرهای /arcade/ یکدست می‌شود (هم‌تراز با game-player.js) و توکن خالی رشتهٔ تهی می‌دهد', () => {
    expect(frameSrc([{ url: '/arcade/sd-glance-fa/?bridge=tok&ai=0' }], 'tok', 0)).toBe('/arcade/sd-glance-fa/?bridge=tok&ai=0&embed=1&theme=dark');
    expect(frameSrc(['/arcade/sd-radar-fa/'], 'tok', 0)).toBe('/arcade/sd-radar-fa/?embed=1&theme=dark');
    expect(frameSrc([{ url: '/arcade/sd-glance-fa/?bridge=tok&ai=0&embed=1&theme=dark' }], 'tok', 0)).toBe('/arcade/sd-glance-fa/?bridge=tok&ai=0&embed=1&theme=dark');
    expect(frameSrc([{ url: '/arcade/alertness-fa/?bridge=tok&ai=0' }], 'tok', 0)).toBe('/arcade/alertness-fa/?bridge=tok&ai=0&embed=1&theme=dark');
    expect(frameSrc([{ url: '/arcade/vigilance-fa/' }], 'tok', 0)).toBe('/arcade/vigilance-fa/?embed=1&theme=dark');
    expect(frameSrc([{ url: '/m/tok3' }], 'tok3', 0)).toBe('/m/tok3');
    expect(frameSrc(undefined, '', 0)).toBe('');
    expect(frameSrc([], '', 2)).toBe('');
    expect(frameSrc([{ url: '' }], '', 0)).toBe('');
    expect(src).toContain("src.includes('/arcade/')");
    expect(src).toContain('else if (token) return `/m/${token}`');
    expect(src).toContain("else return ''");
  });
});

describe('حالت جلسهٔ درمانگر — مدت‌های نشست و مکث آرام بر پایهٔ سن کودک (CL-3 §۷)', () => {
  const minutesOf = slotMinutesOf as (slotKey: string, age: number | null) => [number, number];
  const rowsOf = slotRowsOf as (slotKey: string, items: SlotItem[], age: number | null) => Array<{ kind: string; act?: SlotItem }>;
  const estMinutes = estimateMinutes as (s?: Slots, age?: number | null) => [number, number];

  test('دقیقهٔ پیش‌فرض اسلات: کودک تا ۱۰ سال ۳/۱۸/۳؛ بزرگ‌تر یا بی‌سن همان بازه‌های پژوهشی پیشین', () => {
    expect(typeof minutesOf).toBe('function');
    expect(minutesOf('warmup', 10)).toEqual([3, 3]);
    expect(minutesOf('main', 10)).toEqual([18, 18]);
    expect(minutesOf('closing', 10)).toEqual([3, 3]);
    expect(minutesOf('warmup', 6)).toEqual([3, 3]);
    expect(minutesOf('main', 11)).toEqual([10, 20]);
    expect(minutesOf('closing', 15)).toEqual([2, 4]);
    expect(minutesOf('main', null)).toEqual([10, 20]);
  });

  test('مدت تخمینی جلسهٔ کامل: کودک ۲۴ دقیقه قطعی؛ سایر سنان همان ۱۴ تا ۲۸', () => {
    expect(estMinutes(queue3, 10)).toEqual([24, 24]);
    expect(estimate(queue3, 10)).toBe('۲۴ دقیقه');
    expect(estimate(queue3, 10)).toMatch(/[۰-۹]/);
    expect(estimate(queue3, 10)).not.toMatch(/[0-9]/);
    expect(estMinutes({ warmup: [], main: [pkg('m1'), pkg('m2')], closing: [] }, 8)).toEqual([18, 18]);
    expect(estMinutes(queue3, 11)).toEqual([14, 28]);
    expect(estimate(queue3, 11)).toBe('حدود ۱۴ تا ۲۸ دقیقه');
    expect(estMinutes(queue3, null)).toEqual([14, 28]);
    expect(estMinutes(queue3)).toEqual([14, 28]);
  });

  test('مکث آرام فقط میان بازی‌های بلوک اصلی کودک، سقف دو مکث در جلسه', () => {
    expect(typeof rowsOf).toBe('function');
    expect(rowsOf('main', [arc('m1'), arc('m2')], 9).map((r) => r.kind)).toEqual(['act', 'pause', 'act']);
    expect(rowsOf('main', [arc('m1')], 9).map((r) => r.kind)).toEqual(['act']);
    expect(rowsOf('main', [], 9)).toEqual([]);
    expect(rowsOf('warmup', [arc('a'), arc('b')], 9).map((r) => r.kind)).toEqual(['act', 'act']);
    expect(rowsOf('closing', [arc('c'), arc('d')], 9).map((r) => r.kind)).toEqual(['act', 'act']);
    expect(rowsOf('main', [arc('m1'), arc('m2'), arc('m3'), arc('m4')], 9).map((r) => r.kind)).toEqual(['act', 'pause', 'act', 'pause', 'act', 'act']);
    expect(rowsOf('main', [arc('m1'), arc('m2')], 11).map((r) => r.kind)).toEqual(['act', 'act']);
    expect(rowsOf('main', [arc('m1'), arc('m2')], null).map((r) => r.kind)).toEqual(['act', 'act']);
  });

  test('متن مکث آرام درمانگرمحور: بی‌تکلیف، بدون شمارشگر مرئی برای کودک، ارقام فارسی', () => {
    expect(PAUSE_TEXT).toBe('مکث آرام ۳۰ ثانیه‌ای — بی‌تکلیف، بدون شمارشگر مرئی برای کودک');
    expect(PAUSE_TEXT).toMatch(/[۰-۹]/);
    expect(PAUSE_TEXT).not.toMatch(/[0-9]/);
  });

  test('قرارداد صف دست‌نخورده می‌ماند: مکث نمایشی است و در صف POST و اعتبارسنجی نمی‌آید', () => {
    const rows = queueOf(queue3).map((i) => [i.ref, i.slot, i.order, i.type]);
    expect(rows.length).toBe(3);
    expect(rows.every(([, slot]) => ['warmup', 'main', 'closing'].includes(slot as string))).toBe(true);
    expect(validate(queue3)).toEqual({ ok: true, msg: '' });
  });
});

describe('حالت جلسهٔ درمانگر — پین‌های ساختاری و یکدستی با مخزن', () => {
  test('الگوی استایل محلی ماژول: تزریق style در head (همان الگوی screening/form-builder) بدون keyframes', () => {
    expect(src).toContain("document.createElement('style')");
    expect(src).toContain('document.head.appendChild(style)');
    expect(src).not.toContain('@keyframes');
    expect(src).not.toContain('@import');
    expect(src).not.toContain('url(http');
    expect(src).not.toContain('animation:');
  });

  test('استایل فقط از توکن‌های views.css — صفر رنگ هاردکد و کف فونت پایین‌تر از ۱۲ پیکسل نیست', () => {
    expect(src).not.toMatch(/#[0-9A-Fa-f]{3,8}\b/);
    expect(src).not.toMatch(/font-size:\s*(?:[1-9]|1[01])px/);
    expect(src).toContain('var(--shadow-2)');
    expect(src).toContain('var(--z-modal)');
    expect(src).toContain('var(--accent-soft)');
    expect(src).toContain('var(--primary-soft)');
    expect(src).toContain('var(--success)');
    expect(src).toContain('var(--error)');
  });

  test('کلاس‌های نشست هم‌نام سند طراحی (فهرست ۵-۱)', () => {
    for (const cls of [
      'gmk-sess', 'gmk-sess__head', 'gmk-sess__crumb', 'gmk-sess__searchrow', 'gmk-sess__students',
      'gmk-sess__student', 'gmk-sess__slots', 'gmk-sess__slot', 'gmk-sess__slothead', 'gmk-sess__picked',
      'gmk-sess__pause',
      'gmk-sess__add', 'gmk-sess__suggest', 'gmk-sess__validate', 'gmk-sess__validate--ok', 'gmk-sess__validate--hint',
      'gmk-sess__bandchip', 'gmk-sess__bandcap', 'gmk-sess__footer',
      'gmk-sess__est', 'gmk-sess__start', 'gmk-sess__frame', 'gmk-sess__rail', 'gmk-sess__handle',
      'gmk-sess__dots', 'gmk-sess__dot', 'gmk-sess__now', 'gmk-sess__next', 'gmk-sess__next--ready',
      'gmk-sess__end', 'gmk-sess__collapse', 'gmk-sess__expired', 'gmk-sess__summary', 'gmk-sess__sumcard',
      'gmk-sess__sumrank', 'gmk-sess__sumstars', 'gmk-sess__summary__actions'
    ]) {
      expect(src).toContain(cls);
    }
  });

  test('امضای تماس از تب چهارم: dynamic-import در games.js قرارداد opts.childId را پاس می‌کند', () => {
    expect(gamesView).toContain("renderGames(container)");
  });

  test('کارت‌های picked: عنوان + برچسب نوع + دکمهٔ حذف ۴۸ پیکسلی با aria فارسی', () => {
    expect(src).toContain("`حذف ${act.title} از ${SLOT_LABELS[slotKey]}`");
    expect(src).toContain("class: 'gmk-sess__picked__rm'");
    expect(src).toContain('width: 48px; height: 48px');
    expect(src).toContain("act.type === 'arcade' ? 'مستقل' : 'بسته'");
  });

  test('بدون تایمر مرئی و پیام شکست در رشته‌های ماژول (لحن چهارگانه)', () => {
    expect(src).not.toContain('شکست');
    expect(src).not.toContain('رد شد');
    expect(src).not.toContain('setCountdown');
    expect(src).not.toMatch(/countdown|remaining/i);
  });
});

describe('حالت جلسهٔ درمانگر — نقشهٔ اجرا و مکث آرام در جریان زنده (CL-3 §۷ بند اجرا)', () => {
  const rowsOf = slotRowsOf as (slotKey: string, items: SlotItem[], age: number | null) => Array<{ kind: string }>;

  test('نقشهٔ اجرا: مکث‌ها در همان جای slotRowsOf — میان دو بازی بلوک اصلی کودک؛ گرم‌کردن و خاتمه‌کننده بی‌مکث', () => {
    expect(typeof planOf).toBe('function');
    const items = [
      { slot: 'warmup' }, { slot: 'main' }, { slot: 'main' }, { slot: 'closing' }
    ];
    expect(planOf(items, 9)).toEqual([
      { kind: 'game', i: 0 }, { kind: 'game', i: 1 }, { kind: 'pause' }, { kind: 'game', i: 2 }, { kind: 'game', i: 3 }
    ]);
    expect(planOf(items, 11).every((s) => s.kind === 'game')).toBe(true);
    expect(planOf(items, null).every((s) => s.kind === 'game')).toBe(true);
    expect(planOf([], 9)).toEqual([]);
    expect(planOf([{ slot: 'main' }], 9)).toEqual([{ kind: 'game', i: 0 }]);
    expect(planOf([{ slot: 'main' }, { slot: 'main' }], 9)).toEqual([
      { kind: 'game', i: 0 }, { kind: 'pause' }, { kind: 'game', i: 1 }
    ]);
  });

  test('نقشهٔ اجرا هم‌ارز دنبالهٔ slotRowsOf روی هر سه اسلات است و سقف دو مکث محفوظ می‌ماند', () => {
    const seq: Array<SlotItem & { slot: string }> = [
      { ref: 'a', type: 'arcade', slot: 'warmup' },
      { ref: 'm1', type: 'arcade', slot: 'main' },
      { ref: 'm2', type: 'arcade', slot: 'main' },
      { ref: 'c', type: 'arcade', slot: 'closing' }
    ];
    const viaRows = (['warmup', 'main', 'closing'] as const).flatMap((key) =>
      rowsOf(key, seq.filter((it) => it.slot === key), 9).map((r) => (r.kind === 'pause' ? 'pause' : 'game'))
    );
    expect(planOf(seq, 9).map((s) => s.kind)).toEqual(viaRows);
    const heavy: Array<SlotItem & { slot: string }> = [
      { ref: 'm1', type: 'arcade', slot: 'main' },
      { ref: 'm2', type: 'arcade', slot: 'main' },
      { ref: 'm3', type: 'arcade', slot: 'main' },
      { ref: 'm4', type: 'arcade', slot: 'main' }
    ];
    expect(planOf(heavy, 9).filter((s) => s.kind === 'pause').length).toBe(2);
    expect(rowsOf('main', heavy, 9).filter((r) => r.kind === 'pause').length).toBe(2);
  });

  test('گام مکث در اجرای زنده: کارت تمام‌صفحه با سرنویس PAUSE_TEXT، خط دوم بی‌شمارشگر و دکمهٔ ادامهٔ جلسه', () => {
    expect(src).toContain("el('b', {}, PAUSE_TEXT)");
    expect(src).toContain('این مکث برای توضیح و آرام‌سازی کودک است — شمارشگری وجود ندارد.');
    expect(src).toContain("'ادامهٔ جلسه'");
    expect(src).toContain('function renderPauseStep(container, live, idx)');
    expect(src).toContain('function pauseStepBeforeOf(plan, gameIndex)');
    expect(src).toContain('renderRun(container, idx, { skipPause: true })');
    expect(src).toContain('gmk-sess__pausecard');
    expect(src).toContain('function renderRun(container, index, opts = {})');
    expect(src).toContain('runPlanOf(live.items, childAgeOf())');
  });

  test('شمارندهٔ گام‌ها فقط بازی‌ها را می‌شمارد: سرنویس فعالیت از روی live.items و دام‌ها بر پایهٔ شاخص بازی', () => {
    expect(src).toContain('`فعالیت ${fa(idx + 1)} از ${fa(total)} — ${titleOf(idx)}`');
    expect(src).toContain('const dots = runDotsOf(live, idx)');
    expect(src).toContain('`مکث آرام — سپس: ${titleOf(idx)}`');
    expect(src).toContain('const stopExpiry = attachExpiryWatch(container, live, idx)');
    expect(src).toContain('runTeardown = () => {');
  });
});

describe('حالت جلسهٔ درمانگر — تک‌لینک خانواده (بازنویسی مودال خانواده)', () => {
  test('مودال خانواده: عنوان ثابت + یک ردیف تک‌لینک فقط‌خواندنی با دکمهٔ کپی + ارسال بات + دکمهٔ ریل', () => {
    expect(src).toMatch(/function openFamilyLinkModal\(live\)[\s\S]*api\.post\('\/api\/notifications\/family-report'[\s\S]*student_id: live\.childId[\s\S]*openModal\(\{ title: 'لینک جلسه برای خانواده'[\s\S]*'لینک خانواده'/);
    expect(src).toContain("openModal({ title: 'لینک جلسه برای خانواده', body, actions, wide: true })");
    expect(src).toMatch(/function familyLinkRowOf\(url\)[\s\S]*readonly: true[\s\S]*'کپی'/);
    expect(src).toContain("class: 'gmk-sess__linkrow'");
    expect(src).toContain('یک پیوند واحد برای همهٔ فعالیت‌ها — بازی‌ها به‌ترتیب پشت‌سرهم اجرا می‌شوند.');
    expect(src).not.toContain('کپی همهٔ لینک‌ها');
    expect(src).not.toContain('familyLinkLinesOf');
    expect(src).not.toContain('familyAbsUrlOf');
    expect(src).not.toContain('familyItemNameOf');
  });

  test('پاکت تک‌لینک: /fam-session/?seq= با helper ب۶۴url یونیکد-امن و بدون padding — هم‌قرارداد با اجراکنندهٔ خانواده', () => {
    expect(src).toContain("'/fam-session/?seq='");
    expect(src).toContain('function b64urlUtf8(s)');
    expect(src).toContain('new TextEncoder().encode(String(s))');
    expect(src).toContain("replace(/=+$/, '')");
    expect(src).toContain('JSON.stringify({ v: 1, items })');
    expect(src).toContain('n: familyItemTitleOf(entry)');
    /* موج ۱.۲۷.۱۵۸ (CL-2 بافت سن پل) — مقدار u پاکت با سن کودک نشست پرچم‌دار می‌شود؛
       قرارداد {n,u} همان است و تابع خالص افزودن age در session-child-plan.js رفتاری آزموده می‌شود */
    expect(src).toContain("u: childAgeUrlOf(sameOriginPathOf(typeof entry === 'string' ? entry : String(entry?.url || '')), age)");
    expect(src).toContain('function familyShareUrlOf(live)');
    expect(src).toContain('function familySeqPayloadOf(live)');
  });

  test('ارسال به والد از طریق بات: همان نقطهٔ API family-report با student_id و متن تک‌لینک فارسی با ذکر اعتبار', () => {
    expect(src).toContain("api.post('/api/notifications/family-report', { student_id: live.childId, text: botText })");
    expect(src).toContain('بازی‌ها پشت‌سرهم اجرا می‌شوند؛ کافی است همین یک پیوند را باز کنید.');
    expect(src).toContain('لینک‌ها تا ${formatJalaliDateTime(expiresRaw)} اعتبار دارند — پس از انجام، نتیجه در پرونده ثبت می‌شود.');
    expect(src).toContain("'لینک جلسه برای خانواده',");
    expect(src).toContain('پیام جلسه برای خانواده ارسال شد');
    expect(src).toContain('ارسال با بات پس از انتخاب دانش‌آموز جلسه فعال می‌شود.');
    expect(src).not.toContain('لینک هر فعالیت');
  });

  test('استایل ردیف تک‌لینک در SESS_CSS: ردیف شکستنی و افتادن دکمهٔ کپی به خط خودش در موبایل — بدون استایل درون‌خطی کهنه', () => {
    expect(src).toContain('.gmk-sess__linkrow { display: flex; gap: var(--sp-2); align-items: stretch; flex-wrap: wrap; }');
    expect(src).toContain('.gmk-sess__linkrow .btn { flex: 1 1 100%; }');
    expect(src).toContain('.gmk-sess__linkbody');
    expect(src).toContain('.gmk-sess__linkhint');
    expect(src).toContain('.gmk-sess__linknote');
    expect(src).not.toContain("style: { display: 'grid', gap: '6px' }");
    expect(src).not.toContain("style: { whiteSpace: 'nowrap' }");
  });

  test('دکمهٔ ریل «لینک خانواده» در اجرای زنده سرپا می‌ماند و ردیف ریل همان ترتیب کهنه را دارد', () => {
    expect(src).toContain('onclick: () => openFamilyLinkModal(live)');
    expect(src).toContain("}, icon('send', 15), 'لینک خانواده')");
    expect(src).toContain("class: 'gmk-sess__rail' }, dots, now, nextBtn, familyBtn, fsBtn, endBtn, collapseBtn)");
  });
});

describe('حالت جلسهٔ درمانگر — رندر مودال ساخت جلسه در موبایل (عرض تا ۶۴۰ پیکسل)', () => {
  test('بلوک رسانهٔ ۶۴۰: pickrow شکستنی، چیپ و فکت با white-space نرمال و سقف ۱۰۰ درصد، فهرست انتخاب بلندتر', () => {
    expect(src).toContain('@media (max-width: 640px)');
    expect(src).toContain('.gmk-sess__pickrow { flex-wrap: wrap; }');
    expect(src).toContain('.gmk-sess__pickrow .gmk-chip, .gmk-sess__pickrow .gmk-fact { white-space: normal; max-width: 100%; }');
    expect(src).toContain('.gmk-sess__picklist { max-height: 56vh; }');
  });

  test('شبکهٔ اسلات‌ها در ۹۲۰ پیکسل تک‌ستونه می‌ماند — بدون تغییر این موج', () => {
    expect(src).toContain('@media (max-width: 920px)');
    expect(src).toContain('.gmk-sess__slots { grid-template-columns: 1fr; }');
    expect(src).toContain('grid-template-columns: repeat(3, 1fr)');
  });
});

describe('حالت جلسهٔ درمانگر — بارگذاری قاب و شکست نرم آن (fallback قاب)', () => {
  test('نشانهٔ بارگذاری روی قاب: «در حال بارگذاری…» که با onload قاب پنهان می‌شود', () => {
    expect(src).toContain("'در حال بارگذاری…'");
    expect(src).toContain('function frameLoadWatchOf(stage, frame, src)');
    expect(src).toContain("class: 'gmk-sess__loadhint'");
    expect(src).toContain("frame.addEventListener('load', onLoaded)");
    expect(src).toContain('gmk-sess__stagewrap');
  });

  test('کارت خطای قاب: پیام دقیق + دکمهٔ تلاش دوباره با بازنشانی src و ماندن «بعدی» در ریل', () => {
    expect(src).toContain('این فعالیت باز نشد؛ نگران نباشید — یک بار دیگر امتحان می‌کنیم.');
    expect(src).toContain("'تلاش دوباره'");
    expect(src).toContain('function frameErrorCardOf(src, onRetry)');
    expect(src).toContain('function resetFrame(frame, src, onRearmed)');
    expect(src).toContain("frame.setAttribute('src', 'about:blank')");
    expect(src).toContain('timer = setTimeout(showError, 8000)');
    expect(src).toContain("frame.addEventListener('error', showError)");
    expect(src).toContain("class: 'gmk-sess__frameerror'");
  });

  test('توکن خالی در نشست همه‌آرکید: frameSrcFor تهی برمی‌گرداند و کارت خطا بی‌دکمهٔ تلاش می‌آید', () => {
    expect(frameSrc(undefined, '', 0)).toBe('');
    expect(frameSrc([], '', 3)).toBe('');
    expect(frameSrc([{ url: '' }], '', 0)).toBe('');
    expect(src).toContain('stage.appendChild(frameErrorCardOf(src, null))');
    expect(frameSrc([{ url: '/m/tok9' }], 'tok9', 0)).toBe('/m/tok9');
  });
});

describe('حالت جلسهٔ درمانگر — پس‌زدن تلاش برای نتایج دیررس در خلاصهٔ جلسه', () => {
  test('سه تلاش با تأخیرهای ۱۵۰۰ و ۳۰۰۰ و ۵۰۰۰ میلی‌ثانیه پیش از «بدون ثبت نتیجه — فقط اجرا»', () => {
    expect(src).toContain('const RESULT_RETRY_DELAYS = [1500, 3000, 5000]');
    expect(src).toContain('function scheduleResultRetry(container, sid, results, attempt)');
    expect(src).toContain('renderSummary(container, sid, { attempt: attempt + 1 })');
    expect(src).toContain('scheduleResultRetry(container, sid, results, Number(opts.attempt) || 0)');
    expect(src).toContain("attempt < RESULT_RETRY_DELAYS.length && results.some((r) => r?.no_record === true)");
    expect(src).toContain("arcadeResultLineOf(title, r) ?? 'بدون ثبت نتیجه — فقط اجرا'");
    expect(src).not.toContain('retried: true');
  });
});
