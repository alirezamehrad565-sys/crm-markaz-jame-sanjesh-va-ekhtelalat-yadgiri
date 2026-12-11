#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
sd-fa-wave173-spatial-reading-patch.py — موج «دستهٔ تجسم فضایی + زبان و روانی کلامی» (SPATIAL-READING-173)
پچ بایت‌به‌بیت باندل‌های وندور برای بیست حکم ممیزی دوتیمی موج ۱۷۳
(گزارش‌ها: docs/games/sd-map/audit/wave173-team-a-spatial-audit.fa.md و wave173-team-b-reading-audit.fa.md):

  تیم آ — تجسم فضایی (matrix/rotate/nonogram/tangram):
  F-A1 (میانه، exercises) — برچسب سطح ماتریس: ایموجی لوزیِ بی‌پوشش U+1F537 در متنِ رابط → واژهٔ «خانه»
  F-A2 (میانه، exercises) — بَج یادسپاری ماتریس: حذف همان ایموجی (متن بَج گویاست)
  F-A3 (جزئی، exercises) — بَج «بدون چرخش» ماتریس: حذف پین تزئینی U+1F4CD
  F-A4 (میانه، fa) — بنر حل تانگرام: U+2728 خام در نثر fa → «آفرین!» (حکم موج ۱۷۰)
  F-A5 (جزئی، exercises) — دموی معرفی تانگرام: «U+1F9A2 U+2728» → «قو ✓»
  F-A6 (جزئی، exercises) — بَج فریبندهٔ تانگرام: حذف U+26A0+FE0F (رنگ صورتی کلاس هشدار می‌دهد)
  F-A7/A8 (جزئی، exercises) — بنرهای زمان‌تمام تانگرام/نونوگرام: حذف پیشوند کرنومتر U+23F1
  F-A9/A10 (جزئی، exercises) — رتبهٔ «معمولی» تانگرام: آیکون کرنومتر سیستمی → خالی (سه رتبهٔ دیگر وکتور اطلس‌اند)
  F-A11/A12/A13 (جزئی، fa) — یکدستی پیشوند «مثال: » برای matrix/nonogram/tangram (الگوی dots موج ۱۷۲)
  F-A14 (جزئی، exercises) — پازل l6 تانگرام «چرخ‌وفلک» نامش را از کلید اشتراکی «آسیاب بادی» می‌گرفت → کلید مستقل ferrisWheel
  F-A15 (جزئی، fa) — نام فارسی کلید تازه: «چرخ‌وفلک»

  تیم ب — زبان و روانی کلامی (reading/anagrams/fluency):
  F-B6 (جزئی، fa) — نثر روش تندخوانی: ایموجی خرگوش U+1F407 خام در متن fa → «خرگوش»
  F-B7 (جزئی، fa) — بازخورد «جلو زدید»: همان حکم → «از خرگوش جلو زدید!»
  F-B8 (جزئی، fa) — اصلاح نگارشی متن کوارتز
  F-B9 (جزئی، fa) — اصلاح دستوری پرسش متن سکویا («محافظت کردن از»)
  F-B10 (جزئی، fa) — همان اصلاح در نثر متن سکویا

هر ویرایش فقط زمانی اعمال می‌شود که رشتهٔ کهن «دقیقاً یک بار» در فایل باشد؛
اگر اعمال‌شده باشد (اجرای مجدد) بی‌صدا رد می‌شود — idempotent.
اجرا: python3 scripts/sd-fa-wave173-spatial-reading-patch.py

نکته‌ها:
· رفع‌های CSS/اطلس این موج (F-A16..A19، F-B1..B5، F-B11) روی فایل‌های آزاد ماست
  (sd-fa-font.css / sd-fa-ui.js) و در این اسکریپت نمی‌آید.
· منطق بازی هرگز تغییر نمی‌کند؛ همگی فقط متن/برچسب نمایشی‌اند — خالی‌شدن
  اسلات آیکون رتبهٔ «معمولی» تانگرام با برچسب متنیِ خود بَج جبران می‌شود.
· استخرهای پازل nonogram/tangram و آیکون‌هایشان، سه نمونهٔ U+1F537 درون صحنهٔ
  ماتریس (سلول‌ها/بازخورد — پیش‌نمای محرک) و نمادهای کارکردی (پیکان‌ها، U+2715،
  U+21BA/BB، U+23F3) محتوای وندورند و یک بایت تغییر نمی‌کنند — افزودن‌شان به
  اطلس ممنوع (هویت محرک می‌شکند).
