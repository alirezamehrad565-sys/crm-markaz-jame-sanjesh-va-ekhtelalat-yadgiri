import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

/* گیت جهت RTL درون‌صحنه — رفع «متن‌ها rtl نیستن تو بعضی از بازی‌ها و داخل گزینه‌های انتخابی»
   سه فایل: پوشش فارسی وندور Synapse-Dojo (sd-fa-font.css)، فلنکر اپ (play.css) و
   نسخه فارسی توقف-سیگنال (stop-signal.css). اهداف: پایه جهت درست برای گزینه‌های
   انتخابی و جعبه‌های متن فارسی داخل .stage وندور، بدون چرخاندن ترتیب فیزیکی ردیف‌های
   جهت‌دار (فلنکر و chevron توقف-سیگنال باید LTR بمانند) و بدون ست‌کردن direction:ltr
   روی خود .stage (پین LTR از آنِ وندور است و نباید بازتولید شود). */

describe('گیت RTL درون‌صحنه — پوشش sd-fa-font.css', () => {
  const css = read('public/play/sd/assets/sd-fa-font.css');
  /* متن بدون کامنت — برای قواعد مربوط به declaration‌ها (کامنت‌ها نقل‌قول قواعد وندور را هم دارند) */
  const decls = css.replace(/\/\*[\s\S]*?\*\//g, '');

  test('۱) موج «هم‌چینش» — .science-box به فهرست text-align:start پیوسته (قاعده ۱۶م وندور)', () => {
    const waveStart = css.indexOf('موج «هم‌چینش»');
    expect(waveStart).toBeGreaterThan(-1);
    const waveEnd = css.indexOf('/* ----------', waveStart);
    const wave = css.slice(waveStart, waveEnd);
    expect(wave).toMatch(/html\[dir="rtl"\] \.science-box/);
    expect(wave).toMatch(/text-align:\s*start/);
  });

  test('۲) موج «جهت درون‌صحنه» — گروه :is پایه راست‌به‌چپ با کلاس‌های شاخص', () => {
    expect(css).toMatch(/موج «جهت درون‌صحنه»/);
    const iso = css.match(/html\[dir="rtl"\] \.stage :is\(([^)]*)\)\s*\{[^}]*direction:\s*rtl/);
    expect(iso, 'قاعده :is با direction: rtl یافت نشد').toBeTruthy();
    const args = iso![1];
    for (const cls of ['.story-opt', '.glance-choice', '.dots-btn', '.game2048-pill', '.science-box']) {
      expect(args).toContain(cls);
    }
  });

  test('۲-الف) موج ۱.۲۷.۱۶۹ — سه راهنمای div دسته «مهار پاسخ و تداخل» در گروه :is اند', () => {
    const iso = css.match(/html\[dir="rtl"\] \.stage :is\(([^)]*)\)\s*\{[^}]*direction:\s*rtl/);
    expect(iso, 'قاعده :is با direction: rtl یافت نشد').toBeTruthy();
    const args = iso![1];
    /* هر سه راهنمای متنی وندور که div هستند و از پین p/h2/h3 وندور نجات نمی‌یابند؛
       اثبات زنده مرورگر در qa-browser-wave169: dir=rtl پس از تزریق روی هر سه. */
    for (const cls of ['.flanker-hint', '.gonogo-hint', '.msit-hint']) {
      expect(args).toContain(cls);
    }
    /* نمایشگرهای ارقام/پیکان عمداً بیرون فهرست می‌مانند — ردیف «3 3 1» باید LTR بماند */
    expect(args).not.toContain('.msit-display');
    expect(args).not.toContain('.flanker-display');
    expect(args).not.toContain('.flanker-controls');
  });

  test('۲-ب) برد هدف «برج‌ها» LTR پین می‌شود تا با برد بازی همسان بماند', () => {
    /* حکم کارفرما: «میله‌های هدف که کودک باید اون رو بسازه با میله‌های بازی حالت اینه‌ای
       پیدا کرده باید دوباره اینا همسان بشن». کارت .tower-goal در گروه :is راست‌به‌چپ است
       (برچسب فارسی «هدف» سروَ کارت) ولی برد درون کارت جهت را ارث می‌برد و ردیف میله‌ها
       آینه می‌شد: در هدف میلهٔ بلند سرِ راست، در برد بازی (پین LTR وندور روی .stage)
       سرِ چپ. برد درون‌کارت باید LTR باشد — نه کل کارت (برچسب می‌شکند) نه کل صحنه
       (پین LTR از آنِ وندور است و آزمون ۵ بازتراش می‌شود). */
    expect(css).toMatch(
      /html\[dir="rtl"\] \.stage \.tower-goal \.tower-board\s*\{[^}]*direction:\s*ltr/
    );
    /* کارت هدف همچنان در گروه :is راست‌به‌چپ می‌ماند — برچسب فارسی سروَ کارت */
    const iso = css.match(/html\[dir="rtl"\] \.stage :is\(([^)]*)\)\s*\{[^}]*direction:\s*rtl/);
    expect(iso).toBeTruthy();
    expect(iso![1]).toContain('.tower-goal');
    /* پین روی خود .stage هم تکرار نمی‌شود — همان مرز آزمون ۵ */
    expect(decls).not.toMatch(/\.stage\s*\{[^}]*direction:\s*ltr/);
  });

  test('۳) گارد کلیدهای لاتین — .pad-key-hint و .k-hint چپ‌به‌راست ایزوله می‌مانند', () => {
    expect(css).toMatch(
      /html\[dir="rtl"\] \.stage \.pad-key-hint[^{]*\{[^}]*direction:\s*ltr[^}]*unicode-bidi:\s*isolate/
    );
    expect(css).toMatch(/html\[dir="rtl"\] \.stage \.k-hint\s*\{[^}]*direction:\s*ltr/);
  });

  test('۴) plaintext برای متن دکمه‌ها و گزینه‌های تمرین — ex-answer و ex-chip و button', () => {
    expect(css).toMatch(/html\[dir="rtl"\] \.stage \.ex-answer[^{]*\{[^}]*unicode-bidi:\s*plaintext/);
    expect(css).toMatch(/html\[dir="rtl"\] \.stage \.ex-chip\s*\{[^}]*unicode-bidi:\s*plaintext/);
    expect(css).toMatch(/html\[dir="rtl"\] \.stage button\s*\{[^}]*unicode-bidi:\s*plaintext/);
  });

  test('۵) پوشش هرگز روی خود .stage جهت چپ‌به‌راست نمی‌گذارد (پین LTR از آنِ وندور است)', () => {
    expect(decls).not.toMatch(/\.stage\s*\{[^}]*direction:\s*ltr/);
  });
});

