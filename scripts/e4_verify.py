#!/usr/bin/env python3
"""E4 final verification: budgets (chars), structure locks, references, slop."""
import re, sys

FILES = {
    "09-odd.md": [876, 1304, 1015, 3117, 588, 1169, 8069, 14301],
    "10-slow_learner.md": [720, 1138, 710, 2740, 619, 963, 6890, 12200],
    "11-working_memory.md": [728, 905, 833, 2630, 605, 968, 6669, 11798],
    "12-opportunity_gap.md": [708, 904, 708, 2483, 554, 917, 6274, 11065],
    "13-demotivation.md": [770, 940, 657, 2651, 562, 910, 6490, 11556],
    "14-test_anxiety.md": [803, 989, 752, 2772, 560, 926, 6802, 11993],
    "15-study_habits.md": [753, 951, 663, 2819, 598, 1007, 6791, 12091],
}
REF_Dcount = {"09-odd.md": 6, "10-slow_learner.md": 4, "11-working_memory.md": 6,
              "12-opportunity_gap.md": 3, "13-demotivation.md": 3, "14-test_anxiety.md": 4,
              "15-study_habits.md": 5}
# tol = template-zone ±10% per section (templates 23-30 measured):
# s1 598-732, s2 787-992, s3 496-575, s4(chars)1889-2552 & (bytes)3000-5000, s5 469-577, s6 772-889
TOL = [(500, 900), (700, 1091), (400, 800), (1800, 3000), (550, 850), (700, 978)]
BASE = "/home/z/my-project/library-drafts/"
BLOCK = ("> پیش‌نویس عمل‌پذیر کتابخانهٔ مداخلات (گسترش فاز ۰ — 2026-11-30) — هم‌قالب پیش‌نویس‌های شش‌بخشی پوشه؛",
         "> دقیقه‌بندی، مواد و گام‌ها برای تبدیل به کارت جلسه آماده است. کار بعدی تیم محتوا: داوری علمی و تنظیم زبان.")
HEADS = ["## ۱) این مهارت چیست", "## ۲) کِی سراغش می‌رویم", "## ۳) وضعیت الان را چه‌طور ببینیم",
         "## ۴) چه‌طور کار کنیم", "## ۵) چه‌طور بفهمیم بهتر شده", "## ۶) خانه و کلاس چه‌کار کنند",
         "## شناسنامهٔ نسخه", "### ارجاع‌ها"]
SLOP = ["در دنیای امروز", "همان‌طور که می‌دانید", "بی‌شک", "قطعاً", "همواره", "نکتهٔ کلیدی",
        "نکتهٔ مهم", "بسیار مهم", "با کمی تلاش", "رمز موفقیت", "کلید موفقیت", "امروزه",
        "پرسرعت", "موفق باشید", "ظرفیت شناختی", "پروتکل مداخله", "بهبود عملکرد"]

ok = True
print(f"{'file':28s} §۱        §۲        §۳        §۴        §۵        §۶        total(bytes)")
for f, before in FILES.items():
    text = open(BASE + f, encoding="utf-8").read()
    body = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S).split("## شناسنامهٔ نسخه")[0]
    ms = list(re.finditer(r"^## (.+)$", body, flags=re.M))
    secs = []
    for i, m in enumerate(ms):
        s = m.end(); e = ms[i + 1].start() if i + 1 < len(ms) else len(body)
        secs.append(body[s:e].strip())
    chars = [len(s) for s in secs]
    s4b = len(secs[3].encode("utf-8"))
    tot_b = sum(len(s.encode("utf-8")) for s in secs)
    # structure locks
    probs = []
    if not (text.startswith("---\nkey:") and BLOCK[0] in text and BLOCK[1] in text):
        probs.append("frontmatter/blockquote")
    for h in HEADS:
        if h not in text: probs.append(f"head:{h[:12]}")
    refs = text.split("### ارجاع‌ها")[1]
    ndoi = len(re.findall(r"https://doi\.org/", refs))
    if ndoi != REF_Dcount[f]: probs.append(f"refs {ndoi}!={REF_Dcount[f]}")
    # slop scan (exclude references block)
    body_noref = text.split("### ارجاع‌ها")[0]
    for w in SLOP:
        if w in body_noref: probs.append(f"slop:{w}")
    # word-choice house rules
    for w in ["ظرفیت شناختی", "پروتکل مداخله", "بهبود عملکرد"]:
        if w in body_noref: probs.append(f"word:{w}")
    # steps per §4 list
    steps = re.findall(r"^\d+\.\s", secs[3], flags=re.M)
    if not (1 <= len(steps) <= 6): probs.append(f"steps={len(steps)}")
    over = [(i + 1, c, TOL[i]) for i, c in enumerate(chars) if not (TOL[i][0] <= c <= TOL[i][1]) and i != 3]
    over4 = "" if 1800 <= chars[3] <= 3000 and 3000 <= s4b <= 5000 else f"§4 c={chars[3]}/b={s4b}"
    status = "OK" if not probs and not over and not over4 else "CHECK"
    print(f"{f:28s} " + " ".join(f"{c:4d}" for c in chars) + f"  {tot_b:5d}b  {status}")
    print(f"    before: {' '.join(str(b) for b in before[:6])} total{before[6]} file{before[7]}")
    if probs: print(f"    PROBLEMS: {probs}"); ok = False
    if over: print(f"    OUT-OF-BUDGET (chars): {over}"); 
    if over4: print(f"    §4 note: {over4}")
print("\nALL-OK" if ok else "\nNEEDS-FIX")
