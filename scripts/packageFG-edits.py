import io, sys

def apply(path, pairs):
    with io.open(path, 'r', encoding='utf-8') as f:
        s = f.read()
    for i, (old, new, cnt) in enumerate(pairs):
        n = s.count(old)
        if n != cnt:
            print(f'FAIL {path} pair#{i} expected {cnt} found {n}\n---\n{old[:200]}\n---')
            sys.exit(1)
        s = s.replace(old, new)
    with io.open(path, 'w', encoding='utf-8') as f:
        f.write(s)
    print(f'OK {path} ({len(pairs)} edits)')

SVC = 'src/domain/exercise-bank/service.ts'
svc = []

svc.append((
"""  async function getExerciseRow(id: string): Promise<ExerciseRow | null> {
    return db.queryOne<ExerciseRow>(
      `SELECT id, title, description, format, published, external_url,
              audience, duration_minutes, method, materials, easier, harder, execution_note,
              file_name, file_mime, file_size, file_key, assign_count,
              created_by, co_created_by, created_at, updated_at
         FROM exercises WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );
  }
""",
"""  async function getExerciseRow(id: string): Promise<ExerciseRow | null> {
    return db.queryOne<ExerciseRow>(
      `SELECT id, title, description, format, published, external_url,
              audience, duration_minutes, method, materials, easier, harder, execution_note,
              file_name, file_mime, file_size, file_key, assign_count,
              created_by, co_created_by, created_at, updated_at
         FROM exercises WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );
  }

  async function requireExerciseRow(id: string): Promise<ExerciseRow> {
    const row = await getExerciseRow(id);
    if (!row) throw new NotFoundError('تمرین');
    return row;
  }

  async function fileFromStorage(fileKey: string | null, fileName: string | null, fileMime: string | null): Promise<{ bytes: Uint8Array; filename: string; mime: string } | null> {
    if (!fileKey || !fileName) return null;
    const obj = await storage.get(fileKey);
    if (!obj) return null;
    return { bytes: obj.bytes, filename: fileName, mime: fileMime ?? obj.mime };
  }
""", 1))

svc.append((
"""    assertOwner: async (id) => {
      const row = await getExerciseRow(id);
      if (!row) throw new NotFoundError('تمرین');
      return row;
    },""",
"""    assertOwner: async (id) => requireExerciseRow(id),""", 1))

svc.append((
"""      const row = await getExerciseRow(id);
      if (!row) throw new NotFoundError('تمرین');
""",
"""      const row = await requireExerciseRow(id);
""", 4))

svc.append((
"""    async getFile(id: string): Promise<{ bytes: Uint8Array; filename: string; mime: string } | null> {
      const row = await getExerciseRow(id);
      if (!row || !row.file_key || !row.file_name) return null;
      const obj = await storage.get(row.file_key);
      if (!obj) return null;
      return { bytes: obj.bytes, filename: row.file_name, mime: row.file_mime ?? obj.mime };
    },""",
"""    async getFile(id: string): Promise<{ bytes: Uint8Array; filename: string; mime: string } | null> {
      const row = await getExerciseRow(id);
      return row ? fileFromStorage(row.file_key, row.file_name, row.file_mime) : null;
    },""", 1))

svc.append((
"""        if (!att) return null;
        const obj = await storage.get(att.file_key);
        if (!obj) return null;
        return { bytes: obj.bytes, filename: att.file_name, mime: att.file_mime ?? obj.mime };""",
"""        if (!att) return null;
        return fileFromStorage(att.file_key, att.file_name, att.file_mime);""", 1))

svc.append((
"""      if (!row.file_key || !row.file_name) return null;
      const obj = await storage.get(row.file_key);
      if (!obj) return null;
      return { bytes: obj.bytes, filename: row.file_name, mime: row.file_mime ?? obj.mime };""",
"""      return fileFromStorage(row.file_key, row.file_name, row.file_mime);""", 1))

svc.append((
"""      if (!row || !row.file_key || !row.file_name) return null;
      const obj = await storage.get(row.file_key);
      if (!obj) return null;
      return { bytes: obj.bytes, filename: row.file_name, mime: row.file_mime ?? obj.mime };""",
"""      return row ? fileFromStorage(row.file_key, row.file_name, row.file_mime) : null;""", 1))

