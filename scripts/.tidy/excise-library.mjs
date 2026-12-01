import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const JS = 'public/assets/js';
const blank = /^\s*$/;

const files = {
  [`${JS}/app.js`]: [
    { del: [620, 620], assert: { 620: 'network-library' } },
    { del: [596, 604], assert: { 596: "register('#/library'", 604: "register('#/library/:key'" } },
    { del: [334, 334], assert: { 334: 'updateLibraryBadge()' } },
    { del: [209, 226], assert: { 209: 'P1', 212: '__libRows', 213: 'updateLibraryBadge', 226: blank } },
    { del: [147, 147], assert: { 147: 'nav__badge--library' } },
    { del: [80, 81], assert: { 80: 'بازنشانی ماژول کتابخانه', 81: '#/library' } },
    { rep: [8, 8], text: "import { renderDashboard } from './views/dashboard.js';", assert: { 8: 'libraryCardStats' } },
  ],
  [`${JS}/views/dashboard.js`]: [
    { del: [769, 775], assert: { 769: 'P1', 770: "role === 'manager'", 773: 'loadLibraryCard', 775: blank } },
    { del: [592, 637], assert: { 594: 'function loadLibraryCard', 606: 'function libraryDashboardCard', 637: blank } },
    { del: [575, 591], assert: { 578: 'export function menuBadgeCount', 591: blank } },
    { del: [562, 574], assert: { 562: 'P1', 570: 'export function libraryCardStats', 574: blank } },
    { del: [110, 114], assert: { 110: 'P1', 113: 'loadLibraryCard(libZone', 114: blank } },
  ],
  [`${JS}/global-search.js`]: [
    { del: [406, 437], assert: { 406: 'P1', 408: 'function appendLibrarySection', 436: /^\s*}\s*$/, 437: blank } },
    { del: [399, 403], assert: { 399: 'P1', 401: 'loadLibraryEntryIndex', 403: 'appendLibrarySection', 404: /^\s*}\s*$/ } },
    { del: [239, 244], assert: { 239: 'P1', 240: 'library-entry', 244: /^\s*}\s*$/ } },
    { del: [199, 199], assert: { 199: 'loadLibraryEntryIndex' } },
    { del: [18, 130], assert: { 18: 'P1', 38: 'matchLibraryEntry', 116: 'entryTitleChip', 129: /^}\s*$/, 130: blank } },
  ],
  [`${JS}/clinical-insights.js`]: [
    { rx: [1763, 1763], find: /'کتابخانه'\)/, to: "'بانک تمرین‌ها')", assert: { 1763: "'کتابخانه')" } },
    { rx: [1762, 1762], find: 'کارت پیوسته به کتابخانه — باز کردن پیش‌نمایش', to: 'کارت پیوسته به بانک تمرین‌ها — باز کردن پیش‌نمایش', assert: { 1762: 'پیوسته به کتابخانه' } },
    { del: [1765, 1770], assert: { 1766: 'it.entryKey', 1770: /: null[,;]\s*$/ } },
    { del: [1732, 1732], assert: { 1732: 'entry_key: it.entryKey' } },
    { del: [1069, 1103], assert: { 1069: 'مدخل‌های مرجع', 1072: 'const refContent', 1103: '})();', 1104: /^}\s*$/ } },
  ],
  [`${JS}/plan-cards.js`]: [
    { rep: [201, 201], text: "          c.linkId ? el('span', { class: 'cell-sub' }, 'پیوسته به بانک تمرین‌ها') : null)),", assert: { 201: 'پیوسته به کتابخانه', 205: ': null)),' } },
    { del: [202, 205], assert: { 203: 'c.entryKey' } },
    { rx: [157, 157], find: ', addLibRefBtn)', to: ')', assert: { 157: 'addLibRefBtn' } },
    { del: [144, 153], assert: { 145: 'const addLibRefBtn', 152: "'مرجع کتابخانه')", 153: blank } },
    { del: [83, 83], assert: { 83: 'entryChip,' } },
    { del: [56, 63], assert: { 58: 'const entryChip', 62: ': null;', 63: blank, 55: (l) => !/entryKey|مرجع/.test(l) } },
  ],
  [`${JS}/views/progress-report.js`]: [
    { rep: [765, 771], text: "      return el('div', { class: `pr-cards-line${it.done ? ' is-done' : ''}` }, `${label}${it.text}`);\n    });", assert: { 765: 'const key = entryKeyOf(it)', 767: 'entryTitleChip(it', 771: '});' } },
    { del: [761, 762], assert: { 761: 'P1', 762: 'متن اسنپ‌شات' } },
    { rx: [758, 758], find: ', libJoin = { titles: new Map(), ready: false })', to: ')', assert: { 758: 'function buildPathwaySessionsCard' } },
    { rep: [730, 734], text: '  parts.push(buildPathwaySessionsCard(sessions, period));', assert: { 732: 'const libCache = entryTitleMap()', 734: 'buildPathwaySessionsCard(sessions, period, { titles' } },
    { rep: [537, 540], text: '      const reportRes = await api.get(`/api/clinical-paths/${pathwayId}/report${qs({ from, to })}`);', assert: { 537: 'Promise.all', 539: 'loadLibraryEntryIndex', 540: ']);' } },
    { del: [535, 536], assert: { 535: 'P1' } },
    { del: [10, 10], assert: { 10: 'loadLibraryEntryIndex' } },
  ],
  [`${JS}/views/treatment-plans.js`]: [
    { rep: [277, 288], text: "            ...(s.items ?? []).map((it) => el('span', { class: `path-session__item path-session__item--${it.type}` },\n              SESSION_ITEM_TYPES.find((x) => x.key === it.type)?.label ?? it.type, it.text))))", assert: { 279: '.map((it) => {', 282: 'entryTitleChip(it', 288: '})))' } },
    { rx: [272, 272], find: 'پیوسته به کتابخانه', to: 'پیوسته به بانک تمرین‌ها', assert: { 272: 'پیوسته به کتابخانه' } },
    { rep: [246, 252], text: '    zone.replaceChildren(...buildList(templates, targets, refresh));', assert: { 246: 'P1', 247: 'const libCache', 252: 'buildList(templates, targets, refresh,' } },
    { rep: [229, 234], text: "      const tplRes = await api.get('/api/pathway-templates');", assert: { 229: 'P1', 231: 'Promise.all', 233: 'loadLibraryEntryIndex' } },
    { rx: [260, 260], find: ', libJoin = { titles: new Map(), ready: false })', to: ')', assert: { 260: 'function buildList' } },
    { del: [9, 9], assert: { 9: 'loadLibraryEntryIndex' } },
  ],
  'src/domain/clinical-engine/routes.ts': [
    { rx: [67, 67], find: /,\s*entryKey: it\.entry_key.*\}\)\);\s*$/, to: ' }));', assert: { 67: 'entryKey: it.entry_key' } },
    { del: [60, 61], assert: { 60: 'فرمت کلید مدخل', 61: 'entry_key:' } },
  ],
  'src/domain/clinical-engine/service.ts': [
    { rx: [1460, 1460], find: ', entryKey: it.entryKey', to: '', assert: { 1460: 'entryKey: it.entryKey' } },
    { del: [1112, 1112], assert: { 1112: 'assertLibraryEntryLinksExist(nextItems)' } },
    { del: [1074, 1074], assert: { 1074: 'assertLibraryEntryLinksExist(items)' } },
    { del: [1005, 1005], assert: { 1005: 'assertLibraryEntryLinksExist' } },
    { del: [379, 390], assert: { 379: 'پیوند entry_key', 380: 'async function assertLibraryEntryLinksExist', 389: /^\s*}\s*$/, 390: blank } },
    { del: [361, 361], assert: { 361: 'libraryEntryKeysExist' } },
    { rx: [316, 316], find: /,\s*$/, to: '', assert: { 316: 'linkId,' } },
    { del: [317, 317], assert: { 317: /^\s*entryKey\s*$/ } },
    { del: [310, 311], assert: { 310: 'پیوند مدخل کتابخانه', 311: 'PATHWAY_ITEM_ENTRY_KEY_RE' } },
    { rx: [304, 304], find: '; entryKey?: unknown', to: '', assert: { 304: 'entryKey?: unknown' } },
    { del: [191, 191], assert: { 191: 'libraryEntryKeysExist' } },
    { del: [72, 72], assert: { 72: 'PATHWAY_ITEM_ENTRY_KEY_RE' } },
  ],
  'src/domain/clinical-engine/types.ts': [
    { del: [260, 260], assert: { 260: 'entryKey: string | null' } },
    { del: [191, 191], assert: { 191: 'entryKey: string | null' } },
  ],
  'src/application/api-routing/composition.ts': [
    { rx: [569, 569], find: /,\s*interventionLibrary\b/, to: '', assert: { 569: 'interventionLibrary' } },
    { del: [463, 463], assert: { 463: 'libraryEntryKeysExist' } },
    { del: [252, 252], assert: { 252: 'createInterventionLibraryService' } },
    { del: [174, 174], assert: { 174: 'interventionLibrary: InterventionLibraryService' } },
    { del: [50, 51], assert: { 50: 'createInterventionLibraryService', 51: 'InterventionLibraryService' } },
  ],
  'src/application/api-routing/routes.ts': [
    { del: [229, 229], assert: { 229: 'registerInterventionLibraryRoutes' } },
    { del: [26, 26], assert: { 26: 'registerInterventionLibraryRoutes' } },
  ],
};

