#!/usr/bin/env python3
"""E4: measure per-section char lengths of my 7 library drafts against the §1-4 budget."""
import re, sys

FILES = [
    "09-odd.md", "10-slow_learner.md", "11-working_memory.md", "12-opportunity_gap.md",
    "13-demotivation.md", "14-test_anxiety.md", "15-study_habits.md",
]
BUDGET = {"1": (500, 900), "2": (350, 700), "3": (400, 800), "4": (3000, 5000),
          "5": (550, 850), "6": (450, 750)}
BASE = "/home/z/my-project/library-drafts/"

for f in FILES:
    text = open(BASE + f, encoding="utf-8").read()
    body = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)
    # cut at شناسنامهٔ نسخه
    body = body.split("## شناسنامهٔ نسخه")[0]
    secs = {}
    matches = list(re.finditer(r"^## (.+)$", body, flags=re.M))
    for i, m in enumerate(matches):
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(body)
        content = body[start:end].strip()
        head = m.group(1)
        num = head[0] if head else "?"
        num = {"۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6"}.get(num, num)
        secs[num] = content
    total = sum(len(v) for v in secs.values())
    print(f"== {f} | six-section total: {total}")
    for num, (lo, hi) in BUDGET.items():
        c = len(secs.get(num, ""))
        flag = "" if lo <= c <= hi else ("  << UNDER" if c < lo else "  << OVER")
        print(f"   §{num}: {c} [{lo}-{hi}]{flag}")
    # count subheaders & numbered steps in §4, tips
    s4 = secs.get("4", "")
    subs = re.findall(r"^### (.+)$", s4, flags=re.M)
    steps = re.findall(r"^\d+\.\s", s4, flags=re.M)
    weeks = [b for b in subs]
    print(f"   §4 subheaders: {len(subs)} {subs[:8]}")
    print(f"   §4 numbered steps: {len(steps)}")
    tips = body.count("نکتهٔ اجرایی")
    print(f"   'نکتهٔ اجرایی' occurrences: {tips}")
    print()
