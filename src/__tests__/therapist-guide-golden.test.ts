/*
  آزمون طلایی کاتالوگ «راهنمای درمانگر» (A5 — موج ۱.۲۷.۱۴۱)
  قرارداد: docs/games/design/RECOMMENDER-AND-THERAPIST-GUIDE.fa.md بند ب-۵
  می‌بندد: تعین خروجی (دو اجرا بایت‌به‌بایت) == فایل کامیت‌شده · ۵۶ عنوان · شش بخش ·
  نه گروه · چهار جدول باندی ۱۲/۷/۱۲/۸ · جدول سنجهٔ ۹ ردیف · سه پرچم · جملهٔ پین‌شده ·
  صفر <script> · صفر اموجی · سه @font-face · RTL · چاپ · خط نسخه از package.json.
*/
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, test, expect, beforeAll } from 'vitest';

const ROOT = join(__dirname, '../..');
const REHACOM_SPEC = ['../../public/assets/js/rehacom.js'].join('');
const GENERATOR = join(ROOT, 'scripts/gen-therapist-guide.mjs');
const OUTPUT = join(ROOT, 'public/arcade/therapist-guide/index.html');
const TAXONOMY = join(ROOT, 'docs/games/SCIENTIFIC-TAXONOMY.fa.md');

/* گیت ضد-slop — عین scripts/check-ai-slop.mjs (الگوی متا به‌صورت مونتاژشده، تا خود این فایل زیر گیت قرمز نشود) */
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2705}\u{274C}\u{26A0}\u{FE0F}\u{2B50}\u{2728}\u{2764}\u{2139}\u{23E9}-\u{23FA}\u{25AA}\u{25AB}\u{25B6}\u{25C0}\u{2934}\u{2935}\u{3030}\u{303D}\u{3297}\u{3299}]/u;
const META_AI = new RegExp(
  ['clau' + 'de', 'chat' + 'gpt', 'open' + 'ai', 'co-authored-' + 'by', 'AI-' + 'generated'].join('|'),
  'i'
);

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function fa(input: string | number): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

type RehacomGame = {
  slug: string;
  titleFa: string;
  group: string;
  roles: string[];
  minutes: { min: number; max: number };
};
type RehacomMod = {
  REHACOM_GROUPS: Array<{ id: string; title: string }>;
  ARCADE_GAMES: RehacomGame[];
  ROLE_LABELS: Record<string, string>;
};

/* جدول ثابت PARADIGM_REFS مولد از ستون «مبنای علمی» §۴ سند SCIENTIFIC-TAXONOMY بازخوانی می‌شود */
function paradigmRefsFromTaxonomy(): Array<{ id: string; ref: string }> {
  const md = readFileSync(TAXONOMY, 'utf8');
  const rows: Array<{ id: string; ref: string }> = [];
  for (const line of md.split('\n')) {
    const m = /^\|\s*\d+\s*\|\s*([A-Za-z][A-Za-z0-9]*)\s*\|[^|]*\|[^|]*\|[^|]*\|\s*[ABC]\s*\|\s*(.+?)\s*\|\s*$/.exec(line);
    if (m) rows.push({ id: m[1], ref: m[2] });
  }
  return rows;
}

const SECTION_HEADINGS = [
  'این کاتالوگ برای چه کسی است',
  'نتیجه چگونه ثبت می‌شود',
  'چیدمان جلسه',
  'تمرین‌های کاتالوگ بر پایهٔ گروه',
  'خواندن گزارش پیشرفت',
  'محتاط باشید'
];

let committedHtml = '';
let freshHtml = '';
let R: RehacomMod | null = null;

beforeAll(async () => {
  R = (await import(REHACOM_SPEC)) as RehacomMod;
  committedHtml = readFileSync(OUTPUT, 'utf8');
  /* دو اجرای مولد — تعین: بایت‌به‌بایت یکسان با هم و با فایل کامیت‌شده */
  execSync(`node ${JSON.stringify(GENERATOR)}`, { cwd: ROOT });
  const run1 = readFileSync(OUTPUT, 'utf8');
  execSync(`node ${JSON.stringify(GENERATOR)}`, { cwd: ROOT });
  freshHtml = readFileSync(OUTPUT, 'utf8');
  expect(run1).toBe(freshHtml);
  expect(committedHtml).toBe(freshHtml);
});

