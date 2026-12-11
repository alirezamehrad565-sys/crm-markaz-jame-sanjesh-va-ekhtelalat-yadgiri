import datetime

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
        jm = 1 + (days // 31)
        jd = 1 + (days % 31)
    else:
        jm = 7 + ((days - 186) // 30)
        jd = 1 + ((days - 186) % 30)
    return jy, jm, jd

def j2g(jy, jm, jd):
    jy += 1595
    days = -355668 + (365 * jy) + ((jy // 33) * 8) + (((jy % 33) + 3) // 4) + jd
    if jm < 7:
        days += (jm - 1) * 31
    else:
        days += ((jm - 7) * 30) + 186
    gy = 400 * (days // 146097)
    days %= 146097
    if days > 36524:
        gy += 100 * (days // 36524)
        days %= 36524
        if days >= 365:
            days += 1
    gy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        gy += (days - 1) // 365
        days = (days - 1) % 365
    gd = days + 1
    g_m = [0, 31, 29 if (gy % 4 == 0 and gy % 100 != 0) or gy % 400 == 0 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    gm = 0
    for i in range(1, 13):
        if gd <= g_m[i]:
            gm = i
            break
        gd -= g_m[i]
    return gy, gm, gd

WD = ['دوشنبه', 'سه‌شنبه', 'دربعنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه']
MONTHS = [None,'فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']

def show(gy, gm, gd):
    d = datetime.date(gy, gm, gd)
    jy, jm, jd = g2j(gy, gm, gd)
    print(f'{gy:04d}-{gm:02d}-{gd:02d} => {jy}/{jm:02d}/{jd:02d} ({MONTHS[jm]} {jd}) => {WD[d.weekday()]}')

def showj(jy, jm, jd):
    gy, gm, gd = j2g(jy, jm, jd)
    d = datetime.date(gy, gm, gd)
    print(f'{jy}/{jm:02d}/{jd:02d} ({MONTHS[jm]} {jd}) => {gy:04d}-{gm:02d}-{gd:02d} => {WD[d.weekday()]}')

show(2026, 12, 2)
for jd in (4, 9, 10, 11, 13, 15, 18):
    showj(1405, 9, jd)
showj(1405, 8, 26)
showj(1405, 8, 28)
showj(1405, 9, 3)
showj(1405, 9, 1)
