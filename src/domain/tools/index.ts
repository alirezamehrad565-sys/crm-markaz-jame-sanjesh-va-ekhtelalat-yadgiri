import { PROBE_NORM_CONFIG } from './probe-norms.config';

export { PROBE_NORM_CONFIG } from './probe-norms.config';
export type {
  ToolAnalyzerContext,
  ToolAnalysisOutput,
  ToolBand,
  ToolBandColor,
  ToolChip,
  ToolCutoffs,
  ToolDataStatus,
  ToolDefinition,
  ToolFlag,
  ToolLane,
  ToolLifecycle,
  ToolNormTag,
  ToolPayload,
  ToolSubscaleScore
} from './types';
export { TOOL_REGISTRY, toolOf, analyzeToolEvent, analyzeToolEventWithCtx } from './registry';
export { analyzeProbeReadV2, analyzeProbeWriteV2, analyzeProbeCalcV2 } from './probe-v2';
export { analyzeOddV2, ODD_V2_KEY } from './odd-v2';
export { analyzeExternalNoteV1, EXTERNAL_NOTE_V1_KEY } from './external-note';
export {
  EXERCISE_BRIDGE_CHIP_KEY,
  EXERCISE_BRIDGE_CHIP_LABEL,
  exerciseBridgeForProbeCalc,
  exerciseBridgeForProbeRead,
  exerciseBridgeForProbeWrite
} from './exercise-bridge.config';
export type { ExerciseBridgeSuggestion } from './exercise-bridge.config';

export const WCPM_NORM_50TH: Record<string, number> = { ...PROBE_NORM_CONFIG.legacyV1.wcpm50 };
export const ALPHA_15S_NORM: Record<string, number> = { ...PROBE_NORM_CONFIG.legacyV1.alpha15s };
export const DIGITS_2MIN_NORM: Record<string, number> = { ...PROBE_NORM_CONFIG.legacyV1.digits2min };
export const PROBE_DANGER_RATIO: number = PROBE_NORM_CONFIG.legacyV1.dangerRatio;
