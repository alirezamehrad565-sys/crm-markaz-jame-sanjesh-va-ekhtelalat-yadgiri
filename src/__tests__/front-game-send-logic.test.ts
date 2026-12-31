import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { gameSendPayload, gameSendMessageLines, describeGameResult, goalOptionGroups } from '../../public/assets/js/game-send.js';

const FRONT = join(__dirname, '../../public/assets/js');
const read = (p: string) => readFileSync(join(FRONT, p), 'utf8');

const payload = gameSendPayload as (studentId: string, slug: string, opts?: { goalId?: string | null; appointmentId?: string | null }) => Record<string, unknown>;
const messageLines = gameSendMessageLines as (input?: { studentName?: string | null; gameTitle?: string | null; url?: string | null; expiresAtIso?: string | null; note?: string | null }) => string[];
const gameLine = describeGameResult as (row: unknown, gameTitle: string) => string;
const goalGroups = goalOptionGroups as (goals: unknown) => Array<{ groupTitle: string; options: Array<{ id: string; label: string }> }>;

describe('توابع خالص ارسال بازی برای خانواده (game-send.js — موج DEV-2-b)', () => {
  it('gameSendPayload — بدنهٔ POST با آیتم arcade در اسلات main و کلیدهای اختیاریِ تهی‌حذف', () => {
    const base = payload('stu-123', 'alertness-fa');
    expect(base).toEqual({
      child_id: 'stu-123',
      items: [{ slot: 'main', type: 'arcade', ref: 'alertness-fa', order: 0 }]
    });
    expect('goal_id' in base).toBe(false);
    expect('appointment_id' in base).toBe(false);

    const full = payload('stu-123', 'vigilance-fa', { goalId: 'g9', appointmentId: 'a7' });
    expect(full.goal_id).toBe('g9');
    expect(full.appointment_id).toBe('a7');

    for (const empty of [undefined, null, '']) {
      const p = payload('stu-123', 'trail-fa', { goalId: empty, appointmentId: empty });
      expect('goal_id' in p).toBe(false);
      expect('appointment_id' in p).toBe(false);
    }
    expect(() => payload('stu-123', 'no-such-game')).toThrowError('بازی نامعتبر است');
  });

  it('gameSendMessageLines — لینک در سطر خودش، مهلت با تاریخ جلالی و ساعت تهران، ارقام فارسی', () => {
    const lines = messageLines({
      studentName: 'علی رضایی',
      gameTitle: 'چراغ واکنش',
      url: 'https://example.org/play?token=abc',
      expiresAtIso: '2026-12-05T18:30:00Z',
      note: 'روزی ۱۰ دقیقه'
    });
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('چراغ واکنش');
    expect(lines[0]).toContain('علی رضایی');
    expect(lines[1]).toContain('مهلت اجرا:');
    expect(lines[1]).toContain('۱۴۰۵/');
    expect(lines[1]).toContain('ساعت');
    expect(lines[2]).toBe('یادداشت: روزی ۱۰ دقیقه');
    expect(lines[3]).toBe('https://example.org/play?token=abc');
    for (const l of lines) {
      expect(l).not.toMatch(/[0-9]/);
    }
  });

  it('gameSendMessageLines — مقدارهای تهی همه «—» می‌گیرند و یادداشت خالی حذف نمی‌شود', () => {
    const lines = messageLines({});
    expect(lines[0]).toContain('—');
    expect(lines[1]).toBe('مهلت اجرا: —');
    expect(lines[2]).toBe('یادداشت: —');
    expect(lines[3]).toBe('—');
    const ws = messageLines({ note: '   ' });
    expect(ws[2]).toBe('یادداشت: —');
  });

  it('describeGameResult — پایان موفق با امتیاز و زمان، ناتمام با واژهٔ مشترک «ناتمام»', () => {
    const row = { created_at: '2026-12-05T08:30:00Z', end_state: 'completed', score_raw: 12, duration_ms: 121000 };
    const done = gameLine(row, 'چراغ واکنش');
    expect(done.startsWith('۱۴۰۵/۰۹/۱۴؛ چراغ واکنش')).toBe(true);
    expect(done).toContain('امتیاز ۱۲');
    expect(done).toContain('زمان ۲ دقیقه');

    const abandoned = gameLine({ created_at: '2026-12-05T08:30:00Z', end_state: 'abandoned', score_raw: 4, duration_ms: 30000 }, 'نگهبان توجه');
    expect(abandoned).toContain('— ناتمام');
    expect(abandoned).not.toContain('امتیاز');

    const seconds = gameLine({ created_at: '2026-12-05T08:30:00Z', end_state: 'completed', duration_ms: 45000 }, 'دنبال‌رو');
    expect(seconds).toContain('زمان ۴۵ ثانیه');
  });

  it('describeGameResult — ردیف بی‌معیار و ردیف تهی با لطفت خط می‌دهند، نه متن شکسته', () => {
    const bare = gameLine({ created_at: '2026-12-05T08:30:00Z', end_state: 'completed', score_raw: null, duration_ms: null }, 'حافظه مکان');
    expect(bare).toBe('۱۴۰۵/۰۹/۱۴؛ حافظه مکان');
    expect(gameLine(null, 'قطار افکار')).toBe('بدون نتیجهٔ ثبت‌شده');
    expect(gameLine(undefined, 'قطار افکار')).toBe('بدون نتیجهٔ ثبت‌شده');
    expect(gameLine({ end_state: 'completed' }, 'مسیر پیوند')).toBe('—؛ مسیر پیوند');
  });

  it('goalOptionGroups — گروه‌بندی با optgroup، چینش فارسی با نرمال‌سازی ی/ک، کاتالوگ خالی گروه خالی', () => {
    expect(goalGroups([])).toEqual([]);

    const noGroup = goalGroups([{ id: 'b', title_fa: 'یادآوری' }, { id: 'a', title_fa: 'بیداری' }]);
    expect(noGroup).toHaveLength(1);
    expect(noGroup[0].groupTitle).toBe('همهٔ اهداف');
    expect(noGroup[0].options.map((o) => o.label)).toEqual(['بیداری', 'یادآوری']);

    const grouped = goalGroups([
      { id: '1', title_fa: 'دقت دیداری', group: 'توجه' },
      { id: '2', title_fa: 'حافظه فعال', group: 'حافظه' },
      { id: '3', title_fa: 'دقت شنیداری', group: 'توجه' }
    ]);
    expect(grouped.map((g) => g.groupTitle)).toEqual(['توجه', 'حافظه']);
    expect(grouped[0].options.map((o) => o.label)).toEqual(['دقت دیداری', 'دقت شنیداری']);

    /* نرمال‌سازی ی/ک: «ميانه» با یای عربی پس از «کوه» با کاف فارسی می‌نشیند، نه پیش از آن */
    const normalized = goalGroups([
      { id: 'x', title_fa: 'ميانه' },
      { id: 'y', title_fa: 'کوه' }
    ]);
    expect(normalized[0].options.map((o) => o.label)).toEqual(['کوه', 'ميانه']);

    const untitled = goalGroups([{ id: 'z' }]);
    expect(untitled[0].options[0].label).toBe('—');
  });
});

