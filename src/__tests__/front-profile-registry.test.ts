import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

// @ts-expect-error
const mod = await import('../../public/assets/js/profile/registry.js');

describe('createProfileRegistry — رفتار رجیستری', () => {
  const reg = mod.createProfileRegistry([
    { key: 'clinical', when: () => true, mount: () => 'clinical' },
    { key: 'games', when: () => false, mount: () => 'games' },
    { key: 'timeline', mount: () => 'timeline' }
  ]);

  it('resolve — تب مهاجرت‌شده با when درست برمی‌گردد', () => {
    expect(reg.resolve('clinical', null)?.mount(null, null)).toBe('clinical');
  });

  it('resolve — when ردشده null می‌دهد تا پوسته به fallback برود', () => {
    expect(reg.resolve('games', null)).toBeNull();
  });

  it('resolve — descriptor بدون when همیشه می‌آید', () => {
    expect(reg.resolve('timeline', null)).not.toBeNull();
  });

  it('resolve — کلید ناشناس null می‌دهد (رفتار fallback)', () => {
    expect(reg.resolve('sessions', null)).toBeNull();
    expect(reg.has('sessions')).toBe(false);
  });

  it('کلید تکراری ممنوع — خطای صریح، نه سکوت', () => {
    expect(() => mod.createProfileRegistry([
      { key: 'info', mount: () => null },
      { key: 'info', mount: () => null }
    ])).toThrow(/تکراری/);
  });

  it('descriptor نامعتبر (بدون mount) ممنوع', () => {
    expect(() => mod.createProfileRegistry([{ key: 'x' } as never])).toThrow(/نامعتبر/);
    expect(() => mod.createProfileRegistry([null as never])).toThrow(/نامعتبر/);
  });

  it('keys — ترتیب ثبت حفظ می‌شود', () => {
    expect(mod.createProfileRegistry([
      { key: 'b', mount: () => null }, { key: 'a', mount: () => null }
    ]).keys()).toEqual(['b', 'a']);
  });
});

describe('قرارداد اسکلت پرونده در student-profile.js (۱.۲۷.۱۲۰)', () => {
  const view = read('public/assets/js/views/student-profile.js');
  const registry = read('public/assets/js/profile/registry.js');

  it('dispatch نقشه رندر مستقیم — رجیستری از پروفایل برداشته شد', () => {
    expect(view).not.toContain("from '../profile/registry.js'");
    expect(view).toContain('function selectTab(key, { silent = false } = {})');
    for (const k of ['info: renderInfoTabContent', 'docs: renderDocsTabContent', 'clinical: renderClinicalTabContent', 'narrative: renderNarrativeTabContent', 'sessions: renderSessionsSegment', 'comms: renderCommsTab']) {
      expect(view).toContain(k);
    }
  });

  it('بازی‌ها دیگر تب مستقل نیست — به تب جلسات و تمرین‌ها نگاشت می‌شود؛ دو فلو تفکیک‌شده (موج ۱.۲۷.۱۵۱)', () => {
    expect(view).toContain('games: \'sessions\'');
    expect(view).toContain("renderGamesTabContent(gamesBox)");
    expect(view).toContain("'تکلیف تمرین'");
    expect(view).toContain("'بازی‌های تعاملی'");
    expect(view).not.toContain("card__title' }, 'تمرین‌ها'");
  });

  it('chunk داینامیک بازی‌ها و روایت عیناً حفظ شده (خارج از chunk پروفایل)', () => {
    expect(view).toContain("import('../games-console.js')");
    expect(view).toContain("import('../student-narrative.js')");
  });

  it('رجیستری هیچ ایمپورت استاتیکی ندارد — ماژول خالص و جداشده از گراف بوت', () => {
    expect(registry).not.toMatch(/^\s*import\s/m);
    expect(read('public/assets/js/app.js')).not.toContain('profile/registry');
  });
});
