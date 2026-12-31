import { describe, expect, it } from 'vitest';
import { analyzeProbeCalcV2, analyzeProbeReadV2, analyzeProbeWriteV2, bandForPct } from '../probe-v2';

const readBase = { grade: 'سوم', words_total: 80, errors: 5 };

describe('باند ۸۵/۶۵ — لبه‌های دقیق', () => {
  it('۸۵٪ سبز، زیرش زرد، ۶۵٪ زرد، زیرش قرمز', () => {
    expect(bandForPct(85).color).toBe('ok');
    expect(bandForPct(84.9).color).toBe('warn');
    expect(bandForPct(65).color).toBe('warn');
    expect(bandForPct(64.9).color).toBe('danger');
    expect(bandForPct(85).label).toBe('در محدوده انتظار پایه');
    expect(bandForPct(65).label).toBe('مرزی — نیازمند تمرین');
    expect(bandForPct(64.9).label).toBe('دشواری مشخص — اولویت مداخله');
  });

  it('املای ۱۷/۲۰ سبز، ۱۶/۲۰ زرد، ۱۳/۲۰ زرد، ۱۲/۲۰ قرمز', () => {
    const w = (correct: number) => analyzeProbeWriteV2({ grade: 'دوم', dict_words_total: 20, dict_words_correct: correct });
    expect(w(17).band?.color).toBe('ok');
    expect(w(16).band?.color).toBe('warn');
    expect(w(13).band?.color).toBe('warn');
    expect(w(12).band?.color).toBe('danger');
  });

  it('خواندن پایه سوم — ۷۵/۷۵ سبز، ۶۰/۷۵ زرد، ۴۸/۷۵ قرمز', () => {
    expect(analyzeProbeReadV2({ grade: 'سوم', words_total: 100, errors: 25 }).band?.color).toBe('ok');
    expect(analyzeProbeReadV2({ grade: 'سوم', words_total: 100, errors: 40 }).band?.color).toBe('warn');
    expect(analyzeProbeReadV2({ grade: 'سوم', words_total: 100, errors: 52 }).band?.color).toBe('danger');
  });
});

describe('تفسیرهای شرطی خواندن v۲', () => {
  it('سرعت مناسب + شبه‌واژه ≤۵ → حدس از حافظه دیداری', () => {
    const out = analyzeProbeReadV2({ ...readBase, pseudo_correct: 5 });
    expect(out.interpretation.join(' ')).toContain('حدس‌زدن از حافظه دیداری');
    expect(out.interpretation.join(' ')).toContain('تمرین آوایی');
  });

  it('شبه‌واژه ۶ دیگر این تفسیر را نمی‌آورد', () => {
    const out = analyzeProbeReadV2({ ...readBase, pseudo_correct: 6 });
    expect(out.interpretation.join(' ')).not.toContain('حدس‌زدن از حافظه دیداری');
  });

  it('سرعت/شبه‌واژه خوب + درک ≤۱ → روخوانی خوب، ضعف درک/زبان', () => {
    const out = analyzeProbeReadV2({ ...readBase, pseudo_correct: 9, comprehension: 1 });
    expect(out.interpretation.join(' ')).toContain('روخوانی خوب، ضعف درک/زبان');
    expect(out.interpretation.join(' ')).toContain('چک زبان');
  });

  it('دقت <۹۰٪ + خطای ردشدن خط → بازبینی بینایی/ردیابی چشمی', () => {
    const out = analyzeProbeReadV2({ grade: 'سوم', words_total: 100, errors: 20, dominant_error: 'ردشدن خط یا تکرار' });
    expect(out.interpretation.join(' ')).toContain('بازبینی بینایی/ردیابی چشمی');
  });

  it('دقت ≥۹۰٪ با همان خطا → تفسیر بینایی نمی‌آید', () => {
    const out = analyzeProbeReadV2({ grade: 'سوم', words_total: 100, errors: 5, dominant_error: 'ردشدن خط یا تکرار' });
    expect(out.interpretation.join(' ')).not.toContain('بازبینی بینایی');
  });

  it('زیرمقیاس‌ها: main/accuracy همیشه، pseudo/comprehension در صورت ارائه', () => {
    const full = analyzeProbeReadV2({ ...readBase, pseudo_correct: 9, comprehension: 3 });
    expect(full.subscaleScores.map((s) => s.id)).toEqual(['main', 'accuracy', 'pseudo', 'comprehension']);
    const main = full.subscaleScores[0];
    expect(main.score).toBe(100);
    expect(main.color).toBe('ok');
    const bare = analyzeProbeReadV2(readBase);
    expect(bare.subscaleScores.map((s) => s.id)).toEqual(['main', 'accuracy']);
  });

  it('answered/total روی ۵ از ۸', () => {
    const out = analyzeProbeReadV2({ ...readBase, text_id: 't-3', pseudo_correct: 9 });
    expect(out.answered).toBe(5);
    expect(out.total).toBe(8);
    expect(out.dataStatus).toBe('complete');
  });

  it('شکل payload رویداد پرونده { value, label } هم پذیرفته می‌شود', () => {
    const out = analyzeProbeReadV2({
      grade: { value: 'سوم', label: 'پایه تحصیلی' },
      words_total: { value: 80 },
      errors: { value: 5 }
    });
    expect(out.dataStatus).toBe('complete');
    expect(out.band?.color).toBe('ok');
  });
});

