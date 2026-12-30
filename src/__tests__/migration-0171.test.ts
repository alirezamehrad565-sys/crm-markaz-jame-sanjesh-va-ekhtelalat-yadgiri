import { describe, expect, it } from 'vitest';
import { createTestDb } from '../test/harness';

const NOW = '2026-02-12T09:30:00.000Z';
const STUDENT = '20000000-0000-0000-0000-000000000001';
const STAFF = '00000000-0000-0000-0000-000000000001';

function insertPath(db: ReturnType<typeof createTestDb>, id: string): void {
  db.prepare(
    `INSERT INTO intervention_paths (id, student_id, target_key, status, steps, exercise_ids, created_by, created_at, updated_at)
     VALUES (?, ?, 'reading_fluency', 'active', '[]', '[]', ?, ?, ?)`
  ).run(id, STUDENT, STAFF, NOW, NOW);
}

function insertProbe(db: ReturnType<typeof createTestDb>, id: string, pathId: string): void {
  db.prepare(
    `INSERT INTO pathway_probes (id, pathway_id, target_key, metric, value, taken_at, taken_by, created_at, updated_at)
     VALUES (?, ?, 'reading_fluency', 'واژه درست در دقیقه', 42, ?, ?, ?, ?)`
  ).run(id, pathId, NOW, STAFF, NOW, NOW);
}

describe('مایگریشن ۰۱۷۱ — جهت سنجه و خط هدف', () => {
  it('پنج ستون تازه با شکل دقیق اضافه می‌شوند — هیچ ستون جابه‌جا یا حذف‌شده', () => {
    const db = createTestDb();
    const columnsOf = (table: string) =>
      (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((r) => r.name);

    expect(columnsOf('pathway_probes')).toEqual([
      'id', 'pathway_id', 'session_id', 'target_key', 'metric', 'value', 'unit', 'taken_at',
      'taken_by', 'note', 'created_at', 'updated_at', 'direction', 'source'
    ]);
    expect(columnsOf('intervention_paths')).toEqual([
      'id', 'student_id', 'target_key', 'status', 'engine_hypothesis', 'decision', 'steps',
      'exercise_ids', 'reassess_at', 'created_by', 'created_at', 'updated_at', 'deleted_at',
      'template_key', 'template_title', 'goal', 'goal_basis', 'target_metric', 'target_direction', 'target_value'
    ]);
  });

  it('پیش‌فرض‌ها: direction=higher_better و source تهی برای پراپ قدیمی؛ target_direction=higher_better و هدف تهی برای مسیر قدیمی', () => {
    const db = createTestDb();
    insertPath(db, 'path-0171');
    insertProbe(db, 'probe-0171', 'path-0171');

    const probe = db.prepare(`SELECT * FROM pathway_probes WHERE id = 'probe-0171'`).get() as Record<string, unknown>;
    expect(probe.direction).toBe('higher_better');
    expect(probe.source).toBeNull();

    const path = db.prepare(`SELECT * FROM intervention_paths WHERE id = 'path-0171'`).get() as Record<string, unknown>;
    expect(path.target_metric).toBeNull();
    expect(path.target_direction).toBe('higher_better');
    expect(path.target_value).toBeNull();
  });

  it('دادهٔ قدیمی دست‌نخورده می‌ماند و سطر نو می‌تواند جهت lower_better و منبع game بگیرد', () => {
    const db = createTestDb(true);
    insertPath(db, 'path-0171-old');
    insertProbe(db, 'probe-0171-old', 'path-0171-old');

    db.prepare(
      `INSERT INTO pathway_probes (id, pathway_id, target_key, metric, value, unit, taken_at, taken_by, note, created_at, updated_at, direction, source)
       VALUES ('probe-0171-new', 'path-0171-old', 'reading_fluency', 'درصد خطا', 8.5, 'درصد', ?, ?, 'تزریق خودکار', ?, ?, 'lower_better', ?)`
    ).run(NOW, STAFF, NOW, NOW, `game:${'a'.repeat(8)}-1111-4111-8111-111111111111`);

    const legacy = db.prepare(`SELECT value, direction, source FROM pathway_probes WHERE id = 'probe-0171-old'`).get() as Record<string, unknown>;
    expect(legacy.value).toBe(42);
    expect(legacy.direction).toBe('higher_better');
    expect(legacy.source).toBeNull();

    const fresh = db.prepare(`SELECT direction, source FROM pathway_probes WHERE id = 'probe-0171-new'`).get() as Record<string, unknown>;
    expect(fresh.direction).toBe('lower_better');
    expect(String(fresh.source)).toMatch(/^game:/);
  });

  it('هدف مسیر با سنجه/جهت/مقدار هدف ثبت می‌شود؛ جهت نزولی برای «کمتر بهتر»', () => {
    const db = createTestDb();
    insertPath(db, 'path-0171-target');
    db.prepare(
      `UPDATE intervention_paths SET target_metric = 'درصد خطا', target_direction = 'lower_better', target_value = 5 WHERE id = 'path-0171-target'`
    ).run();
    const path = db.prepare(`SELECT target_metric, target_direction, target_value FROM intervention_paths WHERE id = 'path-0171-target'`).get() as Record<string, unknown>;
    expect(path.target_metric).toBe('درصد خطا');
    expect(path.target_direction).toBe('lower_better');
    expect(path.target_value).toBe(5);
  });
});
