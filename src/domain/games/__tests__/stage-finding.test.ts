import { describe, expect, it } from 'vitest';
import { stageFindingOfKind, type StageHistoryRow } from '../stages';

/* موج ۱.۲۷.۱۷۸ — زنجیرهٔ سه‌نشستی R8-BL: پله‌یابی در training با سقف مردود=۲ و کاهش خودکار،
   و پلهٔ ثابتِ رکورد برای سنجش در assessment. واحدِ خالص stageFindingOfKind بر سرِ همین قرارداد بسته می‌شود. */

function row(
  stageId: string,
  validity: 'valid' | 'partial' | 'invalid' | null,
  go: number | null,
  nogo: number | null
): StageHistoryRow {
  return {
    stage_id: stageId,
    validity,
    correct_go_pct: go,
    correct_nogo_pct: nogo,
    accuracy: null,
    numline_error_pct: null,
    nback_match_pct: null
  };
}

describe('زنجیرهٔ سه‌نشستی R8-BL — پله‌یابی با سقف مردود=۲ و کاهش خودکار (۱.۲۷.۱۷۸)', () => {
  it('کودک تازه: پیشنهاد پلهٔ ۱ و هیچ پلهٔ ثابتی در رکورد نیست', () => {
    expect(stageFindingOfKind('gonogo', '7-12', [])).toEqual({
      proposal_index: 1,
      fixed_index: null,
      fail_streak: 0,
      downgraded: false
    });
  });

  it('پاس پلهٔ ۱: مرز پیشنهاد به پلهٔ ۲ می‌رود و پلهٔ ثابت رکورد s1 است', () => {
    expect(stageFindingOfKind('gonogo', '7-12', [row('s1', 'valid', 95, 90)])).toEqual({
      proposal_index: 2,
      fixed_index: 1,
      fail_streak: 0,
      downgraded: false
    });
  });

  it('دو مردودِ پیاپیِ معتبر روی پلهٔ ۲: کاهش خودکار به پلهٔ ۱ — پلهٔ ثابت همان s1 می‌ماند', () => {
    const history = [
      row('s1', 'valid', 95, 90),
      row('s2', 'valid', 85, 20),
      row('s2', 'valid', 80, 30)
    ];
    expect(stageFindingOfKind('gonogo', '7-12', history)).toEqual({
      proposal_index: 1,
      fixed_index: 1,
      fail_streak: 2,
      downgraded: true
    });
  });

  it('بازیابی: پس از کاهش، یک پاس روی پلهٔ پایین‌تر مرز را دوباره باز می‌کند و زنجیرهٔ مردود می‌شکند', () => {
    const history = [
      row('s1', 'valid', 95, 90),
      row('s2', 'valid', 85, 20),
      row('s2', 'valid', 80, 30),
      row('s1', 'valid', 92, 88)
    ];
    expect(stageFindingOfKind('gonogo', '7-12', history)).toEqual({
      proposal_index: 2,
      fixed_index: 1,
      fail_streak: 0,
      downgraded: false
    });
  });

  it('بازیابی کامل: پاس پلهٔ ۲ پس از بازیابی، مرز را به پلهٔ ۳ می‌برد و پلهٔ ثابت s2 می‌شود', () => {
    const history = [
      row('s1', 'valid', 95, 90),
      row('s2', 'valid', 85, 20),
      row('s2', 'valid', 80, 30),
      row('s1', 'valid', 92, 88),
      row('s2', 'valid', 85, 75)
    ];
    expect(stageFindingOfKind('gonogo', '7-12', history)).toEqual({
      proposal_index: 3,
      fixed_index: 2,
      fail_streak: 0,
      downgraded: false
    });
  });

  it('کف نردبان: دو مردودِ پیاپی روی پلهٔ ۱ پایین‌تر نمی‌رود و کاهشِ بی‌مقصد ثبت نمی‌شود', () => {
    const history = [row('s1', 'valid', 50, 10), row('s1', 'valid', 55, 20)];
    expect(stageFindingOfKind('gonogo', '7-12', history)).toEqual({
      proposal_index: 1,
      fixed_index: null,
      fail_streak: 2,
      downgraded: false
    });
  });

  it('جلسهٔ partial و invalid مردود شمرده نمی‌شود و زنجیرهٔ مردود را نمی‌شکند — فقط run معتبرِ کامل', () => {
    const history = [
      row('s1', 'valid', 95, 90),
      row('s2', 'partial', 85, 20),
      row('s2', 'invalid', 80, 30),
      row('s2', null, 80, 30),
      row('s2', 'valid', 85, 20),
      row('s2', 'valid', 80, 30)
    ];
    expect(stageFindingOfKind('gonogo', '7-12', history)).toEqual({
      proposal_index: 1,
      fixed_index: 1,
      fail_streak: 2,
      downgraded: true
    });
  });

  it('پلهٔ ثابت = آخرین پاسِ معتبر، نه بالاترین پاس: دو مردود s3 پس از پاس s2 سنجش را روی s2 می‌گذارد', () => {
    const history = [
      row('s1', 'valid', 95, 90),
      row('s2', 'valid', 85, 75),
      row('s3', 'valid', 88, 20),
      row('s3', 'valid', 90, 30)
    ];
    expect(stageFindingOfKind('gonogo', '7-12', history)).toEqual({
      proposal_index: 2,
      fixed_index: 2,
      fail_streak: 2,
      downgraded: true
    });
  });

  it('سقف باند ۴-۶ عدد‌خوانی (سه پله): پاس s3 مرز را فراتر از سقف نمی‌برد', () => {
    const history = [{ ...row('s3', 'valid', null, null), accuracy: 95 }];
    expect(stageFindingOfKind('numline', '4-6', history)).toEqual({
      proposal_index: 3,
      fixed_index: 3,
      fail_streak: 0,
      downgraded: false
    });
  });

  it('پلهٔ مرزیِ آزموده‌نشده هرگز پلهٔ ثابت نمی‌شود — سنجش فقط روی پلهٔ پس‌گرفته', () => {
    const history = [row('s1', 'valid', 95, 90)];
    const finding = stageFindingOfKind('gonogo', '7-12', history);
    expect(finding.proposal_index).toBe(2);
    expect(finding.fixed_index).toBe(1);
    expect(finding.fixed_index).toBeLessThan(finding.proposal_index);
  });
});