const remove = [
  ...['library-content', 'library-feedback', 'library-pick', 'library-skills'].map((n) => `${JS}/${n}.js`),
  `${JS}/views/intervention-library.js`,
  'src/domain/intervention-library',
  ...[
    'build-library-consult.mjs', 'build-library-ui-ts.mjs', 'check-library-content.mjs', 'library-drafts-lint.mjs',
    'library-import.sql', 'library-loop-report-main.mjs', 'library-loop-report.mjs', 'library-smoke.cjs',
    'make-library-charge-0136.mjs', 'make-library-charge-0137.mjs', 'make-library-import-sql.mjs', 'seed-library-drafts.ts',
    'trim-library-comments.py', 'verify-library-import-sql.mjs', 'check-shortdesc-e7.cjs', 'content-audit.mjs',
    'report-content1.mjs', 'report-content2.mjs', 'splice-nested-mutations.py',
  ].map((n) => `scripts/${n}`),
  ...[
    'front-intervention-library-logic', 'front-library-content-logic', 'front-library-dashboard-logic',
    'front-library-feedback-logic', 'front-library-pick-logic', 'front-library-search-logic', 'front-library-skills-logic',
    'library-content-feedback', 'library-import-sql',
  ].map((n) => `src/__tests__/${n}.test.ts`),
  'src/application/__tests__/e2e-intervention-library.test.ts',
  'src/application/__tests__/e2e-pathway-entry-links.test.ts',
  'docs/LIBRARY-FIELDPLAN.md',
  'docs/CONTENT-AUDIT.md',
  'library-drafts',
];

