type DbLike = {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
};

export async function pruneRowsOlderThan(db: DbLike, table: string, column: string, cutoff: string): Promise<number> {
  if (!/^[a-z_]+$/.test(table) || !/^[a-z_]+$/.test(column)) {
    throw new Error(`نام جدول/ستون نگه‌داری نامعتبر است: ${table}.${column}`);
  }
  const rows = await db.query<{ v: string }>(
    `DELETE FROM ${table} WHERE ${column} < ? RETURNING ${column} AS v`,
    [cutoff]
  );
  return rows.length;
}

export async function pruneOrphanExerciseChunks(db: DbLike): Promise<number> {
  const rows = await db.query<{ key: string }>(
    `DELETE FROM exercise_file_chunks
      WHERE key LIKE 'exercise/%'
        AND key NOT IN (SELECT file_key FROM exercise_attachments)
      RETURNING key`
  );
  return rows.length;
}

export function cutoffIso(daysAgo: number, nowMs: number = Date.now()): string {
  return new Date(nowMs - daysAgo * 86_400_000).toISOString().slice(0, 19).replace('T', ' ');
}

export function cutoffYmd(daysAgo: number, nowMs: number = Date.now()): string {
  return new Date(nowMs - daysAgo * 86_400_000).toISOString().slice(0, 10);
}