svc.append((
"""      return rows.map((r) => ({
        id: r.id,
        exerciseId: r.exercise_id,
        exerciseTitle: r.exercise_title,
        studentId: r.student_id,
        studentName: `${r.first_name} ${r.last_name}`,
        assignedBy: r.assigned_by,
        via: r.assigned_via as AssignmentVia,
        note: r.note,
        status: r.status as AssignmentStatus,
        createdAt: r.created_at,
        feedback: r.feedback,
        gradedBy: r.graded_by,
        gradedByName: r.graded_by_name,
        gradedAt: r.graded_at
      }));""",
"""      return rows.map((r) => assignmentRowToRecord(r));""", 1))

svc.append((
"""    studentName: `${r.first_name} ${r.last_name}`,
    assignedBy: r.assigned_by,
    via: r.assigned_via as AssignmentVia,
    note: r.note,
    status: r.status as AssignmentStatus,
    createdAt: r.created_at,
    feedback: r.feedback,
    gradedBy: r.graded_by,
    gradedByName: r.graded_by_name,
    gradedAt: r.graded_at
  };
}
""",
"""    studentName: `${r.first_name} ${r.last_name}`,
    assignedBy: r.assigned_by,
    via: r.assigned_via as AssignmentVia,
    note: r.note,
    status: r.status as AssignmentStatus,
    createdAt: r.created_at,
    feedback: r.feedback,
    gradedBy: r.graded_by,
    gradedByName: r.graded_by_name,
    gradedAt: r.graded_at
  };
}

function assertExercisePublished(row: { published: number }, title?: string): void {
  if (row.published !== 1) {
    throw new ConflictError(title !== undefined ? `تمرین «${title}» منتشرشده نیست — ابتدا آن را منتشر کنید` : 'تمرین منتشرشده نیست — ابتدا آن را منتشر کنید');
  }
}

function pageSizeOf(rawPageSize: unknown): number {
  return Math.min(Math.max(Number.isFinite(rawPageSize) ? Number(rawPageSize) : 20, 1), 100);
}
""", 1))

svc.append((
"""      const pendingRows = await db.query<AssignmentRow>(
        `SELECT a.id, a.exercise_id, a.student_id, a.assigned_by, a.assigned_via, a.note, a.status, a.created_at,
                a.feedback, a.graded_by, a.graded_at, gs.full_name AS graded_by_name,
                e.title AS exercise_title, s.first_name, s.last_name
           FROM exercise_assignments a
           JOIN exercises e ON e.id = a.exercise_id AND e.deleted_at IS NULL
           JOIN students s ON s.id = a.student_id
           LEFT JOIN staff gs ON gs.id = a.graded_by
          WHERE a.student_id IN (${placeholders}) AND a.status = 'assigned'
          ORDER BY a.created_at DESC, a.id DESC`,
        unique
      );""",
"""      const pendingRows = await db.query<AssignmentRow>(
        `${ASSIGNMENT_SELECT}
          WHERE a.student_id IN (${placeholders}) AND a.status = 'assigned' AND e.deleted_at IS NULL
          ORDER BY a.created_at DESC, a.id DESC`,
        unique
      );""", 1))

svc.append((
"""      const extraRow = await db.queryOne<AssignmentRow>(
        `SELECT a.id, a.exercise_id, a.student_id, a.assigned_by, a.assigned_via, a.note, a.status, a.created_at,
                a.feedback, a.graded_by, a.graded_at, gs.full_name AS graded_by_name,
                e.title AS exercise_title, s.first_name, s.last_name
           FROM exercise_submissions sub
           JOIN exercise_assignments a ON a.id = sub.assignment_id AND a.status != 'cancelled'
           JOIN exercises e ON e.id = a.exercise_id AND e.deleted_at IS NULL
           JOIN students s ON s.id = a.student_id
           LEFT JOIN staff gs ON gs.id = a.graded_by
          WHERE sub.student_id IN (${placeholders}) AND sub.created_at >= datetime('now', ?)
          ORDER BY sub.created_at DESC, sub.id DESC
          LIMIT 1`,
        [...unique, windowLabel]
      );""",
"""      const extraRow = await db.queryOne<AssignmentRow>(
        `${ASSIGNMENT_SELECT}
          JOIN exercise_submissions sub ON sub.assignment_id = a.id
          WHERE a.status != 'cancelled' AND e.deleted_at IS NULL AND sub.student_id IN (${placeholders}) AND sub.created_at >= datetime('now', ?)
          ORDER BY sub.created_at DESC, sub.id DESC
          LIMIT 1`,
        [...unique, windowLabel]
      );""", 1))

svc.append((
"""          if (r.published !== 1) throw new ConflictError(`تمرین «${r.title}» منتشرشده نیست — ابتدا آن را منتشر کنید`);""",
"""          assertExercisePublished(r, r.title);""", 1))

