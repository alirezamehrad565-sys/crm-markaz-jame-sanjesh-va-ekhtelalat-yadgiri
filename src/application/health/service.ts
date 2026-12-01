import { APP_VERSION } from '@core/version';
import { CP_SYNC_SETTINGS_KEY, CP_SYNC_ATTEMPT_KEY } from '@app/cp-sync/announcements';
import { CP_CONTENT_SYNC_KEY, CP_CONTENT_PUSH_KEY, CP_CONTENT_ATTEMPT_KEY } from '@app/cp-content/sync';
import { CP_REPORT_PUSH_KEY, CP_REPORT_ATTEMPT_KEY } from '@app/cp-report/ingest';
import { BUG_REPORT_ATTEMPT_KEY, BUG_REPORT_REPLY_SINCE_KEY } from '@app/bug-report-forward';
import { deriveAlerts, readAlertsSeal, parseClientErrorsMax } from './alerts';
import type { DbClient } from '@core/db';

export interface HealthChannelStatus {
  key: string;
  label: string;
  direction: 'pull' | 'push';
  attempt_at: string | null;
  success_at: string | null;
  age_s: number | null;
  state: 'ok' | 'stale' | 'never';
  threshold_s: number;
}

export interface HealthPanelData {
  version: string;
  env: string | null;
  now: string;
  db: { ok: boolean; latency_ms: number | null };
  migrations: { applied: number | null };
  counts: {
    client_errors_24h: number | null;
    rum_events_24h: number | null;
    bug_reports_open: number | null;
  };
  cp_link: {
    configured: boolean;
    channels: HealthChannelStatus[];
  };
  alerts: HealthAlert[];
  alerts_last_evaluated_at: string | null;
  games: { ok: boolean; port: number | null; last_restart: string | null };
}

export interface HealthAlert {
  code: 'client_errors_spike';
  message: string;
  severity: 'error' | 'warning';
}

export interface HealthDeps {
  db: DbClient;
  cpConfigured: boolean;
  envName: string | null;
  clientErrorsMax?: number | string | null;
  gamesHealthUrl?: string | null;
}

interface ChannelDef {
  key: string;
  label: string;
  direction: 'pull' | 'push';
  attemptKey: string | null;
  successKey: string | null;
  successFromTable?: boolean;
  threshold_s: number;
}

const CHANNELS: ChannelDef[] = [
  { key: 'announcements', label: 'اعلان‌های شبکه (CP→نود)', direction: 'pull', attemptKey: CP_SYNC_ATTEMPT_KEY, successKey: CP_SYNC_SETTINGS_KEY, threshold_s: 6 * 3600 },
  { key: 'kpi_report', label: 'گزارش KPI روزانه (نود→CP)', direction: 'push', attemptKey: CP_REPORT_ATTEMPT_KEY, successKey: CP_REPORT_PUSH_KEY, threshold_s: 48 * 3600 },
  { key: 'content_push', label: 'همرسانی محتوا (نود→CP)', direction: 'push', attemptKey: CP_CONTENT_ATTEMPT_KEY, successKey: CP_CONTENT_PUSH_KEY, threshold_s: 72 * 3600 },
  { key: 'content_pull', label: 'برگزیده‌های شبکه (CP→نود)', direction: 'pull', attemptKey: CP_CONTENT_ATTEMPT_KEY, successKey: CP_CONTENT_SYNC_KEY, threshold_s: 6 * 3600 },
  { key: 'bug_forward', label: 'گزارش باگ → CP', direction: 'push', attemptKey: BUG_REPORT_ATTEMPT_KEY, successKey: null, successFromTable: true, threshold_s: 72 * 3600 },
  { key: 'bug_replies', label: 'پاسخ پشتیبانی (CP→نود)', direction: 'pull', attemptKey: BUG_REPORT_ATTEMPT_KEY, successKey: BUG_REPORT_REPLY_SINCE_KEY, threshold_s: 6 * 3600 }
];

