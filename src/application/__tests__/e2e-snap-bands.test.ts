import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SNAP_IV_CUTOFFS } from '@core/shared/cutoffs';
import { createTestApp, asRole, createStudent } from '../../test/harness';
import type { Api, TestApp } from '../../test/harness';

type Informant = keyof typeof SNAP_IV_CUTOFFS;
type Level = 'ok' | 'warn' | 'danger';

interface Cut { warn?: number; danger: number }
interface Band { max: number; label: string; color: Level | null; advice?: string | null }
interface Subscale { id: string; name: string; excludeFromTotal?: boolean; bands: Band[] | null }
interface Field { key: string; subscaleId?: string | null }
interface TypeRow { id: string; key: string; active: boolean; bands: Band[] | null; subscales: Subscale[] | null; fields: Field[] }
interface SubscaleScore { id: string; name: string; score: number; max: number; band: string | null; color: Level | null }
interface Analysis { score: number; band: string | null; maxScore: number; subscaleScores: SubscaleScore[] }
interface FilledEvent { status: string; analysis: Analysis; payload: Record<string, { value: string }> }

const TYPE_KEYS: Record<Informant, string> = { parent: 'ce-snap-iv-p-v1', teacher: 'ce-snap-iv-t-v1' };
const INFORMANTS: Informant[] = ['parent', 'teacher'];
const LABELS: Record<Level, string> = {
  ok: 'در محدوده عادی',
  warn: 'مرزی — نیاز به بررسی',
  danger: 'قابل توجه — نیاز به بررسی بیشتر'
};
const SUBSCALE_NAMES: Record<string, string> = {
  ia: 'توجه و پیگیری کارها',
  hi: 'بی‌قراری و تندمزاجی',
  odd: 'لجبازی و نافرمانی'
};
const ITEM_RANGES: Record<string, [number, number]> = { ia: [1, 9], hi: [10, 18], odd: [19, 26] };
const SUBSCALE_ITEMS: Record<string, number> = { ia: 9, hi: 9, odd: 8 };
const TOTAL_MAX = Object.values(SUBSCALE_ITEMS).reduce((sum, n) => sum + n, 0) * 3;
const subscaleMaxOf = (id: string): number => SUBSCALE_ITEMS[id]! * 3;
const MIGRATION_0167 = path.resolve(__dirname, '../../../migrations/0167_snap_bands_align.sql');
const TYPE_FILTER = `key IN ('ce-snap-iv-p-v1','ce-snap-iv-t-v1')`;

function dataOf<T>(res: { body: unknown }): T {
  return (res.body as { data: T }).data;
}

function cutsOf(informant: Informant): Record<string, Cut> {
  return SNAP_IV_CUTOFFS[informant] as unknown as Record<string, Cut>;
}

function levelOf(cut: Cut, score: number): Level {
  if (score >= cut.danger) return 'danger';
  if (cut.warn !== undefined && score >= cut.warn) return 'warn';
  return 'ok';
}

function expectedBands(cut: Cut): Array<{ max: number; label: string; color: Level }> {
  const out: Array<{ max: number; label: string; color: Level }> = [];
  if (cut.warn !== undefined) {
    out.push({ max: cut.warn - 1, label: LABELS.ok, color: 'ok' });
    out.push({ max: cut.danger - 1, label: LABELS.warn, color: 'warn' });
  } else {
    out.push({ max: cut.danger - 1, label: LABELS.ok, color: 'ok' });
  }
  out.push({ max: 9999, label: LABELS.danger, color: 'danger' });
  return out;
}

function informantOfKey(key: string): Informant {
  return INFORMANTS.find((i) => TYPE_KEYS[i] === key)!;
}

function assertAligned(informant: Informant, row: TypeRow): void {
  const cuts = cutsOf(informant);
  const key = TYPE_KEYS[informant];
  expect(row.key).toBe(key);
  expect(row.active).toBe(true);
  expect(row.bands, `${key}: باند کل`).toBeNull();
  expect(row.subscales?.map((s) => s.id).sort(), `${key}: زیرمقیاس‌ها`).toEqual(Object.keys(cuts).sort());
  for (const [id, cut] of Object.entries(cuts)) {
    const sub = row.subscales?.find((s) => s.id === id);
    expect(sub, `${key}:${id}`).toBeTruthy();
    expect(sub!.name, `${key}:${id} نام`).toBe(SUBSCALE_NAMES[id]);
    expect(sub!.excludeFromTotal, `${key}:${id}`).not.toBe(true);
    expect(
      sub!.bands?.map((b) => ({ max: b.max, label: b.label, color: b.color })),
      `${key}:${id} باندها`
    ).toEqual(expectedBands(cut));
    expect(row.fields.filter((f) => f.subscaleId === id), `${key}:${id} گویه‌ها`).toHaveLength(SUBSCALE_ITEMS[id]!);
  }
}

