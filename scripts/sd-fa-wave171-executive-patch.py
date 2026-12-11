#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
sd-fa-wave171-executive-patch.py — موج «دستهٔ حل مسئله و انعطاف» (EXECUTIVE-TEXT-171)
پچ بایت‌به‌بیت باندل وندور exercises-C_E8AF3k.js برای سه حکم مهم ممیزی تیم ب:
  ۱) باگ سقف نمرهٔ «مسیر اعداد»: سه صفحه اجرا می‌شود ولی فرمول score فقط دو صفحه
     را میانگین می‌گرفت — (r[0]+r[1])/3 یعنی حتی اجرای بی‌نقص سقف ~۶۶٫۷ از ۱۰۰؛
     حکم سنجش، نه طراحی. r در همین مسیر اجرا همیشه ۳ عضو دارد (حلقهٔ سه‌تایی
     پیش از return)؛ مسیر quick و practice فرمول جدا دارند و دست نمی‌خورند.
       score:(r[0]+r[1])/3 → score:(r[0]+r[1]+r[2])/3
  ۲) ناسازگاری محرک با متن فارسی: نسخهٔ یکی‌درمیان «مسیر اعداد» حروف لاتین
     A..M می‌ساخت در حالی که متن فارسی وندور «۱ ← ا ← ۲ ← ب ← ۳ ← پ» وعده می‌دهد.
     الفبای ۱۳حرفی فارسی هم‌طول جایگزین می‌شود (اندیس‌گذاری و ترتیب هجایی پابرجا):
       ABCDEFGHIJKLM → ابپتثجچحخدذرز
  ۳) واحد لاتین «s» در detail کارت نتیجهٔ «دسته‌بندی کارت‌ها» (عین حکم موج ۱۷۰
     برای حافظهٔ داستان):
       cats:te})} · ${se} s` → cats:te})} · ${se} ثانیه`
هر ویرایش فقط زمانی اعمال می‌شود که رشتهٔ کهن «دقیقاً یک بار» در باندل باشد؛
اگر اعمال‌شده باشد (اجرای مجدد) بی‌صدا رد می‌شود. اجرا: python3 scripts/sd-fa-wave171-executive-patch.py
نکتهٔ ارقام: ارقام لاتینِ رشته‌های وندور با فونت وزیرمتن FD (نگاشت cmap مستند در
NOTICE-MODIFICATIONS) به گلیف فارسی رندر می‌شوند — حکم موج ۱۷۰ — پس هیچ پچ
عددی لازم نیست و پنجرهٔ میلی‌ثانیه‌ای «تغییر قانون» هم عمداً LTR/لاتین می‌ماند.
نمادهای محتوایی (کارت‌های رنگ/شکل/تعداد دسته‌بندی، آیکون کالاهای بساط بازار،
پیکان‌های ▲★●■) محتوای وندورند و یک بایت تغییر نمی‌کنند — هشدار ممیزی:
افزودنشان به اطلس وکتور، بعد «رنگ» بازی دسته‌بندی را می‌شکند.
"""
import sys

ROOT = '/home/z/my-project/repo/public/play/sd/assets/'
EX = 'exercises-C_E8AF3k.js'

# (file, old, new, exercise, what)
PATCHES = [
    (EX,
     'score:(r[0]+r[1])/3',
     'score:(r[0]+r[1]+r[2])/3',
     'path', 'سقف نمره: میانگین سه صفحهٔ کامل — r[2] دیگر دور ریخته نمی‌شود'),
    (EX,
     'ABCDEFGHIJKLM',
     'ابپتثجچحخدذرز',
     'path', 'محرک یکی‌درمیان: الفبای لاتین A..M → سیزده حرف هجایی فارسی'),
    (EX,
     'cats:te})} · ${se} s`',
     'cats:te})} · ${se} ثانیه`',
     'sorting', 'برچسب نتیجه: واحد لاتین «s» → «ثانیه»'),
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
    print('sd-fa-wave171-executive-patch: ✓')
    return 0


if __name__ == '__main__':
    sys.exit(main())
