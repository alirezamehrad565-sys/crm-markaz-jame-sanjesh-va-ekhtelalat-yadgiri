import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { faDigits, decodeSeq, encodeSeq, parseSeqQuery, frameSrcForItem, stepCounterOf, railLabelOf, itemTitleOf, INTRO_TITLE, INTRO_HINT, EMPTY_MESSAGE, EXPIRED_MESSAGE, FINISH_TITLE, ACTIVITY_WORD, START_LABEL, NEXT_LABEL, END_LABEL, RESTART_LABEL, RETRY_LABEL, SKIP_LABEL } from '../../public/fam-session/fam-runner.js';

const ROOT = join(__dirname, '../..');
const runnerJs = readFileSync(join(ROOT, 'public/fam-session/fam-runner.js'), 'utf8');
const runnerHtml = readFileSync(join(ROOT, 'public/fam-session/index.html'), 'utf8');
const runnerCss = readFileSync(join(ROOT, 'public/fam-session/fam-runner.css'), 'utf8');

type SeqItem = { n: string; u: string };
type Seq = { v: number; items: SeqItem[] };

const fa = faDigits as (value: unknown) => string;
const decode = decodeSeq as (payload: string | null) => Seq | null;
const encode = encodeSeq as (seq: Seq) => string;
const parse = parseSeqQuery as (search: string) => Seq | null;
const frameOf = frameSrcForItem as (u: unknown) => string;
const counter = stepCounterOf as (index: number, total: number) => string;
const rail = railLabelOf as (index: number, total: number) => string;
const titleOf = itemTitleOf as (item: Partial<SeqItem>) => string;

const SEQ: Seq = {
  v: 1,
  items: [
    { n: 'گرم‌کردن بدن و ذهن', u: '/arcade/sd-reaction-fa/?bridge=tok123&ai=0' },
    { n: 'توجه پایدار', u: '/arcade/sd-vigilance-fa/?bridge=tok123&ai=1' },
    { n: 'حافظهٔ فعال', u: '/arcade/sd-dualTask-fa/?bridge=tok123&ai=2' },
    { n: 'آرام‌سازی پایانی', u: '/arcade/sd-reading-fa/?bridge=tok123&ai=3' }
  ]
};

function specPayload(seq: Seq): string {
  return Buffer.from(JSON.stringify(seq), 'utf8').toString('base64url');
}

function specUrl(seq: Seq): string {
  return `https://clinic.example/fam-session/?seq=${encodeURIComponent(specPayload(seq))}`;
}

describe('پاکت یکتای جلسهٔ خانواده (decodeSeq/encodeSeq — قرارداد تیم آ: base64url بدون padding از JSON UTF-8)', () => {
  it('پاکت استاندارد تیم آ با متن فارسی بی‌کم‌وکاست باز می‌شود — v=1 و مسیرهای هم‌مبدأ', () => {
    const decoded = decode(specPayload(SEQ));
    expect(decoded).not.toBeNull();
    expect(decoded?.v).toBe(1);
    expect(decoded?.items).toEqual(SEQ.items);
  });

  it('گردش کامل: encodeSeq روی خروجی decodeSeq همان رشتهٔ base64url را بازمی‌سازد', () => {
    const payload = specPayload(SEQ);
    expect(encode(decode(payload) as Seq)).toBe(payload);
  });

  it('نشانی یگانهٔ خانواده از سر تا ته باز می‌شود — ?seq= با encodeURIComponent', () => {
    const url = specUrl(SEQ);
    expect(url).toContain('/fam-session/?seq=');
    const decoded = parse(url.slice(url.indexOf('?')));
    expect(decoded?.items.map((item) => item.u)).toEqual(SEQ.items.map((item) => item.u));
    expect(decoded?.items.map((item) => item.n)).toEqual(SEQ.items.map((item) => item.n));
  });

  it('پاکت خراب/خالی/خارج از قرارداد → null بدون پرتاب خطا', () => {
    expect(decode('')).toBeNull();
    expect(decode('   ')).toBeNull();
    expect(decode(null)).toBeNull();
    expect(decode('not-base64!')).toBeNull();
    expect(parse('?other=1')).toBeNull();
    expect(parse('?seq=')).toBeNull();
    expect(parse('')).toBeNull();
  });

  it('اعتبارسنجی قرارداد: v≠۱، items خالی، u خالی یا خارج از ریشهٔ هم‌مبدأ → null', () => {
    const wrap = (json: string) => Buffer.from(json, 'utf8').toString('base64url');
    expect(decode(wrap('{"v":2,"items":[{"n":"x","u":"/a/"}]}'))).toBeNull();
    expect(decode(wrap('{"v":1,"items":[]}'))).toBeNull();
    expect(decode(wrap('{"v":1,"items":[{"n":"x","u":""}]}'))).toBeNull();
    expect(decode(wrap('{"v":1,"items":[{"n":"x","u":"https://evil.example/g/"}]}'))).toBeNull();
    expect(decode(wrap('{"v":1,"items":[{"n":"x","u":"javascript:alert(1)"}]}'))).toBeNull();
    expect(decode(wrap('{"v":1}'))).toBeNull();
    expect(decode(wrap('null'))).toBeNull();
    expect(decode(wrap('"just-a-string"'))).toBeNull();
  });

  it('سقف چهار اسلات: بیشتر از چهار مورد → چهار مورد نخست (گرم‌کردن ۱ / اصلی ۲ / پایانی ۱)', () => {
    const big: Seq = {
      v: 1,
      items: Array.from({ length: 6 }, (_, i) => ({ n: `تمرین ${fa(i + 1)}`, u: `/arcade/g${fa(i + 1)}/` }))
    };
    const decoded = decode(specPayload(big));
    expect(decoded?.items).toHaveLength(4);
  });

  it('پاکت با padding همنیم‌بُعد هم خوانده می‌شود — سخت‌گیری فقط در تولید', () => {
    const small: Seq = { v: 1, items: [{ n: 'آب', u: '/arcade/x/' }] };
    const raw = specPayload(small);
    expect(raw.length % 4).toBe(3);
    const decoded = decode(`${raw}=`);
    expect(decoded?.items[0]?.u).toBe('/arcade/x/');
  });
});