svc.append((
"""      if (row.published !== 1) throw new ConflictError('تمرین منتشرشده نیست — ابتدا آن را منتشر کنید');""",
"""      assertExercisePublished(row);""", 1))

svc.append((
"""      const rawPageSize = filters.pageSize;
      const pageSize = Math.min(Math.max(Number.isFinite(rawPageSize) ? Number(rawPageSize) : 20, 1), 100);
      const page = clampPage(filters.page);
      const conds: string[] = ['e.deleted_at IS NULL'];""",
"""      const pageSize = pageSizeOf(filters.pageSize);
      const page = clampPage(filters.page);
      const conds: string[] = ['e.deleted_at IS NULL'];""", 1))

svc.append((
"""      const rawPageSize = filters.pageSize;
      const pageSize = Math.min(Math.max(Number.isFinite(rawPageSize) ? Number(rawPageSize) : 20, 1), 100);
      const page = clampPage(filters.page);
      const conds: string[] = ['p.deleted_at IS NULL'];""",
"""      const pageSize = pageSizeOf(filters.pageSize);
      const page = clampPage(filters.page);
      const conds: string[] = ['p.deleted_at IS NULL'];""", 1))

ENG = 'scripts/engine/engine.mjs'
eng = []

eng.append((
"""  const respawnWorkerd = async (reason) => {
    if (restartingNow || shuttingDown) return;
    restartingNow = true;
    try {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          console.log(`[engine] ری‌استارت تمیز workerd (${reason}) — تلاش ${attempt}/3...`);
          const old = child;
          await new Promise((resolve) => {
            if (old.exitCode !== null || old.signalCode !== null) return resolve();
            const forceTimer = setTimeout(() => { try { old.kill('SIGKILL'); } catch {} }, 5000);
            old.once('exit', () => { clearTimeout(forceTimer); resolve(); });
          });
          checkpointWal(walDb, `پیش از ری‌استارت (${reason})`);
          child = spawnChild();
          attachChildHandlers();
          await waitHealth(`${base}/health`, child);
          try {
            walDb.prepare('DELETE FROM settings WHERE key = ?').run(RESTART_MARKER_KEY);
          } catch {}
          pushHumanEventDb(walDb, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'engine');
          drainQueueToLog(walDb, eventsLogPath);
          console.log('[engine] ری‌استارت کامل شد — /health سبز است');
          return;
        } catch (err) {
          console.error(`[engine] تلاش ${attempt}/3 ری‌استارت ناکام ماند: ${err?.message ?? err}`);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
        }
      }
      console.error('[engine] هر ۳ تلاش ری‌استارت ناکام بود — برای مداخلهٔ نگهبان بیرونی (Rust) خارج می‌شود');
      try { writeAuditRow(walDb, 'system.respawn_failed', 'system', 'engine', { reason }); } catch {}
      process.exit(1);
    } finally {
      restartingNow = false;
    }
  };""",
"""  const respawnWithRetry = async (reason, label, restartFn) => {
    if (restartingNow || shuttingDown) return;
    restartingNow = true;
    try {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          console.log(`[engine] ری‌استارت تمیز ${label} (${reason}) — تلاش ${attempt}/3...`);
          await restartFn();
          try {
            walDb.prepare('DELETE FROM settings WHERE key = ?').run(RESTART_MARKER_KEY);
          } catch {}
          pushHumanEventDb(walDb, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'engine');
          drainQueueToLog(walDb, eventsLogPath);
          console.log('[engine] ری‌استارت کامل شد — /health سبز است');
          return;
        } catch (err) {
          console.error(`[engine] تلاش ${attempt}/3 ری‌استارت ناکام ماند: ${err?.message ?? err}`);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
        }
      }
      console.error('[engine] هر ۳ تلاش ری‌استارت ناکام بود — برای مداخلهٔ نگهبان بیرونی (Rust) خارج می‌شود');
      try { writeAuditRow(walDb, 'system.respawn_failed', 'system', 'engine', { reason }); } catch {}
      process.exit(1);
    } finally {
      restartingNow = false;
    }
  };

  const respawnWorkerd = (reason) => respawnWithRetry(reason, 'workerd', async () => {
    const old = child;
    await new Promise((resolve) => {
      if (old.exitCode !== null || old.signalCode !== null) return resolve();
      const forceTimer = setTimeout(() => { try { old.kill('SIGKILL'); } catch {} }, 5000);
      old.once('exit', () => { clearTimeout(forceTimer); resolve(); });
    });
    checkpointWal(walDb, `پیش از ری‌استارت (${reason})`);
    child = spawnChild();
    attachChildHandlers();
    await waitHealth(`${base}/health`, child);
  });""", 1))

