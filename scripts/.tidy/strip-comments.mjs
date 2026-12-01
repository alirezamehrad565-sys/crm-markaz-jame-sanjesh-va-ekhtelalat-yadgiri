#!/usr/bin/env node
import ts from 'typescript';
import postcss from 'postcss';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = new URL('../../', import.meta.url).pathname;
const WRITE = process.argv.includes('--write');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const LIST = process.argv.includes('--list');
const report = { files: 0, comments: 0, kept: 0, skipped: [], failed: [] };

const SKIP_PREFIX = ['migrations/', 'public/assets/vendor/', 'public/assets/dist/', 'scripts/.tidy/', 'docs/', 'scripts/consult-html/'];
const SKIP_FILES = new Set([
  'worker/bundle.js', 'worker/central-bundle.js', 'worker/games-bundle.js', 'scripts/engine/engine-server.js',
  'desktop/src-tauri/boot-dist/index.html', 'scripts/roadmap.html', 'desktop/installer/README-نصب.txt',
]);

const TS_KEEP = /^@(?:ts-ignore|ts-expect-error|ts-nocheck|ts-check|__PURE__|__NO_SIDE_EFFECTS__|type|satisfies|template|typedef|callback|import|extends|augments|implements|enum|namespace|typeParam|jsx|jsxImportSource|license)\b/;
const JS_KEEP = /^@(?:__PURE__|__NO_SIDE_EFFECTS__)\b/;
const ALWAYS_KEEP = [/^ui-voice:\s*ok\b/, /^#\s*source(?:Mapping)?URL=/, /^<reference\b/];

const parse = (src, fileName) => ts.createSourceFile(
  fileName, src, ts.ScriptTarget.Latest, false,
  /\.tsx$/.test(fileName) ? ts.ScriptKind.TSX : /\.(js|mjs|cjs|jsx)$/.test(fileName) ? ts.ScriptKind.JSX : ts.ScriptKind.TS,
);

function tokens(sf) {
  const out = [];
  (function walk(n) {
    if (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode) return;
    const ch = n.getChildren(sf); if (!ch.length) out.push(n); else ch.forEach(walk);
  })(sf);
  return out;
}

function commentRanges(src, sf) {
  const res = []; const seen = new Set(); let prevEnd = 0;
  const add = (from, to) => {
    const sc = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, src.slice(from, to));
    for (let k = sc.scan(); k !== ts.SyntaxKind.EndOfFileToken; k = sc.scan()) {
      if (k === ts.SyntaxKind.SingleLineCommentTrivia || k === ts.SyntaxKind.MultiLineCommentTrivia) {
        const pos = from + sc.getTokenPos();
        if (!seen.has(pos)) { seen.add(pos); res.push({ pos, end: from + sc.getTokenEnd(), kind: k }); }
      }
    }
  };
  for (const t of tokens(sf)) { const s = t.getStart(sf); if (s > prevEnd) add(prevEnd, s); prevEnd = t.getEnd(); }
  if (prevEnd < src.length) add(prevEnd, src.length);
  return res;
}

const braceDepth = (s) => { let d = 0; for (const c of s) { if (c === '{') d++; else if (c === '}') d--; } return d; };

function classify(raw, kind, isTs) {
  const multi = kind === ts.SyntaxKind.MultiLineCommentTrivia;
  const inner = multi ? raw.slice(2, -2) : raw.slice(2);
  const text = inner.replace(/^[\s*]+/, '');
  if (raw.startsWith('/*!') || ALWAYS_KEEP.some((re) => re.test(text))) return null;
  const directive = text.match(/^@(ts-ignore|ts-expect-error|ts-nocheck|ts-check)\b/);
  if (directive) return raw === `// @${directive[1]}` ? null : { replace: `// @${directive[1]}` };
  if (!(isTs ? TS_KEEP : JS_KEEP).test(text)) return { drop: true };
  if (!multi || !inner.includes('\n')) return null;
  const lines = inner.split('\n');
  const last = lines[lines.length - 1];
  const closingOnOwnLine = /^\s*$/.test(last);
  const kept = []; let depth = 0; let inTag = false;
  for (const line of closingOnOwnLine ? lines.slice(0, -1) : lines) {
    const content = line.replace(/^\s*\*? ?/, '');
    if (/^@\w/.test(content)) { inTag = (isTs ? TS_KEEP : JS_KEEP).test(content); depth = braceDepth(content); if (inTag) kept.push(line); continue; }
    if (inTag && depth > 0) { kept.push(line); depth += braceDepth(content); }
  }
  if (!kept.length) return { drop: true };
  const indent = closingOnOwnLine ? last.match(/^\s*/)[0] : '';
  return { replace: `/**\n${kept.join('\n')}\n${indent} */` };
}

