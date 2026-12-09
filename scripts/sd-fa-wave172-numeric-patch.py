#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
sd-fa-wave172-numeric-patch.py — موج «دستهٔ عدد، حساب و استدلال» (NUMERIC-TEXT-172)
پچ بایت‌به‌بیت باندل‌های وندور برای شش حکم ممیزی سه‌تیمی موج ۱۷۲ (t-numeric):

  F-B11 (مهم، exercises) — شمارش معکوس «چالش بعدی» رمزگشایی یکاهای لاتین h/min
  در جملهٔ فارسی می‌ساخت (فونت FD فقط ارقام را می‌پوشاند نه این واحدها را):
    `${…} h ${…} min` / `${n} min` → «ساعت / دقیقه»

  F-B4.1 (مهم، exercises) — وردیکت پاسخ نادرست «تخمین نقطه‌ها» جملهٔ انگلیسی
  «vs» داشت («پاسخ درست: 21 vs 27» برای کودک فارسی‌زبان):
    was:`${y} vs ${b}` → was:`${y} در برابر ${b}`

  F-B4.7 (جزئی، exercises) — برچسب سطح «تخمین نقطه‌ها» علامت درصد لاتین U+0025
  به ٪ فارسی U+066A (نماد تایپوگرافی است نه رقم — ارقام لاتین طبق حکم FD می‌مانند):
    toFixed(0)}%` → toFixed(0)}٪`

  F-B5.4 (میانه، span) — برچسب دکمهٔ پاک‌کن کی‌پد مشترک (digits/span/math)
  حرف لاتین «C» بود؛ برای کودک فارسی بی‌معنا:
    n===`clr`?`C`:n → n===`clr`?`پاک`:n   (⌫ نماد کارکردی عین خودش می‌ماند)

  F-B17 (جزئی، fa) — واژهٔ «قرص‌ها» در راهنمای رمزگشایی تداعی دارو می‌کرد:
    «قرص‌ها را تنظیم کنید» → «چرخه‌های قفل را تنظیم کنید»

  F-B4.6 (جزئی، fa) — ex.dots.example تنها مثال بی‌پیشوند «مثال:» کل دسته بود:
    پیشوند «مثال: » افزوده می‌شود (هم‌خوان odd/math)

هر ویرایش فقط زمانی اعمال می‌شود که رشتهٔ کهن «دقیقاً یک بار» در فایل باشد؛
اگر اعمال‌شده باشد (اجرای مجدد) بی‌صدا رد می‌شود — idempotent.
اجرا: python3 scripts/sd-fa-wave172-numeric-patch.py

نکته‌ها:
· آینهٔ دسکتاپ desktop/src-tauri/resources/engine/ در gitignore است و در بیلد نصاب
  از public/ تازه می‌شود — پچ آنجا لازم نیست (همان الگوی موج‌های ۱۷۰/۱۷۱).
· منطق بازی هرگز تغییر نمی‌کند؛ این شش مورد فقط متن/برچسب‌اند.
· سنگ U+1FAA8 (2048) و دایره‌های ● دموی dots و شکل‌های SVG odd و علامت‌های
  + − × ÷ محتوای وندورند و یک بایت تغییر نمی‌کنند — افزودن‌شان به اطلس ممنوع.
· ارقام لاتین متن fa («1 رقم درست…»، «2 + 2 = 4»، «3 یا 4 رقمی») با فونت FD به
  گلیف فارسی رندر می‌شوند — حکم موج ۱۷۰ — پچ عددی ممنوع و اعمال‌نشده.
"""
import sys

ROOT = '/home/z/my-project/repo/public/play/sd/assets/'
EX = 'exercises-C_E8AF3k.js'
SPAN = 'span-DR_0V-sP.js'
FA = 'fa-D51iDAK0.js'

# (file, old, new, exercise, what)
PATCHES = [
    (EX,
     'n>=60?`${Math.floor(n/60)} h ${n%60} min`:`${n} min`',
     'n>=60?`${Math.floor(n/60)} ساعت ${n%60} دقیقه`:`${n} دقیقه`',
     'crackTheCode', 'شمارش معکوس چالش روزانه: یکای لاتین h/min → «ساعت/دقیقه»'),
    (EX,
     'was:`${y} vs ${b}`',
     'was:`${y} در برابر ${b}`',
     'dots', 'وردیکت پاسخ نادرست: جملهٔ انگلیسی «vs» → «در برابر»'),
    (EX,
     'levelLabel:e=>`${(Zc(e)*100).toFixed(0)}%`',
     'levelLabel:e=>`${(Zc(e)*100).toFixed(0)}٪`',
     'dots', 'برچسب سطح: ٪ فارسی (U+066A) به‌جای U+0025'),
    (SPAN,
     'n===`del`?`⌫`:n===`clr`?`C`:n',
     'n===`del`?`⌫`:n===`clr`?`پاک`:n',
     'math', 'کی‌پد مشترک: برچسب پاک‌کن «C» → «پاک»'),
    (FA,
     'قرص‌ها را تنظیم کنید',
     'چرخه‌های قفل را تنظیم کنید',
     'crackTheCode', 'واژهٔ «قرص‌ها» (تداعی دارو) → «چرخه‌های قفل»'),
    (FA,
     'ex.dots.example":`سریع سمتی را بزنید که نقطه‌های بیشتری دارد',
     'ex.dots.example":`مثال: سریع سمتی را بزنید که نقطه‌های بیشتری دارد',
     'dots', 'پیشوند «مثال:» هم‌خوان odd/math'),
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
            if new in body:
                skipped.append((ex_id, what, 'قبلاً اعمال شده'))
            else:
                missing.append((ex_id, what, 'رشتهٔ مأخذ پیدا نشد — باندل عوض شده است'))
            continue
        if n > 1:
            missing.append((ex_id, what, f'{n} بار پیدا شد — رشتهٔ کهن یکتا نیست'))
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
    print('sd-fa-wave172-numeric-patch: ✓')
    return 0


if __name__ == '__main__':
    sys.exit(main())
