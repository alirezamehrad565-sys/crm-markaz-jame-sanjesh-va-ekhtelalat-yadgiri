from pathlib import Path

T = Path('/home/z/my-project/src/__tests__')
V = Path('/home/z/my-project')

def patch(path, pairs, root=T):
    p = (root / path)
    s = p.read_text(encoding='utf-8')
    for old, new in pairs:
        n = s.count(old)
        if n < 1:
            raise SystemExit(f'{path}: NOT FOUND: {old[:90]!r}')
        s = s.replace(old, new)
    p.write_text(s, encoding='utf-8')
    print('ok', path)

# A) قفل نسخه‌ها — در اجرای قبلی اعمال شد

# B) قرارداد تازهٔ پوستهٔ پرونده — ۱۲۷۵۲ و ۱۲۷۵۴ در اجرای قبلی اعمال شدند
patch('front-12756-ux-wave-a.test.ts', [
    ("}, icon('file', 15), 'صدور گزارش قطعی')", "icon('file', 15), 'گزارش قطعی'"),
    ("'(canCreateCaseEvents() || canSendReport)'", "\"el('div', { class: 'profile-head__actions' },\""),
    ("(canCreateCaseEvents() || canSendReport)\\n                ? el('div', { class: 'profile-actions__row' },",
     "el('div', { class: 'profile-head__actions' },"),
])
patch('front-12757-ux-wave-b-c.test.ts', [
    ("فصل جاری: ${chapterLabelOf(timeline.meta.chapters.at(-1))}",
     "مرحلهٔ جاری: ${chapterLabelOf(timeline.meta.chapters.at(-1))}"),
])
patch('front-12758-session-desk-shell.test.ts', [
    ("'function buildStatusCard()'", "'function buildProfileHeader()'"),
    ("{ key: 'info', label: 'اطلاعات پایه', icon: 'user', onSelect: selectTab },",
     "{ key: 'story', label: 'داستان پرونده', icon: 'book', onSelect: selectTab },"),
    ("{ key: 'clinical', label: 'تفسیر بالینی', icon: 'brain', onSelect: selectTab }",
     "{ key: 'comms', label: 'ارتباطات', icon: 'bot', onSelect: selectTab }"),
    ("let tabBar = tabs(tabItems(), 'info');", "let tabBar = tabs(segItems(), 'story');"),
    ('const desc = profileTabs.resolve(key, ctx);', 'const desc = profileTabs.resolve(activeTabKey, ctx);'),
    ("selectTab(requestedTab === 'followups' ? 'timeline' : (knownTabs.includes(requestedTab) ? requestedTab : 'info'));",
     "selectTab(requestedTab ? normalizeTab(requestedTab) : 'story');"),
    ("el('div', { class: 'card__body' },\\n          buildSessionSheet(),", "...(sheet ? [sheet] : []),"),
    ("expect(viewsCss).toContain('.profile-actions {');", "expect(viewsCss).toContain('.profile-head {');"),
])
patch('front-12762-station-state.test.ts', [
    ("'sessions: renderSessionsTab'", "'sessions: renderSessionsSegment'"),
])
patch('front-12763-workshop-shell.test.ts', [
    ("'function buildStatusCard()'", "'function buildProfileHeader()'"),
    ("let tabBar = tabs(tabItems(), 'info');", "let tabBar = tabs(segItems(), 'story');"),
    ("{ key: 'info', label: 'اطلاعات پایه', icon: 'user', onSelect: selectTab },",
     "{ key: 'story', label: 'داستان پرونده', icon: 'book', onSelect: selectTab },"),
    ("expect(view).toMatch(/selectTab\\(key[^)]*\\)\\s*\\{[\\s\\S]*?tabBar\\.setActive\\(key\\);/);",
     "expect(view).toMatch(/selectTab\\(key[^)]*\\)\\s*\\{[\\s\\S]*?tabBar\\.setActive\\(activeTabKey\\);/);"),
    ('const desc = profileTabs.resolve(key, ctx);', 'const desc = profileTabs.resolve(activeTabKey, ctx);'),
])
patch('front-12764-therapy-line.test.ts', [
    ("'tabBar.setActive(key);'", "'tabBar.setActive(activeTabKey);'"),
    ("'if (!auxDone) { pendingTab = key; return; }'", "'if (!auxDone) { pendingTab = activeTabKey; return; }'"),
])
patch('front-12766-mobile-compact.test.ts', [
    ("expect(keys).toEqual(['info', 'clinical', 'narrative', 'timeline', 'sessions', 'exercises', 'games', 'comms']);",
     "expect(keys).toEqual(['story', 'sessions', 'comms']);"),
    ("'canManageCase ? buildOwnerEditor(student, onOwnerSaved) : null'",
     "\"canManageCase ? el('div', { style: { marginTop: 'var(--sp-4)' } }, buildOwnerEditor(student, onOwnerSaved)) : null\""),
])
patch('front-narrative-m3.test.ts', [
    ("{ key: 'narrative', label: 'روایت بالینی', icon: 'book', onSelect: selectTab }",
     "'نمایش — از فرضیه تا نتیجه'"),
    ("{ key: 'narrative', when: () => canSeeClinical", "{ key: 'games', when: () => canSeeGames"),
    ("selectTab(requestedTab === 'followups' ? 'timeline' : (knownTabs.includes(requestedTab) ? requestedTab : 'info'));",
     "selectTab(requestedTab ? normalizeTab(requestedTab) : 'story');"),
    ("'narrative: renderNarrativeTabContent'", "'story: buildStoryTab'"),
])
patch('front-profile-registry.test.ts', [
    ('const desc = profileTabs.resolve(key, ctx);', 'const desc = profileTabs.resolve(activeTabKey, ctx);'),
    ("{ key: 'clinical', when: () => canSeeClinical", "{ key: 'games', when: () => canSeeGames"),
])