const isWord = (c) => /[A-Za-z0-9_$\u0080-\uffff]/.test(c ?? '');
const isOp = (c) => '+-<>&|/=?.*!%'.includes(c ?? '');
const needsSpace = (before, after) => (isWord(before) && isWord(after)) || (isOp(before) && isOp(after));

function applyEdits(src, edits) {
  let out = src;
  for (const e of edits.sort((a, b) => b.pos - a.pos)) {
    if (e.replacement !== undefined) { out = out.slice(0, e.pos) + e.replacement + out.slice(e.end); continue; }
    const lineStart = out.lastIndexOf('\n', e.pos - 1) + 1;
    const nl = out.indexOf('\n', e.end);
    const lineEnd = nl < 0 ? out.length : nl;
    const before = out.slice(lineStart, e.pos);
    const after = out.slice(e.end, lineEnd);
    if (!before.trim() && !after.trim()) { out = out.slice(0, lineStart) + out.slice(Math.min(lineEnd + 1, out.length)); continue; }
    if (!before.trim()) { out = out.slice(0, e.pos) + out.slice(e.end + (after.match(/^\s*/)[0]).length); continue; }
    const p = e.pos - (before.match(/\s*$/)[0]).length;
    const a = e.end + (after.match(/^\s*/)[0]).length;
    const space = needsSpace(out[p - 1], out[a]) ? ' ' : '';
    out = out.slice(0, p) + space + out.slice(a);
  }
  return out;
}

function stripTsLike(src, file) {
  const isTs = /\.(ts|mts|d\.ts)$/.test(file);
  const sf = parse(src, file);
  if (sf.parseDiagnostics.length) throw new Error(`parse: ${ts.flattenDiagnosticMessageText(sf.parseDiagnostics[0].messageText, ' ')}`);
  const edits = []; let kept = 0;
  for (const r of commentRanges(src, sf)) {
    const raw = src.slice(r.pos, r.end);
    const c = classify(raw, r.kind, isTs);
    if (c === null) { kept++; if (LIST) console.log(`${file}\t${JSON.stringify(raw.slice(0, 160))}`); continue; }
    edits.push(c.drop ? { pos: r.pos, end: r.end } : { pos: r.pos, end: r.end, replacement: c.replace });
  }
  let out = applyEdits(src, edits).replace(/^\n+/, '');
  if (src.endsWith('\n')) out = out.replace(/\n+$/, '\n');
  verifyTokens(src, out, file);
  const rest = commentRanges(out, parse(out, file)).map((r) => out.slice(r.pos, r.end));
  for (const raw of rest) {
    const text = raw.slice(2).replace(/^[\s*]+/, '');
    if (!raw.startsWith('/*!') && !ALWAYS_KEEP.some((re) => re.test(text)) && !(isTs ? TS_KEEP : JS_KEEP).test(text)) throw new Error(`residual: ${raw.slice(0, 60)}`);
  }
  return { out, removed: edits.length, kept };
}

