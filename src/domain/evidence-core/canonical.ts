export const CANONICAL_ODD_ITEMS: Record<string, string> = {
  s19: 'odd.a1',
  s20: 'odd.a2',
  s21: 'odd.a3',
  s22: 'odd.a4',
  s23: 'odd.a5',
  s24: 'odd.a6',
  s25: 'odd.a7',
  s26: 'odd.a8',
  oA1: 'odd.a1',
  oA2: 'odd.a2',
  oA3: 'odd.a3',
  oA4: 'odd.a4',
  oA5: 'odd.a5',
  oA6: 'odd.a6',
  oA7: 'odd.a7',
  oA8: 'odd.a8'
};

export function canonicalKeyOf(itemRef: string): string | null {
  return CANONICAL_ODD_ITEMS[itemRef] ?? null;
}

export const ODD_PATTERN_GROUP = 'dg:odd.pattern';

export function dependencyGroupOf(targetKey: string, informantId: string | null): string {
  return informantId ? `dg:${targetKey}:${informantId}` : `dg:${targetKey}`;
}
