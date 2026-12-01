import { GAME_KIND_IDS, GAME_KINDS, type GameKind } from './registry';
import type { RegistryMetric } from './types';

export { ENGINE_ONLY_FORMULAS } from './registry';

export const ENGINE_METRICS: readonly RegistryMetric[] = (GAME_KIND_IDS as readonly GameKind[]).flatMap(
  (kind) => GAME_KINDS[kind].engine_metrics
);

export function mergeEngineMetrics(dbRows: RegistryMetric[]): RegistryMetric[] {
  const ids = new Set(dbRows.map((m) => m.id));
  const extra = ENGINE_METRICS.filter((m) => !ids.has(m.id));
  return [...dbRows, ...extra].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
