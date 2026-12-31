import type { EvidenceEvent } from './types';
import { wechslerEngineOutputOf, type WechslerComputableFlags, type WechslerEngineOutput } from './wechsler-link';
import { SCATTER_UNIFORM_MAX, fsiqBandOf, type WechslerFsiqBand } from './rules';

export interface GuardedWechslerFacts {
  fsiq: number | null;
  band: WechslerFsiqBand | null;
  indexScatter: number | null;
  vci: number | null;
  pri: number | null;
  wmi: number | null;
  psi: number | null;
  step5Weak: string[];
  fsiqUsable: boolean;
  indexUsable: { vci: boolean; pri: boolean; wmi: boolean; psi: boolean };
  notesFa: string[];
}

type IndexKey = 'vci' | 'pri' | 'wmi' | 'psi';

const INDEX_KEYS: IndexKey[] = ['vci', 'pri', 'wmi', 'psi'];

const INDEX_CODE: Record<IndexKey, keyof WechslerComputableFlags> = { vci: 'VCI', pri: 'PRI', wmi: 'WMI', psi: 'PSI' };

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

const faNum = (n: number): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

const computableFlagsOf = (output: WechslerEngineOutput): WechslerComputableFlags | null =>
  output.snapshot?.computable ?? output.validation?.computable ?? null;

const scaledOf = (x: { scaled?: number | null } | null | undefined): number | null =>
  typeof x?.scaled === 'number' ? x.scaled : null;

export const WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE = 'اف‌اس‌آی‌کیو قابل محاسبه نبود و در استنتاج کنار گذاشته شد';
export const WECHSLER_NOTE_FSIQ_SCATTER = `اف‌اس‌آی‌کیو به‌سبب پراکندگی زیاد نمایه‌ها (${faNum(SCATTER_UNIFORM_MAX)} و بالاتر) به‌عنوان برآورد توان کلی به کار نمی‌رود`;

export const wechslerIndexNoteFa = (code: string): string => `نمایهٔ ${code} قابل محاسبه نبود و در استنتاج کنار گذاشته شد`;

export function guardedWechslerFactsOf(event: EvidenceEvent | undefined): GuardedWechslerFacts {
  const output = wechslerEngineOutputOf(event);
  const profile = output?.profile ?? null;
  const computable = output ? computableFlagsOf(output) : null;
  const notesFa: string[] = [];

  const indexUsable: GuardedWechslerFacts['indexUsable'] = { vci: false, pri: false, wmi: false, psi: false };
  const indexValue: Record<IndexKey, number | null> = { vci: null, pri: null, wmi: null, psi: null };
  const indexScaled: Record<IndexKey, number | null> = {
    vci: scaledOf(profile?.vci),
    pri: scaledOf(profile?.pri),
    wmi: scaledOf(profile?.wmi),
    psi: scaledOf(profile?.psi)
  };
  for (const key of INDEX_KEYS) {
    const scaled = indexScaled[key];
    if (scaled === null) continue;
    if (computable?.[INDEX_CODE[key]] === false) {
      notesFa.push(wechslerIndexNoteFa(INDEX_CODE[key]));
      continue;
    }
    indexUsable[key] = true;
    indexValue[key] = scaled;
  }

  const fsiqRaw = typeof profile?.fsiq === 'number' ? profile.fsiq : null;
  const scatter = typeof profile?.indexScatter === 'number' ? profile.indexScatter : null;
  const fsiqDetailComputable = output?.psychometrics?.fsiq?.computable;
  let fsiq: number | null = null;
  let band: WechslerFsiqBand | null = null;
  if (fsiqRaw !== null) {
    if (computable?.FSIQ === false || fsiqDetailComputable === false) {
      notesFa.push(WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE);
    } else if (scatter !== null && scatter >= SCATTER_UNIFORM_MAX) {
      notesFa.push(WECHSLER_NOTE_FSIQ_SCATTER);
    } else {
      fsiq = fsiqRaw;
      const bandRaw = typeof profile?.fsiqBand === 'string' ? profile.fsiqBand : null;
      band = (bandRaw as WechslerFsiqBand | null) ?? fsiqBandOf(fsiq);
    }
  }

  const step5Weak = (profile?.step5?.weaknesses ?? []).filter((k): k is string => typeof k === 'string');

  return {
    fsiq,
    band,
    indexScatter: scatter,
    vci: indexValue.vci,
    pri: indexValue.pri,
    wmi: indexValue.wmi,
    psi: indexValue.psi,
    step5Weak,
    fsiqUsable: fsiq !== null,
    indexUsable,
    notesFa
  };
}
