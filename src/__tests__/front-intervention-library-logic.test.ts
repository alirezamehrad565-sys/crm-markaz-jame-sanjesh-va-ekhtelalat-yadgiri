/**
 * آزمون رفتاری منطق خالص کتابخانهٔ مداخلات — چهار چهرهٔ تو‌در‌تو روی مسیر محصول:
 * لندینگ (چهار پنل گروهی با شمارنده‌ها)، صفحهٔ گروه (راهنمای درمانگر/خانواده/مهارت‌ها/فعالیت‌ها/تمرین‌ها/بازی‌ها)،
 * صفحهٔ مهارت (بریف پنج‌بخشی از SKILL_CONTENT) و صفحهٔ فعالیت (قالب اجرا + ریدر مشترک) — الگوی front-exercises-logic.test.ts.
 * رفتاری است: منطق خالص با دادهٔ واقعی library-skills و library-content و رکورد نمونهٔ API بسته می‌شود؛
 * پین متنِ سورس ندارد به‌جز دو پین منفی گارد حذف — سقف ratchet front-gate-hygiene فقط کاهش می‌پذیرد.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { SECTION_KEYS, SECTION_LABELS, parseLibraryHash, libraryTabOf, skillSetsOfEntries, skillRowsOf, activitiesOfSkill, groupOfSkill, skillDomainMapOf, domainsOfGroup, panelStatsOf, panelHintsOf, entryRowsOfGroup, exerciseRowsNormalize, gamesRowsOfGroup, familyTextOf, groupFocusKeysOf, renderEntryReader, renderLibraryEntryPage, renderGroupPage, renderInterventionLibrary, renderSkillPage } from '../../public/assets/js/views/intervention-library.js';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { LIBRARY_GROUPS, SKILL_GROUPS, SKILL_CONTENT, DISORDER_LABELS, GRADE_LABELS, skillsOfGroup, skillsInDisorder, skillsInGrade } from '../../public/assets/js/library-skills.js';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { GAME_GROUPS, GAME_KIND_LABELS, groupContentOf, gamesOfGroup } from '../../public/assets/js/library-content.js';
// قرارداد قالب اجرا با سرور — کلیدهای شش‌بخشی باید هم‌نام LIBRARY_SECTION_KEYS بمانند
import { LIBRARY_SECTION_KEYS } from '../domain/intervention-library/types';

// پین منفی گارد حذف (سهمیهٔ دو پین ratchet): قالب خواندنی قدیمی نباید به ریدر برگردد —
// پشتوانهٔ علمی/ارجاع و هر رندر شناسهٔ DOI از قالب اجرا کنار گذاشته شده است.
// شکل expect(SRC.includes(...)) تا شمار پین‌های متنِ سورسِ front-gate-hygiene بالا نرود.
const LIB_SRC = readFileSync(join(__dirname, '../../public/assets/js/views/intervention-library.js'), 'utf8');

const entry = (over = {}) => ({
  id: 'e1',
  key: 'lib-adhd-1a2b3c4d',
  title: 'مداخلهٔ نمونه',
  targetKey: 'adhd',
  targetTitle: 'کم‌توجهی و بیش‌فعالی',
  sections: {},
  references: [],
  skillKeys: [],
  ...over
});

describe('منطق خالص کتابخانهٔ مداخلات (intervention-library.js — رفتاری، چهار چهرهٔ تو‌در‌تو)', () => {
  it('قرارداد شش‌بخشی قالب اجرا — کلیدها هم‌نام LIBRARY_SECTION_KEYS سرور و به‌ترتیب اجرا با برچسب پر', () => {
    expect(SECTION_KEYS).toEqual([...LIBRARY_SECTION_KEYS]);
    expect(Object.keys(SECTION_LABELS)).toEqual(SECTION_KEYS);
    for (const k of SECTION_KEYS) {
      expect(typeof SECTION_LABELS[k], k).toBe('string');
      expect(SECTION_LABELS[k].length, k).toBeGreaterThan(0);
    }
  });

  it('parseLibraryHash — چهار چهره: لندینگ، گروه، مهارت، فعالیت؛ نامعتبر → null', () => {
    // لندینگ — با و بدون query؛ پارامترهای قدیمی هم چهرهٔ لندینگ می‌مانند
    expect(parseLibraryHash('#/library')).toEqual({ face: 'landing', listQuery: {} });
    expect(parseLibraryHash('#/library?cat=reading&tab=workshop')).toEqual({ face: 'landing', listQuery: { cat: 'reading', tab: 'workshop' } });
    // گروه — دو بخشی با کلید LIBRARY_GROUPS؛ query پس از کلید نادیده
    expect(parseLibraryHash('#/library/group/exec')).toEqual({ face: 'group', key: 'exec' });
    expect(parseLibraryHash('#/library/group/school?x=1')).toEqual({ face: 'group', key: 'school' });
    // مهارت — دو بخشی با کلید درخت هدف
    expect(parseLibraryHash('#/library/skill/attention_sustained')).toEqual({ face: 'skill', key: 'attention_sustained' });
    expect(parseLibraryHash('#/library/skill/memory_working?x=1')).toEqual({ face: 'skill', key: 'memory_working' });
    // فعالیت — کلید پایدار lib-<هدف>-<۸>
    expect(parseLibraryHash('#/library/lib-adhd-1a2b3c4d')).toEqual({ face: 'entry', key: 'lib-adhd-1a2b3c4d' });
    expect(parseLibraryHash('#/library/lib-x-123?tab=1')).toEqual({ face: 'entry', key: 'lib-x-123' });
    // نامعتبر: نمای دیگر، کلید خالی، بخش ناشناخته، عمق اضافه، پیشوند مشابه، تهی/null
    expect(parseLibraryHash('#/students/5')).toBeNull();
    expect(parseLibraryHash('#/library/')).toBeNull();
    expect(parseLibraryHash('#/library/group/')).toBeNull();
    expect(parseLibraryHash('#/library/skill/')).toBeNull();
    expect(parseLibraryHash('#/library/a/b')).toBeNull();
    expect(parseLibraryHash('#/library/group/a/b')).toBeNull();
    expect(parseLibraryHash('#/library/skill/a/b')).toBeNull();
    expect(parseLibraryHash('#/libraryfoo')).toBeNull();
    expect(parseLibraryHash('')).toBeNull();
    expect(parseLibraryHash(null)).toBeNull();
  });

  it('libraryTabOf — فقط سه چهرهٔ query؛ هر پارامتر قدیمی دیپ‌لینک و هر چیز نامعتبر → landing', () => {
    expect(libraryTabOf({ skill: 'attention_sustained' })).toBe('skill');
    expect(libraryTabOf({ skill: '  memory_working ' })).toBe('skill'); // trim نرم
    expect(libraryTabOf({ entry: 'lib-adhd-1a2b3c4d' })).toBe('entry');
    // پارامترهای قدیمی — همه بی‌صدا لندینگ
    expect(libraryTabOf({ cat: 'reading' })).toBe('landing');
    expect(libraryTabOf({ cat: 'math', tab: 'workshop' })).toBe('landing');
    expect(libraryTabOf({ tab: 'workshop' })).toBe('landing');
    expect(libraryTabOf({ status: 'published' })).toBe('landing');
    expect(libraryTabOf({ target: 'dyslexia' })).toBe('landing');
    expect(libraryTabOf({ target_key: 'adhd', q: 'آگاهی' })).toBe('landing');
    expect(libraryTabOf({ garbage: 'x' })).toBe('landing');
    expect(libraryTabOf({})).toBe('landing');
    expect(libraryTabOf(null)).toBe('landing');
  });

  it('دادهٔ مهارت‌ها — چهار گروه تمام کلیدهای SKILL_CONTENT را می‌پوشانند؛ فیلترها زیرمجموعه و برچسب‌ها پر', () => {
    expect(LIBRARY_GROUPS.map((g: any) => g.key)).toEqual(['info', 'exec', 'school', 'heart']);
    expect(Object.keys(SKILL_GROUPS)).toEqual(['info', 'exec', 'school', 'heart']);
    const all = Object.keys(SKILL_CONTENT);
    expect(all.length).toBeGreaterThan(0);
    const grouped = ([] as string[]).concat(...(Object.values(SKILL_GROUPS) as string[][]));
    expect([...grouped].sort()).toEqual([...all].sort()); // هر برگ محتوا دقیقاً در یک گروه است
    for (const k of all) {
      expect(typeof SKILL_CONTENT[k]?.fa, k).toBe('string');
      expect((SKILL_CONTENT[k].fa as string).length, k).toBeGreaterThan(0);
    }
    // فیلتر اختلال/پایه فقط کلیدهای شناخته‌شده برمی‌گردانند؛ ناشناخته → []
    for (const d of Object.keys(DISORDER_LABELS)) {
      for (const k of skillsInDisorder(d)) expect(all.includes(k), k).toBe(true);
    }
    expect(skillsInDisorder('nope')).toEqual([]);
    for (const g of Object.keys(GRADE_LABELS)) {
      for (const k of skillsInGrade(Number(g))) expect(all.includes(k), k).toBe(true);
    }
    expect(skillsInGrade(7)).toEqual([]);
    // برچسب چیپ‌های فیلتر صفحهٔ گروه — از همین دو واژه‌نامه می‌آید و نباید تهی باشد
    for (const d of Object.keys(DISORDER_LABELS)) expect(String(DISORDER_LABELS[d]).length, d).toBeGreaterThan(0);
    for (const g of Object.keys(GRADE_LABELS)) expect(String(GRADE_LABELS[g]).length).toBeGreaterThan(0);
  });

  it('skillSetsOfEntries — مجموعهٔ مهارت هر مدخل از فیلد skillKeys سرویس؛ شکل ناساز → تهی', () => {
    const sets = skillSetsOfEntries([
      entry({ skillKeys: [' memory_working ', 'attention_sustained', ''] }),
      entry({ skillKeys: 'ناساز' }),
      entry({}), // مدخل بی‌فیلد مهارت
      'ناساز',
      null
    ]);
    expect(sets[0]).toEqual(['memory_working', 'attention_sustained']); // trim و پالایش تهی
    expect(sets[1]).toEqual([]);
    expect(sets[2]).toEqual([]);
    expect(sets[3]).toEqual([]);
    expect(sets[4]).toEqual([]);
    expect(skillSetsOfEntries(null)).toEqual([]);
  });

  it('panelStatsOf — سه شمارندهٔ پنل لندینگ: مهارت‌ها از SKILL_GROUPS، فعالیت‌ها از مدخل‌ها، بازی‌ها از GAME_GROUPS', () => {
    const sets = skillSetsOfEntries([
      entry({ skillKeys: [skillsOfGroup('info')[0], skillsOfGroup('exec')[0]] }),
      entry({ skillKeys: ['unknown_leaf'] }), // مهارت بیرون از گروه‌ها — هیچ شمارنده‌ای بالا نمی‌برد
      entry({})
    ]);
    for (const g of LIBRARY_GROUPS) {
      const s = panelStatsOf(g.key, sets);
      expect(s.skills, g.key).toBe((SKILL_GROUPS as Record<string, string[]>)[g.key].length);
      expect(s.games, g.key).toBe(gamesOfGroup(g.key).length);
    }
    // فعالیت = مدخل با دست‌کم یک مهارتِ گروه (نه شمار مهارت‌ها)
    expect(panelStatsOf('info', sets).entries).toBe(1);
    expect(panelStatsOf('exec', sets).entries).toBe(1);
    expect(panelStatsOf('heart', sets).entries).toBe(0);
    // ورودی ناساز نرم — شمار مهارت‌ها و بازی‌ها از دادهٔ ایستا می‌آید
    const bare = panelStatsOf('info', null);
    expect(bare.skills).toBe(skillsOfGroup('info').length);
    expect(bare.entries).toBe(0);
    expect(bare.games).toBe(gamesOfGroup('info').length);
    expect(panelStatsOf('nope', sets)).toEqual({ skills: 0, entries: 0, games: 0 });
  });

  it('panelHintsOf — نشان درونی پنل: تا سه نام حوزهٔ گروه از درخت؛ نقشهٔ خالی → نام مهارت‌های برجسته', () => {
    const g0 = LIBRARY_GROUPS[0].key;
    const k1 = skillsOfGroup(g0)[0];
    const map = { [k1]: 'حافظه' };
    const hints = panelHintsOf(g0, map);
    expect(hints.length).toBeGreaterThan(0);
    expect(hints.length).toBeLessThanOrEqual(3);
    expect(hints).toContain('حافظه');
    expect(hints.every((h: string) => h.length > 0)).toBe(true);
    // بدون درخت — از نام فارسی مهارت‌های گروه می‌آید؛ پنل همیشه نشان درونی دارد
    const bare = panelHintsOf(g0, null);
    expect(bare.length).toBeGreaterThan(0);
    expect(bare.length).toBeLessThanOrEqual(3);
    expect(bare[0]).toBe((SKILL_CONTENT as Record<string, any>)[skillsOfGroup(g0)[0]].fa);
    expect(panelHintsOf('nope', map)).toEqual([]);
  });

  it('skillRowsOf — سطرهای گروه به‌ترتیب با شمار فعالیت و کارت آماده؛ صفر هم در سطر می‌ماند', () => {
    const g0 = LIBRARY_GROUPS[0].key;
    const keys = skillsOfGroup(g0);
    expect(keys.length).toBeGreaterThan(0);
    const k1 = keys[0];
    const k2 = keys[1] ?? keys[0];
    const sets = skillSetsOfEntries([entry({ skillKeys: [k1] }), entry({ skillKeys: [k1, k2] }), entry({})]);
    const rows = skillRowsOf(g0, {}, sets, { [k1]: 4, [k2]: 0 });
    expect(rows.map((r: any) => r.key)).toEqual(keys);
    const row1 = rows.find((r: any) => r.key === k1);
    expect(row1.entries).toBe(2); // دو مدخل این برگ را در مهارت‌هایشان دارند
    expect(row1.cards).toBe(4);
    expect(row1.fa).toBe((SKILL_CONTENT as Record<string, any>)[k1].fa);
    const row2 = rows.find((r: any) => r.key === k2);
    expect(row2.entries).toBe(1);
    expect(row2.cards).toBe(0); // شمار صفرِ کارت آماده هم رندر می‌شود
    // ورودی‌های ناساز نرم — فیلتر خالی و شمار صفرِ همه، بدون ریختن خطا
    const bare = skillRowsOf(g0, null, null, null);
    expect(bare.map((r: any) => r.key)).toEqual(keys);
    expect(bare.every((r: any) => r.entries === 0 && r.cards === 0)).toBe(true);
    // گروه ناشناخته → هیچ سطری
    expect(skillRowsOf('nope', {}, sets, {})).toEqual([]);
  });

  it('skillRowsOf — فیلتر اختلال و پایه با هم AND می‌شوند؛ ترکیب بی‌نتیجه → [] (خوراک پیام نرم صفحهٔ گروه)', () => {
    const g0 = LIBRARY_GROUPS[0].key;
    const keys = skillsOfGroup(g0);
    const k1 = keys[0];
    const disorderKeys = skillsInDisorder('adhd');
    const gradeKeys = skillsInGrade(3);
    // هر فیلتر به‌تنهایی = اشتراک مهارت‌های گروه با مجموعهٔ همان فیلتر
    expect(skillRowsOf(g0, { disorder: 'adhd' }, [], {}).map((r: any) => r.key))
      .toEqual(keys.filter((k: any) => disorderKeys.includes(k)));
    expect(skillRowsOf(g0, { grade: 3 }, [], {}).map((r: any) => r.key))
      .toEqual(keys.filter((k: any) => gradeKeys.includes(k)));
    // AND دو فیلتر
    expect(skillRowsOf(g0, { disorder: 'adhd', grade: 3 }, [], {}).map((r: any) => r.key))
      .toEqual(keys.filter((k: any) => disorderKeys.includes(k) && gradeKeys.includes(k)));
    // اختلال ناشناخته → هیچ سطری — صفحهٔ گروه روی این حالت پیام نرم می‌گذارد
    expect(skillRowsOf(g0, { disorder: 'nope_disorder' }, [], {})).toEqual([]);
    // پایهٔ ناساز/تهی → بی‌فیلتر (همهٔ گروه)، نه نتیجهٔ خالی
    expect(skillRowsOf(g0, { grade: '' }, [], {}).map((r: any) => r.key)).toEqual(keys);
    expect(skillRowsOf(g0, { grade: 'ناساز' }, [], {}).map((r: any) => r.key)).toEqual(keys);
    // شمار فعالیت با فیلتر فعال هم از همان مجموعه‌های مدخل می‌آید
    const sets = skillSetsOfEntries([entry({ skillKeys: [k1] })]);
    const hit = skillRowsOf(g0, { disorder: 'adhd' }, sets, {}).find((r: any) => r.key === k1);
    if (hit) expect(hit.entries).toBe(1);
  });

  it('activitiesOfSkill — فقط مدخل‌های دارای این برگ در skillKeys؛ سطر با کلید/عنوان/هدف', () => {
    const k = skillsOfGroup(LIBRARY_GROUPS[0].key)[0];
    const rows = activitiesOfSkill(k, [
      entry({ key: 'lib-a-11111111', title: 'فعالیت اول', targetTitle: 'هدف یک', skillKeys: [k, 'other'] }),
      entry({ key: 'lib-b-22222222', title: 'بی‌ربط', skillKeys: ['other'] }),
      entry({ key: '', title: 'بی‌کلید پایدار', skillKeys: [k] }), // بدون کلید مدخل → سطر کلیک‌پذیر ساخته نمی‌شود
      null
    ]);
    expect(rows).toEqual([{ key: 'lib-a-11111111', title: 'فعالیت اول', targetTitle: 'هدف یک' }]);
    expect(activitiesOfSkill(k, null)).toEqual([]);
    expect(activitiesOfSkill('', [entry({ skillKeys: [k] })])).toEqual([]);
    expect(activitiesOfSkill(k, [])).toEqual([]);
  });

  it('entryRowsOfGroup — مدخل‌های با دست‌کم یک مهارت گروه؛ سطر با کلید/عنوان/هدف/شمار مهارت گروه', () => {
    const kI = skillsOfGroup('info')[0];
    const kE = skillsOfGroup('exec')[0];
    const rows = entryRowsOfGroup('info', [
      entry({ key: 'lib-a-11111111', title: 'فعالیت اول', targetTitle: 'هدف یک', skillKeys: [kI, kE] }),
      entry({ key: 'lib-b-22222222', title: 'بی‌ربط', skillKeys: [kE] }),
      entry({ key: '', title: 'بی‌کلید پایدار', skillKeys: [kI] }), // بی‌کلید پایدار → ردیف نمی‌سازد
      entry({ title: 'بی‌فیلد مهارت' }),
      null,
      'ناساز'
    ]);
    expect(rows).toEqual([{ key: 'lib-a-11111111', title: 'فعالیت اول', targetTitle: 'هدف یک', skills: 1 }]);
    expect(entryRowsOfGroup('info', null)).toEqual([]);
    expect(entryRowsOfGroup('info', [])).toEqual([]);
    expect(entryRowsOfGroup('nope', [entry({ skillKeys: [kI] })])).toEqual([]); // گروه ناشناخته → []
  });

  it('exerciseRowsNormalize — آیتم‌های GET /api/exercises به سطر رندر؛ توضیح تک‌فاصله، بج از tags؛ ناسازها حذف', () => {
    const rows = exerciseRowsNormalize([
      // شکل سرویس: title/description/format/tags با { id, name }
      { id: 'ex-1', title: 'کارت اول', description: ' توضیح  چندواژه‌ای ', format: 'worksheet', published: 1, tags: [{ id: 't1', name: 'پایهٔ اول' }, { id: 't2', name: 'دیسلکسی' }] },
      { id: 'ex-2', title: 'بی‌توضیح', description: null, format: 'game', tags: 'ناساز' },
      { title: 'بی‌آیدی' }, // بی‌id → contentKey تجربهٔ میدان نمی‌شود، حذف
      null,
      'ناساز'
    ]);
    expect(rows.length).toBe(2);
    expect(rows[0]).toEqual({ id: 'ex-1', title: 'کارت اول', desc: 'توضیح چندواژه‌ای', format: 'worksheet', tags: ['پایهٔ اول', 'دیسلکسی'] });
    expect(rows[1]).toEqual({ id: 'ex-2', title: 'بی‌توضیح', desc: '', format: 'game', tags: [] });
    // بج رشته‌ای هم پذیرفته می‌شود؛ رشتهٔ تهی بج نمی‌شود
    const strTags = exerciseRowsNormalize([{ id: 'ex-3', title: 'سوم', tags: ['تمرکز', ''] }]);
    expect(strTags[0].tags).toEqual(['تمرکز']);
    expect(exerciseRowsNormalize(null)).toEqual([]);
    expect(exerciseRowsNormalize([])).toEqual([]);
  });

  it('gamesRowsOfGroup — نوع‌بازی‌های نگاشت‌شدهٔ گروه با برچسب/فایده/راهنما؛ گروه بی‌نگاشت → []', () => {
    const execRows = gamesRowsOfGroup('exec');
    expect(execRows.map((r: any) => r.kind)).toEqual(gamesOfGroup('exec')); // به ترتیب کلیدهای GAME_GROUPS
    expect(execRows.length).toBeGreaterThan(0); // گروه مدیریت خود دست‌کم یک نوع‌بازی نگاشت‌شده دارد
    for (const r of execRows) {
      expect(r.label).toBe((GAME_KIND_LABELS as Record<string, string>)[r.kind]);
      expect(String(r.benefit).length).toBeGreaterThan(0);
      expect(String(r.useHint).length).toBeGreaterThan(0);
    }
    // هر نوع‌بازیِ نگاشت‌شده برچسب fa دارد — گیت جابه‌جایی برچسب‌ها
    for (const k of Object.keys(GAME_GROUPS)) expect(String((GAME_KIND_LABELS as Record<string, string>)[k] ?? '').length, k).toBeGreaterThan(0);
    // گروه دل و انگیزه: اگر واقعاً بی‌نگاشت است، پیام نرم «هنوز نگاشت نشده» — خروجی تهی
    const heartRows = gamesRowsOfGroup('heart');
    expect(heartRows.map((r: any) => r.kind)).toEqual(gamesOfGroup('heart'));
    const heartMapped = Object.values(GAME_GROUPS as Record<string, any>).some((x: any) => Array.isArray(x.groups) && x.groups.includes('heart'));
    if (!heartMapped) expect(heartRows).toEqual([]);
    expect(gamesRowsOfGroup('nope')).toEqual([]);
  });

  it('familyTextOf — متن آمادهٔ کپی/ارسال از GROUP_CONTENT: عنوان + پاراگراف‌ها + گام‌های شماره‌دار فارسی', () => {
    // رفتار کلی روی هر گروه: محتوا دارد → متن همهٔ پاراگراف‌ها و گام‌ها را دارد؛ اسکلت خالی → رشتهٔ تهی
    for (const g of LIBRARY_GROUPS) {
      const text = familyTextOf(g.key);
      const fam = (groupContentOf(g.key) as any)?.family ?? null;
      const famBody = Array.isArray(fam?.body) ? fam.body.filter((b: any) => String(b ?? '').trim()) : [];
      const famSteps = Array.isArray(fam?.steps) ? fam.steps.filter((s: any) => String(s ?? '').trim()) : [];
      if (famBody.length || famSteps.length) {
        expect(text.length, g.key).toBeGreaterThan(0);
        if (String(fam?.title ?? '').trim()) expect(text.startsWith(String(fam.title).trim()), g.key).toBe(true);
        for (const b of famBody) expect(text).toContain(String(b).trim());
        for (const s of famSteps) expect(text).toContain(String(s).trim());
      } else {
        expect(text, g.key).toBe(''); // بخش خانواده و دکمه‌های کپی/اشتراک رندر نمی‌شوند
      }
    }
    // گروه پرمحتوا — گام‌ها با شمارهٔ فارسی می‌آیند (متن ارسالی برای خانواده خوانا است)
    const infoText = familyTextOf('info');
    expect(infoText).toContain('۱. ');
    expect(familyTextOf('nope')).toBe('');
  });

  it('groupFocusKeysOf — برگ‌های گروه از درخت meta به ترتیب گروه؛ درخت غایب → کلیدهای گروه (همان برگ‌ها)', () => {
    const g0 = LIBRARY_GROUPS[0].key;
    const keys = skillsOfGroup(g0);
    const k1 = keys[0];
    const k2 = keys[1];
    const tree = [
      { key: g0, fa: 'مغز', domains: [
        // ترتیب برگ‌ها در درخت عمداً برعکس گروه است + یک برگ برچسبی (اختلال) قاطی شده
        { key: 'd1', fa: 'حافظه', leaves: [{ key: k2, fa: '', hint: '' }, { key: k1, fa: '', hint: '' }, { key: 'dyslexia', fa: 'برچسب', hint: '' }] },
        { key: 'd2', fa: 'توجه', leaves: [] }
      ] },
      { key: 'disorder', fa: 'برچسب', domains: [] }
    ];
    // ترتیب گروه حفظ می‌شود و برگ برچسبی (کلیدش مهارت گروه نیست) بیرون می‌ماند
    expect(groupFocusKeysOf(tree, g0)).toEqual([k1, k2]);
    expect(groupFocusKeysOf(null, g0)).toEqual(keys);
    expect(groupFocusKeysOf('ناساز', g0)).toEqual(keys);
    expect(groupFocusKeysOf(tree, 'nope')).toEqual([]);
  });

  it('groupOfSkill — هر برگ به گروه LIBRARY_GROUPS خودش می‌رسد؛ ناشناخته → null', () => {
    for (const [gk, keys] of Object.entries(SKILL_GROUPS)) {
      const g = groupOfSkill((keys as string[])[0]);
      expect(g?.key).toBe(gk);
      expect(String(g?.fa ?? '').length).toBeGreaterThan(0);
    }
    expect(groupOfSkill('nope')).toBeNull();
    expect(groupOfSkill(null)).toBeNull();
  });

  it('skillDomainMapOf/domainsOfGroup — برگ → حوزهٔ فارسی از درخت meta؛ برگ ستون برچسبی نقشه نمی‌شود', () => {
    const g0 = LIBRARY_GROUPS[0].key;
    const k1 = skillsOfGroup(g0)[0];
    const k2 = skillsOfGroup(g0)[1] ?? k1;
    const tree = [
      { key: 'info', fa: 'مغز', domains: [
        { key: 'd1', fa: 'حافظه', leaves: [{ key: k1, fa: 'برگ یک', hint: '' }] },
        { key: 'd2', fa: 'توجه', leaves: [{ key: k2, fa: 'برگ دو', hint: '' }] }
      ] },
      { key: 'disorder', fa: 'برچسب', domains: [{ key: 'dx', fa: 'دیسلکسی', leaves: [{ key: 'dyslexia', fa: 'برچسب', hint: '' }] }] }
    ];
    const map = skillDomainMapOf(tree);
    expect(map[k1]).toBe('حافظه');
    if (k2 !== k1) expect(map[k2]).toBe('توجه');
    expect(map['dyslexia']).toBeUndefined(); // کلیدِ برگ برچسبی مهارت نیست → نقشه نمی‌شود
    expect(skillDomainMapOf(null)).toEqual({});
    expect(skillDomainMapOf('ناساز')).toEqual({});
    // زیرعنوان حوزه‌های گروه — یکتا و بدون رشتهٔ تهی
    const domains = domainsOfGroup(g0, map);
    expect(domains).toContain('حافظه');
    expect(new Set(domains).size).toBe(domains.length);
    expect(domainsOfGroup(g0, null)).toEqual([]);
    expect(domainsOfGroup('nope', map)).toEqual([]);
  });

  it('قرارداد مصرف‌کنندهٔ ریدر — پنج export سطح فایل برای روت‌ها و مودال پیکر/سرچ/بالینی', () => {
    // محیط تست node است (بدون DOM) — امضای سطح فایل گارد می‌شود؛ رندر واقعی در e2e/بررسی دستی است
    expect(typeof renderEntryReader).toBe('function');
    expect(typeof renderLibraryEntryPage).toBe('function');
    expect(typeof renderGroupPage).toBe('function');
    expect(typeof renderInterventionLibrary).toBe('function');
    expect(typeof renderSkillPage).toBe('function');
  });

  it('قالب پشتوانهٔ علمی — تصمیم دستهٔ ۲۲: ارجاع‌ها در صفحهٔ فعالیت رندر می‌شوند (referencesZoneOf)؛ در بانک تمرین نمایش داده نمی‌شوند', () => {
    // ratchet کهن (پین منفی) با تصمیم دستهٔ ۲۲ منسوخ شد — حالا رفتار تازه پین می‌شود؛
    // متن ارجاع‌ها دادهٔ DB است (references_json) و در سورس ویو نیست
    expect(LIB_SRC.includes('پشتوانهٔ علمی')).toBe(true);
    expect(LIB_SRC.includes('referencesZoneOf')).toBe(true);
  });
});