# بازگرداندن buildCardCircles (در بازنویسی حذف شده بود)
prof = V / 'public/assets/js/views/student-profile.js'
s = prof.read_text(encoding='utf-8')
if "function buildCardCircles()" not in s:
    circles = """  function buildCardCircles() {
    const circle = (iconName, label, onclick, danger = false) =>
      el('button', {
        class: `icon-circle${danger ? ' icon-circle--danger' : ''}`,
        type: 'button', title: label, 'aria-label': label,
        onclick: (e) => lockBtn(e.currentTarget, onclick)
      }, icon(iconName, 17));

    return el('div', { class: 'card-circles', role: 'group', 'aria-label': 'اقدامات پرونده' },
      circle('edit', 'ویرایش اطلاعات', () =>
        openStudentForm({ student, onSaved: onStudentSaved })),
      canManageTags
        ? circle('tag', 'برچسب‌ها', async () => {
            let tags = [];
            try { tags = await fetchTags(); } catch { tags = []; }
            openTagEditor({
              student,
              tags,
              current: studentTags,
              canCreateTag: session.user?.role === 'manager',
              onSaved: onTagsSaved
            });
          })
        : null,
      canManageTags
        ? circle('target', 'هدف‌های شناختی', () =>
            openFocusEditor({ student, onSaved: onFocusSaved }))
        : null,
      circle('users', 'معلم‌های پرونده — افزودن و حذف', () =>
        openTeacherManager(student, { onChanged: () => rerenderTabIf(['info']) })),
      circle('school', 'تاریخچهٔ تحصیلی', () =>
        openEducationHistory(student)),
      canManageCase
        ? circle('trash', 'حذف کامل پرونده', () =>
            openStudentDelete(student, { onDeleted: () => { location.hash = '#/students'; } }), true)
        : null
    );
  }

  function buildProfileHeader() {"""
    s = s.replace('  function buildProfileHeader() {', circles, 1)
    prof.write_text(s, encoding='utf-8')
    print('ok buildCardCircles restored')

print('--- C) ناحیهٔ استخراج CSS در front-ux-pro-max ---')
ux = (T / 'front-ux-pro-max.test.ts').read_text(encoding='utf-8')
lines = ux.splitlines()
for i, l in enumerate(lines, 1):
    if 'sess-note__actions' in l or 'wgrid__cell' in l or 'exb-dom__chev' in l or "split('@media" in l or '640px' in l:
        print(i, l.strip()[:180])