describe('ساخت src فریم هر گام (frameSrcForItem — هم‌مبدأ، embed=1&theme=dark برای /arcade/)', () => {
  it('مسیر arcade بدون embed: با ? و با & بسته به وجود پرس‌وجو افزوده می‌شود', () => {
    expect(frameOf('/arcade/sd-reaction-fa/')).toBe('/arcade/sd-reaction-fa/?embed=1&theme=dark');
    expect(frameOf('/arcade/sd-reaction-fa/?bridge=tok123&ai=0'))
      .toBe('/arcade/sd-reaction-fa/?bridge=tok123&ai=0&embed=1&theme=dark');
    expect(frameOf('/arcade/sd-reaction-fa/?bridge=tok123&ai=0&embed=1'))
      .toBe('/arcade/sd-reaction-fa/?bridge=tok123&ai=0&embed=1');
    expect(frameOf('/arcade/sd-reaction-fa/?embed=1&theme=dark'))
      .toBe('/arcade/sd-reaction-fa/?embed=1&theme=dark');
  });

  it('مسیر هم‌مبدأ غیر arcade دست‌نخورده می‌ماند و مسیر خارج از ریشه رد می‌شود', () => {
    expect(frameOf('/m/tok123')).toBe('/m/tok123');
    expect(frameOf('/play/sd/?ex=flanker&locale=fa')).toBe('/play/sd/?ex=flanker&locale=fa');
    expect(frameOf('https://evil.example/x/')).toBe('');
    expect(frameOf('')).toBe('');
    expect(frameOf(undefined)).toBe('');
  });

  it('پارامتر embed پیش از hash درج می‌شود', () => {
    expect(frameOf('/arcade/g/#sec')).toBe('/arcade/g/?embed=1&theme=dark#sec');
    expect(frameOf('/arcade/g/?bridge=t#sec')).toBe('/arcade/g/?bridge=t&embed=1&theme=dark#sec');
  });
});

