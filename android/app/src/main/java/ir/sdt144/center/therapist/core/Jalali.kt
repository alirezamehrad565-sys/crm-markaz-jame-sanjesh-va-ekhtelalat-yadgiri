package ir.sdt144.center.therapist.core

import java.time.Instant
import java.time.ZoneOffset

/**
 * پورت هم‌ارز src/core/shared/time.ts سامانهٔ مرکز — الگوریتم تبدیل جلالی با همان BREAKS مرکز.
 * تقسیم/باقیماندهٔ Int در کاتلین به‌سمت صفر گرد می‌کند = همان Math.trunc جاوااسکریپت.
 */
object Jalali {

    const val TEHRAN_OFFSET_MINUTES = 210
    const val TEHRAN_OFFSET_MS: Long = TEHRAN_OFFSET_MINUTES * 60_000L

    val WEEKDAY_NAMES_FA = listOf("شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه")

    val JALALI_MONTHS_FA = listOf(
        "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
        "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
    )

    private val BREAKS = intArrayOf(
        -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
        1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178
    )

    data class JalaliParts(val jy: Int, val jm: Int, val jd: Int)
    data class GregorianParts(val gy: Int, val gm: Int, val gd: Int)
    private data class Cal(val leap: Int, val gy: Int, val march: Int)

    private fun jalCal(jy: Int, withoutLeap: Boolean = false): Cal {
        val bl = BREAKS.size
        val gy = jy + 621
        var leapJ = -14
        var jp = BREAKS[0]
        var jm = 0
        var jump = 0
        var leap = 0
        var n = 0
        for (i in 1 until bl) {
            jm = BREAKS[i]
            jump = jm - jp
            if (jy < jm) break
            leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4)
            jp = jm
        }
        n = jy - jp
        leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
        if (mod(jump, 33) == 4 && jump - n == 4) leapJ += 1
        val leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
        val march = 20 + leapJ - leapG
        if (!withoutLeap) {
            if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33
            leap = mod(mod(n + 1, 33) - 1, 4)
            if (leap == -1) leap = 4
        }
        return Cal(leap, gy, march)
    }

    private fun g2d(gy: Int, gm: Int, gd: Int): Int {
        var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408
        d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
        return d
    }

    private fun d2g(jdn: Int): GregorianParts {
        var j = 4 * jdn + 139361631
        j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
        val i = div(mod(j, 1461), 4) * 5 + 308
        val gd = div(mod(i, 153), 5) + 1
        val gm = mod(div(i, 153), 12) + 1
        val gy = div(j, 1461) - 100100 + div(8 - gm, 6)
        return GregorianParts(gy, gm, gd)
    }

    private fun j2d(jy: Int, jm: Int, jd: Int, r: Cal): Int =
        g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1

    private fun d2j(jdn: Int): JalaliParts {
        val gy = d2g(jdn).gy
        var jy = gy - 621
        val r = jalCal(jy)
        val jdn1f = g2d(gy, 3, r.march)
        var k = jdn - jdn1f
        if (k >= 0) {
            if (k <= 185) return JalaliParts(jy, 1 + div(k, 31), mod(k, 31) + 1)
            k -= 186
        } else {
            jy -= 1
            k += 179
            if (r.leap == 1) k += 1
        }
        return JalaliParts(jy, 7 + div(k, 30), mod(k, 30) + 1)
    }

    fun toJalaliParts(gy: Int, gm: Int, gd: Int): JalaliParts = d2j(g2d(gy, gm, gd))

    fun jalaliToGregorian(jy: Int, jm: Int, jd: Int): GregorianParts = d2g(j2d(jy, jm, jd, jalCal(jy)))

    /** طول ماه جلالی — پایهٔ تقویم UI (۱–۶: ۳۱، ۷–۱۱: ۳۰، اسفند: کبیسه ۳۰ / غیرکبیسه ۲۹) */
    fun monthLength(jy: Int, jm: Int): Int = when {
        jm <= 6 -> 31
        jm <= 11 -> 30
        else -> if (jalCal(jy).leap == 1) 30 else 29
    }

    /** پورت iranianWeekdayOfYmd — ۰=شنبه تا ۶=جمعه */
    fun iranianWeekdayOfYmd(ymd: String): Int {
        val ms = Instant.parse("${ymd}T12:00:00.000Z").toEpochMilli() + TEHRAN_OFFSET_MS
        val jsDay = Instant.ofEpochMilli(ms).atOffset(ZoneOffset.UTC).dayOfWeek.value % 7
        return (jsDay + 1) % 7
    }

    /** پورت faDigits — ارقام فارسی */
    fun faDigits(input: Any): String {
        val fa = "۰۱۲۳۴۵۶۷۸۹"
        return input.toString().map { ch ->
            if (ch.isDigit()) fa[ch - '0'] else ch
        }.joinToString("")
    }

    fun jalaliLabel(gy: Int, gm: Int, gd: Int): String {
        val j = toJalaliParts(gy, gm, gd)
        return faDigits("${j.jd} ${JALALI_MONTHS_FA[j.jm - 1]} ${j.jy}")
    }

    fun jalaliFullLabel(gy: Int, gm: Int, gd: Int): String =
        "${WEEKDAY_NAMES_FA[iranianWeekdayOfYmd(ymdOf(gy, gm, gd))]} ${jalaliLabel(gy, gm, gd)}"

    fun ymdOf(gy: Int, gm: Int, gd: Int): String =
        String.format(java.util.Locale.ROOT, "%04d-%02d-%02d", gy, gm, gd)

    fun todayGregorianTehran(nowMs: Long = System.currentTimeMillis()): GregorianParts {
        val t = Instant.ofEpochMilli(nowMs + TEHRAN_OFFSET_MS).atOffset(ZoneOffset.UTC)
        return GregorianParts(t.year, t.monthValue, t.dayOfMonth)
    }

    fun tehranTodayYmd(nowMs: Long = System.currentTimeMillis()): String {
        val t = todayGregorianTehran(nowMs)
        return ymdOf(t.gy, t.gm, t.gd)
    }

    fun tehranTodayJalali(nowMs: Long = System.currentTimeMillis()): JalaliParts {
        val g = todayGregorianTehran(nowMs)
        return toJalaliParts(g.gy, g.gm, g.gd)
    }

    fun pad2(n: Int): String = if (n < 10) "0$n" else n.toString()

    /**
     * سن بر پایهٔ تاریخ جلالی — خروجی (سال، ماه، روز)؛ امانت‌داری روز با طول ماه جلالی.
     * اگر امروز قبل از سالگرد تولد باشد، ماه و سال کم می‌شود.
     */
    fun ageFromJalali(
        todayJy: Int, todayJm: Int, todayJd: Int,
        birthJy: Int, birthJm: Int, birthJd: Int
    ): Triple<Int, Int, Int> {
        var years = todayJy - birthJy
        var months = todayJm - birthJm
        var days = todayJd - birthJd
        if (years < 0 || (years == 0 && (months < 0 || (months == 0 && days < 0)))) {
            return Triple(0, 0, 0)
        }
        if (days < 0) {
            months--
            val prevYear = if (todayJm == 1) todayJy - 1 else todayJy
            val prevMonth = if (todayJm == 1) 12 else todayJm - 1
            days += monthLength(prevYear, prevMonth)
        }
        if (months < 0) {
            months += 12
            years--
        }
        return Triple(years.coerceAtLeast(0), months.coerceAtLeast(0), days.coerceAtLeast(0))
    }

    private fun div(a: Int, b: Int): Int = a / b
    private fun mod(a: Int, b: Int): Int = a % b
}