describe('پروب نوشتن v۲ — الگوی خطا و رونویسی', () => {
  const writeBase = { grade: 'سوم', dict_words_total: 20, dict_words_correct: 10 };

  it('سهم آوایی ≥۴۰٪ → ضعف واج‌نگاشت', () => {
    const out = analyzeProbeWriteV2({ ...writeBase, err_phonetic: 5 });
    expect(out.interpretation.join(' ')).toContain('واج‌نگاشت');
    expect(out.chips.find((c) => c.key === 'chip_err_profile')?.value).toContain('آوایی ۱۰۰٪');
  });

  it('سهم هم‌آوا ≥۴۰٪ در پایه ۵ → اولویت حافظه دیداری؛ در پایه ۲ → هشدار نرم', () => {
    const g5 = analyzeProbeWriteV2({ grade: 'پنجم', dict_words_total: 20, dict_words_correct: 10, err_homophone: 3, err_phonetic: 1, err_visual_motor: 1 });
    expect(g5.interpretation.join(' ')).toContain('حافظهٔ دیداری واژگان هم‌آوا');
    const g2 = analyzeProbeWriteV2({ grade: 'دوم', dict_words_total: 20, dict_words_correct: 10, err_homophone: 3, err_phonetic: 1, err_visual_motor: 1 });
    expect(g2.interpretation.join(' ')).toContain('هشدار نرم');
  });

  it('سهم چسبندگی/فضایی ≥۳۵٪ → بررسی هماهنگی ظریف/DCDQ', () => {
    const out = analyzeProbeWriteV2({ ...writeBase, err_phonetic: 1, err_homophone: 1, err_visual_motor: 4 });
    expect(out.interpretation.join(' ')).toContain('DCDQ');
  });

  it('کیفیت «خستگی دست» بدون سهم بالا هم به DCDQ می‌رسد', () => {
    const out = analyzeProbeWriteV2({ ...writeBase, dict_words_correct: 14, err_phonetic: 2, err_homophone: 1, err_rule: 1, quality: 'خستگی دست' });
    expect(out.interpretation.join(' ')).toContain('DCDQ');
    expect(out.interpretation.join(' ')).toContain('خستگی دست');
  });

  it('سهم قاعده‌ای ≥۴۰٪ → تمرین مستقیم قاعده نگارشی؛ زیر حد minErrors الگویی نمی‌آید', () => {
    const on = analyzeProbeWriteV2({ ...writeBase, err_rule: 3 });
    expect(on.interpretation.join(' ')).toContain('قاعدهٔ نگارشی');
    const off = analyzeProbeWriteV2({ ...writeBase, err_phonetic: 1, err_rule: 1 });
    expect(off.interpretation.join(' ')).not.toContain('واج‌نگاشت');
    expect(off.interpretation.join(' ')).not.toContain('قاعدهٔ نگارشی');
  });

  it('رونویسی با رقم فارسی — ۲۵ از انتظار ۲۷ پایه سوم', () => {
    const out = analyzeProbeWriteV2({ ...writeBase, transcription_15s: '۲۵' });
    expect(out.chips.find((c) => c.key === 'chip_transcription')?.value).toContain('۲۵');
    expect(out.chips.find((c) => c.key === 'chip_transcription')?.value).toContain('۲۷');
    const trans = out.subscaleScores.find((s) => s.id === 'transcription');
    expect(trans?.score).toBe(93);
    expect(trans?.color).toBe('ok');
  });

  it('داده ناقص املا → partial_draft بدون باند', () => {
    const out = analyzeProbeWriteV2({ grade: 'سوم' });
    expect(out.dataStatus).toBe('partial_draft');
    expect(out.band).toBeNull();
    expect(out.score).toBeNull();
  });
});

