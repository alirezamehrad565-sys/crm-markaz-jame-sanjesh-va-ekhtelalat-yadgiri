export function medianOf(values) {
  const v = values.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}

export function summarizeSession(trials) {
  const t = Array.isArray(trials) ? trials : [];
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  const touchedRts = t
    .filter((x) => x.touched === true && Number.isFinite(x.rt_ms))
    .map((x) => x.rt_ms);
  return {
    total: t.length,
    touched: t.filter((x) => x.touched === true).length,
    no_response: t.filter((x) => x.touched === false).length,
    median_rt: medianOf(touchedRts),
    premature_total: t.reduce((a, x) => a + num(x.premature_count), 0),
    multiple_total: t.reduce((a, x) => a + num(x.multiple_count), 0),
    out_of_surface_total: t.reduce((a, x) => a + num(x.out_of_surface_count), 0),
    frame_drops_total: t.reduce((a, x) => a + num(x.frame_drops), 0)
  };
}
