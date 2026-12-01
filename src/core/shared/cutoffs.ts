export const SNAP_IV_CUTOFFS = {
  parent: { ia: { warn: 11, danger: 16 }, hi: { danger: 13 }, odd: { warn: 10, danger: 14 } },
  teacher: { ia: { warn: 14, danger: 16 }, hi: { danger: 11 }, odd: { warn: 12, danger: 16 } }
} as const;

export const SCARED_CUTOFFS = { danger: 25, warnMin: 20, strong: 30 } as const;