describe('ارقام فارسی و برچسب‌های گام (faDigits/stepCounterOf/railLabelOf)', () => {
  it('شمارندهٔ «فعالیت ۲ از ۴» با ارقام فارسی — بدون رقم لاتین', () => {
    expect(fa(12)).toBe('۱۲');
    expect(counter(1, 4)).toBe('فعالیت ۲ از ۴');
    expect(counter(0, 1)).toBe('فعالیت ۱ از ۱');
    expect(counter(1, 4)).toMatch(/[۰-۹]/);
    expect(counter(1, 4)).not.toMatch(/[0-9]/);
  });

  it('دکمهٔ ریل: «بعدی» در گام‌های میانی، «پایان» روی آخرین گام', () => {
    expect(rail(0, 4)).toBe('بعدی');
    expect(rail(2, 4)).toBe('بعدی');
    expect(rail(3, 4)).toBe('پایان');
    expect(rail(0, 1)).toBe('پایان');
  });

  it('متن‌های فارسی صفحه: مقدمه/پایان/خالی/منقضی — بدون ایموجی و عنوانِ جایگزین برای مورد بی‌نام', () => {
    expect(INTRO_TITLE).toBe('جلسهٔ بازی برای خانواده');
    expect(INTRO_HINT).toContain('خودبه‌خود');
    expect(INTRO_HINT).toContain('«بعدی»');
    expect(START_LABEL).toBe('شروع');
    expect(NEXT_LABEL).toBe('بعدی');
    expect(END_LABEL).toBe('پایان');
    expect(RESTART_LABEL).toBe('بازگشت به آغاز');
    expect(RETRY_LABEL).toBe('تلاش دوباره');
    expect(SKIP_LABEL).toBe('فعالیت بعدی');
    expect(FINISH_TITLE).toContain('همهٔ فعالیت‌ها انجام شد');
    expect(EXPIRED_MESSAGE).toContain('پیوند نشست منقضی شد');
    expect(EMPTY_MESSAGE).toContain('پیوند جلسه کامل نیست');
    expect(titleOf({ n: '  تمرین  ', u: '/a/' })).toBe('تمرین');
    expect(titleOf({ n: '', u: '/a/' })).toBe(ACTIVITY_WORD);
    for (const text of [INTRO_TITLE, INTRO_HINT, EMPTY_MESSAGE, EXPIRED_MESSAGE, FINISH_TITLE]) {
      expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
  });
});

describe('پین سورس fam-runner.js — سیم‌کشی پیام و لایهٔ فریم', () => {
  it('پارس ?seq= و رمزگشایی base64url با TextDecoder در سورس هست', () => {
    expect(runnerJs).toContain('[?&]seq=');
    expect(runnerJs).toContain("replace(/-/g, '+')");
    expect(runnerJs).toContain("replace(/_/g, '/')");
    expect(runnerJs).toContain('TextDecoder');
    expect(runnerJs).toContain("typeof document === 'undefined'");
  });

  it('گوارش پیام فقط هم‌مبدأ: event.origin === location.origin، seq_done منطبق بر گام جاری، seq_expired', () => {
    expect(runnerJs).toContain('event.origin !== location.origin');
    expect(runnerJs).toContain("data.type === 'seq_done'");
    expect(runnerJs).toContain('data.index === state.index');
    expect(runnerJs).toContain("data.type === 'seq_expired'");
    expect(runnerJs).toContain("window.addEventListener('message', onWindowMessage)");
  });

  it('پیشروی پشت‌سرهم: append embed=1&theme=dark، کلاس ready ریل، سگمنت ۱۰ ثانیهٔ ناکامی بارگذاری', () => {
    expect(runnerJs).toContain('embed=1&theme=dark');
    expect(runnerJs).toContain('frs__rail-btn--ready');
    expect(runnerJs).toContain('LOAD_TIMEOUT_MS = 10000');
    expect(runnerJs).toContain('frameSrcForItem(item.u)');
  });
});

describe('پین سورس index.html — اسکلت RTL فارسی بدون اسکریپت/استایل درون‌خطی', () => {
  it('اسکلت، عنوان، ریشه و ورودی‌های خارجی ماژول/استایل', () => {
    expect(runnerHtml).toMatch(/^<!DOCTYPE html>/);
    expect(runnerHtml).toContain('<html lang="fa" dir="rtl">');
    expect(runnerHtml).toContain('<title>جلسهٔ بازی برای خانواده</title>');
    expect(runnerHtml).toContain('<script type="module" src="./fam-runner.js"></script>');
    expect(runnerHtml).toContain('href="./fam-runner.css"');
    expect(runnerHtml).toContain('id="fam-root"');
  });

  it('تنها یک تگ script و آن هم ماژول خارجی — بدون onload، بدون style درون‌خطی', () => {
    expect(runnerHtml.match(/<script/g)).toHaveLength(1);
    expect(runnerHtml).not.toContain('onload=');
    expect(runnerHtml).not.toContain('<style');
    expect(runnerHtml).not.toContain('javascript:');
  });
});

describe('پین سورس fam-runner.css — لایهٔ تمام‌صفحهٔ هم‌تراز اجراگر درمانگر و تم تیره', () => {
  it('لایهٔ fixed inset 0، فریم تمام‌صفحه و جهت راست‌به‌چپ', () => {
    expect(runnerCss).toContain('position: fixed;\n  inset: 0;');
    expect(runnerCss).toContain('.frs__frame');
    expect(runnerCss).toContain('direction: rtl');
    expect(runnerCss).toContain('#11121a');
  });
});
