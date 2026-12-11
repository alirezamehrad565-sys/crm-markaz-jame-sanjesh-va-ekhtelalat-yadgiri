#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
sd-fa-durations-patch.py — موج «زمان تمرین بیشتر برای کودکان» (DURATIONS-CHILD)
پچ بایت‌به‌بیت باندل‌های وندور در public/play/sd/assets برای طولانی‌شدن جلسهٔ
تمرین‌ها (~۱٫۵ تا ۲ برابر) با دست‌نخوردن ماندن:
  · حالت assessment/check (آرگومان دوم count) و practice (آرگومان سوم) —
    سنجش عصبی و چالش روزانه (check) و حالت تمرینِ آموزشی دقیقاً مثل قبل کوتاه می‌مانند؛
  · نردبان سطح (levels:{min,max,start}، stair)، امتیازدهی، XP و همهٔ منطق‌ها —
    فقط «تعداد تلاش/معما/گذرهٔ جلسه» در حالت train جابه‌جا می‌شود؛
  · minutes:[a,b] درون‌باندل (برچسب «⏱️ X–Y min» راهنمای خود وندور) هم‌سو با
    زمان جدید به‌روزرسانی می‌شود تا منبع یکتا بماند (gen-sd-exercises.mjs از
    همین مقدار متادیتای /games را می‌سازد).
