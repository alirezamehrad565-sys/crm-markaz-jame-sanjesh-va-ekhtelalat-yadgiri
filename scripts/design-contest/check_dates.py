def g2j(gy, gm, gd):
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy + 1 if gm > 2 else gy
    days = 355666 + (365 * gy) + ((gy2 + 3) // 4) - ((gy2 + 99) // 100) + ((gy2 + 399) // 400) + gd + g_d_m[gm - 1]
    jy = -1595 + (33 * (days // 12053))
    days %= 12053
    jy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        jy += (days - 1) // 365
        days = (days - 1) % 365
    if days < 186:
        jm = 1 + (days // 31); jd = 1 + (days % 31)
    else:
        jm = 7 + ((days - 186) // 30); jd = 1 + ((days - 186) % 30)
    return jy, jm, jd

def j2g(jy, jm, jd):
    jy += 1595
    days = -355668 + (365 * jy) + ((jy // 33) * 8) + (((jy % 33) + 3) // 4) + jd + ((0 if jm < 7 else 6) * (jm - 6) // 2 if False else (31 * (jm - 1) if jm < 7 else 30 * (jm - 7) + 186))
    gy = 400 * (days // 146097)
    days %= 146097
    if days > 36524:
        days -= 1
        gy += 100 * (days // 36524)
        days %= 36524
        if days >= 365: days += 1
    gy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        gy += (days - 1) // 365
        days = (days - 1) % 365
    gd = days + 1
    salem = [0, 31, (29 if (gy % 4 == 0 and gy % 100 != 0) or (gy % 400 == 0) else 28), 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    gm = 0
    for i in range(1, 13):
        if gd <= salem[i]:
            gm = i; break
        gd -= salem[i]
    return gy, gm, gd

import datetime
WD = ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه']
JM = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']

def show(jy, jm, jd):
    gy, gm, gd = j2g(jy, jm, jd)
    d = datetime.date(gy, gm, gd)
    print(f'{jy}/{jm:02d}/{jd:02d}  ->  {gy}-{gm:02d}-{gd:02d}  {WD[d.weekday()]}')

print('today gregorian 2026-12-02 weekday:', WD[datetime.date(2026, 12, 2).weekday()])
print('jalali of 2026-12-02:', g2j(2026, 12, 2))
for jd in [1, 3, 7, 8, 9, 11, 15, 17, 18, 22]:
    show(1405, 9, jd)
for jd in [1, 8, 15, 22, 27, 29]:
    show(1405, 8, jd)
