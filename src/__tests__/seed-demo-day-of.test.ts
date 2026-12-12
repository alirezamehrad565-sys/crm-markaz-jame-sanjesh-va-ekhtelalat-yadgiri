import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
// @ts-expect-error
import { applyMigrations } from '../../scripts/engine/apply-migrations.mjs';
// @ts-expect-error
import { d1SqlitePath } from '../../scripts/engine/engine-paths.mjs';
// @ts-expect-error
import { seedDemo, demoChildren, demoArcadeRows, demoFinanceRows } from '../../scripts/engine/seed-demo.mjs';
import {
  ArcadeResultMetricsSchema,
  AlertnessCompletedMetricKeys,
  TrailCompletedMetricKeys,
  CountingBoxesCompletedMetricKeys
} from '../domain/games/arcade-schema';

type DbFile = InstanceType<typeof import('node:sqlite').DatabaseSync>;

/* مرحلهٔ ۶ رودمپ ارائه — پین دادهٔ نمایشی سید دمو: شمارش‌ها، پخش سنی، روند چندهفته‌ای
   و اعتبار اسکیمایی نتایج سیدشده (همان اسکیمای سرویس نتیجه، ArcadeResultMetricsSchema). */

interface ArcadeDbRow {
  id: string; group_id: string; child_id: string; game_slug: string;
  end_state: string; duration_ms: number | null; score_raw: number | null; age_years: number | null;
  metrics_json: string; metrics_version: string; created_at: string;
}

const EXPECTED = { users: 3, new_children: 6, results: 91, invoices: 3, attendance: 4, donations: 1, budgets: 1 };

let dbPath = '';

beforeAll(() => {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-demo-day-of-'));
  dbPath = d1SqlitePath(dir);
  applyMigrations(dbPath);
  seedDemo(dbPath);
});

afterAll(() => {
  rmSync(path.dirname(path.dirname(dbPath)), { recursive: true, force: true });
});

function open(): DbFile {
  return new DatabaseSync(dbPath, { readOnly: true });
}

function count(db: DbFile, sql: string): number {
  return Number(db.prepare(sql).get()?.c ?? 0);
}

describe('سید دموی نمایشی — شمارش‌ها و پایداری سید مجدد', () => {
  it('مقدار برگشتی قرارداد مصرف‌کننده‌ها را نگه می‌دارد (usersCreated) و شمارش‌های تازه را می‌دهد', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'seed-demo-day-of-ret-'));
    const p = d1SqlitePath(dir);
    applyMigrations(p);
    const out = seedDemo(p) as Record<string, number>;
    expect(out.usersCreated).toBe(EXPECTED.users);
    expect(out.childrenCreated).toBe(EXPECTED.new_children);
    expect(out.resultsCreated).toBe(EXPECTED.results);
    expect(out.invoicesCreated).toBe(EXPECTED.invoices);
    expect(out.attendanceCreated).toBe(EXPECTED.attendance);
    rmSync(path.dirname(path.dirname(p)), { recursive: true, force: true });
  });

  it('شمارش جدول‌ها پس از سید: کودکان، نتایج، فاکتور، حضور — و سید دوم صفر اضافه می‌کند (idempotent)', () => {
    const db = open();
    expect(count(db, `SELECT COUNT(*) AS c FROM students`)).toBe(EXPECTED.new_children + 2);
    expect(count(db, `SELECT COUNT(*) AS c FROM students WHERE first_name LIKE 'نمونه — %'`)).toBe(EXPECTED.new_children + 2);
    expect(count(db, `SELECT COUNT(*) AS c FROM arcade_results`)).toBe(EXPECTED.results);
    expect(count(db, `SELECT COUNT(*) AS c FROM finance_invoices`)).toBe(EXPECTED.invoices);
    expect(count(db, `SELECT COUNT(*) AS c FROM staff_attendance`)).toBe(EXPECTED.attendance);
    expect(count(db, `SELECT COUNT(*) AS c FROM finance_donations`)).toBe(EXPECTED.donations);
    expect(count(db, `SELECT COUNT(*) AS c FROM finance_budgets`)).toBe(EXPECTED.budgets);
    db.close();
    const second = seedDemo(dbPath) as Record<string, number>;
    expect(second.usersCreated).toBe(0);
    expect(second.childrenCreated).toBe(0);
    expect(second.resultsCreated).toBe(0);
    const db2 = open();
    expect(count(db2, `SELECT COUNT(*) AS c FROM arcade_results`)).toBe(EXPECTED.results);
    db2.close();
  });

  it('همهٔ دادهٔ سید unmistakably demo است: پیشوند نام کودکان و group_id نتایج', () => {
    const db = open();
    const foreignNames = db.prepare(`SELECT COUNT(*) AS c FROM students WHERE first_name NOT LIKE 'نمونه — %'`).get()?.c ?? 0;
    expect(Number(foreignNames)).toBe(0);
    expect(count(db, `SELECT COUNT(*) AS c FROM arcade_results WHERE group_id NOT LIKE 'demo-%'`)).toBe(0);
    db.close();
  });
});