function verifyTokens(a, b, file) {
  const fa = parse(a, file); const fb = parse(b, file);
  if (fb.parseDiagnostics.length) throw new Error('output parse error');
  const ta = tokens(fa); const tb = tokens(fb);
  if (ta.length !== tb.length) {
    let i = 0;
    while (i < Math.min(ta.length, tb.length) && ta[i].kind === tb[i].kind && a.slice(ta[i].getStart(fa), ta[i].getEnd()) === b.slice(tb[i].getStart(fb), tb[i].getEnd())) i++;
    throw new Error(`token count ${ta.length} → ${tb.length}; first diff at ${i}: «${a.slice(ta[i].getStart(fa), ta[i].getEnd())}» vs «${b.slice(tb[i].getStart(fb), tb[i].getEnd())}» ctx: ${JSON.stringify(b.slice(tb[i].getStart(fb) - 40, tb[i].getStart(fb) + 40))}`);
  }
  const nl = (s, x, y) => /\n/.test(s.slice(x, y));
  for (let i = 0; i < ta.length; i++) {
    if (ta[i].kind !== tb[i].kind || a.slice(ta[i].getStart(fa), ta[i].getEnd()) !== b.slice(tb[i].getStart(fb), tb[i].getEnd())) throw new Error(`token ${i} differs: ${a.slice(ta[i].getStart(fa), ta[i].getEnd())}`);
    if (i && nl(a, ta[i - 1].getEnd(), ta[i].getStart(fa)) !== nl(b, tb[i - 1].getEnd(), tb[i].getStart(fb))) throw new Error(`newline presence changed before token ${i}`);
  }
}

