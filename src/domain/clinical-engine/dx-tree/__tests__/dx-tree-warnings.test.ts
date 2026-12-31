import { describe, it, expect } from 'vitest';
import type { DxAnamnesisFacts, DxWarningInput } from '../types';
import { DX_WARNING_TITLES_FA } from '../knowledge';
import { emptyDxAnamnesisFacts } from '../complaints';
import { evaluateWarnings } from '../warnings';

function factsOf(patch: Partial<DxAnamnesisFacts>): DxAnamnesisFacts {
  return { ...emptyDxAnamnesisFacts(), ...patch };
}

function inputOf(patch: {
  anam?: DxAnamnesisFacts;
  complaints?: DxWarningInput['complaints'];
  hearingVisionScreened?: boolean;
  hearingClosed?: boolean;
  visionClosed?: boolean;
  safetyFlagged?: boolean;
}): DxWarningInput {
  return {
    anam: patch.anam ?? emptyDxAnamnesisFacts(),
    complaints: patch.complaints ?? [],
    hearingVisionScreened: patch.hearingVisionScreened ?? false,
    hearingClosed: patch.hearingClosed ?? false,
    visionClosed: patch.visionClosed ?? false,
    safetyFlagged: patch.safetyFlagged ?? false
  };
}

function codesOf(input: DxWarningInput): string[] {
  return evaluateWarnings(input).map((warning) => warning.code);
}

describe('هشدارهای توقف', () => {
  it('wrn-01 با سیگنال پسرفت halt می‌شود', () => {
    const warnings = evaluateWarnings(inputOf({ anam: factsOf({ regressionSignal: true }) }));
    expect(codesOf(inputOf({ anam: factsOf({ regressionSignal: true }) }))).toEqual(['wrn-01']);
    expect(warnings[0].stop).toBe('halt');
    expect(warnings[0].referToFa).toContain('متخصص مغز و اعصاب کودکان');
  });

  it('wrn-02 با سیگنال شروع ناگهانی halt می‌شود', () => {
    expect(codesOf(inputOf({ anam: factsOf({ suddenOnsetSignal: true }) }))).toEqual(['wrn-02']);
    expect(evaluateWarnings(inputOf({ anam: factsOf({ suddenOnsetSignal: true }) }))[0].stop).toBe('halt');
  });

  it('wrn-03 با تشنج halt می‌شود', () => {
    const warnings = evaluateWarnings(inputOf({ anam: factsOf({ seizures: true }) }));
    expect(warnings.map((warning) => warning.code)).toEqual(['wrn-03']);
    expect(warnings[0].stop).toBe('halt');
    expect(warnings[0].titleFa).toBe(DX_WARNING_TITLES_FA['wrn-03']);
  });

  it('wrn-05 با سیگنال ایمنی، رویداد بحرانی یا پرچم ایمنی halt می‌شود', () => {
    expect(codesOf(inputOf({ anam: factsOf({ safetySignal: true }) }))).toEqual(['wrn-05']);
    expect(codesOf(inputOf({ anam: factsOf({ crisisSignal: true }) }))).toEqual(['wrn-05']);
    expect(codesOf(inputOf({ safetyFlagged: true }))).toEqual(['wrn-05']);
    expect(evaluateWarnings(inputOf({ anam: factsOf({ safetySignal: true }) }))[0].stop).toBe('halt');
  });

  it('wrn-07 با سیگنال قلدری halt می‌شود با یادداشت حساسیت بالا', () => {
    const warnings = evaluateWarnings(inputOf({ anam: factsOf({ bullySignal: true }) }));
    expect(warnings.map((warning) => warning.code)).toEqual(['wrn-07']);
    expect(warnings[0].stop).toBe('halt');
    expect(warnings[0].triggerFa).toContain('حساسیت بالا');
  });
});

