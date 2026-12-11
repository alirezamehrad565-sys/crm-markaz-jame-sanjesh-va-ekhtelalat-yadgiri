/* مدخل موتور تحلیل — یک‌جا وارد شود تا خانواده‌های تحلیلگر در رجیستری بنشینند.
 * مصرف‌کنندگان فقط این فایل را import کنند (هسته + سه خانواده). */
import './analyzers-attention';
import './analyzers-cognition';
import './analyzers-flow';

export {
  GAME_ANALYSIS_VERSION,
  buildGameAnalyses,
  analyzeGameOf,
  analyzerOf,
  genericAnalyzer,
  sdGenericAnalyzer,
  dPrimeOf,
  probitOf,
  STATUS_LABELS,
  type AnalysisStatus,
  type GameAnalysis,
  type AnalysisSignal,
  type AnalysisSignalKind,
  type AnalysisInputRow
} from './analyzer-core';
