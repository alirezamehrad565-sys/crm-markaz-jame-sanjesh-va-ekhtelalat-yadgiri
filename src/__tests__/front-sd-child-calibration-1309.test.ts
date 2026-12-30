import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — پین باندل‌های وندور کالیبراسیون کودک ----------
   پچ‌های scripts/sd-fa-child-calibration-patch.py با پین منبع قفل می‌شوند: هر حکم بازخورد
   یک ردیف — هم رشتهٔ تازه باید باشد و هم رشتهٔ کهن نباید. ساختار شیء متن‌های تندخوانی
   (پاسخ درست خانهٔ صفر) و شمار ۲۰ متن حفظ می‌شود. NOTICE-MODIFICATIONS.md هم‌روز است. */

const ROOT = join(__dirname, '../..');
const EX = readFileSync(join(ROOT, 'public/play/sd/assets/exercises-C_E8AF3k.js'), 'utf8');
const SP = readFileSync(join(ROOT, 'public/play/sd/assets/span-DR_0V-sP.js'), 'utf8');
const FA = readFileSync(join(ROOT, 'public/play/sd/assets/fa-D51iDAK0.js'), 'utf8');

describe('موج بازخورد خانم زمان‌زاری — پین باندل وندور کالیبراسیون کودک', () => {
  test('R1 دسته‌بندی کارت‌ها: گذر تخت ۶۰ ثانیه — آرامش تفکر بی‌حذف مکانیک', () => {
    expect(EX).toContain('Xt=e=>6e4');
    expect(EX).not.toContain('Xt=e=>Math.round(Yt*(Jt/Yt)**');
  });

  test('R2 ماتریس فضایی: پلهٔ ۱ تک‌خانه + پنجرهٔ یادسپاری کندتر', () => {
    expect(EX).toContain('zs=e=>e===1?1:e<=3?3:e<=6?4:e<=8?5:6');
    expect(EX).toContain('Math.max(3600,6000-(n.level-1)*200)');
    expect(EX).not.toContain('Math.max(3e3,4800-(n.level-1)*200)');
  });

  test('R3 نونوگرام: آغاز از دخترهٔ ۴×۴ + بودجهٔ راهنمای بیشتر', () => {
    expect(EX).toContain('levels:{min:1,max:8,start:1}');
    expect(EX).not.toContain('levels:{min:1,max:8,start:3}');
    expect(EX).toContain('v=[],y=o<=3?3:2,b=0,x=2,S=0,C=`fill`');
    expect(EX).not.toContain('v=[],y=o<=3?2:1,b=0,x=2,S=0,C=`fill`');
  });

  test('R4 حروف درهم: آغاز پلهٔ ۱ + حلقهٔ زمان پایهٔ ۱۲ ثانیه', () => {
    expect(EX).toContain('max:il,start:1');
    expect(EX).toContain('return(12+Math.round(t*2.8))*1e3}');
    expect(EX).not.toContain('return(8+Math.round(t*2.8))*1e3}');
  });

  test('R5 تندخوانی: آغاز از ۹۰ واژه بر دقیقه', () => {
    expect(EX).toContain('levels:{min:1,max:Kc,start:1}');
    expect(EX).not.toContain('levels:{min:1,max:Kc,start:3}');
  });

  test('R6 شکار واژه: پایهٔ ۳ ثانیه و کف ۱٫۲ ثانیه', () => {
    expect(EX).toContain('dl=e=>Math.max(1200,Math.round(3000*.912**(e-1)))');
    expect(EX).not.toContain('dl=e=>Math.max(800,Math.round(2200*.912**(e-1)))');
    expect(EX).toContain('ex.fluency.example`,minutes:[3,4],levels:');
  });

  test('R7 چرخش‌ها: پایهٔ ۸٫۸ ثانیه و کف ۲٫۴ ثانیه', () => {
    expect(EX).toContain('er=e=>Math.max(2400,8800-e*520)');
    expect(EX).not.toContain('er=e=>Math.max(1800,8e3-e*520)');
  });

  test('R8 رقم فریبکار: پایهٔ ۲٫۲ ثانیه و کف ۰٫۷ ثانیه', () => {
    expect(EX).toContain('kt=e=>Math.max(700,Math.round(2200*.914**(e-1)))');
    expect(EX).not.toContain('kt=e=>Math.max(560,Math.round(1800*.914**(e-1)))');
    expect(EX).toContain('ex.msit.example`,minutes:[3,4],levels:');
  });

  test('R9 برج‌ها: بودجهٔ حرکت کمینه+۲ — الگوی ناموفق نادر می‌شود', () => {
    expect(EX).toContain('p>=d+2&&e(!1)');
    expect(EX).not.toContain('p>=d&&e(!1)');
  });

  test('R10 گله فریبکار: کف پنجرهٔ ۶۰۰ms و هدف نردبان ۰٫۷۵', () => {
    expect(SP).toContain('u=e=>Math.max(600,Math.round(1400*.92**(e-1)))');
    expect(SP).not.toContain('u=e=>Math.max(480,Math.round(1400*.92**(e-1)))');
    expect(SP).toContain('s=i.stair(a,1,14,{target:.75})');
    expect(SP).not.toContain('s=i.stair(a,1,14)');
  });

  test('R5b تندخوانی: بیست متن سادهٔ تازه، ساختار عین قرارداد (پاسخ درست خانهٔ صفر)', () => {
    expect(FA).toContain('کتابخانهٔ مدرسه ما بزرگ و روشن است');
    expect(FA).not.toContain('فانوس دریایی جزیره سنگ‌سفید');
    const arrStart = FA.indexOf('r=[{text:`');
    expect(arrStart).toBeGreaterThan(0);
    /* پایان آرایه با پیمایش توازن براکت — متن‌ها براکت ندارند مگر answers */
    let depth = 1;
    let end = -1;
    for (let i = arrStart + 3; i < FA.length; i++) {
      if (FA[i] === '[') { depth += 1; }
      else if (FA[i] === ']') {
        depth -= 1;
        if (depth === 0) { end = i; break; }
      }
    }
    expect(end).toBeGreaterThan(arrStart);
    const arrText = FA.slice(arrStart, end + 1);
    expect((arrText.match(/\{text:`/g) ?? []).length).toBe(20);
    expect(arrText.match(/\{text:`[^`]*`,question:`[^`]*`,answers:\[`[^`]*`,`[^`]*`,`[^`]*`\]\}/g)?.length).toBe(20);
  });

  test('R14 نونوگرام: نثر راهنما صریح و کودک‌تر', () => {
    expect(FA).toContain('شمارهٔ بالای هر ردیف و سمت هر ستون');
    expect(FA).not.toContain('عددهای کنار هر ردیف و بالای هر ستون، دسته‌های خانه‌های پر به ترتیب‌اند');
  });

  test('نونوگرام آغاز پلهٔ ۱ — پین درون‌باندل reading/flanker تداخل ندارد', () => {
    expect(EX).not.toContain('levels:{min:1,max:8,start:3}');
    expect(EX).toContain('levels:{min:1,max:12,start:1}'); // fluency دست‌نخورده
    expect(EX).toContain('levels:{min:1,max:10,start:2}'); // sorting آغاز کهن
  });
});
