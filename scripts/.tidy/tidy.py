#!/usr/bin/env python3
import os
import re
import subprocess
import sys

ROOT = '/home/z/my-project/'
APPLY = '--apply' in sys.argv
git = lambda *a: subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True, check=True).stdout

tracked = [t for t in git('ls-files', '-z').split('\0') if t]
TEXT_EXT = ('.ts', '.js', '.mjs', '.cjs', '.json', '.md', '.yml', '.toml', '.py', '.sh', '.html', '.sql', '.rs', '.txt', '.example', '.css')
KEEP = {
    'publish.sh', 'build-bundle.mjs', 'bootstrap.sql', 'seed-dev.sql', 'seed-schools.mjs', 'seed-classes-teachers.mjs',
}
docs_delete = [f for f in tracked if re.match(r'docs/reports/(desktop-drill-|leak-audit-)', f) or f.startswith('docs/qa/')]
docs_archive = ['docs/CODE-QUALITY-BENCHMARK.md', 'docs/PONYTAIL-AUDIT.md', 'docs/PROFILE-UX-REDESIGN.md', 'docs/REPO-TIDY.md',
                'docs/ui-audit-plan-2026-11-11.md', 'docs/release-1.27.22.md', 'docs/product-intro.html']
gone = set(docs_delete) | set(docs_archive) | {'bun.lock'}


def references(target, deleted):
    base = os.path.basename(target)
    stem = os.path.splitext(base)[0]
    pat = re.compile(r'(?<![\w.-])' + re.escape(base) + r'(?![\w-])|(?<![\w.-])' + re.escape(stem) + r'(?![\w-])') if len(stem) > 3 else re.compile(re.escape(base))
    for g in tracked:
        if g == target or g in deleted or g.startswith(('CHANGELOG.md', 'docs/FILES.md', 'scripts/.tidy/', 'repodocs/')) or not g.endswith(TEXT_EXT):
            continue
        p = ROOT + g
        if os.path.getsize(p) > 400_000:
            continue
        text = open(p, encoding='utf-8', errors='replace').read()
        if (base in text or (len(stem) > 3 and stem in text)) and pat.search(text):
            return g
    return None


scripts = [f for f in tracked if f.startswith('scripts/') and not f.startswith(('scripts/.tidy/', 'scripts/engine/', 'scripts/desktop/', 'scripts/load/', 'scripts/ops/'))] + ['scripts/ops/qa-stroop-12551.mjs']
deleted = set(gone)
changed = True
while changed:
    changed = False
    for f in scripts:
        if f in deleted or os.path.basename(f) in KEEP or not os.path.isfile(ROOT + f):
            continue
        if not references(f, deleted):
            deleted.add(f)
            changed = True

script_del = sorted((deleted - gone) | {'scripts/shots-audit.mjs', 'scripts/shots-pixelcheck.py', 'scripts/seed-skins-audit.mjs'})
print(f'اسکریپت‌های حذفی ({len(script_del)}):')
for f in script_del:
    print('  ', f)
print(f'اسناد حذفی ({len(docs_delete)}):', ', '.join(docs_delete))
print(f'اسناد بایگانی ({len(docs_archive)}):', ', '.join(docs_archive))

if APPLY:
    subprocess.run(['git', 'rm', '-rq', *script_del, *docs_delete, 'bun.lock'], cwd=ROOT, check=True)
    for f in docs_archive:
        if os.path.isfile(ROOT + f):
            subprocess.run(['git', 'mv', f, 'docs/archive/' + os.path.basename(f)], cwd=ROOT, check=True)
    gi = ROOT + '.gitignore'
    text = open(gi, encoding='utf-8').read()
    add = [l for l in ['docs/reports/desktop-drill-*.md', 'docs/reports/leak-audit-*.md', 'docs/qa/'] if l not in text]
    if add:
        open(gi, 'a', encoding='utf-8').write(('' if text.endswith('\n') else '\n') + '\n'.join(add) + '\n')
    print('✓ اعمال شد')
