# S3 — محاسبهٔ اعداد «پس از شارژ» از خروجی واقعی scripts/content-audit.mjs
# فقط خواندنی؛ خروجی چاپ می‌شود برای درج در docs/CONTENT-AUDIT.md
import re
from pathlib import Path

DIR = Path('/home/z/my-project/library-drafts')
FA = str.maketrans('0123456789', '۰۱۲۳۴۵۶۷۸۹')
SECTIONS = [str(n).translate(FA) for n in (1, 2, 3, 4, 5, 6)]
files = sorted(p for p in DIR.glob('*.md') if re.fullmatch(r'\d{2}-[a-z_]+\.md', p.name))

rows = {}
for p in files:
    text = p.read_text(encoding='utf-8')
    body = re.sub(r'^---\n[\s\S]*?\n---\n', '', text, count=1)
    secs = []
    for n in SECTIONS:
        m = re.search(rf'##\s*{n}\)', body)
        if not m:
            secs.append(0)
            continue
        nxt = re.search(r'^## ', body[m.end():], re.M)
        end = m.end() + nxt.start() if nxt else len(body)
        secs.append(len(body[m.end():end].strip()))
    rows[p.name] = {'total': len(body), 'secs': secs}

g1 = [f for f in rows if int(f[:2]) <= 22]   # دستهٔ ۰۱–۲۲
g2 = [f for f in rows if int(f[:2]) >= 23]   # ۲۳–۳۰ (الگوی voice، دست‌نخورده)

def mean(vals): return sum(vals) / len(vals)

totals1 = [rows[f]['total'] for f in g1]
totals2 = [rows[f]['total'] for f in g2]
totals_all = [rows[f]['total'] for f in rows]
s1_g1 = [rows[f]['secs'][0] for f in g1]
s5_g1 = [rows[f]['secs'][4] for f in g1]
s5_g2 = [rows[f]['secs'][4] for f in g2]

print('=== 01-22 ===')
print('n =', len(g1))
print('mean total = %.1f -> %d' % (mean(totals1), round(mean(totals1))))
print('min total = %d (%s) | max total = %d (%s)' % (
    min(totals1), min(g1, key=lambda f: rows[f]['total']),
    max(totals1), max(g1, key=lambda f: rows[f]['total'])))
print('min sec1 = %d (%s) | sec1 range = %d..%d' % (
    min(s1_g1), min(g1, key=lambda f: rows[f]['secs'][0]), min(s1_g1), max(s1_g1)))
print('sec5 range = %d..%d | distinct sec5 sizes = %d/%d' % (
    min(s5_g1), max(s5_g1), len(set(s5_g1)), len(s5_g1)))

print('\n=== 23-30 ===')
print('n =', len(g2), '| mean total = %.1f -> %d' % (mean(totals2), round(mean(totals2))))
print('min total = %d (%s) | max total = %d (%s)' % (
    min(totals2), min(g2, key=lambda f: rows[f]['total']),
    max(totals2), max(g2, key=lambda f: rows[f]['total'])))

print('\n=== all 30 ===')
print('mean total = %.1f -> %d' % (mean(totals_all), round(mean(totals_all))))
print('min total = %d (%s) | max total = %d (%s)' % (
    min(totals_all), min(rows, key=lambda f: rows[f]['total']),
    max(totals_all), max(rows, key=lambda f: rows[f]['total'])))
print('sec5 distinct sizes across all 30 =', len(set(s5_g1 + s5_g2)))

print('\nper-file 01-22 (total / sec1 / sec5):')
for f in g1:
    print(f"  {f}: {rows[f]['total']} / {rows[f]['secs'][0]} / {rows[f]['secs'][4]}")