describe('گیت RTL درون‌صحنه — فلنکر اپ (play.css)', () => {
  const css = read('public/assets/play/play.css');

  test('برچسب فارسی span گزینه‌ها راست‌به‌چپ ایزوله شده', () => {
    expect(css).toMatch(
      /\.play-flanker__answers span\s*\{[^}]*direction:\s*rtl[^}]*unicode-bidi:\s*isolate[^}]*\}/
    );
  });

  test('خودِ نگه‌دارنده ردیف گزینه‌ها همچنان direction: ltr دارد (هم‌ترازی با معنای فلش‌ها)', () => {
    const blocks = [...css.matchAll(/(?:^|[^\w-])\.play-flanker__answers\s*\{([^}]*)\}/g)].map((m) => m[1]);
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.some((b) => /direction:\s*ltr/.test(b))).toBe(true);
    expect(blocks.some((b) => /direction:\s*rtl/.test(b))).toBe(false);
  });
});

describe('سلامت ساختاری دو شیوه‌نامه ویرایش‌شده', () => {
  const files = [
    'public/play/sd/assets/sd-fa-font.css',
    'public/assets/play/play.css',
  ];

  test('توازن آکولاد پس از الحاق موج تازه برقرار است', () => {
    for (const f of files) {
      const stripped = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
      let depth = 0;
      let ok = true;
      for (const ch of stripped) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth < 0) ok = false;
        }
      }
      expect(ok && depth === 0, `توازن آکولاد در ${f}`).toBe(true);
    }
  });
});
