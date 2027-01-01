import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';
import { dxDecisionStaleOf, dxHypothesisIdOfKey } from './decisions';
import type { DxDecisionRecordInput } from './decisions';
import { treeViewOf } from './view';
import type { DxTreeOutput } from './types';
import type { DxOverviewStudentInput } from './overview';
import { HYPOTHESIS_LOG_EVENT_KEY } from '../hypothesis-log';
import type { EvidenceEvent } from '../types';

export interface DxOverviewCollectDeps {
  db: DbClient;
  log: Logger;
  now: () => Date;
  loadEvidenceEvents: (studentId: string) => Promise<EvidenceEvent[]>;
  studentNameOf: (student: { first_name: string; last_name: string }) => string;
}

interface DxOverviewStudentRow {
  id: string;
  first_name: string;
  last_name: string;
}

interface DxDecisionDbRow {
  student_id: string;
  decision_key: string;
  action: string;
  engine_status: string | null;
  created_at: string;
}

function staleNodeIdsOf(decisions: readonly DxDecisionRecordInput[], output: DxTreeOutput): string[] {
  const stale: string[] = [];
  for (const decision of decisions) {
    const nodeId = dxHypothesisIdOfKey(decision.decisionKey);
    if (nodeId === null) continue;
    const hypothesis = output.hypotheses.find((h) => h.nodeId === nodeId);
    if (!hypothesis) continue;
    if (dxDecisionStaleOf(decision.action, hypothesis.status, decision.engineStatus)) stale.push(nodeId);
  }
  return stale;
}

async function latestDecisionsByStudentOf(db: DbClient, studentIds: readonly string[]): Promise<Map<string, DxDecisionRecordInput[]>> {
  const map = new Map<string, DxDecisionRecordInput[]>();
  try {
    for (const chunk of inParamChunks([...studentIds])) {
      const rows = await db.query<DxDecisionDbRow>(
        `SELECT student_id, decision_key, action, engine_status, created_at
           FROM clinician_decisions
          WHERE student_id IN (${inPlaceholders(chunk.length)})
          ORDER BY created_at DESC, rowid DESC`,
        chunk
      );
      const seen = new Set<string>();
      for (const row of rows) {
        const dedupeKey = `${row.student_id}\u0000${row.decision_key}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        const record: DxDecisionRecordInput = {
          decisionKey: row.decision_key,
          action: row.action,
          noteFa: null,
          actorName: null,
          createdAt: row.created_at,
          engineStatus: row.engine_status
        };
        const list = map.get(row.student_id);
        if (list) list.push(record);
        else map.set(row.student_id, [record]);
      }
    }
  } catch {
    return new Map();
  }
  return map;
}

export async function collectDxOverviewInputs(deps: DxOverviewCollectDeps): Promise<DxOverviewStudentInput[]> {
  const studentRows = await deps.db.query<DxOverviewStudentRow>(
    `SELECT s.id, s.first_name, s.last_name FROM students s
      WHERE s.active = 1 AND EXISTS (
        SELECT 1 FROM case_events e JOIN case_event_types t ON t.id = e.event_type_id
       WHERE e.student_id = s.id AND e.status = 'completed' AND e.deleted_at IS NULL AND t.key != ?
      ) ORDER BY s.created_at DESC LIMIT 150`,
    [HYPOTHESIS_LOG_EVENT_KEY]
  );
  const decisionsByStudent = await latestDecisionsByStudentOf(deps.db, studentRows.map((s) => s.id));
  const inputs: DxOverviewStudentInput[] = [];
  for (const row of studentRows) {
    try {
      const events = await deps.loadEvidenceEvents(row.id);
      const output = treeViewOf(events, { now: deps.now });
      inputs.push({
        studentId: row.id,
        studentNameFa: deps.studentNameOf(row),
        output,
        decisionStaleNodeIds: staleNodeIdsOf(decisionsByStudent.get(row.id) ?? [], output)
      });
    } catch (err) {
      deps.log.warn('dx overview student skipped', { studentId: row.id, error: String(err) });
    }
  }
  return inputs;
}