describe('پروب حساب v۲ — تفسیرهای شرطی', () => {
  it('حس عدد خوب + محاسبه ضعیف → تمرین روانی حقایق عددی (نه بازآموزی مفهومی)', () => {
    const out = analyzeProbeCalcV2({ grade: 'دوم', number_sense: 9, calc_correct_2min: 10 });
    expect(out.interpretation.join(' ')).toContain('حقایق عددی');
    expect(out.interpretation.join(' ')).toContain('نه بازآموزی مفهومی');
  });

  it('خط عدد خوب تنها هم کافی است', () => {
    const out = analyzeProbeCalcV2({ grade: 'دوم', number_line_score: 5, calc_correct_2min: 10 });
    expect(out.interpretation.join(' ')).toContain('حقایق عددی');
  });

  it('مسئله با جسم ملموس → مسیر آموزش مصور-نیمه‌انتزاعی', () => {
    const out = analyzeProbeCalcV2({ grade: 'سوم', calc_correct_2min: 14, word_problem: 'با تصویر/جسم ملموس' });
    expect(out.interpretation.join(' ')).toContain('مصور-نیمه‌انتزاعی');
  });

  it('محاسبه خوب + مسئله فقط با توضیح شفاهی → دشواری خواندن/درک زبان نه ریاضی', () => {
    const out = analyzeProbeCalcV2({ grade: 'سوم', calc_correct_2min: 18, word_problem: 'با توضیح کلامی' });
    expect(out.interpretation.join(' ')).toContain('خواندن/درک زبان');
    expect(out.interpretation.join(' ')).toContain('نه ریاضی');
  });

  it('بی‌راه‌حل → باند قرمز اجباری با پرچم پرخطر', () => {
    const out = analyzeProbeCalcV2({ grade: 'سوم', calc_correct_2min: 18, word_problem: 'بی‌راه‌حل' });
    expect(out.band?.color).toBe('danger');
    expect(out.band?.label).toBe('دشواری مشخص — اولویت مداخله');
    expect(out.flags.some((f) => f.label.includes('پرخطر'))).toBe(true);
    expect(out.flags.every((f) => f.kind === 'referral')).toBe(true);
    expect(out.interpretation.join(' ')).toContain('بی‌راه‌حل');
  });

  it('زیرمقیاس حس عدد/خط عدد با سقف درست', () => {
    const out = analyzeProbeCalcV2({ grade: 'سوم', calc_correct_2min: 18, number_sense: 9, number_line_score: 2 });
    const ns = out.subscaleScores.find((s) => s.id === 'number_sense');
    const nl = out.subscaleScores.find((s) => s.id === 'number_line');
    expect(ns?.max).toBe(10);
    expect(ns?.color).toBe('ok');
    expect(nl?.max).toBe(6);
    expect(nl?.color).toBe('danger');
  });

  it('پایه‌های ۶ تا ۸ به نرمال «ششم+» نگاشت می‌شوند', () => {
    const g6 = analyzeProbeCalcV2({ grade: 'ششم', calc_correct_2min: 18 });
    const g8 = analyzeProbeCalcV2({ grade: 'هشتم', calc_correct_2min: 18 });
    expect(g6.score).toBe(100);
    expect(g8.score).toBe(100);
    expect(g8.normFa).toContain('۱۸');
  });

  it('داده ناقص حساب → partial_draft', () => {
    const out = analyzeProbeCalcV2({ grade: 'سوم', number_sense: 8 });
    expect(out.dataStatus).toBe('partial_draft');
    expect(out.band).toBeNull();
  });
});