describe('ممیزی منبع مودال ارسال بازی — گیت ضدوعدهٔ async و ترتیب fetch → openModal', () => {
  const src = read('game-send.js');

  /* استخراج آرگومان‌های همهٔ replaceChildren با اسکنر پرانتز-متوازن آگاه از رشته‌ها */
  function argsOfReplaceChildren(source: string): string[] {
    const out: string[] = [];
    const re = /\.replaceChildren\(/g;
    let m: RegExpExecArray | null = re.exec(source);
    while (m !== null) {
      let i = m.index + m[0].length;
      let depth = 1;
      let buf = '';
      while (i < source.length && depth > 0) {
        const ch = source[i];
        if (ch === '"' || ch === "'" || ch === '`') {
          const q = ch;
          buf += ch;
          i += 1;
          while (i < source.length && source[i] !== q) {
            if (source[i] === '\\') { buf += source[i]; i += 1; }
            buf += source[i];
            i += 1;
          }
          buf += source[i];
          i += 1;
          continue;
        }
        if (ch === '(') depth += 1;
        else if (ch === ')') {
          depth -= 1;
          if (depth === 0) break;
        }
        buf += ch;
        i += 1;
      }
      out.push(buf);
      m = re.exec(source);
    }
    return out;
  }

  it('هیچ فراخوان replaceChildren آرگومان مستقیمِ تابع async بدون await ندارد', () => {
    const asyncNames = [...src.matchAll(/async function\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
    expect(asyncNames).toContain('openGameSendModal');
    const argsList = argsOfReplaceChildren(src);
    expect(argsList.length).toBeGreaterThan(0);
    for (const args of argsList) {
      for (const name of asyncNames) {
        expect(args).not.toMatch(new RegExp(`\\b${name}\\s*\\(`));
      }
    }
  });

  it('openGameSendModal همهٔ fetchها را پیش از openModal و موازی با Promise.allSettled await می‌کند', () => {
    const body = src.slice(src.indexOf('export async function openGameSendModal'));
    const settleIdx = body.indexOf('await Promise.allSettled([');
    const openIdx = body.indexOf('openModal({');
    expect(settleIdx).toBeGreaterThan(-1);
    expect(openIdx).toBeGreaterThan(settleIdx);
    expect(body).toContain("api.get('/api/games/goals')");
    expect(body).toContain('`/api/games/children/${childId}/arcade-results`');
    expect(body).toContain('`/api/students/${childId}/appointments${qs({ limit: 50 })}`');
    expect(body).toContain("api.post('/api/games/session-links'");
    expect(body).toContain('}/send`');
  });

  it('الگوی exercise-send رعایت شده — قفل دکمهٔ ثبت حین POST و پیام‌های قراردادی toast', () => {
    const body = src.slice(src.indexOf('export async function openGameSendModal'));
    const submit = body.slice(body.indexOf("addEventListener('click'"), body.indexOf('let closeModal'));
    expect(submit).toContain('submitBtn.disabled = true;');
    expect(submit).toContain('submitBtn.disabled = false;');
    expect(body).toContain("toast('لینک بازی برای خانواده ارسال شد', 'success')");
    expect(body).toContain("toast('ثبت شد ولی بات متصل نیست — لینک را دستی بفرستید', 'warning')");
    expect(body).toContain('onSent?.(');
    expect(body).toContain('copyText');
  });
});
