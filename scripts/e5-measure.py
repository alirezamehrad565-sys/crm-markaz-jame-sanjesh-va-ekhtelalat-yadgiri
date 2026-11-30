#!/usr/bin/env python3
# اندازه‌گیری طول شش بخش هر پیش‌نویس (E5)
import re, sys, os

BASE = '/home/z/my-project/library-drafts'
FILES = ['16-transition.md','17-family_stress.md','18-single_subject.md','19-rehab_cognitive.md',
         '20-rehab_motor.md','21-rehab_adl.md','22-rehab_family.md']
TEMPLATE = '23-dyslexia_decoding.md'

def sections(path):
    with open(path, encoding='utf-8') as f:
        lines = f.read().split('\n')
    out = {}  # title -> text (without heading line)
    cur = None
    buf = []
    for ln in lines:
        if ln.startswith('## '):
            if cur is not None:
                out[cur] = '\n'.join(buf).strip()
            cur = ln[3:].strip()
            buf = []
        elif cur is not None:
            buf.append(ln)
    if cur is not None:
        out[cur] = '\n'.join(buf).strip()
    return out

DIG = {'۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6'}
def secnum(t):
    m = re.match(r'([۱-۶])\)', t)
    return DIG.get(m.group(1)) if m else ('id' if 'شناسنامه' in t else t[:12])

def measure(path):
    s = sections(path)
    res = {}
    total = 0
    for t, txt in s.items():
        n = secnum(t)
        # محتوا بدون سطرهای سرتیتر داخلی (###) برای بودجهٔ نثر؛ با‌آنه‌ا هم چاپ می‌کنیم
        content = '\n'.join(l for l in txt.split('\n') if not l.startswith('#')).strip()
        res[n] = len(content)
        if n in '123456':
            total += len(content)
    return res, total, len(s)

def show(title, files):
    print('=' * 30, title)
    print(f"{'file':28s}  §1   §2   §3   §4   §5   §6   SUM6")
    for fn in files:
        r, tot, _ = measure(os.path.join(BASE, fn))
        print(f"{fn:28s} {r.get('1',''):>5} {r.get('2',''):>5} {r.get('3',''):>5} {r.get('4',''):>5} {r.get('5',''):>5} {r.get('6',''):>5} {tot:>6}")
    print("budget: 500-900 | 350-700 | 400-800 | 3000-5000 | 550-850 | 450-750 | 8000-11500")

if __name__ == '__main__':
    show('E5 files', FILES)
    show('template reference', [TEMPLATE])
