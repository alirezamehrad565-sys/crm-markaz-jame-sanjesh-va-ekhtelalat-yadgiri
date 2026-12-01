import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';
import type { HealthAlert, HealthPanelData, HealthService } from './service';

export const ALERTS_SEAL_KEY = 'alerts.last_evaluated_at';
export const ALERT_CLIENT_ERRORS_MAX_DEFAULT = 100;

export function parseClientErrorsMax(raw: unknown): number {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return ALERT_CLIENT_ERRORS_MAX_DEFAULT;
  }
  const n = typeof raw === 'string' ? Number(raw.trim()) : Number(raw);
  if (!Number.isFinite(n) || n < 0) return ALERT_CLIENT_ERRORS_MAX_DEFAULT;
  return Math.trunc(n);
}

export function alertsDisabledFlag(raw: unknown): boolean {
  if (raw === null || raw === undefined) return false;
  const s = String(raw).trim().toLowerCase();
  return s === '1' || s === 'true' || s === 'yes' || s === 'on';
}

export function deriveAlerts(panel: HealthPanelData, clientErrorsMax: number): HealthAlert[] {
  const alerts: HealthAlert[] = [];

  const clientErrors24h = panel.counts.client_errors_24h;
  if (clientErrors24h !== null && clientErrors24h > clientErrorsMax) {
    alerts.push({
      code: 'client_errors_spike',
      severity: 'warning',
      message: `خطاهای مرورگر در ۲۴ ساعت گذشته (${clientErrors24h} مورد) از آستانهٔ ${clientErrorsMax} گذشته است — نمای «خطاهای مرورگر» را ببینید.`
    });
  }

  return alerts;
}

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

export async function readAlertsSeal(db: DbClient): Promise<string | null> {
  return readIsoStamp(db, ALERTS_SEAL_KEY);
}

async function writeAlertsSeal(db: DbClient, iso: string): Promise<void> {
  await db.execute(
    `INSERT INTO settings (key, value, updated_by, updated_at)
     VALUES (?, ?, 'alerts-cron', datetime('now'))
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    [ALERTS_SEAL_KEY, JSON.stringify(iso)]
  );
}

export interface AlertCycleOutcome {
  disabled: boolean;
  evaluated_at: string | null;
  alerts: HealthAlert[];
  enqueued: number;
}

export interface AlertCycleDeps {
  db: DbClient;
  health: Pick<HealthService, 'panel'>;
  notify: { enqueueOwnerAlert(text: string, dedupKey: string): Promise<number>; dispatchPending(limit?: number): Promise<{ processed: number; sent: number; failed: number; skipped: number }> };
  logger: Logger;
  clientErrorsMax?: number | string | null;
  alertsDisabled?: unknown;
}

export async function runAlertCycle(deps: AlertCycleDeps): Promise<AlertCycleOutcome> {
  const { db, health, notify, logger } = deps;

  if (alertsDisabledFlag(deps.alertsDisabled)) {
    logger.info('alert.cycle.disabled', { reason: 'ALERTS_DISABLED' });
    return { disabled: true, evaluated_at: null, alerts: [], enqueued: 0 };
  }

  const evaluatedAt = new Date().toISOString();
  const clientErrorsMax = parseClientErrorsMax(deps.clientErrorsMax);

  const panel = await health.panel();
  const alerts = deriveAlerts(panel, clientErrorsMax);

  let enqueued = 0;
  if (alerts.length > 0) {
    for (const alert of alerts) {
      logger.error(`alert.${alert.code}`, {
        severity: alert.severity,
        message: alert.message,
        now: evaluatedAt
      });
    }
    const todayYmd = evaluatedAt.slice(0, 10);
    const text = ['هشدار خودکار سامانه', '', ...alerts.map((a) => `• ${a.message}`)].join('\n');
    try {
      enqueued = await notify.enqueueOwnerAlert(text, `alert:${todayYmd}`);
      if (enqueued > 0) await notify.dispatchPending(25);
    } catch (err: unknown) {
      logger.warn('alert.notify.failed', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  try {
    await writeAlertsSeal(db, evaluatedAt);
  } catch (err: unknown) {
    logger.warn('alert.seal.failed', { error: err instanceof Error ? err.message : String(err) });
  }

  logger.info('alert.cycle.done', { evaluated_at: evaluatedAt, alerts: alerts.length, enqueued });
  return { disabled: false, evaluated_at: evaluatedAt, alerts, enqueued };
}
