const RLM = '\u200F';

export function csvCell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') {
    return Number.isFinite(v) ? String(v) : '';
  }
  const s = String(v);
  if (s === '') return '';
  if (/^-?\d+(?:[.,]\d+)?$/.test(s)) return s;
  return RLM + s;
}

export function csvQuote(s) {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvRow(cells) {
  return cells.map((c) => csvQuote(csvCell(c))).join(',');
}

export function downloadCsv(filename, lines) {
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const ZERO_WIDTH = /[\u200B\u200C\u200D\u200E\u200F\u2060\uFEFF]/;

function displayWidth(s) {
  let w = 0;
  for (const ch of s) if (!ZERO_WIDTH.test(ch)) w++;
  return w;
}

export function csvTable(rows) {
  const widths = [];
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      const w = displayWidth(csvCell(row[i]));
      if (w > (widths[i] ?? 0)) widths[i] = w;
    }
  }
  return rows.map((row) => {
    const cells = [];
    for (let i = 0; i < widths.length; i++) {
      const s = csvCell(row[i]);
      cells.push(csvQuote(s + ' '.repeat(Math.max(widths[i] - displayWidth(s), 0))));
    }
    return cells.join(',');
  });
}