eng.append((
"""  const respawnAdapter = async (reason) => {
    if (restartingNow || shuttingDown) return;
    restartingNow = true;
    try {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          console.log(`[engine] ری‌استارت تمیز موتور درون‌پروسه‌ای (${reason}) — تلاش ${attempt}/3...`);
          await stopAdapter();
          checkpointWal(walDb, `پیش از ری‌استارت (${reason})`);
          await startAdapter();
          await waitHealth(`${base}/health`, null);
          try {
            walDb.prepare('DELETE FROM settings WHERE key = ?').run(RESTART_MARKER_KEY);
          } catch {}
          pushHumanEventDb(walDb, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'engine');
          drainQueueToLog(walDb, eventsLogPath);
          console.log('[engine] ری‌استارت کامل شد — /health سبز است');
          return;
        } catch (err) {
          console.error(`[engine] تلاش ${attempt}/3 ری‌استارت ناکام ماند: ${err?.message ?? err}`);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
        }
      }
      console.error('[engine] هر ۳ تلاش ری‌استارت ناکام بود — برای مداخلهٔ نگهبان بیرونی (Rust) خارج می‌شود');
      try { writeAuditRow(walDb, 'system.respawn_failed', 'system', 'engine', { reason }); } catch {}
      process.exit(1);
    } finally {
      restartingNow = false;
    }
  };""",
"""  const respawnAdapter = (reason) => respawnWithRetry(reason, 'موتور درون‌پروسه‌ای', async () => {
    await stopAdapter();
    checkpointWal(walDb, `پیش از ری‌استارت (${reason})`);
    await startAdapter();
    await waitHealth(`${base}/health`, null);
  });""", 1))

ENTRY = 'worker/src-entry.mjs'
entry = [(
"""    if (url.pathname === '/api/scoring/board' || url.pathname.startsWith('/api/scoring/')) {""",
"""    if (url.pathname.startsWith('/api/scoring/')) {""", 1)]

SW = 'public/sw.js'
sw = [(
"""const IMMUTABLE = ['/assets/img/', '/assets/fonts/', '/assets/help/'];""",
"""const IMMUTABLE = ['/assets/img/', '/assets/fonts/'];""", 1)]

DOC = 'docs/ARCHITECTURE.md'
doc = [(
"""| `/assets/fonts/*`، `/assets/img/*`، `/assets/help/*` | `public, max-age=31536000, immutable` | محتوای ثابت؛ بدون نسخه‌گذاری |""",
"""| `/assets/fonts/*`، `/assets/img/*` | `public, max-age=31536000, immutable` | محتوای ثابت؛ بدون نسخه‌گذاری |""", 1)]

COMP = 'public/assets/css/components.css'
comp = []

comp.append((
""".btn--accent {
  background: var(--accent);
  color: var(--on-accent);
  box-shadow: 0 1px 4px color-mix(in srgb, var(--accent) 22%, transparent), 0 8px 18px -8px color-mix(in srgb, var(--accent) 34%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.18);
}
.btn--accent:hover:not(:disabled) { background: var(--accent-hover); }

""", "", 1))

comp.append((
""".code-block {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: var(--sp-3) var(--sp-4);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-sm);
  color: var(--text-2);
  overflow-x: auto;
  margin: 0;
  white-space: pre;
}

""", "", 1))

comp.append((
""".tag-chip--disorder, .tag-toggle--disorder { --tag-color: var(--primary); }
.tag-chip--grade, .tag-toggle--grade       { --tag-color: var(--accent); }
.tag-chip--school_type, .tag-toggle--school_type { --tag-color: var(--success); }
.tag-chip--custom, .tag-toggle--custom     { --tag-color: var(--tag-custom); }
:root[data-theme='dark'] .tag-chip--custom, :root[data-theme='dark'] .tag-toggle--custom { --tag-color: var(--tag-custom); }""",
""".tag-chip--disorder { --tag-color: var(--primary); }
.tag-chip--grade { --tag-color: var(--accent); }
.tag-chip--school_type { --tag-color: var(--success); }
.tag-chip--custom { --tag-color: var(--tag-custom); }
:root[data-theme='dark'] .tag-chip--custom { --tag-color: var(--tag-custom); }""", 1))

comp.append((
""".tag-filter {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3);
  margin-top: var(--sp-3);
  padding: var(--sp-3) var(--sp-4);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-1);
}
.tag-filter__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-sm);
  color: var(--text-2);
  font-weight: 500;
  padding-top: 4px;
  flex-shrink: 0;
}
.tag-filter__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-toggle {""",
""".tag-toggle {""", 1))

