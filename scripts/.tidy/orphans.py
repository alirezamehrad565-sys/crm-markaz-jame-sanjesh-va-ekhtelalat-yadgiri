#!/usr/bin/env python3
import os
import re
import subprocess
import sys
from collections import defaultdict

ROOT = '/home/z/my-project/'
tracked = subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\0')
tracked = [t for t in tracked if t]
TEXT_EXT = ('.ts', '.js', '.mjs', '.cjs', '.json', '.md', '.yml', '.toml', '.py', '.sh', '.html', '.sql', '.rs', '.txt', '.example', '.css')
SELF_IGNORE = {'CHANGELOG.md', 'docs/FILES.md', 'repodocs/'}

contents = {}
for f in tracked:
    if f.endswith(TEXT_EXT) or os.path.basename(f) in ('.gitignore', '.dockerignore', 'Dockerfile'):
        if os.path.getsize(ROOT + f) > 400_000:
            continue
        try:
            contents[f] = open(ROOT + f, encoding='utf-8', errors='replace').read()
        except OSError:
            pass

targets = [f for f in tracked if (f.startswith(('scripts/', 'docs/', 'repodocs/')) or ('/' not in f and f.endswith(('.md', '.html', '.lock')))) and not f.startswith('scripts/.tidy/')]
refs = defaultdict(list)
for f in targets:
    base = os.path.basename(f)
    stem = os.path.splitext(base)[0]
    pat = re.compile(r'(?<![\w.-])' + re.escape(base) + r'(?![\w-])|(?<![\w.-])' + re.escape(stem) + r'(?![\w-])') if len(stem) > 3 else re.compile(re.escape(base))
    for g, text in contents.items():
        if g == f:
            continue
        if any(g.startswith(s if s.endswith('/') else s) or g == s for s in SELF_IGNORE):
            continue
        if base in text or (len(stem) > 3 and stem in text) and pat.search(text):
            refs[f].append(g)

mode = sys.argv[1] if len(sys.argv) > 1 else 'orphans'
for f in sorted(targets):
    kind = 'scripts/' if f.startswith('scripts/') else 'docs/' if f.startswith('docs/') else 'root'
    lines = sum(1 for _ in open(ROOT + f, 'rb')) if os.path.isfile(ROOT + f) else 0
    if mode == 'orphans' and refs[f]:
        continue
    if mode not in ('orphans', 'all') and not kind.startswith(mode):
        continue
    print(f"{kind:8} {lines:5}L refs={len(refs[f]):2}  {f}" + (('   ← ' + ', '.join(refs[f][:3])) if mode != 'orphans' and refs[f] else ''))
