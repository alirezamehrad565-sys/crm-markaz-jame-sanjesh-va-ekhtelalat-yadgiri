#!/usr/bin/env python3
# Section-level char counter for library-drafts six-section files.
# Counts characters of text under each top-level "## N)" header (including sub-headers but excluding the header line itself).
import sys, os, re

HEAD = re.compile(r'^## ', re.M)

def sections(path):
    t = open(path, encoding='utf-8').read()
    ms = list(HEAD.finditer(t))
    out = []
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(t)
        title = t[m.start():t.find('\n', m.start())].strip()
        body = t[t.find('\n', m.start()) + 1:end].rstrip('\n')
        out.append((title, len(body)))
    return out, len(t)

if __name__ == '__main__':
    files = sys.argv[1:]
    for f in files:
        secs, total = sections(f)
        name = os.path.basename(f)
        parts = ' | '.join(f"{s[0].split(')')[0]}):{s[1]}" for s in secs)
        print(f"{name} total={total} :: {parts}")