async function readIsoStamp(db: DbClient, key: string): Promise<string | null> {
  try {
    const row = await db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    if (!row) return null;
    const parsed: unknown = JSON.parse(row.value);
    return typeof parsed === 'string' && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

async function countSafe(db: DbClient, sql: string, params: unknown[] = []): Promise<number | null> {
  try {
    const row = await db.queryOne<{ n: number }>(sql, params);
    return row?.n ?? null;
  } catch {
    return null;
  }
}

async function probeGames(db: DbClient, url: string | null): Promise<HealthPanelData['games']> {
  if (!url) return { ok: false, port: null, last_restart: null };
  let port: number | null = null;
  try {
    port = new URL(url).port ? Number(new URL(url).port) : null;
  } catch {
    port = null;
  }
  try {
    const row = await db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
      'sys_games_health'
    ]);
    if (!row?.value) return { ok: false, port, last_restart: null };
    const snap = JSON.parse(row.value) as { ok?: unknown; boot_ts?: unknown; checked_at?: unknown };
    const checkedAt = typeof snap.checked_at === 'string' ? Date.parse(snap.checked_at) : NaN;
    const fresh = Number.isFinite(checkedAt) && Date.now() - checkedAt < 30_000;
    return {
      ok: snap.ok === true && fresh,
      port,
      last_restart: typeof snap.boot_ts === 'string' ? snap.boot_ts : null
    };
  } catch {
    return { ok: false, port, last_restart: null };
  }
}

export interface HealthService {
  panel(): Promise<HealthPanelData>;
}

export function createHealthService(deps: HealthDeps): HealthService {
  const { db, cpConfigured, envName } = deps;
  const clientErrorsMax = parseClientErrorsMax(deps.clientErrorsMax);

  return {
    async panel(): Promise<HealthPanelData> {
      const now = new Date();

      let dbOk = true;
      let latencyMs: number | null = null;
      const t0 = Date.now();
      try {
        await db.queryOne('SELECT 1 AS ok');
        latencyMs = Date.now() - t0;
      } catch {
        dbOk = false;
        latencyMs = null;
      }

      const migrationsApplied = await countSafe(db, 'SELECT COUNT(*) AS n FROM d1_migrations');

      const successStamps = new Map<string, string | null>();
      for (const def of CHANNELS) {
        if (def.successFromTable) {
          try {
            const maxRow = await db.queryOne<{ m: string | null }>("SELECT MAX(forwarded_at) AS m FROM bug_reports WHERE status = 'sent'");
            const m = maxRow?.m ?? null;
            successStamps.set(def.key, m ? m.replace(' ', 'T') + 'Z' : null);
          } catch {
            successStamps.set(def.key, null);
          }
        } else {
          successStamps.set(def.key, await readIsoStamp(db, def.successKey ?? ''));
        }
      }

      const channels: HealthChannelStatus[] = [];
      for (const def of CHANNELS) {
        const successAt = cpConfigured ? successStamps.get(def.key) ?? null : null;
        const attemptAt = cpConfigured && def.attemptKey ? await readIsoStamp(db, def.attemptKey) : null;
        let ageS: number | null = null;
        let state: HealthChannelStatus['state'] = 'never';
        if (!cpConfigured || !successAt) {
          state = 'never';
        } else {
          const t = Date.parse(successAt);
          if (!Number.isNaN(t)) {
            ageS = Math.max(0, Math.round((now.getTime() - t) / 1000));
            state = ageS <= def.threshold_s ? 'ok' : 'stale';
          }
        }
        channels.push({
          key: def.key,
          label: def.label,
          direction: def.direction,
          attempt_at: attemptAt,
          success_at: successAt,
          age_s: ageS,
          state,
          threshold_s: def.threshold_s
        });
      }

      const counts = {
        client_errors_24h: await countSafe(db, "SELECT COUNT(*) AS n FROM client_errors WHERE occurred_at >= datetime('now', '-24 hours')"),
        rum_events_24h: await countSafe(db, 'SELECT COUNT(*) AS n FROM rum_events WHERE ts >= ?', [new Date(now.getTime() - 86_400_000).toISOString()]),
        bug_reports_open: await countSafe(db, "SELECT COUNT(*) AS n FROM bug_reports WHERE status = 'open'")
      };

      const panelData: HealthPanelData = {
        version: APP_VERSION,
        env: envName,
        now: now.toISOString(),
        db: { ok: dbOk, latency_ms: latencyMs },
        migrations: { applied: migrationsApplied },
        counts,
        cp_link: {
          configured: cpConfigured,
          channels
        },
        alerts: [],
        alerts_last_evaluated_at: await readAlertsSeal(db),
        games: await probeGames(deps.db, deps.gamesHealthUrl ?? null)
      };
      panelData.alerts = deriveAlerts(panelData, clientErrorsMax);
      return panelData;
    }
  };
}