هر ویرایش فقط زمانی اعمال می‌شود که رشتهٔ قدیمی «دقیقاً یک بار» در باندل باشد؛
اگر اعمال‌شده باشد (اجرای مجدد) بی‌صدا رد می‌شود. اجرا: python3 scripts/sd-fa-durations-patch.py
"""
import sys

ROOT = '/home/z/my-project/repo/public/play/sd/assets/'
EX = 'exercises-C_E8AF3k.js'
SP = 'span-DR_0V-sP.js'

# (file, old, new, exercise, what)
PATCHES = [
    # ---------- سرعت ----------
    (EX, 'e.count(24,14,4),n=e.quick?e.stair(t,1,Oe,{start:4,target:.5})',
         'e.count(36,14,4),n=e.quick?e.stair(t,1,Oe,{start:4,target:.5})',
         'glance', 'train 24→36 گذر'),
    (EX, 'ex.glance.example`,minutes:[2,3],levels:',
         'ex.glance.example`,minutes:[3,4],levels:',
         'glance', 'minutes [2,3]→[3,4]'),
    (EX, 'e.count(30,30,6),n=e.stair(t,1,14)',
         'e.count(45,30,6),n=e.stair(t,1,14)',
         'reflex', 'train 30→45 گذر'),
    (EX, 'ex.reflex.example`,minutes:[1,2],levels:',
         'ex.reflex.example`,minutes:[2,3],levels:',
         'reflex', 'minutes [1,2]→[2,3]'),
    # path: ۳ نقطهٔ عددی هم‌زمان (تعداد مسیر ۲→۳ + مجموع نمره /2→/3 + نمایش پیشرفت i,2→i,3)
    (EX, 'for(let i=0;i<2;i++){let o=Ve(n);a=await Ge(t,Ue(o,He(n)),i,2);',
         'for(let i=0;i<3;i++){let o=Ve(n);a=await Ge(t,Ue(o,He(n)),i,3);',
         'path', 'مسیرها ۲→۳ (+ پیشرفت i,3)'),
    (EX, '{score:(r[0]+r[1])/2,detail:M(`ex.path.detail`',
         '{score:(r[0]+r[1])/3,detail:M(`ex.path.detail`',
         'path', 'میانگین نمره /2→/3'),
    (EX, 'ex.path.example`,minutes:[1,2],levels:',
         'ex.path.example`,minutes:[2,3],levels:',
         'path', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(16,10,3),n=e.stair(t,1,12)',
         'e.count(24,10,3),n=e.stair(t,1,12)',
         'reaction', 'train 16→24 گذر'),
    (EX, 'ex.reaction.example`,minutes:[1,2],levels:',
         'ex.reaction.example`,minutes:[2,3],levels:',
         'reaction', 'minutes [1,2]→[2,3]'),
    # ---------- توجه ----------
    # pilot: Xe = طول جلسهٔ train به ثانیه (۷۵→۱۱۰)
    (EX, 'Xe=75,Ze=20,Qe=12',
         'Xe=110,Ze=20,Qe=12',
         'pilot', 'طول جلسهٔ train 75s→110s'),
    (EX, 'ex.pilot.example`,minutes:[1,2],levels:',
         'ex.pilot.example`,minutes:[2,3],levels:',
         'pilot', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(10,10,2),n=e.stair(t,1,St,{target:.7})',
         'e.count(15,10,2),n=e.stair(t,1,St,{target:.7})',
         'radar', 'train 10→15 گذر'),
    (EX, 'ex.radar.example`,minutes:[2,3],levels:',
         'ex.radar.example`,minutes:[3,5],levels:',
         'radar', 'minutes [2,3]→[3,5]'),
    (EX, 'e.count(35,18,6),n=e.stair(t,1,14)',
         'e.count(52,18,6),n=e.stair(t,1,14)',
         'gonogo', 'train 35→52 گذر'),
    (EX, 'ex.gonogo.example`,minutes:[1,2],levels:',
         'ex.gonogo.example`,minutes:[2,3],levels:',
         'gonogo', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(28,14,4),n=e.stair(t,1,14)',
         'e.count(42,14,4),n=e.stair(t,1,14)',
         'msit', 'train 28→42 گذر'),
    (EX, 'ex.msit.example`,minutes:[1,2],levels:',
         'ex.msit.example`,minutes:[2,3],levels:',
         'msit', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(16,10,3),n=e.stair(t,1,10)',
         'e.count(24,10,3),n=e.stair(t,1,10)',
         'binding', 'train 16→24 گذر'),
    (EX, 'ex.binding.example`,minutes:[1,2],levels:',
         'ex.binding.example`,minutes:[2,3],levels:',
         'binding', 'minutes [1,2]→[2,3]'),
    (SP, 'i.count(32,16,6)',
         'i.count(48,16,6)',
         'flanker', 'train 32→48 گذر'),
    (SP, 'ex.flanker.example`,minutes:[1,2],levels:',
         'ex.flanker.example`,minutes:[2,3],levels:',
         'flanker', 'minutes [1,2]→[2,3]'),
    # ---------- کنترل ----------
    (EX, 'e.count(30,14,4),n=e.stair(t,1,14)',
         'e.count(45,14,4),n=e.stair(t,1,14)',
         'clash', 'train 30→45 گذر'),
    (EX, 'ex.clash.example`,minutes:[1,2],levels:',
         'ex.clash.example`,minutes:[2,3],levels:',
         'clash', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(32,20,6),n=e.stair(t,1,14)',
         'e.count(48,20,6),n=e.stair(t,1,14)',
         'switch', 'train 32→48 گذر'),
    (EX, 'ex.switch.example`,minutes:[1,2],levels:',
         'ex.switch.example`,minutes:[2,3],levels:',
         'switch', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(24,16,5),n=e.stair(t,1,10)',
         'e.count(34,16,5),n=e.stair(t,1,10)',
         'sorting', 'train 24→34 گذر'),
    (EX, 'ex.sorting.example`,minutes:[1,2],levels:',
         'ex.sorting.example`,minutes:[2,3],levels:',
         'sorting', 'minutes [1,2]→[2,3]'),
    # ---------- حافظهٔ کاری ----------
    (EX, 'tn=12,nn=2,rn=.3',
         'tn=12,nn=3,rn=.3',
         'echo', 'سری‌ها در train ۲→۳'),
    (EX, 'ex.echo.example`,minutes:[1,2],levels:',
         'ex.echo.example`,minutes:[2,3],levels:',
         'echo', 'minutes [1,2]→[2,3]'),
    (EX, 'a=e.count(10,10,3),o=e.stair(a,mn,hn,{target:.7})',
         'a=e.count(15,10,3),o=e.stair(a,mn,hn,{target:.7})',
         'grid', 'train 10→15 گذر'),
    (EX, 'ex.grid.example`,minutes:[1,3],levels:',
         'ex.grid.example`,minutes:[2,4],levels:',
         'grid', 'minutes [1,3]→[2,4]'),
    (EX, 'e.count(10,10,3),n=e.stair(t,vn,yn,{target:.7})',
         'e.count(15,10,3),n=e.stair(t,vn,yn,{target:.7})',
         'digits', 'train 10→15 گذر'),
    (EX, 'ex.digits.example`,minutes:[2,3],levels:',
         'ex.digits.example`,minutes:[3,5],levels:',
         'digits', 'minutes [2,3]→[3,5]'),
    (SP, 'o.count(10,10,3)',
         'o.count(15,10,3)',
         'span', 'train 10→15 گذر'),
    (SP, 'ex.span.example`,minutes:[2,3],levels:',
         'ex.span.example`,minutes:[3,5],levels:',
         'span', 'minutes [2,3]→[3,5]'),
    # ---------- حافظه ----------
    # vault: تعداد واژهٔ مطالعه در هر سطح 4+2n→6+2n (پروب‌ها = 2r خودکار)
    (EX, 'Sn=e=>4+e*2',
         'Sn=e=>6+e*2',
         'vault', 'واژه‌ها در هر سطح 4+2n→6+2n'),
    (EX, 'ex.vault.example`,minutes:[1,3],levels:',
         'ex.vault.example`,minutes:[2,4],levels:',
         'vault', 'minutes [1,3]→[2,4]'),
    # pairs: تعداد جفت در هر سطح n+2→n+3 (دو دور train خودِ قبل)
    (EX, 'Tn=10,En=e=>e+2;',
         'Tn=10,En=e=>e+3;',
         'pairs', 'جفت‌ها در هر سطح n+2→n+3'),
    (EX, 'ex.pairs.example`,minutes:[1,3],levels:',
         'ex.pairs.example`,minutes:[2,4],levels:',
         'pairs', 'minutes [1,3]→[2,4]'),
    (EX, 'let t=e.count(3,2,1),n=e.stair(8,1,6,{target:.75})',
         'let t=e.count(5,2,1),n=e.stair(8,1,6,{target:.75})',
         'stories', 'دورهای داستان train ۳→۵'),
    (EX, 'ex.stories.example`,minutes:[2,5],levels:',
         'ex.stories.example`,minutes:[3,7],levels:',
         'stories', 'minutes [2,5]→[3,7]'),
    # memoria: دورهای بازی train ۲→۳ (داخل تعریف خود memoria)
    (EX, 'let t=Math.round(e.level),n=e.practice?1:2,r=[],i={pairs:3,turns:3,acc:1}',
         'let t=Math.round(e.level),n=e.practice?1:3,r=[],i={pairs:3,turns:3,acc:1}',
         'memoria', 'دورها train ۲→۳'),
    (EX, 'ex.memoria.example`,minutes:[1,3],levels:',
         'ex.memoria.example`,minutes:[2,4],levels:',
         'memoria', 'minutes [1,3]→[2,4]'),
    # ---------- فضایی / استدلال ----------
    (EX, 'e.count(20,20,4),n=e.stair(t,1,Qn)',
         'e.count(30,20,4),n=e.stair(t,1,Qn)',
         'rotate', 'train 20→30 گذر'),
    (EX, 'ex.rotate.example`,minutes:[1,2],levels:',
         'ex.rotate.example`,minutes:[2,3],levels:',
         'rotate', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(10,6,2),n=e.stair(t,1,9,{target:.75})',
         'e.count(15,6,2),n=e.stair(t,1,9,{target:.75})',
         'matrix', 'train 10→15 گذر'),
    (EX, 'ex.matrix.example`,minutes:[2,3],levels:',
         'ex.matrix.example`,minutes:[3,4],levels:',
         'matrix', 'minutes [2,3]→[3,4]'),
    (EX, 'e.count(14,14,3),n=e.stair(t,1,Er)',
         'e.count(21,14,3),n=e.stair(t,1,Er)',
         'odd', 'train 14→21 گذر'),
    (EX, 'ex.odd.example`,minutes:[1,2],levels:',
         'ex.odd.example`,minutes:[2,3],levels:',
         'odd', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(1,1,1),n=e.stair(t,1,la,{target:.8})',
         'e.count(2,1,1),n=e.stair(t,1,la,{target:.8})',
         'crackTheCode', 'معماهای train ۱→۲ (check=چالش روزانه، دست‌نخورده)'),
    (EX, 'ex.crackTheCode.example`,minutes:[1,2],levels:',
         'ex.crackTheCode.example`,minutes:[2,3],levels:',
         'crackTheCode', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(8,6,2),n=e.stair(t,1,lr,{target:.7})',
         'e.count(11,6,2),n=e.stair(t,1,lr,{target:.7})',
         'towers', 'معماهای train ۸→۱۱'),
    (EX, 'ex.towers.example`,minutes:[2,5],levels:',
         'ex.towers.example`,minutes:[3,7],levels:',
         'towers', 'minutes [2,5]→[3,7]'),
    (EX, 'let t=e.count(3,2,1),n=e.stair(t,1,8,{target:.75}),r=new Set,i=0;for(let a=0;a<t;a++){e.progress(a/t,`${a+1}/${t}`);let o=e.practice?1:n.int,s=Us.filter',
         'let t=e.count(5,2,1),n=e.stair(t,1,8,{target:.75}),r=new Set,i=0;for(let a=0;a<t;a++){e.progress(a/t,`${a+1}/${t}`);let o=e.practice?1:n.int,s=Us.filter',
         'tangram', 'معماهای train ۳→۵'),
    (EX, 'ex.tangram.example`,minutes:[1.5,2.5],levels:',
         'ex.tangram.example`,minutes:[2,4],levels:',
         'tangram', 'minutes [1.5,2.5]→[2,4]'),
    (EX, 'e.count(3,2,1),n=e.stair(t,1,8,{target:.75}),r=new Set,i=0;for(let a=0;a<t;a++){e.progress(a/t,`${a+1}/${t}`);let o=e.practice?1:n.int,s=Ec.filter',
         'e.count(4,2,1),n=e.stair(t,1,8,{target:.75}),r=new Set,i=0;for(let a=0;a<t;a++){e.progress(a/t,`${a+1}/${t}`);let o=e.practice?1:n.int,s=Ec.filter',
         'nonogram', 'معماهای train ۳→۴'),
    (EX, 'ex.nonogram.example`,minutes:[1.5,2],levels:',
         'ex.nonogram.example`,minutes:[2,3],levels:',
         'nonogram', 'minutes [1.5,2]→[2,3]'),
    (EX, 'e.count(3,2,1),n=e.stair(t,1,gc,{target:.75})',
         'e.count(5,2,1),n=e.stair(t,1,gc,{target:.75})',
         'game2048', 'معماهای train ۳→۵'),
    (EX, 'ex.game2048.example`,minutes:[1,2],levels:',
         'ex.game2048.example`,minutes:[2,3],levels:',
         'game2048', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(8,6,2),n=e.stair(t,1,8,{target:.75})',
         'e.count(12,6,2),n=e.stair(t,1,8,{target:.75})',
         'resources', 'سناریوهای train ۸→۱۲'),
    (EX, 'ex.resources.example`,minutes:[2,4],levels:',
         'ex.resources.example`,minutes:[3,6],levels:',
         'resources', 'minutes [2,4]→[3,6]'),
    # ---------- حساب و خواندن ----------
    (EX, 'e.count(20,12,4),n=e.stair(t,1,10)',
         'e.count(30,12,4),n=e.stair(t,1,10)',
         'math', 'train 20→30 گذر'),
    (EX, 'ex.math.example`,minutes:[1,2],levels:',
         'ex.math.example`,minutes:[2,3],levels:',
         'math', 'minutes [1,2]→[2,3]'),
    # reading: Uc = تعداد متن در جلسهٔ train (۲→۳)؛ همهٔ استفاده‌ها از همین ثابت‌اند
    (EX, 'Uc=2,Wc=`synapse_reading_recent_passages`',
         'Uc=3,Wc=`synapse_reading_recent_passages`',
         'reading', 'متن‌های train ۲→۳'),
    (EX, 'ex.reading.example`,minutes:[1,2],practice:!1,levels:',
         'ex.reading.example`,minutes:[2,3],practice:!1,levels:',
         'reading', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(20,14,4),n=e.stair(t,1,12)',
         'e.count(30,14,4),n=e.stair(t,1,12)',
         'dots', 'train 20→30 گذر'),
    (EX, 'ex.dots.example`,minutes:[1,2],levels:',
         'ex.dots.example`,minutes:[2,3],levels:',
         'dots', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(8,6,2),n=e.stair(t,1,il)',
         'e.count(12,6,2),n=e.stair(t,1,il)',
         'anagrams', 'واژه‌های train ۸→۱۲'),
    (EX, 'ex.anagrams.example`,minutes:[1.5,2.5],levels:',
         'ex.anagrams.example`,minutes:[2,4],levels:',
         'anagrams', 'minutes [1.5,2.5]→[2,4]'),
    (EX, 'e.count(25,15,5),n=e.stair(t,1,12)',
         'e.count(38,15,5),n=e.stair(t,1,12)',
         'fluency', 'train 25→38 گذر'),
    (EX, 'ex.fluency.example`,minutes:[1,2],levels:',
         'ex.fluency.example`,minutes:[2,3],levels:',
         'fluency', 'minutes [1,2]→[2,3]'),
    # ---------- هماهنگی ----------
    (EX, 'e.count(10,8,3),n=e.stair(t,1,10)',
         'e.count(15,8,3),n=e.stair(t,1,10)',
         'tapSeq', 'train 10→15 گذر'),
    (EX, 'ex.tapSeq.example`,minutes:[1,2],levels:',
         'ex.tapSeq.example`,minutes:[2,3],levels:',
         'tapSeq', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(12,8,3),n=e.stair(t,1,10)',
         'e.count(18,8,3),n=e.stair(t,1,10)',
         'swipePattern', 'train 12→18 گذر'),
    (EX, 'ex.swipePattern.example`,minutes:[1,2],levels:',
         'ex.swipePattern.example`,minutes:[2,3],levels:',
         'swipePattern', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(24,16,6),n=e.stair(t,1,10)',
         'e.count(36,16,6),n=e.stair(t,1,10)',
         'rhythm', 'train 24→36 گذر'),
    (EX, 'ex.rhythm.example`,minutes:[1,2],levels:',
         'ex.rhythm.example`,minutes:[2,3],levels:',
         'rhythm', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(26,16,5),n=e.stair(t,1,12)',
         'e.count(38,16,5),n=e.stair(t,1,12)',
         'crossMove', 'train 26→38 گذر'),
    (EX, 'ex.crossMove.example`,minutes:[1,2],levels:',
         'ex.crossMove.example`,minutes:[2,3],levels:',
         'crossMove', 'minutes [1,2]→[2,3]'),
    (EX, 'e.count(18,12,4),n=e.stair(t,1,10)',
         'e.count(27,12,4),n=e.stair(t,1,10)',
         'dualTask', 'train 18→27 گذر'),
    (EX, 'ex.dualTask.example`,minutes:[1,2],levels:',
         'ex.dualTask.example`,minutes:[2,3],levels:',
         'dualTask', 'minutes [1,2]→[2,3]'),
]


def main():
    files = {}
    applied, skipped, failed = [], [], []
    for f, old, new, ex, what in PATCHES:
        if f not in files:
            with open(ROOT + f, 'rb') as fh:
                files[f] = fh.read()
        data = files[f]
        ob, nb = old.encode('utf-8'), new.encode('utf-8')
        c_old, c_new = data.count(ob), data.count(nb)
        if c_old == 1:
            files[f] = data.replace(ob, nb)
            applied.append((f, ex, what))
        elif c_old == 0 and c_new >= 1:
            skipped.append((f, ex, what + ' — قبلاً اعمال شده'))
        else:
            failed.append((f, ex, what, c_old, c_new))
    if failed:
        for f, ex, what, co, cn in failed:
            print(f'FAIL {f} :: {ex} :: {what} :: old×{co} new×{cn}')
        sys.exit(1)
    for f, data in files.items():
        with open(ROOT + f, 'wb') as fh:
            fh.write(data)
    for f, ex, what in applied:
        print(f'APPLIED {f} :: {ex} :: {what}')
    for f, ex, what in skipped:
        print(f'SKIPPED {f} :: {ex} :: {what}')
    print(f'--- applied={len(applied)} already={len(skipped)} failed={len(failed)} ---')


if __name__ == '__main__':
    main()