function stripCss(src) {
  let removed = 0;
  let out = src.replace(/^[ \t]*\/\*(?!!)[\s\S]*?\*\/[ \t]*\n/gm, () => { removed++; return ''; });
  out = out.replace(/\/\*(?!!)[\s\S]*?\*\//g, () => { removed++; return ''; });
  out = out.replace(/[ \t]+$/gm, '');
  postcss.parse(out);
  return { out, removed };
}

function stripHtml(src) {
  let removed = 0; let out = ''; let last = 0;
  const html = (h) => h.replace(/^[ \t]*<!--[^\n]*-->\n/gm, () => { removed++; return ''; })
    .replace(/<!--[\s\S]*?-->/g, () => { removed++; return ''; })
    .replace(/[ \t]+$/gm, '');
  for (const m of src.matchAll(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi)) {
    out += html(src.slice(last, m.index));
    if (m[2].trim()) { const r = stripTsLike(m[2], 'inline.js'); removed += r.removed; out += m[1] + r.out + m[3]; }
    else out += m[0];
    last = m.index + m[0].length;
  }
  out += html(src.slice(last));
  return { out, removed };
}

function stripShell(src) {
  const out = []; let q = null; const heredocs = []; let removed = 0;
  for (let line of src.split('\n')) {
    if (heredocs.length) { out.push(line); if (line === heredocs[0]) heredocs.shift(); continue; }
    let cut = -1; let i = 0;
    while (i < line.length) {
      const c = line[i]; const d = line[i + 1];
      if (q === null) {
        if (c === "'" || c === '"') q = c;
        else if (c === '#' && (i === 0 || /[ \t]/.test(line[i - 1])) && !(i === 0 && d === '!')) { cut = i; break; }
        else if (c === '\\' && d) i++;
      } else if (q === '"') { if (c === '\\' && d) i++; else if (c === '"') q = null; }
      else if (c === "'") q = null;
      i++;
    }
    if (cut >= 0) { removed++; line = line.slice(0, cut).replace(/[ \t]+$/, ''); }
    out.push(line);
    if (q === null) { const m = line.match(/<<-?\s*(['"]?)([A-Za-z_]\w*)\1/); if (m) heredocs.push(m[2]); }
  }
  const chk = spawnSync('bash', ['-n'], { input: out.join('\n') });
  if (chk.status !== 0) throw new Error(`bash -n: ${chk.stderr.toString().slice(0, 120)}`);
  return { out: out.join('\n'), removed };
}

function scanRust(src) {
  const edits = []; const strings = []; let i = 0;
  const skipStr = (q, raw, h) => { const n = src.length; if (raw) { const k = src.indexOf('"' + '#'.repeat(h), q + 1); return k < 0 ? n : k + 1 + h; } let j = q + 1; while (j < n) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '"') return j + 1; j++; } return n; };
  const skipChar = (q) => { if (src[q + 1] === '\\') { const k = src.indexOf("'", q + 2); return k < 0 ? q + 1 : k + 1; } return src[q + 2] === "'" ? q + 3 : q + 1; };
  while (i < src.length) {
    const c = src[i]; const d = src[i + 1];
    if (c === '/' && d === '/') { let j = i; while (j < src.length && src[j] !== '\n') j++; edits.push({ pos: i, end: j }); i = j; continue; }
    if (c === '/' && d === '*') { let depth = 1; let j = i + 2; while (j < src.length && depth) { if (src[j] === '/' && src[j + 1] === '*') { depth++; j += 2; } else if (src[j] === '*' && src[j + 1] === '/') { depth--; j += 2; } else j++; } edits.push({ pos: i, end: j }); i = j; continue; }
    if (c === '"') { const e = skipStr(i, false, 0); strings.push(src.slice(i, e)); i = e; continue; }
    if (c === 'r' && (d === '"' || d === '#')) { let k = i + 1; let h = 0; while (src[k] === '#') { h++; k++; } if (src[k] === '"') { const e = skipStr(k, true, h); strings.push(src.slice(i, e)); i = e; continue; } }
    if (c === 'b' && (d === '"' || d === 'r' || d === '\'')) {
      if (d === 'r') { let k = i + 2; let h = 0; while (src[k] === '#') { h++; k++; } if (src[k] === '"') { const e = skipStr(k, true, h); strings.push(src.slice(i, e)); i = e; continue; } }
      else if (d === '"') { const e = skipStr(i + 1, false, 0); strings.push(src.slice(i, e)); i = e; continue; }
      else { const e = skipChar(i + 1); strings.push(src.slice(i, e)); i = e; continue; }
    }
    if (c === "'") { const e = skipChar(i); if (e > i + 1) strings.push(src.slice(i, e)); i = e; continue; }
    i++;
  }
  return { edits, strings };
}

function stripRust(src, file) {
  const { edits, strings } = scanRust(src);
  const out = applyEdits(src, edits);
  const again = scanRust(out);
  if (again.edits.length) throw new Error('not idempotent');
  if (JSON.stringify(again.strings) !== JSON.stringify(strings)) throw new Error('string literals changed');
  return { out, removed: edits.length };
}

function stripSqlLines(src) {
  let removed = 0;
  const out = src.replace(/^[ \t]*--[^\n]*\n/gm, () => { removed++; return ''; });
  if (/\/\*/.test(out.replace(/'(?:[^']|'')*'/g, ''))) throw new Error('block comment present');
  return { out, removed };
}

function stripNsis(src) {
  let removed = 0;
  const out = src.replace(/^[ \t]*[;#][^\n]*\n/gm, () => { removed++; return ''; });
  return { out, removed };
}

const all = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, maxBuffer: 1 << 28 }).toString('utf8').split('\0').filter(Boolean);
const files = all.filter((f) => /\.(ts|mts|js|mjs|cjs|tsx|jsx|css|html|sh|rs|sql|nsh)$/.test(f) && !SKIP_FILES.has(f) && !SKIP_PREFIX.some((p) => f.startsWith(p)))
  .filter((f) => !ONLY || f.includes(ONLY))
  .filter((f) => !f.endsWith('.html') || f.startsWith('public/'))
  .filter((f) => !f.endsWith('.sql') || !f.startsWith('migrations/'));

for (const file of files) {
  const path = ROOT + file;
  let src;
  try { src = readFileSync(path, 'utf8'); } catch { continue; }
  let res;
  try {
    if (/\.(ts|mts|js|mjs|cjs|tsx|jsx)$/.test(file)) res = stripTsLike(src, file);
    else if (file.endsWith('.css')) res = stripCss(src);
    else if (file.endsWith('.html')) res = stripHtml(src);
    else if (file.endsWith('.sh')) res = stripShell(src);
    else if (file.endsWith('.rs')) res = stripRust(src, file);
    else if (file.endsWith('.sql')) res = stripSqlLines(src);
    else if (file.endsWith('.nsh')) res = stripNsis(src);
    if (WRITE && res.out !== src) writeFileSync(path, res.out);
    if (!res.removed) continue;
    report.files++; report.comments += res.removed; report.kept += res.kept ?? 0;
  } catch (err) {
    report.failed.push(`${file}: ${err.message}`);
  }
}

console.log(`${WRITE ? 'نوشته شد' : 'dry-run'}: ${report.files} فایل، ${report.comments} کامنت حذف، ${report.kept} نگه داشته شد`);
if (report.skipped.length) console.log('رد شد:\n  ' + report.skipped.join('\n  '));
if (report.failed.length) { console.log(`شکست (${report.failed.length}):\n  ` + report.failed.join('\n  ')); process.exitCode = 1; }
