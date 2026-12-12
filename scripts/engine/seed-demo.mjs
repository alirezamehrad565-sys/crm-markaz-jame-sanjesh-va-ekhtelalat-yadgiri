/* سید دموی نمایشی — دادهٔ کاملاً نمایشی برای ارائه (مرحلهٔ ۶ رودمپ ارائه 1.30)
 *
 * قرارداد مصرف‌کننده‌ها (scripts/engine/engine.mjs + scripts/desktop/build-installer-runtime.mjs):
 *   seedDemo(dbPath) -> { usersCreated, ... } — کلید usersCreated پایدار می‌ماند؛ بقیهٔ کلیدها افزودهٔ این موج‌اند.
 *
 * فقط دادهٔ نمایشی: هیچ دادهٔ تست واقعی این‌جا سید نمی‌شود. پاک‌سازی دادهٔ تستِ «واقعی» محیط
 * تولید فقط از راه رویهٔ دستی دیپلوی مالک (سند 1.28.16) انجام می‌شود — این اسکریپت هیچ
 * ربطی به محیط تولید ندارد و هرگز نباید با مسیر دادهٔ تولید اجرا شود.
 *
 * محتوا:
 *   1) سه کاربر نمایشی (مدیر/منشی/درمانگر — رمز 1234) — بدون تغییر از موج‌های پیش
 *   2) شش کودک چندسن (۶/۸/۹/۱۰/۱۲/۱۴ سال) با تاریخ تولد واقع‌نما؛ نام‌ها با پیشوند
 *      «نمونه — » شروع می‌شود تا دادهٔ دمو در هر فهرستی از دادهٔ زنده قابل‌تشخیص باشد.
 *   3) تاریخچهٔ پنج‌هفته‌ای arcade_results برای هر کودک در سه بازی
 *      (چراغ واکنش، مسیر پیوند، شمارش مکعب‌ها) با روند بهبود تدریجی — هم‌شکل
 *      اسکیمای src/domain/games/arcade-schema.ts (سقف cb_*≤11 و tr_steps_total≤40 و
 *      srt_rounds≤4 دور) و هم‌شکل جریان واقعی ذخیرهٔ نتیجه در src/domain/games/service.ts
 *      (metrics_version='1'، قالب created_at هم‌ارز datetime('now')).
 *   4) فینانس واقع‌نما: یک بودجه، سه فاکتور تومان (یکی با حذف نرم = «ابطال‌شده»)،
 *      یک کمک خانواده و چهار ردیف حضور غیاب پرسنل (جدول staff_attendance).
 *   5) صفر مایگریشن: فقط جدول‌های موجود در migrations/*.sql پر می‌شوند.
 *
 * سازنده‌های خالص (demoChildren / demoArcadeRows / demoFinanceRows) جدا از seedDemo
 * خروجی می‌دهند تا آزمون‌ها و e2e دقیقاً همان شکل ردیف‌ها را مصرف کنند.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
// الگوی apply-migrations.mjs: بارگذاری node:sqlite از createRequire تا در ویتست هم لود شود
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
import { REPO_ROOT, d1SqlitePath } from './engine-paths.mjs';

const DEMO_PASSWORD = '1234';
const PBKDF2_ITERATIONS = 25_000;
const SALT_BYTES = 16;
const DERIVED_BITS = 256;

const DAY_MS = 24 * 3600 * 1000;
const AVG_YEAR_DAYS = 365.2425;
const WEEK_COUNT = 5; // پنج هفتهٔ تاریخچه (قدیمی‌ترین ردیف ۵ هفته پیش)
const METRICS_VERSION = '1';

function hashPassword(password) {
  const salt = randomBytes(SALT_BYTES);
  const hash = pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, DERIVED_BITS / 8, 'sha256');
  const b64 = (buf) => buf.toString('base64');
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64(salt)}$${b64(hash)}`;
}

const DEMO_USERS = [
  { id: '30000000-0000-4000-8000-000000000301', email: 'manager@demo.local', full_name: 'مدیر مرکز نمونه', role: 'manager', username: 'manager' },
  { id: '30000000-0000-4000-8000-000000000302', email: 'secretary@demo.local', full_name: 'منشی مرکز نمونه', role: 'secretary', username: 'secretary' },
  { id: '30000000-0000-4000-8000-000000000303', email: 'therapist@demo.local', full_name: 'درمانگر مرکز نمونه', role: 'therapist', username: 'therapist' },
];

export const MANAGER_DEMO_ID = DEMO_USERS[0].id;

/* مهر زمانی هم‌قالب datetime('now') در SQLite — «YYYY-MM-DD HH:MM:SS» — تا ترتیب
   رشته‌ای created_at بین ردیف‌های سید و ردیف‌های واقعی یک‌دست بماند. */
