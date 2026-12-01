// Lexical free-variable audit: for each top-level function in a file, list which
// of the caller-provided names appear in its body but are NOT declared inside it
// (const/let/var/function/params/catch) and NOT module-scope names.
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const watch = process.argv[3].split(',');
const src = readFileSync(file, 'utf8');
const lines = src.split('\n');

const moduleNames = new Set();
for (const m of src.matchAll(/(?:^|\n)(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g)) moduleNames.add(m[1]);
for (const m of src.matchAll(/(?:^|\n)(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) moduleNames.add(m[1]);
for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from/g)) for (const b of m[1].split(',')) { const n = b.trim().split(/\s+as\s+/).pop().trim(); if (n) moduleNames.add(n); }
for (const m of src.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from/g)) moduleNames.add(m[1]);
for (const m of src.matchAll(/import\s*\*\s*as\s+([A-Za-z_$][\w$]*)/g)) moduleNames.add(m[1]);

const globals = new Set(('document,window,location,console,Math,Date,JSON,Array,Object,Set,Map,Promise,Boolean,String,Number,parseInt,parseFloat,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame,localStorage,sessionStorage,navigator,URL,URLSearchParams,HTMLDetailsElement,HTMLElement,Element,Node,getComputedStyle,innerWidth,innerHeight,FormData,Blob,File,FileReader,Intl,isNaN,RegExp,Error,TypeError,RangeError,fetch,history,CustomEvent,Event,KeyboardEvent,MouseEvent, MutationObserver,IntersectionObserver,ResizeObserver,crypto,structuredClone,queueMicrotask,performance,isNaN,isFinite,Symbol,Reflect,Proxy,WeakMap,WeakSet,AbortController,TextEncoder,TextDecoder,atob,btoa,alert,confirm,undefined,NaN,Infinity,globalThis,documentElement,matchMedia,ClipboardItem,DOMParser,XMLHttpRequest,Image,Option,encodeURIComponent,decodeURIComponent,escape,unescape,BigInt').split(','));

// split top-level functions
const fns = [];
let i = 0;
while (i < lines.length) {
  const m = lines[i].match(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/);
  if (m) {
    const start = i;
    let depth = 0, j = i;
    for (; j < lines.length; j++) {
      for (const ch of lines[j]) { if (ch === '{') depth++; else if (ch === '}') depth--; }
      if (depth === 0 && j > i) break;
      if (depth === 0 && lines[j].includes('{') && lines[j].trimEnd().endsWith('}')) break;
    }
    fns.push({ name: m[1], text: lines.slice(start, j + 1).join('\n') });
    i = j + 1;
  } else i++;
}

let bad = 0;
for (const f of fns) {
  const declared = new Set();
  for (const m of f.text.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?=[=;\n])/g)) declared.add(m[1]);
  for (const m of f.text.matchAll(/(?:const|let|var)\s*\{([^}]*)\}/g)) for (const b of m[1].split(',')) { const n = b.split('=')[0].trim().split(/\s*:\s*/).pop().trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); }
  for (const m of f.text.matchAll(/(?:const|let|var)\s*\[([^\]]*)\]/g)) for (const b of m[1].split(',')) { const n = b.split('=')[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); }
  for (const m of f.text.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
  for (const m of f.text.matchAll(/catch\s*\(\s*([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
  const sigEnd = f.text.indexOf(') ', f.text.indexOf('('));
  const sig = f.text.slice(0, sigEnd > 0 ? sigEnd + 1 : 200);
  for (const m of sig.matchAll(/[A-Za-z_$][\w$]*/g)) if (!['function', 'async', 'export'].includes(m[0])) declared.add(m[0]);
  const bodyOnly = f.text.slice(f.text.indexOf(') ', f.text.indexOf('(')) + 1);
  const unknown = new Set();
  const scan = bodyOnly.replace(/\.\s*[A-Za-z_$][\w$]*/g, '.');
  for (const m of scan.matchAll(/[A-Za-z_$][\w$]*/g)) {
    const n = m[0];
    if (!declared.has(n) && !moduleNames.has(n) && !globals.has(n) && watch.includes(n)) unknown.add(n);
  }
  if (unknown.size) { bad++; console.log(`${f.name}: MISSING -> ${[...unknown].join(', ')}`); }
}
console.log(bad === 0 ? 'AUDIT-CLEAN' : `AUDIT-ISSUES: ${bad}`);
