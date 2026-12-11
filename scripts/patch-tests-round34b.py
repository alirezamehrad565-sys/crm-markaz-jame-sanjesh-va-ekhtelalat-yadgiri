from pathlib import Path

T = Path('/home/z/my-project/src/__tests__')

def patch(path, pairs):
    p = T / path
    s = p.read_text(encoding='utf-8')
    for old, new in pairs:
        n = s.count(old)
        if n != 1:
            raise SystemExit(f'{path}: count={n} for {old[:80]!r}')
        s = s.replace(old, new)
    p.write_text(s, encoding='utf-8')
    print('ok', path)

patch('front-12756-ux-wave-a.test.ts', [
    ("expect((view.match(/openCaseEventForm\\(/g) ?? []).length).toBe(5);",
     "expect((view.match(/openCaseEventForm\\(/g) ?? []).length).toBe(4);"),
    ("expect((view.match(/icon\\('bot', 15\\), 'ارسال گزارش به معلم مدرسه'/g) ?? []).length).toBe(1);",
     "expect((view.match(/icon\\('bot', 15\\), 'گزارش معلم'/g) ?? []).length).toBe(1);"),
])

OLD_MAP_58 = """for (const k of ['info: renderInfoTab', 'clinical: renderClinicalTabContent', 'timeline: renderTimelineTab',
      'sessions: renderSessionsTab', 'comms: renderCommsTab', 'exercises: renderExercisesTabContent',
      'games: renderGamesTabContent', 'narrative: renderNarrativeTabContent'])"""
NEW_MAP_58 = """for (const k of ['story: buildStoryTab', 'sessions: renderSessionsSegment', 'comms: renderCommsTab'])"""
patch('front-12758-session-desk-shell.test.ts', [
    ("expect(view).toContain('function renderInfoTab(');", "expect(view).toContain('function buildIdentityCard(');"),
    ("expect(view).toContain(\"{ key: 'timeline', label: 'تاریخچه', icon: 'clock', onSelect: selectTab },\");",
     "expect(view).toContain(\"{ key: 'sessions', label: auxDone ?\");"),
    (OLD_MAP_58, NEW_MAP_58),
    ("expect(view).toContain('(renderer ?? renderInfoTab)(content);');",
     "expect(view).toContain('(renderer ?? buildStoryTab)(content);');"),
])

patch('front-12763-workshop-shell.test.ts', [
    ("expect(view).toContain('(renderer ?? renderInfoTab)(content);');",
     "expect(view).toContain('(renderer ?? buildStoryTab)(content);');"),
])

patch('front-12766-mobile-compact.test.ts', [
    ("view.indexOf('function tabItems()')", "view.indexOf('function segItems()')"),
])

patch('front-profile-registry.test.ts', [
    ("for (const k of ['info: renderInfoTab', 'clinical: renderClinicalTabContent', 'timeline: renderTimelineTab', 'sessions: renderSessionsTab', 'comms: renderCommsTab', 'exercises: renderExercisesTabContent', 'games: renderGamesTabContent', 'narrative: renderNarrativeTabContent']) {",
     "for (const k of ['story: buildStoryTab', 'sessions: renderSessionsSegment', 'comms: renderCommsTab']) {"),
    ("expect(view).toContain(\"{ key: 'narrative', when: () => canSeeClinical\");",
     "expect(view).toContain(\"{ key: 'games', when: () => canSeeGames\");"),
])

patch('front-ux-pro-max.test.ts', [
    ("expect(profile).toMatch(/profile-actions__row/);", "expect(profile).toMatch(/profile-head__actions/);"),
])
print('done')
