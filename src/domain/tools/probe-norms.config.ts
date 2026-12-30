export const PROBE_NORM_CONFIG = {
  legacyV1: {
    wcpm50: { 'اول': 60, 'دوم': 89, 'سوم': 107, 'چهارم': 123, 'پنجم': 139, 'ششم': 150, 'هفتم': 150, 'هشتم': 150 },
    alpha15s: { 'اول': 20, 'دوم': 35, 'سوم': 45, 'چهارم': 50, 'پنجم': 55, 'ششم': 60, 'هفتم': 60, 'هشتم': 60 },
    digits2min: { 'اول': 15, 'دوم': 25, 'سوم': 35, 'چهارم': 45, 'پنجم': 55, 'ششم': 55, 'هفتم': 55, 'هشتم': 55 },
    dangerRatio: 0.8
  },
  v2: {
    bands: { okMinPct: 85, warnMinPct: 65 },
    read: {
      wcpmByGrade: { 'اول': 35, 'دوم': 55, 'سوم': 75, 'چهارم': 95, 'پنجم': 110, 'ششم': 125, 'هفتم': 135, 'هشتم': 145 },
      accuracy: { greatMinPct: 95, warnMinPct: 90 },
      pseudo: { goodMin: 8, warnMin: 6, max: 10 },
      comprehension: { good: 3, partial: 2, max: 3 },
      grade1Note: 'نیم‌سال ۱: به جای سرعت، فقط ترکیب/رمزگشایی را چک کنید'
    },
    write: {
      spelling: { okMinPct: 85, warnMinPct: 65 },
      transcriptionByGrade: { 'اول': 12, 'دوم': 20, 'سوم': 27, 'چهارم': 34, 'پنجم': 40, 'ششم+': 45 },
      errorProfile: { minErrors: 3, phoneticSharePct: 40, homophoneSharePct: 40, motorVisualSharePct: 35, ruleSharePct: 40 }
    },
    calc: {
      numberSense: { goodMin: 8, warnMin: 6, max: 10 },
      calcByGrade: { 'اول': 12, 'دوم': 16, 'سوم': 18, 'چهارم': 22, 'پنجم': 16, 'ششم+': 18 },
      numberLine: { goodMin: 5, warnMin: 3, max: 6 }
    }
  }
} as const;

export type ProbeNormConfig = typeof PROBE_NORM_CONFIG;
