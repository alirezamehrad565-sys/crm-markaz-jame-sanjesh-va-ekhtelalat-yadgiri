import type { ToolAnalysisOutput, ToolAnalyzerContext, ToolDefinition, ToolPayload } from './types';
import { PROBE_NORM_CONFIG } from './probe-norms.config';
import { analyzeProbeCalcV2, analyzeProbeReadV2, analyzeProbeWriteV2 } from './probe-v2';
import { analyzeOddV2 } from './odd-v2';
import { analyzeExternalNoteV1 } from './external-note';

const legacy = PROBE_NORM_CONFIG.legacyV1;

export const TOOL_REGISTRY: Record<string, ToolDefinition> = {
  'ce-probe-read-v2': {
    key: 'ce-probe-read-v2',
    familyKey: 'probe-read',
    version: '2',
    lane: 'clinical_evidence',
    lifecycle: 'active',
    titleFa: 'پروب روانی‌خواندن — تحلیل v۲',
    normTag: 'estimated_internal',
    cutoffs: { okMinPct: PROBE_NORM_CONFIG.v2.bands.okMinPct, warnMinPct: PROBE_NORM_CONFIG.v2.bands.warnMinPct },
    canonicalKeys: ['grade', 'text_id', 'words_total', 'errors', 'pseudo_correct', 'comprehension', 'dominant_error', 'condition'],
    analyze: analyzeProbeReadV2
  },
  'ce-probe-write-v2': {
    key: 'ce-probe-write-v2',
    familyKey: 'probe-write',
    version: '2',
    lane: 'clinical_evidence',
    lifecycle: 'active',
    titleFa: 'پروب روانی‌نوشتن و املا — تحلیل v۲',
    normTag: 'estimated_internal',
    cutoffs: { okMinPct: PROBE_NORM_CONFIG.v2.write.spelling.okMinPct, warnMinPct: PROBE_NORM_CONFIG.v2.write.spelling.warnMinPct },
    canonicalKeys: ['grade', 'dict_words_total', 'dict_words_correct', 'err_phonetic', 'err_homophone', 'err_visual_motor', 'err_rule', 'quality', 'transcription_15s'],
    analyze: analyzeProbeWriteV2
  },
  'ce-probe-calc-v2': {
    key: 'ce-probe-calc-v2',
    familyKey: 'probe-calc',
    version: '2',
    lane: 'clinical_evidence',
    lifecycle: 'active',
    titleFa: 'پروب محاسبه و حس عدد — تحلیل v۲',
    normTag: 'estimated_internal',
    cutoffs: { okMinPct: PROBE_NORM_CONFIG.v2.bands.okMinPct, warnMinPct: PROBE_NORM_CONFIG.v2.bands.warnMinPct },
    canonicalKeys: ['grade', 'number_sense', 'calc_correct_2min', 'number_line_score', 'word_problem'],
    analyze: analyzeProbeCalcV2
  },
  'ce-odd-criteria-v2': {
    key: 'ce-odd-criteria-v2',
    familyKey: 'odd-criteria',
    version: '2',
    lane: 'clinical_evidence',
    lifecycle: 'active',
    titleFa: 'چک‌لیست کوتاه نافرمانی — مکمل SNAP',
    normTag: 'none',
    cutoffs: {},
    canonicalKeys: ['oB1', 'oC1', 'oD1'],
    analyzeWithCtx: analyzeOddV2
  },
  'ce-external-note-v1': {
    key: 'ce-external-note-v1',
    familyKey: 'external-note',
    version: '1',
    lane: 'clinical_evidence',
    lifecycle: 'active',
    titleFa: 'گزارش بیرونی — مدرسه یا متخصص دیگر',
    normTag: 'none',
    cutoffs: {},
    canonicalKeys: ['source_type', 'summary', 'status', 'reported_at', 'notes'],
    analyze: analyzeExternalNoteV1
  },
  'ce-probe-read-v1': {
    key: 'ce-probe-read-v1',
    familyKey: 'probe-read',
    version: '1',
    lane: 'clinical_evidence',
    lifecycle: 'legacy_readonly',
    titleFa: 'پروب روانی‌خواندن (نسخه ۱ — فقط خواندنی)',
    normTag: 'estimated_internal',
    cutoffs: { normByGrade: legacy.wcpm50, dangerRatio: legacy.dangerRatio },
    canonicalKeys: ['text_grade', 'wcpm']
  },
  'ce-probe-write-v1': {
    key: 'ce-probe-write-v1',
    familyKey: 'probe-write',
    version: '1',
    lane: 'clinical_evidence',
    lifecycle: 'legacy_readonly',
    titleFa: 'پروب روانی‌نوشتن (نسخه ۱ — فقط خواندنی)',
    normTag: 'estimated_internal',
    cutoffs: { normByGrade: legacy.alpha15s, dangerRatio: legacy.dangerRatio },
    canonicalKeys: ['dict_grade', 'alpha15s']
  },
  'ce-probe-calc-v1': {
    key: 'ce-probe-calc-v1',
    familyKey: 'probe-calc',
    version: '1',
    lane: 'clinical_evidence',
    lifecycle: 'legacy_readonly',
    titleFa: 'پروب سلیقه حساب (نسخه ۱ — فقط خواندنی)',
    normTag: 'estimated_internal',
    cutoffs: { normByGrade: legacy.digits2min, dangerRatio: legacy.dangerRatio },
    canonicalKeys: ['calc_grade', 'digits2min']
  }
};

export function toolOf(key: string): ToolDefinition | undefined {
  return TOOL_REGISTRY[key];
}

export function analyzeToolEvent(key: string, payload: ToolPayload): ToolAnalysisOutput | null {
  const def = toolOf(key);
  if (!def?.analyze) return null;
  return def.analyze(payload);
}

export async function analyzeToolEventWithCtx(key: string, payload: ToolPayload, ctx: ToolAnalyzerContext): Promise<ToolAnalysisOutput | null> {
  const def = toolOf(key);
  if (!def) return null;
  if (def.analyzeWithCtx) return def.analyzeWithCtx(payload, ctx);
  return def.analyze ? def.analyze(payload) : null;
}