comp.append((
"""  .tag-filter { flex-direction: column; gap: var(--sp-2); }
  .tag-editor__create-row { grid-template-columns: 1fr; }""",
"""  .tag-editor__create-row { grid-template-columns: 1fr; }""", 1))

comp.append((
""".table .cell-stack { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
""", "", 1))

comp.append((
""".card__foot {
  padding: var(--sp-3) var(--sp-5);
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  border-radius: 0 0 calc(var(--radius-xl) - 1px) calc(var(--radius-xl) - 1px);
  font-size: var(--fs-sm); color: var(--text-2);
}

.kpi__row { display: flex; align-items: center; gap: var(--sp-2); }
.kpi__ico {
  width: 30px; height: 30px; border-radius: var(--radius-sm); flex-shrink: 0;
  display: grid; place-items: center;
  background: color-mix(in srgb, var(--kpi-tint, var(--primary)) 14%, transparent);
  color: var(--kpi-tint, var(--primary));
}
.kpi__trend {
  display: inline-flex; align-items: center; gap: 3px;
  padding: 1px 8px; border-radius: var(--radius-full);
  font-size: var(--fs-xs); font-weight: 700;
}
.kpi__trend--up { color: var(--on-success-soft); background: var(--success-soft); }
.kpi__trend--down { color: var(--on-error-soft); background: var(--error-soft); }
.kpi--neutral .kpi__ico { color: var(--text-3); background: var(--surface-3); }

""", "", 1))

comp.append((
""".divider {
  display: flex; align-items: center; gap: var(--sp-3);
  margin: var(--sp-5) 0 var(--sp-4);
  color: var(--text-3); font-size: var(--fs-xs); font-weight: 600;
}
.divider::before { content: ''; flex: 1; height: 1px; background: linear-gradient(to left, var(--border), transparent); }
.divider::after { content: ''; flex: 1; height: 1px; background: linear-gradient(to right, var(--border), transparent); }

""", "", 1))

comp.append((
""".skel--block  { height: 64px; border-radius: var(--radius); }
""", "", 1))

VIEWS = 'public/assets/css/views.css'
views = [(
""".help { display: flex; flex-direction: column; gap: var(--sp-5); max-width: 980px; margin-inline: auto; }

.help-hero__chips .chip { display: inline-flex; align-items: center; gap: 5px; }

.help-toc__n {
  width: 20px; height: 20px; border-radius: 50%; flex: none;
  display: grid; place-items: center; font-size: 11px; font-weight: 700;
  background: var(--primary); color: var(--on-primary);
}

.help-points__n {
  width: 22px; height: 22px; border-radius: 50%; flex: none; margin-top: var(--sp-1);
  display: grid; place-items: center; font-size: 11.5px; font-weight: 700;
  background: color-mix(in srgb, var(--primary) 14%, var(--surface));
  color: var(--primary); border: 1.5px solid color-mix(in srgb, var(--primary) 55%, transparent);
}

.phone {""",
""".help { display: flex; flex-direction: column; gap: var(--sp-5); max-width: 980px; margin-inline: auto; }

.phone {""", 1)]

BLOAT = 'src/__tests__/front-bloat-005.test.ts'
bloat = [
(
"""  'help-points', 'help-shot',""",
"""  'help-points', 'help-points__n', 'help-shot',""", 1),
(
"""'help-toc__item--bot',""",
"""'help-toc__item--bot', 'help-toc__n',""", 1),
(
"""const LIVE = ['grid-day', 'grid-cell', 'grid-inner', 'att-seg__btn', 'help-toc__n', 'help-points__n', 'exb-pillar__count', 'wd-appt', 'grid-appt'];""",
"""const LIVE = ['grid-day', 'grid-cell', 'grid-inner', 'att-seg__btn', 'exb-pillar__count', 'wd-appt', 'grid-appt'];""", 1),
]

FONT = 'src/__tests__/front-font-floor.test.ts'
font = [(
"""    'display: grid; place-items: center; font-size: 11px; font-weight: 700;': 'help-toc__n — رقم شمارهٔ فهرست در دایرهٔ ۲۰px',
    'display: grid; place-items: center; font-size: 11.5px; font-weight: 700;': 'help-points__n — رقم شماره در دایرهٔ ۲۲px',
""", "", 1)]

apply(SVC, svc)
apply(ENG, eng)
apply(ENTRY, entry)
apply(SW, sw)
apply(DOC, doc)
apply(COMP, comp)
apply(VIEWS, views)
apply(BLOAT, bloat)
apply(FONT, font)
print('ALL DONE')
