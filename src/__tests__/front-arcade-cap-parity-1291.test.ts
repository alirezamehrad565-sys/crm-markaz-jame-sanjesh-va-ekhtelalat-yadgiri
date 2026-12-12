import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { ArcadeResultMetricsSchema } from '../domain/games/arcade-schema';

/* موج ۱.۲۹.۱ — گیت پاریتی سقف اسکیما ↔ ثابت نردبان کلاینت (الگوی سیستمیک دور ۷، یافتهٔ ۱):
 * سقف‌های zod سنجهٔ سه بازی هم‌تراز نردبان باید ≥ ثابت واقعی سورس کلاینت بماند — وگرنه
 * پایان موفقِ پلهٔ قهرمان با ۴۰۰ رد می‌شود (موج ۱.۲۸.۱۷ فقط GAME_RESULT_RULES را همگام کرده بود).
 * ثابت کلاینت با پارس regex از سورس واقعی بازی خوانده می‌شود (نه عدد دستی) — الگوی front-child-age-window-2819. */

const ROOT = join(__dirname, '../..');
const CB_SRC = readFileSync(join(ROOT, 'public/arcade/counting-boxes-fa/js/counting-boxes.js'), 'utf8');
const FG_SRC = readFileSync(join(ROOT, 'public/arcade/frog-memory-fa/js/frog-memory.js'), 'utf8');
const TR_SRC = readFileSync(join(ROOT, 'public/arcade/trail-fa/js/trail.js'), 'utf8');
const SCHEMA_SRC = readFileSync(join(ROOT, 'src/domain/games/arcade-schema.ts'), 'utf8');

function fieldCap(field: string): number {
  const m = SCHEMA_SRC.match(new RegExp(field + ':\\s*z\\.number\\(\\)\\.int\\(\\)\\.min\\(\\d+\\)\\.max\\((\\d+)\\)'));
  expect(m, 'سقف ' + field + ' در ArcadeResultMetricsSchema').toBeTruthy();
  return Number(m![1]);
}

const PARTIAL = ArcadeResultMetricsSchema.partial();

describe('موج ۱.۲۹.۱ — سقف zod شمارش مکعب‌ها ≥ LEVELS_TOTAL کلاینت (counting-boxes.js)', () => {
  const client = Number(CB_SRC.match(/var LEVELS_TOTAL = (\d+);/)![1]);

  it('ثابت کلاینت از سورس واقعی خوانده می‌شود (۱۱ پله با دو پلهٔ قهرمان)', () => {
    expect(client).toBe(11);
  });

  it('سقف هر پنج سقفِ اسکیما (cb_level/cb_rounds/cb_correct/آرایه/عضو درونی l) ≥ LEVELS_TOTAL', () => {
    for (const f of ['cb_level', 'cb_rounds', 'cb_correct']) {
      expect(fieldCap(f)).toBeGreaterThanOrEqual(client);
    }
    const arr = SCHEMA_SRC.match(/cb_detail: z\.array\([\s\S]*?\}\)\)\.max\((\d+)\)/);
    expect(arr, 'سقف آرایه cb_detail').toBeTruthy();
    expect(Number(arr![1])).toBeGreaterThanOrEqual(client);
    // لنگر در پنجرهٔ cb_detail — الگوی «l با سقف کوچک» در detail بازی‌های دیگر هم هست و نباید گرفته شود
    const cbAt = SCHEMA_SRC.indexOf('cb_detail');
    const inner = cbAt >= 0 ? SCHEMA_SRC.slice(cbAt, cbAt + 400).match(/l: z\.number\(\)\.int\(\)\.min\(1\)\.max\((\d+)\)/) : null;
    expect(inner, 'سقف عضو درونی l در cb_detail').toBeTruthy();
    expect(Number(inner![1])).toBeGreaterThanOrEqual(client);
  });

  it('در زمان اجرا: سطح ۱۱ و آرایهٔ ۱۱ دورِ کامل می‌پذیرد و ۱۲ دور/سطح را رد می‌کند', () => {
    const entry = { l: client, u: 3, a: 3, ok: true, rt: 1500 };
    expect(PARTIAL.safeParse({ cb_level: client, cb_detail: Array.from({ length: client }, () => entry) }).success).toBe(true);
    expect(PARTIAL.safeParse({ cb_level: client + 1 }).success).toBe(false);
    expect(PARTIAL.safeParse({ cb_detail: Array.from({ length: client + 1 }, () => ({ ...entry, l: 1 })) }).success).toBe(false);
  });
});

describe('موج ۱.۲۹.۱ — سقف zod قورباغه ≥ MAX_LEVEL کلاینت (frog-memory.js)', () => {
  const client = Number(FG_SRC.match(/var MAX_LEVEL = (\d+);/)![1]);

  it('ثابت کلاینت از سورس واقعی خوانده می‌شود (۱۴)', () => {
    expect(client).toBe(14);
  });

  it('سقف fg_top_level و fg_rounds_done ≥ MAX_LEVEL و در زمان اجرا ۱۴ می‌پذیرد و ۱۵ را رد می‌کند', () => {
    for (const f of ['fg_top_level', 'fg_rounds_done']) {
      expect(fieldCap(f)).toBeGreaterThanOrEqual(client);
    }
    expect(PARTIAL.safeParse({ fg_top_level: client }).success).toBe(true);
    expect(PARTIAL.safeParse({ fg_top_level: client + 1 }).success).toBe(false);
  });
});

describe('موج ۱.۲۹.۱ — سقف zod مسیر پیوند ≥ گام نقشهٔ چهل کلاینت (trail.js: steps = labels.length)', () => {
  it('گام mixed40 (۲۰ رقم + ۲۰ حرف) از سورس خوانده می‌شود و سقف tr_steps_total ≥ آن است', () => {
    const letters = TR_SRC.match(/var letters40 = \[([^\]]*)\]/);
    const bound = TR_SRC.match(/mixed40[\s\S]*?for \(i = 1; i <= (\d+); i\+\+\)/);
    expect(letters && bound, 'نقشهٔ mixed40 در trail.js').toBeTruthy();
    const steps = Number(bound![1]) + letters![1].split(',').length;
    expect(steps).toBe(40);
    expect(fieldCap('tr_steps_total')).toBeGreaterThanOrEqual(steps);
  });

  it('پین صریح: اسکیما ۴۰ گام را می‌پذیرد و ۴۱ را رد می‌کند', () => {
    expect(PARTIAL.safeParse({ tr_steps_total: 40 }).success).toBe(true);
    expect(PARTIAL.safeParse({ tr_steps_total: 41 }).success).toBe(false);
  });
});

describe('موج ۱.۲۹.۱ — پین‌های صریح سه بازی هم‌تراز نردبان', () => {
  it('اسکیما cb_level=11 / fg_top_level=14 / tr_steps_total=40 را می‌پذیرد و ۱۲/۱۵/۴۱ را رد می‌کند', () => {
    expect(PARTIAL.safeParse({ cb_level: 11 }).success).toBe(true);
    expect(PARTIAL.safeParse({ cb_level: 12 }).success).toBe(false);
    expect(PARTIAL.safeParse({ fg_top_level: 14 }).success).toBe(true);
    expect(PARTIAL.safeParse({ fg_top_level: 15 }).success).toBe(false);
    expect(PARTIAL.safeParse({ tr_steps_total: 40 }).success).toBe(true);
    expect(PARTIAL.safeParse({ tr_steps_total: 41 }).success).toBe(false);
  });
});