describe('سید دموی نمایشی — پخش سنی و روند چندهفته‌ای', () => {
  it('شش کودک چندسن خانوادهٔ دمو با باندهای سنی نردبان دمو (۴-۶ / ۷-۱۲ / ۱۳-۱۵) و سنِ محاسبه‌شده از تاریخ تولد پایدار — و دو فیکسچر قدیمی mark‌شده', () => {
    const db = open();
    const rows = db.prepare(`SELECT first_name, birth_date FROM students WHERE first_name LIKE 'نمونه — %' AND last_name = 'خانوادهٔ دمو' ORDER BY birth_date DESC`).all() as Array<{ first_name: string; birth_date: string }>;
    expect(rows).toHaveLength(6);
    const YEAR_MS = 365.2425 * 24 * 3600 * 1000;
    const ages = rows.map((r) => Math.floor((Date.now() - Date.parse(`${r.birth_date}T00:00:00Z`)) / YEAR_MS)).sort((a, b) => a - b);
    expect(ages).toEqual([6, 8, 9, 10, 12, 14]);
    // هر هشت کودک (شش‌تای خانوادهٔ دمو + دو فیکسچر قدیمی mark‌شدهٔ موج 1.30.0) پیشوند نمایشی دارند
    const allNames = db.prepare(`SELECT first_name FROM students`).all() as Array<{ first_name: string }>;
    expect(allNames).toHaveLength(8);
    for (const r of allNames) {
      expect(r.first_name.startsWith('نمونه — '), `پیشوند نمایشی ${r.first_name}`).toBe(true);
    }
    db.close();
  });

  it('روند بهبود چندهفته‌ای: median چراغ واکنش نزولی و درست‌های شمارش مکعب صعودی (آخرین مقدار بهترین است)', () => {
    const db = open();
    const baran = db.prepare(`SELECT id AS child_id FROM students WHERE first_name = 'نمونه — باران'`).get()?.child_id as string;
    const medians = (db.prepare(`SELECT metrics_json FROM arcade_results WHERE child_id = ? AND game_slug = 'alertness-fa' ORDER BY created_at ASC`).all(baran) as Array<{ metrics_json: string }>)
      .map((r) => (JSON.parse(r.metrics_json) as { srt_median_ms: number }).srt_median_ms);
    expect(medians).toHaveLength(5);
    for (let i = 1; i < medians.length; i += 1) expect(medians[i], 'median هر هفته کمتر از هفتهٔ قبل').toBeLessThan(medians[i - 1]);

    const kian = db.prepare(`SELECT id AS child_id FROM students WHERE first_name = 'نمونه — کیان'`).get()?.child_id as string;
    const corrects = (db.prepare(`SELECT metrics_json FROM arcade_results WHERE child_id = ? AND game_slug = 'counting-boxes-fa' ORDER BY created_at ASC`).all(kian) as Array<{ metrics_json: string }>)
      .map((r) => (JSON.parse(r.metrics_json) as { cb_correct: number }).cb_correct);
    for (let i = 1; i < corrects.length; i += 1) expect(corrects[i], 'cb_correct هر هفته بیشتر از هفتهٔ قبل').toBeGreaterThan(corrects[i - 1]);
    db.close();
  });

  it('تاریخچه حداقل چهار هفتهٔ ISO متمایز دارد و نسخهٔ سنجه همه ردیف‌ها ۱ است', () => {
    const db = open();
    const weeks = db.prepare(`SELECT DISTINCT substr(created_at, 1, 10) AS d FROM arcade_results`).all() as Array<{ d: string }>;
    const distinctWeeks = new Set(weeks.map((r) => {
      const t = Date.parse(`${r.d}T00:00:00Z`);
      return new Date(t - ((t % (7 * 24 * 3600 * 1000)))).toISOString().slice(0, 10);
    }));
    expect(distinctWeeks.size).toBeGreaterThanOrEqual(4);
    expect(count(db, `SELECT COUNT(*) AS c FROM arcade_results WHERE metrics_version <> '1'`)).toBe(0);
    db.close();
  });
});

