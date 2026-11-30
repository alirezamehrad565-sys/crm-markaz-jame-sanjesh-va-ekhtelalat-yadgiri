/**
 * آزمون منطق لایهٔ «گروه» کتابخانه (library-content.js) — محتوای چهارگروهی info/exec/school/heart
 * و نگاشت نوع‌بازی‌های مرکز به گروه‌ها. رفتاری است و متنِ سورس را پین نمی‌کند:
 * چهار کلید GROUP_CONTENT با notice/family پر (عنوان، بندها و سه توصیه)، کلیدهای
 * GAME_KIND_LABELS دقیقاً برابر GAME_KIND_IDS رجیستری مرکز، کلیدهای GAME_GROUPS همان
 * نه نوع، گروه‌های هر بازی فقط از چهارگانه و غیرخالی، benefit/useHint پر، رفتار
 * gamesOfGroup (شناخته/ناشناخته/heart بی‌بازی) و groupContentOf ناشناس → null.
 * محتوای درمانگر باید فارسی‌خالص باشد (بدون حرف لاتین). رندر نما خارج از دامنهٔ این تست است —
 * الگوی front-library-skills-logic.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { GAME_KIND_IDS } from '../domain/games/registry';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { GROUP_CONTENT, GAME_GROUPS, GAME_KIND_LABELS, groupContentOf, gamesOfGroup } from '../../public/assets/js/library-content.js';

interface GroupGuide {
  notice: { title: string; body: string[]; steps: string[] };
  family: { title: string; body: string[]; steps: string[] };
}

const GROUP_KEYS = ['info', 'exec', 'school', 'heart'] as const;
const CONTENT = GROUP_CONTENT as Record<string, GroupGuide>;
const LABELS = GAME_KIND_LABELS as Record<string, string>;
const MAPPING = GAME_GROUPS as Record<string, { groups: string[]; benefit: string; useHint: string }>;

const filled = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;
const noLatin = (s: string): boolean => !/[A-Za-z]/.test(s);
const allFilled = (arr: unknown): boolean => Array.isArray(arr) && arr.length > 0 && arr.every(filled);

describe('محتوای گروه‌های کتابخانه (GROUP_CONTENT)', () => {
  it('دقیقاً چهار گروه دارد — نه کم، نه زیاد', () => {
    expect(Object.keys(CONTENT).sort()).toEqual([...GROUP_KEYS].sort());
  });

  it('راهنمای درمانگر هر گروه پر است: عنوان، بندها و سه توصیهٔ اجرایی', () => {
    for (const key of GROUP_KEYS) {
      const notice = CONTENT[key]?.notice;
      expect(filled(notice?.title), `notice.title ${key}`).toBe(true);
      expect(allFilled(notice?.body), `notice.body ${key}`).toBe(true);
      expect(notice?.body.length, `notice.body طول ${key}`).toBeGreaterThanOrEqual(1);
      expect(notice?.steps, `notice.steps ${key}`).toHaveLength(3);
      expect(notice?.steps.every(filled), `notice.steps پر ${key}`).toBe(true);
    }
  });

  it('مطلب خانوادهٔ هر گروه پر است: عنوان، دو جمله و سه توصیهٔ خانگی', () => {
    for (const key of GROUP_KEYS) {
      const family = CONTENT[key]?.family;
      expect(filled(family?.title), `family.title ${key}`).toBe(true);
      expect(allFilled(family?.body), `family.body ${key}`).toBe(true);
      expect(family?.body.length, `family.body طول ${key}`).toBeGreaterThanOrEqual(2);
      expect(family?.steps, `family.steps ${key}`).toHaveLength(3);
      expect(family?.steps.every(filled), `family.steps پر ${key}`).toBe(true);
    }
  });

  it('محتوای درمانگر و خانواده فارسی‌خالص است — بدون حرف لاتین', () => {
    for (const key of GROUP_KEYS) {
      for (const side of ['notice', 'family'] as const) {
        const g = CONTENT[key][side];
        for (const s of [g.title, ...g.body, ...g.steps]) {
          expect(noLatin(s), `${key}/${side}`).toBe(true);
        }
      }
    }
  });
});

describe('برچسب نوع‌بازی‌ها (GAME_KIND_LABELS ↔ رجیستری مرکز)', () => {
  it('کلیدها دقیقاً برابر GAME_KIND_IDS رجیستری است — نه کم، نه زیاد', () => {
    expect(Object.keys(LABELS).sort()).toEqual([...GAME_KIND_IDS].sort());
  });

  it('هر برچسب پر و فارسی‌خالص است', () => {
    for (const kind of GAME_KIND_IDS) {
      expect(filled(LABELS[kind]), `label ${kind}`).toBe(true);
      expect(noLatin(LABELS[kind]), `label فارسی ${kind}`).toBe(true);
    }
  });
});

describe('نگاشت بازی‌ها به گروه‌ها (GAME_GROUPS)', () => {
  it('هر نه نوع‌بازی یک ورودی نگاشت دارد', () => {
    expect(Object.keys(MAPPING).sort()).toEqual([...GAME_KIND_IDS].sort());
  });

  it('گروه‌های هر بازی فقط از چهارگانه است و خالی نیست', () => {
    for (const kind of GAME_KIND_IDS) {
      const { groups } = MAPPING[kind];
      expect(Array.isArray(groups), `groups ${kind}`).toBe(true);
      expect(groups.length, `groups خالی ${kind}`).toBeGreaterThan(0);
      for (const g of groups) {
        expect(GROUP_KEYS, `group ${g} در ${kind}`).toContain(g);
      }
    }
  });

  it('benefit و useHint هر بازی پر و فارسی‌خالص است', () => {
    for (const kind of GAME_KIND_IDS) {
      expect(filled(MAPPING[kind].benefit), `benefit ${kind}`).toBe(true);
      expect(filled(MAPPING[kind].useHint), `useHint ${kind}`).toBe(true);
      expect(noLatin(MAPPING[kind].benefit), `benefit فارسی ${kind}`).toBe(true);
      expect(noLatin(MAPPING[kind].useHint), `useHint فارسی ${kind}`).toBe(true);
    }
  });

  it('heart گروه بازی ندارد (عمدی — UI پیام نرم می‌دهد)', () => {
    expect(gamesOfGroup('heart')).toEqual([]);
  });
});

describe('رفتار helperها', () => {
  it('gamesOfGroup برای گروه شناخته، بازی‌های همان گروه را می‌دهد', () => {
    const exec = gamesOfGroup('exec');
    expect(exec).toContain('gonogo');
    expect(exec).toContain('stroop');
    const info = gamesOfGroup('info');
    expect(info).toContain('scan');
    expect(info.length).toBeGreaterThan(exec.length);
  });

  it('gamesOfGroup برای گروه ناشناس و رشتهٔ خالی، آرایهٔ خالی می‌دهد', () => {
    expect(gamesOfGroup('no-such-group')).toEqual([]);
    expect(gamesOfGroup('')).toEqual([]);
  });

  it('groupContentOf برای گروه ناشناس null می‌دهد و برای شناخته محتوا می‌دهد', () => {
    expect(groupContentOf('no-such-group')).toBeNull();
    expect(groupContentOf(null)).toBeNull();
    const got = groupContentOf('exec') as GroupGuide | null;
    expect(got).not.toBeNull();
    expect(filled(got?.notice.title)).toBe(true);
  });
});
