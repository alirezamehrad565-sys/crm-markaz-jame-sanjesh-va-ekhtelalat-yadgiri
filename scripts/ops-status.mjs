#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// وضعیت GitHub Actions و توکن Cloudflare را از .env می‌خواند؛ فقط نام و وضعیت چاپ می‌شود، هرگز مقدار راز
// مصرف: node scripts/ops-status.mjs <owner/repo> runs [sha] | secrets | cf-verify | rerun <runId> | jobs <runId>
const [, , repo, cmd = 'runs', arg] = process.argv;
if (!repo?.includes('/')) {
  console.error('مصرف: node scripts/ops-status.mjs <owner/repo> runs [sha] | secrets | cf-verify | rerun <runId> | jobs <runId>');
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(join(fileURLToPath(import.meta.url), '..', '..', '.env'), 'utf8')
    .split('\n')
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()])
);

const ghHeaders = {
  Authorization: `Bearer ${env.GH_TOKEN}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28'
};
const gh = async (path, init = {}) => {
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, { ...init, headers: ghHeaders });
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} → HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
};

if (cmd === 'runs') {
  const { workflow_runs: runs } = await gh(`/actions/runs?per_page=${arg ? 30 : 12}`);
  for (const run of runs) {
    if (arg && !run.head_sha.startsWith(arg)) continue;
    console.log(
      [run.id, run.name, run.event, run.status, run.conclusion ?? '-', run.head_sha.slice(0, 7), run.created_at, run.html_url].join(' | ')
    );
  }
} else if (cmd === 'jobs') {
  const { jobs } = await gh(`/actions/runs/${arg}/jobs?per_page=50`);
  for (const job of jobs) {
    console.log(`${job.name} | ${job.status} | ${job.conclusion ?? '-'}`);
    for (const step of job.steps ?? []) if (step.conclusion && step.conclusion !== 'success' && step.conclusion !== 'skipped') {
      console.log(`  ↳ ${step.name} → ${step.conclusion}`);
    }
  }
} else if (cmd === 'secrets') {
  const list = async (label, path) => {
    try {
      const data = await gh(path);
      for (const s of data.secrets ?? []) console.log(`${label} | ${s.name} | به‌روزرسانی ${s.updated_at}`);
    } catch (error) {
      console.log(`${label} | خطا: ${error.message}`);
    }
  };
  await list('repo', '/actions/secrets?per_page=100');
  await list('production', '/environments/production/secrets?per_page=100');
} else if (cmd === 'cf-verify') {
  // توکن‌های مالک‌حساب (پیشوند cfat_) روی endpoint توکن کاربر «نامعتبر» می‌شوند؛ تأیید فقط در سطح حساب معتبر است
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/tokens/verify`, {
    headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }
  });
  const data = await res.json();
  console.log(`success=${data.success} status=${data.result?.status} expires=${data.result?.expires_on ?? '-'} id=${data.result?.id ?? '-'} errors=${JSON.stringify(data.errors ?? [])}`);
} else if (cmd === 'rerun') {
  await gh(`/actions/runs/${arg}/rerun`, { method: 'POST' });
  console.log(`اجرای دوبارهٔ run ${arg} درخواست شد`);
} else {
  console.error(`فرمان ناشناخته: ${cmd}`);
  process.exit(1);
}