describe('سید دموی نمایشی — اعتبار اسکیمایی نتایج (همان اسکیمای سرویس)', () => {
  const rows = (demoArcadeRows(Date.now()) as Array<{ child_seq: number; game_slug: string; end_state: string; metrics: Record<string, unknown>; age_years: number | null; score_raw: number | null }>);

  it('هر ردیف سیدشده در پایگاه با metrics_json اسکیمای partial سنجه‌ها را رد می‌کند', () => {
    const db = open();
    const dbRows = db.prepare(`SELECT * FROM arcade_results`).all() as unknown as ArcadeDbRow[];
    expect(dbRows).toHaveLength(EXPECTED.results);
    const PARTIAL = ArcadeResultMetricsSchema.partial();
    for (const row of dbRows) {
      const parsed = PARTIAL.safeParse(JSON.parse(row.metrics_json));
      expect(parsed.success, `سنجه‌های ${row.game_slug} ردیف ${row.id}`).toBe(true);
    }
    db.close();
  });

  it('سقف‌های اسکیما در سورس سید رعایت است: cb_*≤11، tr_steps_total≤40، srt_rounds≤4 دور، age_years در بازهٔ ۳ تا ۱۵', () => {
    for (const row of rows) {
      expect(row.age_years === null || (row.age_years >= 3 && row.age_years <= 15)).toBe(true);
      const m = row.metrics as Record<string, unknown>;
      if (typeof m.cb_correct === 'number') expect(m.cb_correct).toBeLessThanOrEqual(11);
      if (typeof m.cb_rounds === 'number') expect(m.cb_rounds).toBeLessThanOrEqual(11);
      if (Array.isArray(m.cb_detail)) expect((m.cb_detail as unknown[]).length).toBeLessThanOrEqual(11);
      if (typeof m.tr_steps_total === 'number') expect(m.tr_steps_total).toBeLessThanOrEqual(40);
      if (Array.isArray(m.srt_rounds)) expect((m.srt_rounds as unknown[]).length).toBeLessThanOrEqual(4);
    }
  });

  it('کلیدهای اجباری پایان موفق هر بازی (جدول قواعد سرویس) در همهٔ ردیف‌های completed هست — و srt_rounds فقط برای صاحب کلید', () => {
    for (const row of rows) {
      const m = row.metrics as Record<string, unknown>;
      if (row.end_state === 'completed') {
        const keys = row.game_slug === 'alertness-fa' ? AlertnessCompletedMetricKeys
          : row.game_slug === 'trail-fa' ? TrailCompletedMetricKeys
            : CountingBoxesCompletedMetricKeys;
        for (const key of keys) expect(m[key], `${key} در ${row.game_slug}`).toBeDefined();
      }
      if (row.game_slug !== 'alertness-fa') expect(m.srt_rounds).toBeUndefined();
      else expect(Array.isArray(m.srt_rounds)).toBe(true);
    }
    const abandoned = rows.filter((r) => r.end_state === 'abandoned');
    expect(abandoned.length).toBeGreaterThanOrEqual(1);
    expect(abandoned.every((r) => r.score_raw === null || typeof r.score_raw === 'number')).toBe(true);
  });

  it('فینانس سید: سه فاکتور تومان با یکی حذف‌نرم و چهار ردیف حضور با وضعیت‌های متنوع', () => {
    const fin = demoFinanceRows(Date.now()) as { invoices: Array<{ amount: number; deleted_at: string | null }>; attendance: Array<{ status: string }> };
    expect(fin.invoices).toHaveLength(3);
    expect(fin.invoices.every((i) => Number.isInteger(i.amount) && i.amount > 0)).toBe(true);
    expect(fin.invoices.filter((i) => i.deleted_at !== null)).toHaveLength(1);
    const statuses = new Set(fin.attendance.map((a) => a.status));
    expect(statuses.has('present')).toBe(true);
    expect(statuses.size).toBeGreaterThanOrEqual(2);
  });
});
