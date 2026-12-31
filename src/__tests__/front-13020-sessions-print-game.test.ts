import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const view = root('public/assets/js/views/student-profile.js');
const gameSend = root('public/assets/js/game-send.js');
const sessionType = root('public/assets/js/session-type.js');
const snapshot = root('public/assets/js/report-snapshot.js');
const dashboard = root('public/assets/js/views/dashboard.js');
const viewsCss = root('public/assets/css/views.css');
const reportTs = root('src/domain/clinical-engine/report.ts');

describe('موج ۲۰ — سیم‌کشی ارسال بازی، کارت جلسهٔ بعدی، پالایش جلسات و چاپ گزارش', () => {
  it('ارسال بازی: منوی بله گزینهٔ «بازی‌های دانش‌آموز» دارد و مودال game-send فراخوانی می‌شود', () => {
    expect(view).toContain("import { openGameSendModal } from '../game-send.js'");
    expect(view).toContain("openGameSendModal({ student, onSent: onBaleSent })");
    expect(view).toContain("'بازی‌های دانش‌آموز'");
    expect(gameSend).toContain('export async function openGameSendModal');
    expect(gameSend).toContain('export function gameSendPayload');
    expect(gameSend).toContain('export function gameSendMessageLines');
    expect(gameSend).toContain('export function describeGameResult');
    expect(gameSend).toContain('export function goalOptionGroups');
  });

  it('کارت جلسهٔ بعدی پین‌شده با CTA ارسال تمرین/بازی + خط sess-continue دست‌نخورده', () => {
    expect(view).toContain("class: 'sess-next'");
    expect(view).toContain('جلسهٔ بعدی — ${formatJalaliDateTime(grouped.next.startAt)}');
    expect(view).toContain("'ارسال بازی'");
    expect(view).toContain("'ارسال تمرین'");
    expect(view).toContain("'aria-label': 'جلسهٔ بعدی'");
    /* sess-continue قرارداد ۱.۳۰.۱۹ حفظ شده */
    expect(view).toContain("class: 'sess-continue'");
    expect(view).toContain('ادامه از جلسه قبل — ${formatJalaliDateTime(lastAppt.startAt)}');
    expect(view).toContain("'ثبت گزارش جلسه قبل'");
  });

  it('پالایش وضعیت جلسات: گروه role + aria-pressed + جدول از توابع خالص تغذیه می‌شود', () => {
    expect(view).toContain("'aria-label': 'پالایش وضعیت جلسات'");
    expect(view).toContain("'aria-pressed': String(on)");
    expect(view).toContain('groupSessions(appointments, nowMs0, noteApptIds)');
    expect(view).toContain('filterSessions(grouped.all, sessFilter, nowMs0, noteApptIds)');
    expect(view).toContain('جلسه‌ای در این پالایش نیست');
  });

  it('a11y رادیوگروه مسیر: roving tabindex + فلش‌ها + Home/End', () => {
    expect(sessionType).toContain('b.tabIndex = b.dataset.value === picked ? 0 : -1');
    expect(sessionType).toContain("ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1");
    expect(sessionType).toContain("e.key === 'End' ? opts.length - 1 : null");
  });

  it('a11y پروفایل: tabpanel/aria-controls/announce + حفظ فوکوس در repaintChrome + گارد کیبورد کارت تایم‌لاین', () => {
    expect(view).toContain("id: 'profile-tabpanel', role: 'tabpanel'");
    expect(view).toContain("setAttribute('aria-controls', 'profile-tabpanel')");
    expect(view).toContain("el('span', { class: 'sr-only', 'aria-live': 'polite' })");
    expect(view).toContain("content.setAttribute('aria-busy', 'true')");
    expect(view).toContain('const prevTab = prevFocus instanceof Element && tabBar.root.contains(prevFocus)');
    expect(view).toContain('if (e.target !== card) return;');
    expect(view).toContain('ev2.stopPropagation(); lockBtn(ev2.currentTarget');
  });

  it('حالت خطا: auxError → errorState در تب‌ها + ردیف خطای صف «امروز» با تلاش دوباره', () => {
    expect(view).toContain('async function refreshAuxData()');
    expect(view).toContain('errorState(auxError,');
    expect(dashboard).toContain('let queueError = null;');
    expect(dashboard).toContain('const loadAttention = () => {');
    expect(dashboard).toContain("گرفتن «کارهای امروز» ناموفق بود");
  });

  it('چاپ گزارش: کد کنترل اصالت روی کاغذ + بلوک امضا + جدول نشکن + تاریخ با سال + ماسک کد ملی + هدف مکتوب', () => {
    expect(snapshot).toContain("class: 'print-doc__hash'");
    expect(snapshot).toContain('کد کنترل اصالت:');
    expect(snapshot).toContain("class: 'print-doc__sign'");
    expect(snapshot).toContain('نام و امضای درمانگر:');
    expect(snapshot).toContain("class: 'card card--break'");
    expect(snapshot).toContain('function nidForPrint');
    expect(snapshot).toContain('function definitiveDateFa');
    expect(snapshot).toContain("kv('هدف مکتوب', sec.pathway?.goal ? sec.pathway.goal : null)");
    expect(snapshot).toContain("kv('سنجه پایش', m.metricTitle)");
    expect(viewsCss).toContain('#print-root .print-doc thead { display: table-header-group; }');
    expect(viewsCss).toContain('#print-root .print-doc tr { break-inside: avoid; }');
    expect(reportTs).toContain('goal: path.goal');
  });

  it('اهداف لمسی coarse ≥44px + استایل sess-next توکنی', () => {
    expect(viewsCss).toContain('.btn--sm { min-height: 44px; }');
    expect(viewsCss).toContain('.chip { min-height: 44px; }');
    expect(viewsCss).toContain('.sline__node { padding-block: var(--sp-2); }');
    expect(viewsCss).toContain('.sess-next {');
    expect(viewsCss).toContain('var(--radius-lg)');
  });
});
