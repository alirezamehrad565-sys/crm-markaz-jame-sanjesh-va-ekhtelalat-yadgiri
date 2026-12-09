#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
sd-fa-wave170-memory-patch.py — موج «دستهٔ حافظهٔ کاری و حافظه» (MEMORY-TEXT-170)
پچ بایت‌به‌بیت باندل‌های وندور در public/play/sd/assets برای دو حکم واقعی تیم ممیزی ب:
  ۱) ایموجی خام نمونه‌های متنی معرفیِ «جفت‌ها» و «کارت‌های حافظه» — نمادهای محتوایی
     درون‌بازی (سپرایت کارت‌ها) با حکم «محتوای وندور» دست‌نخورده می‌مانند؛ فقط متنِ
     رابط (مثال/توضیح) به واژهٔ فارسی همان نماد تبدیل می‌شود:
       🍎 → «سیب» · 🦁 → «شیر»
  ۲) واحد لاتین «s» در برچسب سطح «حافظهٔ داستان» → «ثانیه».
هر ویرایش فقط زمانی اعمال می‌شود که رشتهٔ قدیمی «دقیقاً یک بار» در باندل باشد؛
اگر اعمال‌شده باشد (اجرای مجدد) بی‌صدا رد می‌شود. اجرا: python3 scripts/sd-fa-wave170-memory-patch.py
نکتهٔ ارقام: ارقام لاتینِ رشته‌های وندور با فونت وزیرمتن FD (نگاشت cmap مستند در
NOTICE-MODIFICATIONS) به گلیف فارسی رندر می‌شوند — اثبات رفتاری موج ۱۷۰ — پس
هیچ پچ عددی لازم نیست و محرک‌های عددی هم عمداً LTR/لاتین می‌مانند (حکم موج ۱۶۹).
"""
import sys

ROOT = '/home/z/my-project/repo/public/play/sd/assets/'
FA = 'fa-D51iDAK0.js'
EX = 'exercises-C_E8AF3k.js'

# (file, old, new, exercise, what)
PATCHES = [
    (FA,
     'مثال: جفت 🍎 – چکش را دیدید. بعداً 🍎 ظاهر می‌شود ← «چکش» را انتخاب کنید.',
     'مثال: جفت سیب – چکش را دیدید. بعداً سیب ظاهر می‌شود ← «چکش» را انتخاب کنید.',
     'pairs', 'مثال: ایموجی سیب → واژهٔ «سیب»'),
    (FA,
     'مثلاً 🍎 – چکش.',
     'مثلاً سیب – چکش.',
     'pairs', 'روش بازی: ایموجی سیب → واژهٔ «سیب»'),
    (FA,
     'مثلاً 🍎 🔗 چکش.',
     'مثلاً سیب 🔗 چکش.',
     'pairs', 'توضیح: ایموجی سیب → واژهٔ «سیب» (پیوند‌ساز 🔗 در اطلس وکتوری می‌شود)'),
    (FA,
     'کارت 🦁 را برگردانید، به یاد بیاورید 🦁 دیگر کجا بود و جفتشان کنید.',
     'کارت شیر را برگردانید، به یاد بیاورید شیر دیگر کجا بود و جفتشان کنید.',
     'memoria', 'مثال: ایموجی شیر → واژهٔ «شیر»'),
    (EX,
     '❓ · ${t.delay} s',
     '❓ · ${t.delay} ثانیه',
     'stories', 'برچسب سطح: واحد لاتین «s» → «ثانیه»'),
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
            # یا قبلاً اعمال شده یا رشتهٔ مأخذ عوض شده — تفکیک با جست‌وجوی نو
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
    print('sd-fa-wave170-memory-patch: ✓')
    return 0


if __name__ == '__main__':
    sys.exit(main())