interface BoundaryCase { informant: Informant; title: string; scores: Record<string, number>; teacher: boolean }

const CASES: BoundaryCase[] = [
  { informant: 'parent', title: 'یک پله زیر warn/danger: هر سه زیرمقیاس عادی', scores: { ia: 10, hi: 12, odd: 9 }, teacher: false },
  { informant: 'parent', title: 'IA دقیقاً روی warn (۱۱) → مرزی؛ ODD روی warn (۱۰)؛ HI دقیقاً روی danger (۱۳) → قابل توجه', scores: { ia: 11, hi: 13, odd: 10 }, teacher: false },
  { informant: 'parent', title: 'یک پله زیر danger (IA ۱۵ / ODD ۱۳): هنوز مرزی', scores: { ia: 15, hi: 12, odd: 13 }, teacher: false },
  { informant: 'parent', title: 'IA دقیقاً روی danger (۱۶) → قابل توجه؛ HI و ODD هم روی danger', scores: { ia: 16, hi: 13, odd: 14 }, teacher: false },
  { informant: 'teacher', title: 'IA ۱۱ برای والد مرزی است ولی برای معلم عادی', scores: { ia: 11, hi: 10, odd: 11 }, teacher: true },
  { informant: 'teacher', title: 'IA دقیقاً روی warn (۱۴) → مرزی؛ ODD روی warn (۱۲)؛ HI دقیقاً روی danger (۱۱)', scores: { ia: 14, hi: 11, odd: 12 }, teacher: true },
  { informant: 'teacher', title: 'یک پله زیر danger (IA ۱۵ / ODD ۱۵): هنوز مرزی', scores: { ia: 15, hi: 10, odd: 15 }, teacher: true },
  { informant: 'teacher', title: 'IA دقیقاً روی danger (۱۶) → قابل توجه؛ ODD روی danger (۱۶)', scores: { ia: 16, hi: 11, odd: 16 }, teacher: true }
];