const matches = (line, want) => (want instanceof RegExp ? want.test(line) : typeof want === 'function' ? want(line) : line.includes(want));

const problems = [];
const plans = new Map();
for (const [file, ops] of Object.entries(files)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  for (const op of ops) {
    const [a, b] = op.del ?? op.rep ?? op.rx;
    for (const [n, want] of Object.entries(op.assert ?? {})) {
      if (!matches(lines[Number(n) - 1] ?? '', want)) problems.push(`${file}:${n} ≠ ${want}`);
    }
    if (op.rx) {
      const segment = lines.slice(a - 1, b).join('\n');
      if (typeof op.find === 'string' ? !segment.includes(op.find) : !op.find.test(segment)) problems.push(`${file}:${a} rx ≠ ${op.find}`);
    }
  }
  plans.set(file, { lines, ops });
}
if (problems.length) {
  console.error('ABORT — لنگرها نگرفت:\n' + problems.join('\n'));
  process.exit(1);
}

for (const [file, { lines, ops }] of plans) {
  for (const op of [...ops].sort((x, y) => (y.del ?? y.rep ?? y.rx)[0] - (x.del ?? x.rep ?? x.rx)[0])) {
    const [a, b] = op.del ?? op.rep ?? op.rx;
    if (op.del) lines.splice(a - 1, b - a + 1);
    else if (op.rep) lines.splice(a - 1, b - a + 1, ...op.text.split('\n'));
    else lines.splice(a - 1, b - a + 1, lines.slice(a - 1, b).join('\n').replace(op.find, op.to));
  }
  writeFileSync(file, lines.join('\n'));
}
execFileSync('git', ['rm', '-rq', ...remove]);
console.log(`✓ برش در ${plans.size} فایل انجام شد؛ ${remove.length} مسیر حذف شد`);
