import screeningJson from './battery-screening.json';
import specificJson from './battery-specific.json';
import clinicalJson from './battery-clinical.json';
import type { BatteryDef } from './types';

type RawBatteryDef = BatteryDef;

export const BATTERY_CATEGORIES = [
  'شناختی/هوش',
  'توجه/اجرایی',
  'حرکتی',
  'زبان-گفتار',
  'اجتماعی-هیجانی',
  'رفتار/تنظیم',
  'خودیاری والدین',
  'غربگری',
  'پروتکل درمانی'
] as const;
export type BatteryCategory = (typeof BATTERY_CATEGORIES)[number];

const RAW: RawBatteryDef[] = [
  ...(screeningJson as unknown as RawBatteryDef[]),
  ...(specificJson as unknown as RawBatteryDef[]),
  ...(clinicalJson as unknown as RawBatteryDef[])
];

function resolveBattery(defs: RawBatteryDef[]): BatteryDef[] {
  const byKey = new Map(defs.map((d) => [d.key, d]));
  return defs.map((d) => {
    if (!BATTERY_CATEGORIES.includes(d.batteryCategory as BatteryCategory)) {
      throw new Error(`battery: batteryCategory نامعتبر برای ${d.key} — باید یکی از ۹ دسته BATTERY_CATEGORIES باشد`);
    }
    if (!d.sameItemsAs) return d;
    const src = byKey.get(d.sameItemsAs);
    if (!src) throw new Error(`battery: sameItemsAs پیدا نشد — ${d.key} → ${d.sameItemsAs}`);
    return { ...d, fields: src.fields };
  });
}

export const BATTERY: BatteryDef[] = resolveBattery(RAW);

const BY_KEY = new Map(BATTERY.map((d) => [d.key, d]));

export function batteryDef(key: string): BatteryDef | undefined {
  return BY_KEY.get(key);
}

const BATTERY_CATEGORY_BY_KEY = new Map<string, BatteryCategory>(
  BATTERY.map((d) => [d.key, d.batteryCategory as BatteryCategory])
);
export function batteryCategoryOf(key: string): BatteryCategory | null {
  return BATTERY_CATEGORY_BY_KEY.get(key) ?? null;
}

export { WCPM_NORM_50TH, ALPHA_15S_NORM, DIGITS_2MIN_NORM } from '@domain/tools';

export { SNAP_IV_CUTOFFS, SCARED_CUTOFFS } from '@core/shared';

export const DCDQ_WARN_CEILING = 42;
export function dcdqDangerCutoffFor(ageYears: number | null | undefined): number {
  if (ageYears === null || ageYears === undefined) return 31;
  if (ageYears < 8) return 31;
  if (ageYears < 10) return 40;
  return 42;
}
