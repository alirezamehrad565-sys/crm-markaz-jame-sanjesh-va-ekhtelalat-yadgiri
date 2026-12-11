import type { ReportSession } from './report';

export function csvEsc(v: unknown): string {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CALIBRATION_CSV_HEADER = [
  'calibration_session_id', 'calibration_started_at', 'calibration_stage_title', 'calibration_stage_index', 'calibration_rules_version', 'calibration_source'
] as const;

interface CalibrationSummaryLike {
  calibration?: { stage_id?: unknown; stage_index?: unknown; title_fa?: unknown; rules_version?: unknown; source?: unknown };
}

export function calibrationOf(summary: unknown): { stageId: string; stageIndex: string; titleFa: string; rulesVersion: string; source: string } | null {
  if (!summary || typeof summary !== 'object') return null;
  const cal = (summary as CalibrationSummaryLike).calibration;
  if (!cal || typeof cal !== 'object') return null;
  const stageId = typeof cal.stage_id === 'string' && cal.stage_id !== '' ? cal.stage_id : null;
  const titleFa = typeof cal.title_fa === 'string' && cal.title_fa !== '' ? cal.title_fa : null;
  if (stageId === null || titleFa === null) return null;
  return {
    stageId,
    stageIndex: typeof cal.stage_index === 'number' ? String(cal.stage_index) : '',
    titleFa,
    rulesVersion: typeof cal.rules_version === 'string' ? cal.rules_version : '',
    source: typeof cal.source === 'string' ? cal.source : ''
  };
}

export function calibrationCsvLines(sessions: ReportSession[]): string[] {
  const rows: string[] = [];
  for (const s of sessions) {
    const cal = calibrationOf(s.computed?.summary);
    if (!cal) continue;
    rows.push([
      s.session_id,
      s.started_at ?? '',
      cal.titleFa,
      cal.stageIndex,
      cal.rulesVersion,
      cal.source
    ].map(csvEsc).join(','));
  }
  if (rows.length === 0) return [];
  return ['', CALIBRATION_CSV_HEADER.join(','), ...rows];
}