describe('گیت تک‌منبعی برش‌های SNAP-IV (0167) — باندهای DB عین SNAP_IV_CUTOFFS', () => {
  let A: TestApp;
  let manager: Api;
  let studentId: string;
  let apiTypes: TypeRow[];
  const typeIds: Record<Informant, string> = { parent: '', teacher: '' };
  let teacher = { id: '', name: 'سرکار شریفی' };

  beforeAll(async () => {
    A = createTestApp();
    manager = await asRole(A, 'manager');
    const s = await createStudent(manager, { first_name: 'آرمین', last_name: 'برش‌آزمون' });
    studentId = s.id;
    apiTypes = dataOf<TypeRow[]>(await manager.get('/api/case-events/types'));
    for (const informant of INFORMANTS) {
      const t = apiTypes.find((x) => x.key === TYPE_KEYS[informant]);
      expect(t, TYPE_KEYS[informant]).toBeTruthy();
      typeIds[informant] = t!.id;
    }
    const created = dataOf<{ id: string }>(
      await manager.post(`/api/students/${studentId}/teachers`, { name: teacher.name, class_label: 'چهارم الف' })
    );
    teacher = { ...teacher, id: created.id };
  });

  it('API انواع رویداد: هر آستانه هر زیرمقیاس والد و معلم از SNAP_IV_CUTOFFS مشتق می‌شود', () => {
    for (const informant of INFORMANTS) {
      assertAligned(informant, apiTypes.find((t) => t.key === TYPE_KEYS[informant])!);
    }
  });

  it('ردیف خام DB (پس از replay همه مایگریشن‌ها) همان باندها را دارد و باند کل NULL است', () => {
    const raw = A.sql
      .prepare(`SELECT key, bands, subscales FROM case_event_types WHERE ${TYPE_FILTER}`)
      .all() as Array<{ key: string; bands: string | null; subscales: string | null }>;
    expect(raw.map((r) => r.key).sort()).toEqual(INFORMANTS.map((i) => TYPE_KEYS[i]).sort());
    for (const r of raw) {
      const informant = informantOfKey(r.key);
      const api = apiTypes.find((t) => t.key === r.key)!;
      assertAligned(informant, {
        id: api.id,
        key: r.key,
        active: true,
        bands: r.bands ? (JSON.parse(r.bands) as Band[]) : null,
        subscales: r.subscales ? (JSON.parse(r.subscales) as Subscale[]) : null,
        fields: api.fields
      });
    }
  });

  it('اجرای دوباره 0167 همان مقادیر را می‌نویسد (Idempotent — حتی updated_at)', () => {
    const sql = readFileSync(MIGRATION_0167, 'utf8');
    const snapshot = () =>
      JSON.stringify(
        A.sql.prepare(`SELECT key, bands, subscales, updated_at FROM case_event_types WHERE ${TYPE_FILTER} ORDER BY key`).all()
      );
    const before = snapshot();
    A.sql.exec(sql);
    A.sql.exec(sql);
    expect(snapshot()).toBe(before);
  });

  it('برش‌ها بین والد و معلم در نمره ۱۱ IA جدا می‌شوند — پیش‌شرط اثبات آستانه معلم در رویداد', () => {
    expect(levelOf(cutsOf('parent').ia!, 11)).toBe('warn');
    expect(levelOf(cutsOf('teacher').ia!, 11)).toBe('ok');
    expect(levelOf(cutsOf('parent').ia!, 15)).toBe('warn');
    expect(levelOf(cutsOf('teacher').ia!, 15)).toBe('warn');
  });

  async function fillSnap(informant: Informant, withTeacher: boolean, scores: Record<string, number>): Promise<FilledEvent> {
    const created = await manager.post(`/api/students/${studentId}/case-events`, { eventTypeId: typeIds[informant], values: {} });
    expect(created.status).toBe(201);
    const eventId = dataOf<{ id: string }>(created).id;
    if (withTeacher) {
      const link = await manager.post(`/api/case-events/${eventId}/teacher-link`, { teacher_name: teacher.name, teacher_id: teacher.id });
      expect(link.status).toBe(200);
    }
    const token = (A.sql.prepare(`SELECT fill_token FROM case_events WHERE id = ?`).get(eventId) as { fill_token: string }).fill_token;
    const answers: Record<string, number> = {};
    for (const [id, [from, to]] of Object.entries(ITEM_RANGES)) {
      const total = scores[id] ?? 0;
      const count = to - from + 1;
      const base = Math.floor(total / count);
      const extra = total % count;
      for (let i = 0; i < count; i++) answers[`s${String(from + i).padStart(2, '0')}`] = base + (i < extra ? 1 : 0);
    }
    const res = await A.app.request(`/public/case-events/${eventId}/fill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, answers })
    });
    expect(res.status).toBe(200);
    const row = A.sql.prepare(`SELECT status, analysis, payload FROM case_events WHERE id = ?`).get(eventId) as { status: string; analysis: string; payload: string };
    return {
      status: row.status,
      analysis: JSON.parse(row.analysis) as Analysis,
      payload: JSON.parse(row.payload) as Record<string, { value: string }>
    };
  }

  for (const c of CASES) {
    it(`رویداد تکمیل‌شده ${c.informant === 'parent' ? 'والد' : 'معلم'} — ${c.title}`, async () => {
      const out = await fillSnap(c.informant, c.teacher, c.scores);
      expect(out.status).toBe('completed');
      expect(out.analysis.band).toBeNull();
      expect(out.analysis.maxScore).toBe(TOTAL_MAX);
      const cuts = cutsOf(c.informant);
      expect(out.analysis.subscaleScores.map((s) => s.id).sort()).toEqual(Object.keys(cuts).sort());
      for (const [id, score] of Object.entries(c.scores)) {
        const got = out.analysis.subscaleScores.find((s) => s.id === id)!;
        const level = levelOf(cuts[id]!, score);
        const tag = `${TYPE_KEYS[c.informant]}:${id}=${score}`;
        expect(got.score, tag).toBe(score);
        expect(got.max, tag).toBe(subscaleMaxOf(id));
        expect(got.color, tag).toBe(level);
        expect(got.band, tag).toBe(LABELS[level]);
      }
      if (c.teacher) {
        expect(out.payload.teacher_name?.value).toBe(teacher.name);
      } else {
        expect(out.payload.teacher_name).toBeUndefined();
      }
    });
  }
});
