import { EPOCH_STAMP } from './tables';

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  const keys = Object.keys(value as Record<string, unknown>).sort();
  const body = keys
    .map((k) => {
      const v = (value as Record<string, unknown>)[k];
      return `${JSON.stringify(k)}:${canonicalJson(v)}`;
    })
    .join(',');
  return `{${body}}`;
}

export async function syncHash(value: unknown): Promise<string> {
  const data = new TextEncoder().encode(canonicalJson(value));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface WinnerRow {
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

function formationStampOf(row: WinnerRow): string | null {
  return row.created_at ?? row.updated_at ?? null;
}

function compareStamps(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export type WinnerSide = 'a' | 'b';

export async function rowWinner(a: WinnerRow, b: WinnerRow): Promise<WinnerSide> {
  const formation = compareStamps(formationStampOf(a), formationStampOf(b));
  if (formation !== 0) return formation < 0 ? 'a' : 'b';
  const updated = compareStamps(a.updated_at ?? null, b.updated_at ?? null);
  if (updated !== 0) return updated < 0 ? 'a' : 'b';
  const [hashA, hashB] = await Promise.all([syncHash(a), syncHash(b)]);
  if (hashA === hashB) return 'a';
  return hashA > hashB ? 'a' : 'b';
}

export interface StampHashEntity {
  stamp: string | null;
  hash: string;
}

export function stampHashWinner(a: StampHashEntity, b: StampHashEntity): WinnerSide {
  const cmp = compareStamps(a.stamp, b.stamp);
  if (cmp !== 0) return cmp < 0 ? 'a' : 'b';
  if (a.hash === b.hash) return 'a';
  return a.hash > b.hash ? 'a' : 'b';
}

export function tombstoneCanonical(table: string, pk: string, deletedAt: string): Record<string, string> {
  return { deleted_at: deletedAt, pk, table_name: table };
}

export function parseCursorPair(raw: string | null | undefined): { rows: string; deleted: string } {
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { rows?: unknown; deleted?: unknown };
      if (typeof parsed.rows === 'string' && typeof parsed.deleted === 'string') {
        return { rows: parsed.rows, deleted: parsed.deleted };
      }
    } catch {
    }
  }
  return { rows: EPOCH_STAMP, deleted: EPOCH_STAMP };
}
