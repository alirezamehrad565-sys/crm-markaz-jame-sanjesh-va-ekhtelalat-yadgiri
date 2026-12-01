import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { IN_PARAM_CHUNK, inParamChunks, inPlaceholders } from '../core/db/in-chunks';

const SRC = join(__dirname, '..');

const REMAINING_DEBT: Record<string, { count: number; reason: string }> = {
  'domain/exercise-bank/service.ts': {
    count: 15,
    reason: 'عملیات انبوه بانک تمرین‌ها (tag/attach/publish روی شناسه‌های بانک) — تبدیل یکدست در چرخهٔ بعدی ف۶ (۱۹ سایتمانده از پویش ۱.۲۵.۷۲)'
  },
  'domain/student-profile/service.ts': {
    count: 1,
    reason: 'getClassesForStudents — نیازمند حلقهٔ تکه در صدا زننده (ف۶ دنباله)'
  },
  'domain/student-profile/repository.ts': {
    count: 2,
    reason: 'سازنده‌های {sql,params} (tags/assessmentCounts) — تکه‌بندی باید در حلقهٔ صدا زننده باشد، نه در شکل SQL (درس ثبت‌شدهٔ ف۵) — بازآرایی در ف۶ دنباله'
  },
  'core/notify/repository.ts': {
    count: 1,
    reason: 'سازندهٔ {sql,params} ترجیحات اعلان — همان کلاس سازنده‌های student-profile (ف۶ دنباله)'
  }
};

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === '__tests__' || name === 'node_modules' || name === 'board-ui') continue;
      out.push(...walk(p));
    } else if (name.endsWith('.ts')) {
      out.push(p);
    }
  }
  return out;
}

interface Site { rel: string; line: number }

const BOUNDED_SITES: Record<string, number> = {
  'domain/appointment-core/repository.ts': 1,
  'application/backup/service.ts': 2,
  'domain/case-events/service.ts': 4,
  'domain/center-kpi/service.ts': 3,
  'application/cp-content/sync.ts': 1,
  'domain/games/service.ts': 1,
  'application/instance-sync/runner.ts': 1,
  'application/instance-sync/service.ts': 2,
  'domain/ot-engine/service.ts': 1,
  'application/reports/service.ts': 1,
  'application/setup/routes.ts': 1,
  'application/special-needs/service.ts': 1
};

function scanSites(): Site[] {
  const sites: Site[] = [];
  for (const file of walk(SRC)) {
    const rel = relative(SRC, file);
    if (rel === 'core/db/in-chunks.ts') continue;
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/\.map\(\(\)\s*=>\s*'\?'\)/.test(line)) sites.push({ rel, line: i + 1 });
    });
  }
  return sites;
}

function sitesPerFile(sites: Site[]): Record<string, number> {
  const byFile: Record<string, number> = {};
  for (const s of sites) byFile[s.rel] = (byFile[s.rel] ?? 0) + 1;
  return byFile;
}

describe('گیت پویش IN-list — هر سازندهٔ IN یا تکه‌بندی‌شده است یا بدهیِ ثبت‌شده', () => {
  const byFile = sitesPerFile(scanSites());

  test('۱ — شمار سازنده‌های IN هر فایل باید دقیقاً برابر دفتر (تکه‌بندی‌شده + بدهی) باشد', () => {
    const ledger: Record<string, number> = { ...BOUNDED_SITES };
    for (const [f, spec] of Object.entries(REMAINING_DEBT)) ledger[f] = (ledger[f] ?? 0) + spec.count;
    expect(Object.keys(byFile).sort()).toEqual(Object.keys(ledger).sort());
    for (const [f, n] of Object.entries(ledger)) {
      expect(byFile[f] ?? 0, `شمار سازنده‌های ${f} از دفتر منحرف شده — اگر تبدیل شد بدهی را کم کنید، اگر سازندهٔ تازه است ردیف دفتر اضافه کنید`).toBe(n);
    }
  });

  test('۲ — دروازهٔ تکه‌بندی قرارداد ۹۰تایی را حفظ کند (زیر سقف سخت ۱۰۰ D1)', () => {
    expect(IN_PARAM_CHUNK).toBeLessThan(100);
    expect(inParamChunks([1, 2, 3])).toEqual([[1, 2, 3]]);
    expect(inParamChunks(Array.from({ length: 185 }, (_, i) => i)).map((c) => c.length)).toEqual([90, 90, 5]);
    expect(inParamChunks([])).toEqual([]);
    expect(inPlaceholders(3)).toBe('?, ?, ?');
  });

  test('۳ — شمار کل جایگاه‌ها و سهم دو دفتر پایدار است', () => {
    expect(Object.values(byFile).reduce((a, b) => a + b, 0)).toBe(38);
    expect(Object.values(BOUNDED_SITES).reduce((a, b) => a + b, 0)).toBe(19);
    expect(Object.values(REMAINING_DEBT).reduce((a, s) => a + s.count, 0)).toBe(19);
  });
});
