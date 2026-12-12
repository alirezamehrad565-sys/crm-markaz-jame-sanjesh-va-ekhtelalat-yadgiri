// CI minute-billing forensics: sum per-job billed minutes for all Actions runs
// in the current billing cycle window, with Linux=1x, Windows=2x, macOS=10x,
// each job rounded UP to the nearest minute (GitHub billing rule).
// Usage: node scripts/ci-minutes-forensics.mjs [sinceISO] [untilISO]
import { execSync } from 'node:child_process';

const REPO = 'alirezamehrad565-sys/crm-markaz-jame-sanjesh-va-ekhtelalat-yadgiri';
const since = process.argv[2] || '2026-11-11T00:00:00Z';
const untilArg = process.argv[3] || new Date().toISOString();

function token() {
  const remote = execSync('git config --get remote.origin.url', { encoding: 'utf8' }).trim();
  const m = remote.match(/^https:\/\/x-access-token:([^@]+)@/);
  if (!m) throw new Error('no token in remote URL');
  return m[1];
}

const TOKEN = token();
const H = { 'Authorization': `token ${TOKEN}`, 'Accept': 'application/vnd.github+json' };

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers: H });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

const mult = (labels) => {
  const s = (labels || []).join(' ').toLowerCase();
  if (s.includes('macos')) return 10;
  if (s.includes('windows')) return 2;
  return 1;
};

function perPage(path, key) {
  // generator over pages
  return (async function* () {
    let page = 1;
    for (;;) {
      const sep = path.includes('?') ? '&' : '?';
      const d = await gh(`${path}${sep}per_page=100&page=${page++}`);
      const items = d[key] || [];
      for (const it of items) yield { it, d };
      if (items.length < 100) break;
    }
  })();
}

const total = { linuxBilled: 0, windowsBilled: 0, macosBilled: 0, jobs: 0, runs: 0, startupDeadJobs: 0 };
const byDay = new Map();
const byWorkflow = new Map();
const events = []; // chronological billing events

for await (const { it: run } of perPage(
  `/repos/${REPO}/actions/runs?created=${since.slice(0,10)}..${untilArg.slice(0,10)}`,
  'workflow_runs')) {
  if (run.run_started_at && run.run_started_at < since) continue;
  if (run.run_started_at > untilArg) continue;
  total.runs++;
  let jobs;
  try { jobs = await gh(`/repos/${REPO}/actions/runs/${run.id}/jobs?per_page=100`); }
  catch (e) { console.log('job fetch fail', run.id, e.message); continue; }
  let runMin = 0;
  for (const j of jobs.jobs || []) {
    const stepCount = (j.steps || []).length;
    if (j.conclusion === 'failure' && stepCount === 0) { total.startupDeadJobs++; continue; } // never ran → not billed
    if (!j.started_at || !j.completed_at) continue;
    const secs = (new Date(j.completed_at) - new Date(j.started_at)) / 1000;
    const mins = Math.max(1, Math.ceil(secs / 60));
    const m = mult(j.labels);
    runMin += mins * m;
    total.jobs++;
    const billed = mins * m;
    if (m === 1) total.linuxBilled += mins; else if (m === 2) total.windowsBilled += mins * 2; else total.macosBilled += mins * 10;
    const day = j.started_at.slice(0, 10);
    byDay.set(day, (byDay.get(day) || 0) + billed);
    const wf = run.name;
    byWorkflow.set(wf, (byWorkflow.get(wf) || 0) + billed);
    events.push({ t: j.started_at, day, wf: wf.slice(0, 24), jn: (j.name || '').slice(0, 28), mins, m, billed });
  }
}

console.log('=== billing estimate for cycle window', since.slice(0,10), '→', untilArg.slice(0,10), '===');
console.log('runs:', total.runs, 'jobs:', total.jobs);
console.log('Linux billed minutes (1x):', total.linuxBilled);
console.log('Windows billed minutes (raw*2):', total.windowsBilled);
console.log('macOS billed minutes (raw*10):', total.macosBilled);
const grand = total.linuxBilled + total.windowsBilled + total.macosBilled;
console.log('TOTAL BILLED MINUTES ≈', grand, '/ free plan monthly included: 2000');
console.log('--- by day ---');
for (const [d, v] of [...byDay.entries()].sort()) console.log(d, v);
console.log('--- by workflow ---');
for (const [w, v] of [...byWorkflow.entries()].sort((a,b)=>b[1]-a[1])) console.log(w, v);
console.log('--- startup-dead jobs excluded (0 steps):', total.startupDeadJobs);
console.log('--- chronological cumulative (Dec 1 anchor) — where 2000 line crossed ---');
let cum = 0;
for (const e of events.sort((a,b) => a.t < b.t ? -1 : 1)) {
  cum += e.billed;
  if (cum >= 1800 && cum <= 2300) console.log(e.t, 'cum=', cum, '|', e.wf, '|', e.jn, '|', e.billed + 'm');
}
console.log('final cumulative (Dec1→now):', cum);