describe('خارج از محدوده و ارقام فارسی', () => {
  it('پایه نهم در هر سه پروب → out_of_range بدون باند', () => {
    for (const out of [
      analyzeProbeReadV2({ grade: 'نهم', words_total: 100, errors: 5 }),
      analyzeProbeWriteV2({ grade: 'نهم', dict_words_total: 20, dict_words_correct: 17 }),
      analyzeProbeCalcV2({ grade: 'نهم', calc_correct_2min: 18 })
    ]) {
      expect(out.dataStatus).toBe('out_of_range');
      expect(out.band).toBeNull();
      expect(out.score).toBeNull();
      expect(out.limitationFa).toContain('پایه هشتم');
      expect(out.limitationFa).toContain('رتبه رسمی کشوری نیست');
    }
  });

  it('ورودی فارسی‌رقم خواندن — ۱۲۰ واژه با ۴۰ خطا روی پایه ششم', () => {
    const out = analyzeProbeReadV2({ grade: 'ششم', words_total: '۱۲۰', errors: '۴۰' });
    expect(out.chips.find((c) => c.key === 'chip_wcpm')?.value).toBe('۸۰');
    expect(out.band?.color).toBe('danger');
  });

  it('ورودی ASCII هم می‌نشیند', () => {
    const out = analyzeProbeReadV2({ grade: 'ششم', words_total: '120', errors: '40' });
    expect(out.chips.find((c) => c.key === 'chip_wcpm')?.value).toBe('۸۰');
  });

  it('normFa و limitationFa همیشه همراه خروجی کامل است', () => {
    const out = analyzeProbeReadV2(readBase);
    expect(out.normFa).toContain('انتظار پایه سوم');
    expect(out.normFa).toContain('۷۵');
    expect(out.normFa).toContain('تخمین داخلی مرکز');
    expect(out.limitationFa).toContain('رتبه رسمی کشوری نیست');
  });
});

describe('پایه اول — ارزیابی فقط رمزگشایی', () => {
  it('دقت پایین باند را قرمز می‌کند حتی اگر سرعت بالای هنجار باشد', () => {
    const out = analyzeProbeReadV2({ grade: 'اول', words_total: 100, errors: 30 });
    expect(out.band?.color).toBe('danger');
    expect(out.subscaleScores[0].name).toBe('رمزگشایی');
    expect(out.subscaleScores[0].score).toBe(70);
    expect(out.chips.find((c) => c.key === 'chip_pct_norm')?.value).toBe('۲۰۰٪');
    expect(out.interpretation.join(' ')).toContain('نیم‌سال ۱');
    expect(out.interpretation.join(' ')).toContain('ترکیب/رمزگشایی');
    expect(out.normFa).toContain('نیم‌سال ۱: به جای سرعت، فقط ترکیب/رمزگشایی را چک کنید');
  });

  it('دقت خوب + شبه‌واژه ضعیف در پایه اول → همان قاعده حافظه دیداری', () => {
    const out = analyzeProbeReadV2({ grade: 'اول', words_total: 100, errors: 3, pseudo_correct: 5 });
    expect(out.band?.color).toBe('ok');
    expect(out.interpretation.join(' ')).toContain('حدس‌زدن از حافظه دیداری');
  });
});

describe('نوع پرچم — یادداشت info در برابر پرچم ارجاع', () => {
  it('شرط روز آزمون خسته/پرت → فقط پرچم info', () => {
    const out = analyzeProbeReadV2({ ...readBase, condition: 'خسته/پرت' });
    expect(out.flags).toEqual([{ label: 'حالت روز آزمون: خسته/پرت — در صورت امکان پروب تکرار شود.', kind: 'info' }]);
  });

  it('روخوانی با کمک → فقط پرچم info', () => {
    const out = analyzeProbeReadV2({ ...readBase, condition: 'کمکی' });
    expect(out.flags).toEqual([{ label: 'روخوانی با کمک انجام شده — نمره سرعت با حمایت است.', kind: 'info' }]);
  });

  it('رونویسی کندتر از انتظار پایه → پرچم info (پایش، نه ارجاع)', () => {
    const out = analyzeProbeWriteV2({ grade: 'سوم', dict_words_total: 20, dict_words_correct: 17, transcription_15s: '۱۵' });
    expect(out.flags.map((f) => f.kind)).toEqual(['info']);
  });

  it('بدون شرط خاص → بدون پرچم', () => {
    expect(analyzeProbeReadV2(readBase).flags).toEqual([]);
  });
});
