export const APP_VERSION = '1.27.122';

export const NODE_MIN_VERSION = '1.26.0';

function semverParts(v: string): [number, number, number] {
  const s = String(v ?? '').trim().replace(/^v/i, '');
  const segs = s.split('.');
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i += 1) {
    const n = Number.parseInt(segs[i] ?? '', 10);
    if (Number.isFinite(n) && n >= 0) out[i] = n;
  }
  return out;
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = semverParts(a);
  const pb = semverParts(b);
  if (pa[0] !== pb[0]) return pa[0] < pb[0] ? -1 : 1;
  if (pa[1] !== pb[1]) return pa[1] < pb[1] ? -1 : 1;
  if (pa[2] !== pb[2]) return pa[2] < pb[2] ? -1 : 1;
  return 0;
}
