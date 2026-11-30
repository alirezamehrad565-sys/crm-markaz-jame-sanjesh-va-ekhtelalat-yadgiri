#!/usr/bin/env python3
"""Verify library-drafts 16-22: section char minimums, sign counts, contract items."""
import re, sys

DIR = '/home/z/my-project/library-drafts/'
FILES = ['16-transition.md', '17-family_stress.md', '18-single_subject.md',
         '19-rehab_cognitive.md', '20-rehab_motor.md', '21-rehab_adl.md', '22-rehab_family.md']

# Untouchable skill lists (exact lines expected in each file)
SKILL_LISTS = {
 '16-transition.md': ['ef_flexibility', 'ef_planning', 'academic_selfesteem'],
 '17-family_stress.md': ['ef_emotion', 'frustration_tolerance', 'help_seeking'],
 '18-single_subject.md': ['study_review', 'calc_facts', 'spelling', 'reading_decode'],
 '19-rehab_cognitive.md': ['attention_sustained', 'memory_working', 'ef_flexibility', 'speed_processing'],
 '20-rehab_motor.md': ['perception_visomotor', 'spatial_relations', 'spatial_maze'],
 '21-rehab_adl.md': ['ef_planning', 'ef_org_materials', 'ef_initiation', 'ef_time'],
 '22-rehab_family.md': ['ef_emotion', 'frustration_tolerance', 'help_seeking'],
}
FORMS = {
 '16-transition.md': ['ce-anamnesis-v3'],
 '17-family_stress.md': ['ce-anamnesis-v3'],
 '18-single_subject.md': [],
 '19-rehab_cognitive.md': ['ce-rehab-cog-v1'],
 '20-rehab_motor.md': ['ce-rehab-motor-v1'],
 '21-rehab_adl.md': ['ce-rehab-adl-v1'],
 '22-rehab_family.md': [],
}
# Existing refs that must survive verbatim (first author + year check)
REFS_KEEP = {
 '16-transition.md': ['Wilson', 'Zeedyk', 'Rice', 'Dockett'],
 '17-family_stress.md': ['Sanders', 'Hill', 'Gottman'],
 '18-single_subject.md': ['Nickow', 'Kulik', 'Lein', 'Fuchs', 'Douglas'],
 '19-rehab_cognitive.md': ['Cicerone', 'Gopi', 'Limond', 'Melby-Lervåg'],
 '20-rehab_motor.md': ['Charles', 'Gordon', 'Niemeijer', 'Zwicker'],
 '21-rehab_adl.md': ['Law', 'Miller', 'Graham'],
 '22-rehab_family.md': ['Wade, S. L., Carey', 'King', 'Wade, S. L., Kurowski'],
}
FM_KEYS = ['key:', 'title:', 'group:', 'page:', 'version:', 'status:']
HEADER_OK = '> پیش‌نویس عمل‌پذیر کتابخانهٔ مداخلات (گسترش فاز ۰ — 2026-11-30)'
BAN = ['پروتکل مداخله', 'ظرفیت شناختی', 'بهبود عملکرد', 'پیش‌نویس seed']

ok = True
for f in FILES:
    t = open(DIR + f).read()
    body = re.sub(r'^---\n[\s\S]*?\n---\n', '', t)
    fm = t[:t.find('\n---\n', 4)]
    probs = []
    if fm != fm.strip(): probs.append('fm whitespace')
    for k in FM_KEYS:
        if k not in fm: probs.append('fm missing ' + k)
    if 'version: 0' not in fm or 'status: draft' not in fm: probs.append('fm altered')
    if HEADER_OK not in body: probs.append('header pattern missing')
    if '## شناسنامهٔ نسخه' not in body: probs.append('شناسنامه missing')
    for b in BAN:
        if b in body: probs.append('banned: ' + b)
    if 'تیم محتوا — شارژ دستهٔ ۲۱' not in body: probs.append('مؤلف missing')
    if '۱۴۰۵/۰۹/۰۹' not in body: probs.append('date missing')
    if '| نسخه | ۱ (draft) |' not in body: probs.append('نسخه not +1')
    # sections
    secs = re.split(r'^## ', body, flags=re.M)[1:]
    names = [s.split('\n')[0] for s in secs]
    lens = []
    for s in secs:
        name = s.split('\n')[0]
        if name.startswith('شناسنامه'):
            continue
        lens.append((name[:28], len(s.strip())))
    d = {n: L for n, L in lens}
    s1 = d.get('۱) این مهارت چیست؟', 0); s4 = d.get('۴) چه‌طور کار کنیم؟', 0)
    s5 = d.get('۵) چه‌طور بفهمیم بهتر شده؟', 0); s6 = d.get('۶) خانه و کلاس چه‌کار کنند؟', 0)
    if s1 < 500: probs.append(f'§1={s1}<500')
    if s4 < 1800: probs.append(f'§4={s4}<1800')
    if s5 < 450: probs.append(f'§5={s5}<450')
    if s6 < 700: probs.append(f'§6={s6}<700')
    total_body = len(body.split('## شناسنامهٔ نسخه')[0])
    if total_body < 5500: probs.append(f'total={total_body}<5500')
    # signs
    sec2 = next(s for s in secs if s.startswith('۲)'))
    home = len(re.findall(r'^- ', sec2.split('### نشانه‌ها در خانه')[1].split('### نشانه‌ها در کلاس')[0], flags=re.M))
    cls = len(re.findall(r'^- ', sec2.split('### نشانه‌ها در کلاس')[1].split('### چه وقت مشکل')[0], flags=re.M))
    diff = len(re.findall(r'^- \*\*', sec2.split('### چه وقت مشکل')[1], flags=re.M))
    if home > 4 or cls > 4: probs.append(f'signs home={home} class={cls}>4')
    if diff < 2: probs.append(f'diff={diff}<2')
    # skill list + forms
    sec4 = body.split('## ۴)')[1].split('## ۵)')[0]
    for sk in SKILL_LISTS[f]:
        if f'`{sk}`' not in sec4:
            probs.append('skill missing: ' + sk)
    for fo in FORMS[f]:
        if fo not in body: probs.append('form missing: ' + fo)
    # refs
    refblock = body.split('### ارجاع‌ها')[1]
    for r in REFS_KEEP[f]:
        if r not in refblock: probs.append('ref lost: ' + r)
    nrefs = len(re.findall(r'^- ', refblock, flags=re.M))
    print(f'{f}: total={total_body} §1={s1} §2={home+cls}+{diff}diff §4={s4} §5={s5} §6={s6} refs={nrefs} home={home} cls={cls}')
    if probs:
        ok = False
        print('  PROBLEMS: ' + '; '.join(probs))
print('ALL OK' if ok else 'FAILURES PRESENT')
sys.exit(0 if ok else 1)