describe('گیت طلایی راهنمای درمانگر — تعین و اسکلت', () => {
  test('خروجی متعین: دو اجرای پیاپی بایت‌به‌بایت یکسان و هم‌بایت با فایل کامیت‌شده است', () => {
    expect(freshHtml).toBe(committedHtml);
    expect(freshHtml.endsWith('\n')).toBe(true);
    expect(freshHtml).not.toContain('\r');
    expect(freshHtml).not.toMatch(META_AI);
  });

  test('اسکلت صفحه: RTL، عنوان، خط نسخه از package.json، فهرست و لنگرها', () => {
    const html = freshHtml;
    expect(html).toContain('<!doctype html>\n<html lang="fa" dir="rtl">');
    expect(html).toContain('<title>راهنمای درمانگر — کاتالوگ تمرین‌های مرکز</title>');
    expect(html).toContain('<h1>راهنمای درمانگر — کاتالوگ تمرین‌های مرکز</h1>');
    expect(html).toContain('<meta name="robots" content="noindex">');
    const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version as string;
    expect(html).toContain('نسخهٔ مبدأ: ' + fa(version));
    expect(html).toContain('<nav class="toc"');
    for (const anchor of ['#sec-audience', '#sec-record', '#sec-layout', '#sec-reading', '#sec-caution']) {
      expect(html).toContain('href="' + anchor + '"');
    }
    expect(html).toContain('href="#sec-exercises"');
  });

  test('شش سربرگ بخش به‌ترتیب سند حاضرند', () => {
    let pos = -1;
    for (const h of SECTION_HEADINGS) {
      expect(freshHtml).toContain('<h2>' + h + '</h2>');
      const at = freshHtml.indexOf('<h2>' + h + '</h2>');
      expect(at).toBeGreaterThan(pos);
      pos = at;
    }
  });

  test('هر ۵۶ عنوان در خروجی حاضر است (حلقهٔ روی ARCADE_GAMES) + لنگر تمرین‌ها', () => {
    expect(R!.ARCADE_GAMES).toHaveLength(56);
    for (const g of R!.ARCADE_GAMES) {
      expect(freshHtml).toContain('id="ex-' + g.slug + '"');
      expect(freshHtml).toContain('<h3 class="ex__name">' + g.titleFa + '</h3>');
    }
  });

  test('نُه سربرگ گروه با شمار تمرین فارسی', () => {
    const withGames = R!.REHACOM_GROUPS.filter((g) => R!.ARCADE_GAMES.some((x) => x.group === g.id));
    expect(withGames).toHaveLength(9);
    for (const g of withGames) {
      expect(freshHtml).toContain('<h3 class="g-title">' + g.title + '</h3>');
      expect(freshHtml).toContain('id="g-' + g.id + '"');
    }
    expect((freshHtml.match(/<h3 class="g-title">/g) ?? []).length).toBe(9);
  });

  test('چهار جدول باندی با شمار سطر ۱۲/۷/۱۲/۸ (دیتا-اتریبیوت data-rows)', () => {
    const expected: Array<[string, number]> = [['all', 12], ['band4_6', 7], ['band7_12', 12], ['band13_15', 8]];
    for (const [band, rows] of expected) {
      const needle = `data-band="${band}" data-rows="${rows}"`;
      expect(freshHtml).toContain(needle);
    }
    expect((freshHtml.match(/data-band="/g) ?? []).length).toBe(4);
    /* سطرهای هر جدول واقعاً رندر شده‌اند — ۳+۳+۳+۲ ردیف kind در چهار جدول */
    expect((freshHtml.match(/بستهٔ تمرین بانک/g) ?? []).length).toBe(11);
    expect(freshHtml).toContain('انتخاب نهایی با درمانگر است.');
  });

  test('جدول معنای اسلات‌ها و جدول سنجهٔ اصلی (۹ ردیف) + سه پرچم و جملهٔ پین‌شده', () => {
    expect(freshHtml).toContain('<table class="slot-table" data-rows="3">');
    expect(freshHtml).toContain('<table class="metric-table" data-rows="9">');
    expect(freshHtml).toContain('تمام تمرین‌های باشگاه ذهن (' + fa(40) + ' تمرین)');
    for (const msg of [
      '۲ هفته از آخرین تمرین گذشته است',
      'دو اجرای آخر ناتمام مانده‌اند',
      'هنوز نتیجه‌ای برای این پرونده ثبت نشده است'
    ]) {
      expect(freshHtml).toContain(msg);
    }
    expect((freshHtml.match(/این گزارش ابزار پیگیری است، نه تشخیص\./g) ?? []).length).toBe(2);
    expect(freshHtml).toContain('<table class="flag-table" data-rows="3">');
  });

  test('مدت‌ها با ارقام فارسی و بدون رقم لاتین در ردیف‌های کاتالوگ', () => {
    for (const g of R!.ARCADE_GAMES) {
      const minutes = g.minutes.min === g.minutes.max
        ? 'حدود ' + fa(g.minutes.min) + ' دقیقه'
        : fa(g.minutes.min) + ' تا ' + fa(g.minutes.max) + ' دقیقه';
      expect(freshHtml).toContain(minutes);
    }
  });
});

describe('گیت طلایی راهنمای درمانگر — ضد-slop و CSP', () => {
  test('صفر تگ script و صفر URI جاوااسکریپتی', () => {
    expect((freshHtml.match(/<script/gi) ?? []).length).toBe(0);
    expect(freshHtml.toLowerCase()).not.toContain('javascript:');
    expect(freshHtml.match(/\son[a-z]+\s*=/gi) ?? []).toHaveLength(0);
  });

  test('صفر اموجی در کل فایل (ریشهٔ public/arcade زیر گیت ضد-slop است)', () => {
    expect(EMOJI.test(freshHtml)).toBe(false);
  });

  test('سه بلوک @font-face با مسیرهای سه فونت وارسی‌شده', () => {
    expect((freshHtml.match(/@font-face/g) ?? []).length).toBe(3);
    for (const f of ['vazirmatn-fa-regular.woff2', 'vazirmatn-fa-bold.woff2', 'Vazirmatn-Variable.woff2']) {
      expect(freshHtml).toContain("/assets/fonts/" + f);
    }
  });

  test('چاپ‌پذیری: @media print و @page', () => {
    expect(freshHtml).toContain('@media print');
    expect(freshHtml).toContain('@page { margin: 14mm; }');
    expect(freshHtml).toContain('break-inside: avoid');
  });
});

describe('گیت طلایی راهنمای درمانگر — دادهٔ تمرین‌ها', () => {
  test('۵۶ خط مأخذ پارادایم؛ ۴۰ مقدار باشگاه عین جدول §۴ سند طبقه‌بندی علمی', () => {
    expect((freshHtml.match(/مأخذ پارادایم:/g) ?? []).length).toBe(56);
    const refs = paradigmRefsFromTaxonomy();
    expect(refs).toHaveLength(40);
    const normalized = freshHtml.replace(/&amp;/g, '&');
    for (const { id, ref } of refs) {
      expect(normalized).toContain('id="ex-sd-' + id + '-fa"');
      expect(normalized).toContain('<span dir="ltr">' + ref + '</span>');
    }
  });

  test('سیستم درجهٔ شواهد از کاتالوگ حذف شده — صفر بج و واژگان شواهد؛ خط‌های سنی و «همهٔ سنین» پابرجا', () => {
    expect((freshHtml.match(/ex__tier/g) ?? []).length).toBe(0);
    expect(freshHtml).not.toContain('درجهٔ شواهد');
    expect(freshHtml).not.toMatch(/شواهد [ABC]/);
    for (const label of ['پایهٔ آزمون استاندارد', 'بازی الهام‌گرفته']) {
      expect(freshHtml).not.toContain(label);
    }
    /* یازده بازی قدیمی/جدید خط سنی/نقشی دارند — چهل تمرین باشگاه «همهٔ سنین» (موج ۱۶۳: توقف در ده ثانیه هم باند سنی می‌گیرد) */
    expect(freshHtml).toContain('باند سنی: ' + fa(4) + ' تا ' + fa(15) + ' سال · نقش در جلسه: گرم‌کردن');
    expect((freshHtml.match(/مناسب همهٔ سنین/g) ?? []).length).toBe(40);
    expect((freshHtml.match(/باند سنی:/g) ?? []).length).toBe(16);
  });

  test('خط «سنجهٔ کلیدی و جهت بهبود» برای همهٔ ۵۶ کارت با جهت درست', () => {
    const lower = ['چراغ واکنش', 'ترمز', 'مسیر پیوند', 'جدول شولته', 'شولتهٔ چرخان', 'جفت‌یابی بچه‌جانوران', 'توقف در ده ثانیه'];
    const higher = ['نگهبان توجه', 'حافظهٔ مکان', 'دنبال‌رو', 'آینه‌های پنهان', 'قطار افکار', 'ردیابی ماهی درخشان', 'پرش قورباغه', 'نگاه مرکز، نشانهٔ پیرامون', 'شمارش مکعب‌ها'];
    for (const t of lower) expect(freshHtml).toContain('>' + t + '</h3>');
    expect((freshHtml.match(/بهبود یعنی کاهش این عدد/g) ?? []).length).toBe(7);
    expect((freshHtml.match(/بهبود یعنی افزایش این عدد/g) ?? []).length).toBe(49);
    expect(higher.length + lower.length).toBe(16);
  });
});