function sqliteStamp(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

/* تاریخ تولد «سن هدف منهای چهارده روز» تا age_years در بدو سید درست و تا یازده ماه پایدار بماند */
export function demoBirthDate(ageYears, nowMs = Date.now()) {
  return new Date(nowMs - (ageYears * AVG_YEAR_DAYS + 14) * DAY_MS).toISOString().slice(0, 10);
}

function ageOf(birthDate, nowMs) {
  return Math.floor((nowMs - Date.parse(`${birthDate}T00:00:00Z`)) / (AVG_YEAR_DAYS * DAY_MS));
}

/* شش کودک نمایشی چندسن — پوشش باندهای سنی نردبان دمو (band4_6 / band7_12 / band13_15) */
export function demoChildren(nowMs = Date.now()) {
  const rows = [
    { seq: 1, first: 'نمونه — آرش', gender: 'male', age: 6, grade: 'اول', school: 'kindergarten', guardian: 'ولی نمایشی آرش (پدر)' },
    { seq: 2, first: 'نمونه — باران', gender: 'female', age: 8, grade: 'سوم', school: 'school', guardian: 'ولی نمایشی باران (مادر)' },
    { seq: 3, first: 'نمونه — سپهر', gender: 'male', age: 9, grade: 'چهارم', school: 'school', guardian: 'ولی نمایشی سپهر (پدر)' },
    { seq: 4, first: 'نمونه — نگار', gender: 'female', age: 10, grade: 'پنجم', school: 'school', guardian: 'ولی نمایشی نگار (مادر)' },
    { seq: 5, first: 'نمونه — کیان', gender: 'male', age: 12, grade: 'هفتم', school: 'school', guardian: 'ولی نمایشی کیان (پدر)' },
    { seq: 6, first: 'نمونه — ترانه', gender: 'female', age: 14, grade: 'نهم', school: 'school', guardian: 'ولی نمایشی ترانه (مادر)' },
  ];
  return rows.map((r) => {
    const birth_date = demoBirthDate(r.age, nowMs);
    return {
      child_seq: r.seq,
      id: `50000000-0000-4000-8000-0000000005${String(10 + r.seq)}`,
      national_id: `500001${String(2000 + r.seq)}`, // ده‌رقمیِ نمایشی — بررسی اعتبار کد ملی فقط در مسیر API است، سید مستقیم است
      first_name: r.first,
      last_name: 'خانوادهٔ دمو',
      birth_date,
      gender: r.gender,
      grade: r.grade,
      school_kind: r.school,
      guardian_name: r.guardian,
      guardian_relation: r.gender === 'male' ? 'پدر' : 'مادر',
      guardian_phone: `09120000${String(500 + r.seq)}`,
      age_years: ageOf(birth_date, nowMs),
      age_target: r.age,
    };
  });
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round10 = (v) => Math.round(v / 10) * 10;

/* پایهٔ توانایی هر سن — همان چیزی که روند پنج‌هفته‌ای روی آن بهبود می‌کند */
function ageBase(age) {
  return {
    srt_median_ms: 1250 - 40 * Math.min(9, age - 6), // ۶ سالگی 1250 تا ۱۴ سالگی 930
    trail_steps: 16 + Math.floor(age / 2),
    trail_wrong: 9 - Math.floor(age / 4),
    cb_correct: 2 + Math.floor(age / 2.5),
    cb_level: 1 + Math.floor(age / 2.5),
  };
}

/* ردیف‌های arcade_results — شکل ردیف = ستون‌های جدول (migration 0147) + child_seq برای مصرف‌کنندهٔ تست.
   روند: هر هفته کمی بهتر (median کمتر، خطا کمتر، درست‌های شمارش بیشتر). */
export function demoArcadeRows(nowMs = Date.now()) {
  const children = demoChildren(nowMs);
  const rows = [];
  let seq = 0;
  const nextId = () => `60000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
  for (const child of children) {
    const base = ageBase(child.age_target);
    for (let w = 0; w < WEEK_COUNT; w += 1) {
      // هفتهٔ w: (WEEK_COUNT - w) هفته پیش — ساعت‌های متفاوت هر بازی برای ترتیب قطعی
      const dayMs = nowMs - (WEEK_COUNT - w) * 7 * DAY_MS;
      const hours = { 'alertness-fa': 9, 'trail-fa': 10, 'counting-boxes-fa': 11 };

      // ۱) چراغ واکنش — median رو به پایین (بهتر)، srt_rounds دو دور در هفته‌های اول و سه دور بعد
      {
        const median = round10(base.srt_median_ms * (1 - 0.05 * w));
        const omissions = Math.max(0, 5 - w - Math.floor(child.age_target / 6));
        const roundCount = w < 2 ? 2 : 3;
        const level = clamp(1 + Math.floor(child.age_target / 3) + Math.floor(w / 2), 1, 11);
        rows.push({
          child_seq: child.child_seq,
          child_id: child.id,
          id: nextId(),
          group_id: `demo-${child.child_seq}-alertness-w${w + 1}`,
          game_slug: 'alertness-fa',
          activity_index: null,
          end_state: 'completed',
          duration_ms: 120000 + w * 8000,
          score_raw: w >= 2 ? 3 : 2,
          age_years: child.age_years,
          level_index: level,
          created_at: sqliteStamp(dayMs + hours['alertness-fa'] * 3600 * 1000 + child.child_seq * 60 * 1000),
          metrics: {
            srt_median_ms: median,
            srt_fastest_ms: Math.max(20, Math.round(median * 0.85)),
            srt_omissions: omissions,
            srt_trials: 40,
            srt_omission_rate: Math.round((omissions / 40) * 100) / 100,
            srt_rounds: Array.from({ length: roundCount }, (r, i) => ({
              median_ms: clamp(median + (i - 1) * 40, 80, 3000),
              fastest_ms: clamp(Math.round((median + (i - 1) * 40) * 0.85), 20, 3000),
              count: 20,
              omissions: Math.max(0, omissions - i)
            })),
            stars: w >= 2 ? 3 : 2,
            passed: 1,
          },
        });
      }

      // ۲) مسیر پیوند — گام بیشتر (تا سقف ۴۰) و خطای کمتر
      {
        const steps = Math.min(40, base.trail_steps + 3 * w);
        const wrong = Math.max(1, base.trail_wrong - w);
        const level = clamp(1 + Math.floor(child.age_target / 3) + Math.floor(w / 2), 1, 11);
        rows.push({
          child_seq: child.child_seq,
          child_id: child.id,
          id: nextId(),
          group_id: `demo-${child.child_seq}-trail-w${w + 1}`,
          game_slug: 'trail-fa',
          activity_index: null,
          end_state: 'completed',
          duration_ms: 150000 + w * 9000,
          score_raw: w >= 2 ? 3 : 2,
          age_years: child.age_years,
          level_index: level,
          created_at: sqliteStamp(dayMs + hours['trail-fa'] * 3600 * 1000 + child.child_seq * 60 * 1000),
          metrics: {
            tr_wrong_taps: wrong,
            tr_long_pauses: Math.max(0, 3 - w),
            tr_steps_total: steps,
            stars: w >= 2 ? 3 : 2,
            passed: 1,
          },
        });
      }

      // ۳) شمارش مکعب‌ها — درست‌های بیشتر (سقف ۱۱) و cb_detail هم‌شکل normalizeDetail کلاینت
      {
        const correct = clamp(base.cb_correct + w, 1, 11);
        const rounds = clamp(correct + 2, 3, 11);
        const level = clamp(base.cb_level + w, 1, 11);
        const detail = Array.from({ length: rounds }, (d, i) => {
          const l = clamp(level - (i % 2), 1, 11);
          const u = 2 + l; // جعبه‌های هدف
          const ok = i < correct; // همان تعدادِ cb_correct دور درست
          const a = ok ? u : Math.max(0, u - 1);
          return { l, u, a, ok, rt: Math.max(200, 3400 - 180 * w - i * 60) };
        });
        rows.push({
          child_seq: child.child_seq,
          child_id: child.id,
          id: nextId(),
          group_id: `demo-${child.child_seq}-counting-w${w + 1}`,
          game_slug: 'counting-boxes-fa',
          activity_index: null,
          end_state: 'completed',
          duration_ms: 180000 + w * 7000,
          score_raw: correct,
          age_years: child.age_years,
          level_index: level,
          created_at: sqliteStamp(dayMs + hours['counting-boxes-fa'] * 3600 * 1000 + child.child_seq * 60 * 1000),
          metrics: {
            cb_correct: correct,
            cb_rounds: rounds,
            cb_blocks: detail.reduce((s, d) => s + d.u, 0),
            cb_level: level,
            cb_detail: detail,
          },
        });
      }
    }

    // یک ردیف «نیمه‌کاره» واقع‌نما برای بزرگ‌ترین کودک در هفتهٔ دوم — گزارش completed/abandoned صادق بماند
    if (child.child_seq === 6) {
      rows.push({
        child_seq: child.child_seq,
        child_id: child.id,
        id: nextId(),
        group_id: `demo-6-trail-abandoned-w2`,
        game_slug: 'trail-fa',
        activity_index: null,
        end_state: 'abandoned',
        duration_ms: 45000,
        score_raw: null,
        age_years: child.age_years,
        level_index: 4,
        created_at: sqliteStamp(nowMs - 3 * 7 * DAY_MS + 12 * 3600 * 1000),
        metrics: { tr_wrong_taps: 5, tr_long_pauses: 2, tr_steps_total: 14, stars: 0, passed: 0 },
      });
    }
  }
  return rows;
}

/* فینانس و حضور نمایشی — ستون‌ها عیناً از migrations/0073_finance.sql و 0046/0007 */
export function demoFinanceRows(nowMs = Date.now()) {
  const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);
  const invoices = [
    { seq: 1, title: 'اجاره مک نمایشی — آبان', amount: 18_000_000, category: 'اجاره', description: 'فاکتور نمایشی اجاره ماهانه مرکز', daysAgo: 34, deleted: false },
    { seq: 2, title: 'ملزومات درمانی نمایشی', amount: 4_500_000, category: 'ملزومات', description: 'خرید نمایشی لوازم مصرفی اتاق درمان', daysAgo: 19, deleted: false },
    { seq: 3, title: 'فاکتور نمایشی ابطال‌شده', amount: 2_200_000, category: 'خدمات', description: 'این فاکتور عمداً حذف نرم شده تا وضعیت ابطال در دمو دیده شود', daysAgo: 9, deleted: true },
  ];
  return {
    invoices: invoices.map((inv) => ({
      id: `70000000-0000-4000-8000-00000000070${inv.seq}`,
      title: inv.title,
      amount: inv.amount,
      invoice_date: ymd(nowMs - inv.daysAgo * DAY_MS),
      category: inv.category,
      description: inv.description,
      deleted_at: inv.deleted ? sqliteStamp(nowMs - (inv.daysAgo - 2) * DAY_MS) : null,
    })),
    budget: {
      id: '70000000-0000-4000-8000-000000000751',
      title: 'بودجه نمایشی مرکز',
      amount: 120_000_000,
      period_from: ymd(nowMs - 60 * DAY_MS),
      period_to: ymd(nowMs + 60 * DAY_MS),
      notes: 'بودجهٔ دموی دو ماهه — فقط نمایشی',
    },
    donation: {
      id: '70000000-0000-4000-8000-000000000761',
      donor_name: 'خانوادهٔ نمایشی باران',
      amount: 2_000_000,
      donation_date: ymd(nowMs - 12 * DAY_MS),
      student_seq: 2,
      note: 'کمک نمایشی خانواده برای تجهیزات بازی‌درمانی',
    },
    attendance: [0, 1, 2, 3].map((i) => ({
      id: `80000000-0000-4000-8000-00000000080${i + 1}`,
      staff_seq: i === 1 ? 2 : i === 2 ? 3 : 1, // مدیر/منشی/درمانگر
      date: ymd(nowMs - (i + 1) * DAY_MS),
      status: ['present', 'late', 'present', 'leave'][i],
      note: i === 1 ? 'نمونه: ورود با تأخیر' : i === 3 ? 'نمونه: مرخصی ساعتی' : null,
    })),
  };
}

export function seedDemo(dbPath) {
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  const nowMs = Date.now();

  db.prepare(`INSERT INTO settings (key, value) VALUES ('clinic_name', ?)
              ON CONFLICT(key) DO NOTHING`).run(JSON.stringify('مرکز نمونه'));
  db.prepare(`INSERT INTO settings (key, value) VALUES ('sys_auth_secret', ?)
              ON CONFLICT(key) DO NOTHING`).run(JSON.stringify(`demo-${randomBytes(24).toString('hex')}`));

  const insertUser = db.prepare(`INSERT OR IGNORE INTO staff (id, email, full_name, role, active, username, password_hash)
    VALUES (?, ?, ?, ?, 1, ?, ?)`);
  let usersCreated = 0;
  for (const u of DEMO_USERS) {
    const r = insertUser.run(u.id, u.email, u.full_name, u.role, u.username, hashPassword(DEMO_PASSWORD));
    usersCreated += Number(r.changes);
  }
  db.prepare(`UPDATE staff SET active = 1 WHERE id IN (${DEMO_USERS.map(() => '?').join(',')})`)
    .run(...DEMO_USERS.map((u) => u.id));

  db.prepare(`INSERT OR IGNORE INTO schools (id, name, kind, active) VALUES (?, ?, 'school', 1)`)
    .run('40000000-0000-4000-8000-000000000401', 'دبستان نمونه');
  db.prepare(`INSERT OR IGNORE INTO schools (id, name, kind, active) VALUES (?, ?, 'kindergarten', 1)`)
    .run('40000000-0000-4000-8000-000000000402', 'مهدکودک نمونه');

  const insertStudent = db.prepare(`INSERT OR IGNORE INTO students
    (id, national_id, first_name, last_name, birth_date, gender, grade, school_id, guardian_name, guardian_relation, guardian_phone, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`);
  // دو فیکسچر قدیمی سید با پیشوند «نمونه — » mark می‌شوند تا در محیط ارائه هیچ ردیف غیرنمونه‌ای نماند
  // (شناسه‌ها دست‌نخورده — سازگاری با قراردادهای قدیمی) — موج 1.30.0
  insertStudent.run('50000000-0000-4000-8000-000000000501', '5000010101', 'نمونه — امیر', 'رضایی', null, 'male', 'سه', '40000000-0000-4000-8000-000000000401', 'ولی نمایشی امیر (پدر)', 'پدر', '09121110501');
  insertStudent.run('50000000-0000-4000-8000-000000000502', '5000010102', 'نمونه — سارا', 'محمدی', null, 'female', 'چهارم', '40000000-0000-4000-8000-000000000401', 'ولی نمایشی سارا (مادر)', 'مادر', '09121110502');

  const children = demoChildren(nowMs);
  let childrenCreated = 0;
  for (const child of children) {
    const r = insertStudent.run(
      child.id, child.national_id, child.first_name, child.last_name, child.birth_date,
      child.gender, child.grade,
      child.school_kind === 'kindergarten' ? '40000000-0000-4000-8000-000000000402' : '40000000-0000-4000-8000-000000000401',
      child.guardian_name, child.guardian_relation, child.guardian_phone
    );
    childrenCreated += Number(r.changes);
  }
  // دو کودک قدیمی سید هم تاریخ تولد نمایشی بگیرند تا نمای سن‌محور خالی نماند
  db.prepare(`UPDATE students SET birth_date = ? WHERE id = ?`).run(demoBirthDate(7, nowMs), '50000000-0000-4000-8000-000000000501');
  db.prepare(`UPDATE students SET birth_date = ? WHERE id = ?`).run(demoBirthDate(9, nowMs), '50000000-0000-4000-8000-000000000502');

  // ─── تاریخچهٔ چندهفته‌ای arcade_results ───
  const insertResult = db.prepare(`INSERT OR IGNORE INTO arcade_results
    (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const arcadeRows = demoArcadeRows(nowMs);
  let resultsCreated = 0;
  for (const row of arcadeRows) {
    const r = insertResult.run(
      row.id, row.group_id, row.child_id, row.game_slug, row.activity_index, row.end_state,
      row.duration_ms, row.score_raw, row.age_years, JSON.stringify(row.metrics), METRICS_VERSION,
      row.created_at, row.created_at
    );
    resultsCreated += Number(r.changes);
  }

  // ─── فینانس نمایشی ───
  const fin = demoFinanceRows(nowMs);
  const insertBudget = db.prepare(`INSERT OR IGNORE INTO finance_budgets
    (id, title, amount, period_from, period_to, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  insertBudget.run(fin.budget.id, fin.budget.title, fin.budget.amount, fin.budget.period_from, fin.budget.period_to, fin.budget.notes, MANAGER_DEMO_ID);

  const insertInvoice = db.prepare(`INSERT OR IGNORE INTO finance_invoices
    (id, title, amount, invoice_date, category, description, created_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  let invoicesCreated = 0;
  for (const inv of fin.invoices) {
    const r = insertInvoice.run(inv.id, inv.title, inv.amount, inv.invoice_date, inv.category, inv.description, MANAGER_DEMO_ID, inv.deleted_at);
    invoicesCreated += Number(r.changes);
  }

  const donationChild = children.find((c) => c.child_seq === fin.donation.student_seq);
  db.prepare(`INSERT OR IGNORE INTO finance_donations
    (id, donor_name, amount, donation_date, student_id, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(fin.donation.id, fin.donation.donor_name, fin.donation.amount, fin.donation.donation_date, donationChild ? donationChild.id : null, fin.donation.note, MANAGER_DEMO_ID);

  const insertAttendance = db.prepare(`INSERT OR IGNORE INTO staff_attendance
    (id, staff_id, date, status, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  let attendanceCreated = 0;
  for (const att of fin.attendance) {
    const staffId = DEMO_USERS[att.staff_seq - 1].id;
    const r = insertAttendance.run(att.id, staffId, att.date, att.status, att.note, sqliteStamp(nowMs), sqliteStamp(nowMs));
    attendanceCreated += Number(r.changes);
  }

  db.close();
  return {
    usersCreated,
    childrenCreated,
    resultsCreated,
    invoicesCreated,
    attendanceCreated,
    donationsCreated: 1,
    budgetsCreated: 1,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--data-dir');
  const dataDir = i >= 0 ? args[i + 1] : path.join(REPO_ROOT, 'engine-data');
  // اجرای مستقل: اول مایگریشن (idempotent) تا پایگاه تازه هم مستقیم سید شود؛ مصرف‌کننده‌های
  // اصلی (engine.mjs و build-installer-runtime.mjs) خودشان قبل از seedDemo مایگریشن می‌زنند.
  const { applyMigrations } = await import('./apply-migrations.mjs');
  applyMigrations(d1SqlitePath(dataDir));
  const result = seedDemo(d1SqlitePath(dataDir));
  console.log(`[engine] seed نمایشی: ${result.usersCreated} کاربر (manager/secretary/therapist — رمز ۱۲۳۴) · ${result.childrenCreated} کودک چندسن · ${result.resultsCreated} نتیجهٔ چندهفته‌ای · ${result.invoicesCreated} فاکتور · ${result.attendanceCreated} حضور — ${d1SqlitePath(dataDir)}`);
}