describe('هشدار تعلیق wrn-04', () => {
  it('با شکایت خواندن و نبود غربال شنوایی-بینایی suspend می‌شود', () => {
    const warnings = evaluateWarnings(inputOf({ complaints: ['in-read'] }));
    expect(warnings.map((warning) => warning.code)).toEqual(['wrn-04']);
    expect(warnings[0].stop).toBe('suspend');
    expect(warnings[0].referToFa).toContain('بینایی‌سنج');
    expect(warnings[0].referToFa).toContain('شنوایی‌سنج');
  });

  it('با شکایت زبان یا حرکتی هم فعال می‌شود و با شکایت نامرتبط نه', () => {
    expect(codesOf(inputOf({ complaints: ['in-lang'] }))).toEqual(['wrn-04']);
    expect(codesOf(inputOf({ complaints: ['in-motor'] }))).toEqual(['wrn-04']);
    expect(codesOf(inputOf({ complaints: ['in-write', 'in-attn'] }))).toEqual(['wrn-04']);
    expect(codesOf(inputOf({ complaints: ['in-attn'] }))).toEqual([]);
  });

  it('بسته‌شدن شنوایی یا بینایی یا غربال معتبر مسیر را فعال نمی‌کند', () => {
    expect(codesOf(inputOf({ complaints: ['in-read'], hearingClosed: true }))).toEqual([]);
    expect(codesOf(inputOf({ complaints: ['in-read'], visionClosed: true }))).toEqual([]);
    expect(codesOf(inputOf({ complaints: ['in-read'], hearingVisionScreened: true }))).toEqual([]);
  });
});

describe('هشدار شرطی wrn-06', () => {
  it('با یادداشت پزشکی غیرخالی conditional می‌شود', () => {
    const warnings = evaluateWarnings(inputOf({ anam: factsOf({ medicalNoteFa: 'درد صبحگاهی بدون علت پزشکی' }) }));
    expect(warnings.map((warning) => warning.code)).toEqual(['wrn-06']);
    expect(warnings[0].stop).toBe('conditional');
  });

  it('یادداشت خالی یا null فعال نمی‌کند', () => {
    expect(codesOf(inputOf({ anam: factsOf({ medicalNoteFa: null }) }))).toEqual([]);
    expect(codesOf(inputOf({ anam: factsOf({ medicalNoteFa: '   ' }) }))).toEqual([]);
  });
});

describe('ساخت خروجی هشدار', () => {
  it('ورودی بی‌نشانه خروجی خالی می‌دهد', () => {
    expect(evaluateWarnings(inputOf({}))).toEqual([]);
  });

  it('همهٔ هشدارهای فعال کد مرتب و متن‌های غیرخالی و عنوان دانش دارند', () => {
    const warnings = evaluateWarnings(inputOf({
      anam: factsOf({
        regressionSignal: true,
        suddenOnsetSignal: true,
        seizures: true,
        safetySignal: true,
        crisisSignal: true,
        bullySignal: true,
        medicalNoteFa: 'خستگی مزمن'
      }),
      complaints: ['in-read', 'in-write', 'in-lang', 'in-motor'],
      safetyFlagged: true
    }));
    expect(warnings.map((warning) => warning.code)).toEqual(['wrn-01', 'wrn-02', 'wrn-03', 'wrn-04', 'wrn-05', 'wrn-06', 'wrn-07']);
    const stopsOf = { 'wrn-01': 'halt', 'wrn-02': 'halt', 'wrn-03': 'halt', 'wrn-04': 'suspend', 'wrn-05': 'halt', 'wrn-06': 'conditional', 'wrn-07': 'halt' } as const;
    for (const warning of warnings) {
      expect(warning.stop).toBe(stopsOf[warning.code]);
      expect(warning.titleFa).toBe(DX_WARNING_TITLES_FA[warning.code]);
      expect(warning.titleFa.length).toBeGreaterThan(0);
      expect(warning.triggerFa.length).toBeGreaterThan(0);
      expect(warning.referToFa.length).toBeGreaterThan(0);
      expect(warning.reopenFa.length).toBeGreaterThan(0);
    }
  });
});
