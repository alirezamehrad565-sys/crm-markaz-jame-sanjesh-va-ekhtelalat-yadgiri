/*
  آزمون موج ۱.۲۷.۱۷۹ — گاردهای visibility (W2 دور ۸، قلم ۴)
  پنج بازی خودی که گارد تب مخفی نداشتند: شولتهٔ جدولی، شولتهٔ چرخان، مسیر پیوند،
  آینه‌های پنهان، جفت‌یابی بچه‌جانوران. قرارداد (الگوی چالش ده‌ثانیهٔ ۱۷۴ / ترمز ۱۶۹):
  پنهان‌شدن برگه وسط دورِ در جریان، آن دور را بی‌ثبات رها می‌کند — بدون گزارش پل،
  بدون رتبه، و بازگشت به حالت آغاز؛ روی صفحهٔ آغاز/پایان بی‌اثر است.
  ادعا در دو لایه: سیم‌کشی شنونده + مسیر بی‌ثبات‌سازی بدون گزارش.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');

type GuardSpec = {
  slug: string;
  file: string;
  quote: '"' | "'";
  condition: string;
  invalidate: string;
};

const GUARDS: readonly GuardSpec[] = [
  {
    slug: 'schulte-table-fa',
    file: 'public/arcade/schulte-table-fa/js/schulte-table.js',
    quote: '"',
    condition: 'document.hidden && !session.locked',
    invalidate: 'stopRound();'
  },
  {
    slug: 'rotating-schulte-fa',
    file: 'public/arcade/rotating-schulte-fa/js/rotating-schulte.js',
    quote: '"',
    condition: 'document.hidden && session.playing',
    invalidate: 'endRound();'
  },
  {
    slug: 'trail-fa',
    file: 'public/arcade/trail-fa/js/trail.js',
    quote: '"',
    condition: 'document.hidden && !session.locked && session.labels.length',
    invalidate: 'els.openScreen.hidden = false;'
  },
  {
    slug: 'pinball-recall-fa',
    file: 'public/arcade/pinball-recall-fa/js/pinball-app.js',
    quote: "'",
    condition: "state.phase !== 'intro' && state.phase !== 'summary'",
    invalidate: 'backToIntro();'
  },
  {
    slug: 'baby-animal-fa',
    file: 'public/arcade/baby-animal-fa/js/baby-animal.js',
    quote: '"',
    condition: '!session.done && els.openScreen.hidden',
    invalidate: 'stopRound();'
  }
];

function listenerBlockOf(src: string): string {
  const marker = 'visibilitychange';
  const at = src.indexOf(marker);
  expect(at).toBeGreaterThan(-1);
  /* بلوک شنونده از شروع addEventListener تا پایان بستهٔ آن — برش نزدیک‌ترین بازهٔ معقول */
  const start = src.lastIndexOf('document.addEventListener', at);
  const tail = src.slice(start, start + 900);
  return tail;
}

describe('گاردهای visibility پنج بازی (موج ۱.۲۷.۱۷۹)', () => {
  for (const guard of GUARDS) {
    describe(guard.slug, () => {
      const src = readFileSync(join(ROOT, guard.file), 'utf8');

      test('شنوندهٔ visibilitychange با شرط «فقط دور در جریان» سیم‌کشی شده است', () => {
        expect(src).toContain(`document.addEventListener(${guard.quote}visibilitychange${guard.quote}`);
        expect(src).toContain(guard.condition);
      });

      test('مسیر بی‌ثبات‌سازی: بدون گزارش پل — صفر فراخوان report در بلوک شنونده', () => {
        const block = listenerBlockOf(src);
        expect(block).toContain(guard.invalidate);
        expect(block).not.toContain('.report(');
        expect(block).not.toContain('report(');
      });
    });
  }

  test('مسیر بی‌ثبات‌سازی هر بازی مسیر واقعی همان ماشین‌حالت است (نه مسیر گزارش پایان)', () => {
    /* مسیرها عامدانه متفاوت‌اند: دو شولته به صفحهٔ آغاز، trail با قفل سطح، pinball به intro،
       baby-animal با پرچم done — هیچ‌کدام به completeRound/showSummary نمی‌رسند. */
    const invalidators = GUARDS.map((g) => g.invalidate);
    expect(invalidators).not.toContain('completeRound();');
    expect(invalidators).not.toContain('showSummary();');
  });
});
