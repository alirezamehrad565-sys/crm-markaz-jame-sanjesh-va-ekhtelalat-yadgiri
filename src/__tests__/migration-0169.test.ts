import { describe, expect, it } from 'vitest';
import { createTestDb } from '../test/harness';

const NOW = '2026-02-10T09:30:00.000Z';

const ATOM_ROW = {
  id: 'atom_0169aabbccdd',
  student_id: '20000000-0000-0000-0000-000000000001',
  run_id: 'run-0169',
  target_key: 'odd',
  rule_key: 'odd.a1',
  canonical_key: 'odd.a1',
  dependency_group_id: 'dg:odd.pattern',
  event_id: 'ev-0169-1',
  tool_key: 'ce-snap-iv-p-v1',
  informant_id: 'chat-169',
  informant_role: 'parent',
  polarity: 'support',
  strength: 'low',
  source: 'family',
  occurred_at: '2026-02-09T11:00:00.000Z',
  summary_fa: 'گویه ۱۹ فرم والد بالای حد انتظار علامت خورده است.'
};

const insertAtom = (db: ReturnType<typeof createTestDb>, overrides: Partial<typeof ATOM_ROW> = {}) => {
  const row = { ...ATOM_ROW, ...overrides };
  db.prepare(
    `INSERT INTO evidence_atoms (id, student_id, run_id, target_key, rule_key, canonical_key, dependency_group_id,
       event_id, tool_key, informant_id, informant_role, polarity, strength, diagnostic_allowed, source,
       occurred_at, item_ids_json, raw_values_json, summary_fa, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.id, row.student_id, row.run_id, row.target_key, row.rule_key, row.canonical_key, row.dependency_group_id,
    row.event_id, row.tool_key, row.informant_id, row.informant_role, row.polarity, row.strength, 1, row.source,
    row.occurred_at, '["s19"]', '{"s19":"3"}', row.summary_fa, NOW
  );
  return row;
};

describe('مایگریشن ۰۱۶۹ — هسته شواهد', () => {
  it('هر چهار جدول ساخته می‌شوند و یک ردیف در هرکدام ذخیره/خوانده می‌شود', () => {
    const db = createTestDb(false);
    insertAtom(db);
    db.prepare(
      `INSERT INTO evidence_links (atom_id, run_id, kind, ref_key) VALUES
       ('atom_0169aabbccdd', 'run-0169', 'target', 'odd'),
       ('atom_0169aabbccdd', 'run-0169', 'criterion', 'odd.a1'),
       ('atom_0169aabbccdd', 'run-0169', 'event', 'ev-0169-1'),
       ('atom_0169aabbccdd', 'run-0169', 'item', 's19')`
    ).run();
    db.prepare(
      `INSERT INTO case_analysis_runs (id, student_id, input_hash, engine_version, output_json, created_by, created_at)
       VALUES ('run-0169', '20000000-0000-0000-0000-000000000001', 'hash169', 'evidence-core-v2', '{"targets":[]}', 'staff-1', ?)`
    ).run(NOW);
    db.prepare(
      `INSERT INTO clinician_decisions (id, student_id, run_id, decision_key, action, note_fa, created_by, created_by_name, created_at)
       VALUES ('dec-0169', '20000000-0000-0000-0000-000000000001', 'run-0169', 'odd.confirm', 'confirm', 'برای جلسه بالینی ثبت شد.', 'staff-1', 'علی', ?)`
    ).run(NOW);

    const atom = db.prepare(`SELECT * FROM evidence_atoms WHERE id = 'atom_0169aabbccdd'`).get() as Record<string, unknown>;
    expect(atom).toMatchObject({
      id: 'atom_0169aabbccdd',
      student_id: '20000000-0000-0000-0000-000000000001',
      run_id: 'run-0169',
      target_key: 'odd',
      canonical_key: 'odd.a1',
      event_id: 'ev-0169-1',
      tool_key: 'ce-snap-iv-p-v1',
      informant_role: 'parent',
      polarity: 'support',
      strength: 'low',
      diagnostic_allowed: 1,
      source: 'family',
      summary_fa: 'گویه ۱۹ فرم والد بالای حد انتظار علامت خورده است.',
      created_at: NOW
    });

    const links = db.prepare(
      `SELECT atom_id, kind, ref_key FROM evidence_links WHERE atom_id = 'atom_0169aabbccdd' ORDER BY kind, ref_key`
    ).all() as Array<{ atom_id: string; kind: string; ref_key: string }>;
    expect(links).toEqual([
      { atom_id: 'atom_0169aabbccdd', kind: 'criterion', ref_key: 'odd.a1' },
      { atom_id: 'atom_0169aabbccdd', kind: 'event', ref_key: 'ev-0169-1' },
      { atom_id: 'atom_0169aabbccdd', kind: 'item', ref_key: 's19' },
      { atom_id: 'atom_0169aabbccdd', kind: 'target', ref_key: 'odd' }
    ]);

    const run = db.prepare(`SELECT * FROM case_analysis_runs WHERE id = 'run-0169'`).get() as Record<string, unknown>;
    expect(run).toMatchObject({
      id: 'run-0169',
      input_hash: 'hash169',
      engine_version: 'evidence-core-v2',
      output_json: '{"targets":[]}',
      atom_count: 0,
      superseded: 0,
      created_by: 'staff-1',
      created_at: NOW
    });

    const decision = db.prepare(`SELECT * FROM clinician_decisions WHERE id = 'dec-0169'`).get() as Record<string, unknown>;
    expect(decision).toMatchObject({
      id: 'dec-0169',
      student_id: '20000000-0000-0000-0000-000000000001',
      run_id: 'run-0169',
      decision_key: 'odd.confirm',
      action: 'confirm',
      note_fa: 'برای جلسه بالینی ثبت شد.',
      created_by: 'staff-1',
      created_by_name: 'علی',
      created_at: NOW
    });
  });

  it('پیش‌فرض‌های ستون‌ها: diagnostic_allowed=1، item_ids_json=[]، raw_values_json={}، atom_count=0، superseded=0', () => {
    const db = createTestDb(false);
    db.prepare(
      `INSERT INTO evidence_atoms (id, student_id, run_id, event_id, tool_key, polarity, strength, source, occurred_at, summary_fa, created_at)
       VALUES ('atom_min169', 's-1', 'run-min-atom', 'ev-min', 'ce-probe-read-v1', 'sparse', 'low', 'probe', ?, 'خلاصه حداقلی', ?)`
    ).run(NOW, NOW);
    const row = db.prepare(`SELECT * FROM evidence_atoms WHERE id = 'atom_min169'`).get() as Record<string, unknown>;
    expect(row.diagnostic_allowed).toBe(1);
    expect(row.item_ids_json).toBe('[]');
    expect(row.raw_values_json).toBe('{}');
    expect(row.run_id).toBe('run-min-atom');
    expect(row.target_key).toBeNull();
    expect(row.canonical_key).toBeNull();
    expect(row.informant_id).toBeNull();
    expect(row.informant_role).toBeNull();

    db.prepare(
      `INSERT INTO case_analysis_runs (id, student_id, input_hash, engine_version, output_json, created_at)
       VALUES ('run-min', 's-1', 'h', 'v2', '{}', ?)`
    ).run(NOW);
    const run = db.prepare(`SELECT * FROM case_analysis_runs WHERE id = 'run-min'`).get() as Record<string, unknown>;
    expect(run.atom_count).toBe(0);
    expect(run.superseded).toBe(0);
    expect(run.created_by).toBeNull();
  });

  it('کلید مرکبی evidence_links و تکرار اتم قطعی در ران‌های متفاوت مجاز است', () => {
    const db = createTestDb(false);
    const insert = (atomId: string | null, runId: string | null, kind: string | null, refKey: string | null) =>
      db.prepare(`INSERT INTO evidence_links (atom_id, run_id, kind, ref_key) VALUES (?, ?, ?, ?)`).run(atomId, runId, kind, refKey);

    insert('atom-x', 'run-a', 'criterion', 'odd.a1');
    insert('atom-x', 'run-a', 'criterion', 'odd.a2');
    insert('atom-x', 'run-a', 'target', 'odd.a1');
    expect(db.prepare(`SELECT COUNT(*) AS c FROM evidence_links`).get() as { c: number }).toEqual({ c: 3 });
    expect(() => insert('atom-x', 'run-a', 'criterion', 'odd.a1')).toThrow();
    expect(() => insert(null, 'run-a', 'criterion', 'odd.a1')).toThrow();
    expect(() => insert('atom-x', null, 'criterion', 'odd.a1')).toThrow();
    expect(() => insert('atom-x', 'run-a', null, 'odd.a1')).toThrow();
    expect(() => insert('atom-x', 'run-a', 'criterion', null)).toThrow();

    const insertAtom = (runId: string) =>
      db.prepare(
        `INSERT INTO evidence_atoms (id, student_id, run_id, event_id, tool_key, polarity, strength, source, occurred_at, summary_fa, created_at)
         VALUES ('atom-dup', 's-1', ?, 'ev-1', 'ce-probe-read-v1', 'support', 'medium', 'probe', ?, 'خلاصه', ?)`
      ).run(runId, NOW, NOW);
    insertAtom('run-1');
    insertAtom('run-2');
    expect(() => insertAtom('run-1')).toThrow();
    expect((db.prepare(`SELECT COUNT(*) AS c FROM evidence_atoms`).get() as { c: number }).c).toBe(2);
  });

  it('ایندکس‌های مایگریشن ۰۱۶۹ با ستون‌های درست ساخته شده‌اند', () => {
    const db = createTestDb(false);
    const indexNames = (table: string) =>
      (db.prepare(`PRAGMA index_list(${table})`).all() as Array<{ name: string }>).map((r) => r.name);
    const columnsOf = (table: string, index: string) =>
      (db.prepare(`PRAGMA index_info(${index})`).all() as Array<{ name: string }>).map((r) => r.name);

    const atomIndexes = indexNames('evidence_atoms');
    expect(atomIndexes).toContain('idx_atoms_student_run');
    expect(atomIndexes).toContain('idx_atoms_canonical');
    expect(columnsOf('evidence_atoms', 'idx_atoms_student_run')).toEqual(['student_id', 'run_id']);
    expect(columnsOf('evidence_atoms', 'idx_atoms_canonical')).toEqual(['student_id', 'canonical_key']);

    expect(indexNames('case_analysis_runs')).toContain('idx_runs_student');
    expect(columnsOf('case_analysis_runs', 'idx_runs_student')).toEqual(['student_id', 'created_at']);

    expect(indexNames('clinician_decisions')).toContain('idx_decisions_student_key');
    expect(columnsOf('clinician_decisions', 'idx_decisions_student_key')).toEqual(['student_id', 'decision_key', 'created_at']);

    const linksPk = indexNames('evidence_links').find((n) => n !== undefined && n.length > 0) as string;
    expect(columnsOf('evidence_links', linksPk)).toEqual(['atom_id', 'run_id', 'kind', 'ref_key']);
  });

  it('شکل جدول‌ها عین DDL پین‌شده است — هیچ ستون اضافه یا کم', () => {
    const db = createTestDb(false);
    const columnNames = (table: string) =>
      (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((r) => r.name);

    expect(columnNames('evidence_atoms')).toEqual([
      'id', 'student_id', 'run_id', 'target_key', 'rule_key', 'canonical_key', 'dependency_group_id',
      'event_id', 'tool_key', 'informant_id', 'informant_role', 'polarity', 'strength', 'diagnostic_allowed',
      'source', 'occurred_at', 'item_ids_json', 'raw_values_json', 'summary_fa', 'created_at'
    ]);
    expect(columnNames('evidence_links')).toEqual(['atom_id', 'run_id', 'kind', 'ref_key']);
    expect(columnNames('case_analysis_runs')).toEqual([
      'id', 'student_id', 'input_hash', 'engine_version', 'output_json', 'atom_count', 'superseded',
      'created_by', 'created_at'
    ]);
    expect(columnNames('clinician_decisions')).toEqual([
      'id', 'student_id', 'run_id', 'decision_key', 'action', 'note_fa', 'created_by', 'created_by_name', 'created_at',
      'engine_status', 'knowledge_version'
    ]);
  });
});
