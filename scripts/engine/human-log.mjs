import { existsSync, openSync, renameSync, statSync, unlinkSync, appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const LOG_ROTATE_BYTES = 5 * 1024 * 1024;
export const LOG_KEEP_FILES = 7;
export const HUMAN_EVENTS_QUEUE_KEY = 'sys_human_events';
export const HUMAN_EVENTS_MAX = 200;


export function pushHumanEventDb(db, message, source = 'engine') {
  if (!db) return;
  try {
    let list = [];
    const row = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(HUMAN_EVENTS_QUEUE_KEY);
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed)) list = parsed;
    }
    list.push({ ts: new Date().toISOString(), source, msg: String(message) });
    while (list.length > HUMAN_EVENTS_MAX) list.shift();
    db.prepare(
      `INSERT INTO settings (key, value, updated_by) VALUES (?, ?, 'system')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = 'system', updated_at = datetime('now')`
    ).run(HUMAN_EVENTS_QUEUE_KEY, JSON.stringify(list));
  } catch {
  }
}

export function readHumanEventsDb(db, limit = HUMAN_EVENTS_MAX) {
  if (!db) return [];
  try {
    const row = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(HUMAN_EVENTS_QUEUE_KEY);
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed.slice(-limit) : [];
  } catch {
    return [];
  }
}


export function rotateFileIfNeeded(logPath, opts = {}) {
  const maxBytes = opts.maxBytes ?? LOG_ROTATE_BYTES;
  const keep = opts.keep ?? LOG_KEEP_FILES;
  let size = 0;
  try {
    size = statSync(logPath).size;
  } catch {
    return false;
  }
  if (size < maxBytes) return false;
  try {
    const oldest = `${logPath}.${keep - 1}`;
    if (existsSync(oldest)) unlinkSync(oldest);
    for (let i = keep - 2; i >= 1; i -= 1) {
      const from = `${logPath}.${i}`;
      if (existsSync(from)) renameSync(from, `${logPath}.${i + 1}`);
    }
    renameSync(logPath, `${logPath}.1`);
    return true;
  } catch {
    return false;
  }
}

export function appendHumanEventLine(logPath, message, ts = new Date().toISOString()) {
  try {
    rotateFileIfNeeded(logPath);
    appendFileSync(logPath, `[${ts}] ${String(message)}\n`, 'utf8');
  } catch {
  }
}

function posFileOf(logPath) {
  return `${logPath}.pos`;
}

export function drainQueueToLog(db, logPath, opts = {}) {
  const events = readHumanEventsDb(db, HUMAN_EVENTS_MAX);
  if (events.length === 0) return null;
  let lastPos = null;
  try {
    lastPos = readFileSync(posFileOf(logPath), 'utf8').trim() || null;
  } catch {
    lastPos = null;
  }
  const pending = lastPos ? events.filter((e) => e?.ts > lastPos) : events;
  for (const e of pending) appendHumanEventLine(logPath, `${e.msg} [منبع: ${e.source}]`, e.ts);
  const lastTs = events[events.length - 1]?.ts ?? null;
  if (lastTs && pending.length > 0) {
    try {
      writeFileSync(posFileOf(logPath), lastTs, 'utf8');
    } catch {}
  }
  return lastTs;
}