· ارقام لاتین متن fa («در سال 1891»، «45°»، «سطح 5») با فونت FD به گلیف فارسی
  رندر می‌شوند — حکم موج ۱۷۰ — پچ عددی ممنوع و اعمال‌نشده.
"""
import sys

ROOT = '/home/z/my-project/repo/public/play/sd/assets/'
EX = 'exercises-C_E8AF3k.js'
FA = 'fa-D51iDAK0.js'

EMO_STOPWATCH = '\u23F1\uFE0F'  # ⏱ با واریانت‌سلکتور — در رتبه‌بندی تانگرام
EMO_RABBIT = '\U0001F407'       # 🐰
EMO_SPARKLES = '\u2728'         # ✨
EMO_DIAMOND = '\U0001F537'      # 🔷
EMO_PIN = '\U0001F4CD'          # 📍
EMO_WARNING = '\u26A0\uFE0F'    # ⚠️
EMO_SWAN = '\U0001F9A2'         # 🦢
EMO_FERRIS = '\U0001F3A1'       # 🎡

# (file, old, new, exercise, what)
PATCHES = [
    (EX,
     f'${{zs(e)}} {EMO_DIAMOND} · ${{Vs(e)}}×${{Vs(e)}}',
     '${zs(e)} خانه · ${Vs(e)}×${Vs(e)}',
     'matrix', 'F-A1 برچسب سطح: لوزیِ بی‌پوشش → واژهٔ «خانه»'),
    (EX,
     f'i.textContent=`{EMO_DIAMOND} ${{M(`ex.matrix.toRemember`,{{n:h}})}}`',
     'i.textContent=M(`ex.matrix.toRemember`,{n:h})',
     'matrix', 'F-A2 بَج یادسپاری: حذف ایموجی'),
    (EX,
     f'i.textContent=`{EMO_PIN} ${{M(`ex.matrix.noRot`)}}`',
     'i.textContent=M(`ex.matrix.noRot`)',
     'matrix', 'F-A3 بَج بدون چرخش: حذف پین تزئینی'),
    (FA,
     f'"ex.tangram.solved":`{EMO_SPARKLES} {{name}} کامل شد!`',
     '"ex.tangram.solved":`آفرین! {name} کامل شد!`',
     'tangram', 'F-A4 بنر حل: ایموجی نثر fa → واژهٔ فارسی'),
    (EX,
     f'J(`{EMO_SWAN} {EMO_SPARKLES}`)',
     'J(`قو ✓`)',
     'tangram', 'F-A5 دموی معرفی: دو نویسهٔ بی‌پوشش → واژه + تیک'),
    (EX,
     f'{EMO_WARNING} `+M(`ex.tangram.decoyWarning`)',
     '`+M(`ex.tangram.decoyWarning`)',
     'tangram', 'F-A6 بَج فریبنده: حذف ایموجی هشدار تزئینی'),
    (EX,
     f'{chr(0x23F1)} ${{M(`common.timeout`)}} · ${{M(m.name)}}',
     '${M(`common.timeout`)} · ${M(m.name)}',
     'tangram', 'F-A7 بنر زمان‌تمام تانگرام: حذف پیشوند کرنومتر'),
    (EX,
     f'{chr(0x23F1)} ${{M(`common.timeout`)}} · ${{M(f.name)}}',
     '${M(`common.timeout`)} · ${M(f.name)}',
     'nonogram', 'F-A8 بنر زمان‌تمام نونوگرام: حذف پیشوند کرنومتر'),
    (EX,
     f':`{EMO_STOPWATCH}`,te.textContent',
     ':``,te.textContent',
     'tangram', 'F-A9 اسلات آیکون رتبهٔ «معمولی» بَج تایمر: قالب خالی (برچسب متنی برجاست)'),
    (EX,
     f':`{EMO_STOPWATCH}`,t=B',
     ':``,t=B',
     'tangram', 'F-A10 اسلات آیکون رتبهٔ «معمولی» بنر حل: قالب خالی'),
    (FA,
     '"ex.matrix.example":`الگو را به خاطر بسپار',
     '"ex.matrix.example":`مثال: الگو را به خاطر بسپار',
     'matrix', 'F-A11 یکدستی پیشوند «مثال: »'),
    (FA,
     '"ex.nonogram.example":`با عددهای ردیف و ستون',
     '"ex.nonogram.example":`مثال: با عددهای ردیف و ستون',
     'nonogram', 'F-A12 یکدستی پیشوند «مثال: »'),
    (FA,
     '"ex.tangram.example":`سایه‌نمای توپُر را بررسی کنید',
     '"ex.tangram.example":`مثال: سایه‌نمای توپُر را بررسی کنید',
     'tangram', 'F-A13 یکدستی پیشوند «مثال: »'),
    (EX,
     f'name:`ex.tangram.puzzle.windmill`,icon:`{EMO_FERRIS}`,level:6',
     'name:`ex.tangram.puzzle.ferrisWheel`,icon:`\U0001F3A1`,level:6',
     'tangram', 'F-A14 نام پازل l6: کلید مستقل چرخ‌وفلک (پازل l3 آسیاب بادی می‌ماند)'),
    (FA,
     '"ex.tangram.puzzle.windmill":`آسیاب بادی`',
     '"ex.tangram.puzzle.windmill":`آسیاب بادی`,"ex.tangram.puzzle.ferrisWheel":`چرخ‌وفلک`',
     'tangram', 'F-A15 نام فارسی کلید تازهٔ چرخ‌وفلک'),
    (FA,
     f'نوار {EMO_RABBIT} با سرعت هدف',
     'نوار خرگوش با سرعت هدف',
     'reading', 'F-B6 نثر روش تندخوانی: ایموجی → واژه'),
    (FA,
     f'{EMO_RABBIT} جلو زدید!',
     'از خرگوش جلو زدید!',
     'reading', 'F-B7 بازخورد جلو زدن: ایموجی → واژه'),
    (FA,
     'دانهٔ کوارتز هم‌اندازه با بسامدهای یکسان به هم می‌خورند',
     'دانهٔ کوارتز هم‌اندازه، با بسامدی یکسان به هم می‌خورند',
     'reading', 'F-B8 اصلاح نگارشی متن ۲۰'),
    (FA,
     'سکویاهای غول‌پیکر را در برابر آتش‌سوزی محافظت می‌کند',
     'از سکویاهای غول‌پیکر در برابر آتش‌سوزی محافظت می‌کند',
     'reading', 'F-B9 اصلاح دستوری پرسش متن ۷'),
    (FA,
     'تنه را در برابر گرمای شدید آتش‌سوزی‌های گاه‌به‌گاه جنگل محافظت می‌کند',
     'از تنه در برابر گرمای شدید آتش‌سوزی‌های گاه‌به‌گاه جنگل محافظت می‌کند',
     'reading', 'F-B10 اصلاح دستوری نثر متن ۷'),
]


def main() -> int:
    files = {}
    applied, skipped, missing = [], [], []
    for fname, old, new, ex_id, what in PATCHES:
        if fname not in files:
            with open(ROOT + fname, 'r', encoding='utf-8') as f:
                files[fname] = f.read()
        body = files[fname]
        n = body.count(old)
        if n == 0:
            # پچ تبدیلی اعمال‌شده — رشتهٔ کهن رفته و رشتهٔ نو نشسته است
            skipped.append((ex_id, what, 'قبلاً اعمال شده'))
            continue
        if n > 1:
            missing.append((ex_id, what, f'{n} بار پیدا شد — رشتهٔ کهن یکتا نیست'))
            continue
        if new in body and old in new:
            # الگوی افزودنی (مثل F-A15 که رشتهٔ کهن داخل رشتهٔ نو می‌ماند) —
            # نشستن رشتهٔ نو یعنی قبلاً اعمال شده؛ وگرنه هر اجرا نسخهٔ تکراری می‌ساخت
            skipped.append((ex_id, what, 'قبلاً اعمال شده'))
            continue
        files[fname] = body.replace(old, new, 1)
        applied.append((ex_id, what, fname))
    for fname, body in files.items():
        with open(ROOT + fname, 'w', encoding='utf-8') as f:
            f.write(body)
    print('اعمال‌شده:', len(applied))
    for ex_id, what, fname in applied:
        print(f'  ✓ {ex_id}: {what} — {fname}')
    if skipped:
        print('بی‌صدا ردشده (قبلاً اعمال):', len(skipped))
        for ex_id, what, why in skipped:
            print(f'  · {ex_id}: {what} — {why}')
    if missing:
        print('خطا:', len(missing))
        for ex_id, what, why in missing:
            print(f'  ✋ {ex_id}: {what} — {why}')
        return 1
    print('sd-fa-wave173-spatial-reading-patch: ✓')
    return 0


if __name__ == '__main__':
    sys.exit(main())
