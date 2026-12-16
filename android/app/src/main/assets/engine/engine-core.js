/*
 * هستهٔ موتور محلی «مرکز جامع» — مشترک بین Worker و آزمون Node (موج ۶)
 * D1 روی sql.js + مهاجرت‌های مخزن + سید اولیه + شیم‌های runtime ابر.
 * کد worker/bundle.js حرف‌به‌حرف همان باندل ابر است؛ اینجا فقط محیط ساخته می‌شود.
 */
export function bytesToB64(bytes) {
  var s = ''; var CH = 0x8000;
  for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}
export function b64ToBytes(b64) {
  var s = atob(b64); var out = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
export function tableExists(db, name) {
  var r = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='" + name + "'");
  return !!(r && r[0] && r[0].values && r[0].values.length);
}

export function makeD1(db, onMutate) {
  function conv(v) {
    if (v === undefined) return null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return v;
  }
  function PS(sql, args) { this.sql = sql; this.args = args || []; }
  PS.prototype.bind = function () {
    var a = Array.prototype.slice.call(arguments);
    return new PS(this.sql, a.map(conv));
  };
  PS.prototype._rows = function () {
    var stmt = db.prepare(this.sql);
    try {
      stmt.bind(this.args);
      var out = [];
      while (stmt.step()) out.push(stmt.getAsObject());
      return out;
    } finally { try { stmt.free(); } catch (e) {} }
  };
  PS.prototype._run = function () {
    var stmt = db.prepare(this.sql);
    try { stmt.bind(this.args); stmt.step(); } finally { try { stmt.free(); } catch (e) {} }
    var changes = db.getRowsModified();
    if (changes > 0) onMutate();
    return { changes: changes };
  };
  PS.prototype.all = async function () {
    var results = this._rows();
    // نوشتن با RETURNING از مسیر all می‌گذرد — تغییرات را هم ذخیره کن
    if (db.getRowsModified() > 0) onMutate();
    return { results: results, success: true, meta: { duration: 0, rows_read: results.length, rows_written: 0, changes: 0, last_row_id: null } };
  };
  PS.prototype.first = async function (col) {
    var rows = this._rows();
    if (db.getRowsModified() > 0) onMutate();
    var row = rows[0];
    if (row === undefined || row === null) return null;
    if (col === undefined) return row;
    return row[col] !== undefined ? row[col] : null;
  };
  PS.prototype.run = async function () {
    var r = this._run();
    return { success: true, meta: { duration: 0, changes: Number(r.changes || 0), last_row_id: null } };
  };
  return {
    prepare: function (sql) { return new PS(sql); },
    batch: async function (statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        var out = [];
        for (var i = 0; i < statements.length; i++) {
          var s = statements[i];
          var r = (s instanceof PS) ? s._run() : new PS(s.sql, s.args)._run();
          out.push({ success: true, meta: { duration: 0, changes: Number(r.changes || 0), last_row_id: null } });
        }
        db.exec('COMMIT');
        onMutate();
        return out;
      } catch (err) { try { db.exec('ROLLBACK'); } catch (e) {} throw err; }
    },
    exec: async function (sql) {
      db.exec(sql);
      onMutate();
      return { count: String(sql).split(';').filter(function (x) { return x.trim().length > 0; }).length, duration: 0 };
    },
  };
}

export async function applyMigrations(db, fetchMigrations) {
  const files = await fetchMigrations();
  db.exec("CREATE TABLE IF NOT EXISTS _selfhost_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  function tracked() {
    var r = db.exec('SELECT name FROM _selfhost_migrations');
    var s = {};
    if (r && r[0]) for (var i = 0; i < r[0].values.length; i++) s[r[0].values[i][0]] = 1;
    return s;
  }
  var applied = tracked();
  if (Object.keys(applied).length === 0 && tableExists(db, 'staff')) {
    var now = new Date().toISOString();
    for (var i = 0; i < files.length; i++) {
      var st = db.prepare('INSERT INTO _selfhost_migrations (name, applied_at) VALUES (?, ?)');
      st.bind([files[i].name, now]); st.step(); st.free();
    }
    return { assumed: true };
  }
  for (var j = 0; j < files.length; j++) {
    if (applied[files[j].name]) continue;
    db.exec(files[j].sql);
    var st2 = db.prepare('INSERT INTO _selfhost_migrations (name, applied_at) VALUES (?, ?)');
    st2.bind([files[j].name, new Date().toISOString()]); st2.step(); st2.free();
  }
  return { assumed: false };
}

// ——— سید اولیه — الگوی scripts/engine/seed-demo.mjs ———
export async function pbkdf2Hash(password) {
  var it = 25000;
  var salt = crypto.getRandomValues(new Uint8Array(16));
  var key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: it, hash: 'SHA-256' }, key, 256);
  return 'pbkdf2$' + it + '$' + bytesToB64(salt) + '$' + bytesToB64(new Uint8Array(bits));
}
function run1(db, onMutate, sql, params) {
  var st = db.prepare(sql);
  try { st.bind(params || []); st.step(); } finally { try { st.free(); } catch (e) {} }
  if (db.getRowsModified() > 0 && onMutate) onMutate();
}
function settingGet(db, key) {
  var r = db.exec("SELECT value FROM settings WHERE key='" + key + "'");
  if (!r || !r[0] || !r[0].values.length) return null;
  try { return JSON.parse(r[0].values[0][0]); } catch (e) { return null; }
}
function settingSet(db, onMutate, key, value) {
  run1(db, onMutate, "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [key, JSON.stringify(value)]);
}
export async function seedIfEmpty(db, onMutate) {
  if (tableExists(db, 'staff')) {
    var r = db.exec('SELECT COUNT(*) FROM staff');
    if (r[0] && r[0].values[0][0] > 0) return settingGet(db, 'sys_auth_secret');
  }
  var secret = 'app-' + bytesToB64(crypto.getRandomValues(new Uint8Array(24))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 40);
  if (!tableExists(db, 'settings')) return secret;
  settingSet(db, onMutate, 'clinic_name', 'دفتر درمان');
  settingSet(db, onMutate, 'sys_auth_secret', secret);
  var hash = await pbkdf2Hash('1234');
  var users = [
    ['30000000-0000-4000-8000-000000000301', 'manager@demo.local', 'مدیر مرکز نمونه', 'manager', 'manager'],
    ['30000000-0000-4000-8000-000000000302', 'secretary@demo.local', 'منشی مرکز نمونه', 'secretary', 'secretary'],
    ['30000000-0000-4000-8000-000000000901', 'therapist@demo.local', 'درمانگر مرکز نمونه', 'therapist', 'therapist'],
  ];
  for (var u = 0; u < users.length; u++) {
    run1(db, onMutate, 'INSERT OR IGNORE INTO staff (id, email, full_name, role, active, username, password_hash) VALUES (?, ?, ?, ?, 1, ?, ?)', [users[u][0], users[u][1], users[u][2], users[u][3], users[u][4], hash]);
  }
  run1(db, onMutate, "INSERT OR IGNORE INTO schools (id, name, kind, active) VALUES (?, ?, 'school', 1)", ['40000000-0000-4000-8000-000000000401', 'دبستان نمونه']);
  var students = [
    ['50000000-0000-4000-8000-000000000501', '5000010101', 'امیر', 'رضایی', 'male', 'سه', '40000000-0000-4000-8000-000000000401', 'حسین رضایی', 'پدر', '09121110501'],
    ['50000000-0000-4000-8000-000000000502', '5000010102', 'سارا', 'محمدی', 'female', 'چهارم', '40000000-0000-4000-8000-000000000401', 'مریم محمدی', 'مادر', '09121110502'],
  ];
  for (var si = 0; si < students.length; si++) {
    run1(db, onMutate, 'INSERT OR IGNORE INTO students (id, national_id, first_name, last_name, gender, grade, school_id, guardian_name, guardian_relation, guardian_phone, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)', students[si]);
  }
  var appts = [
    ['2026-12-16T05:30:00.000Z', '2026-12-16T06:15:00.000Z', '50000000-0000-4000-8000-000000000501', 'present', 'جلسهٔ تمرین توجه'],
    ['2026-12-16T06:30:00.000Z', '2026-12-16T07:15:00.000Z', '50000000-0000-4000-8000-000000000502', 'late', 'سنجش تکمیلی درک مطلب'],
    ['2026-12-16T07:30:00.000Z', '2026-12-16T08:15:00.000Z', '50000000-0000-4000-8000-000000000501', 'pending', ''],
    ['2026-12-16T10:00:00.000Z', '2026-12-16T10:45:00.000Z', '50000000-0000-4000-8000-000000000502', 'pending', 'برنامهٔ خانگی را بیاورد'],
    ['2026-12-15T05:30:00.000Z', '2026-12-15T06:15:00.000Z', '50000000-0000-4000-8000-000000000502', 'present', ''],
    ['2026-12-14T05:30:00.000Z', '2026-12-14T06:15:00.000Z', '50000000-0000-4000-8000-000000000501', 'present', ''],
    ['2026-12-14T06:30:00.000Z', '2026-12-14T07:15:00.000Z', '50000000-0000-4000-8000-000000000501', 'absent', 'غیبت بدون اطلاع'],
  ];
  for (var a = 0; a < appts.length; a++) {
    var id = 'demo-apt-' + String(a + 1).padStart(3, '0');
    run1(db, onMutate, "INSERT OR IGNORE INTO appointments (id, staff_id, start_at, end_at, status, note, version, created_by, created_at, updated_at) VALUES (?, '30000000-0000-4000-8000-000000000901', ?, ?, 'scheduled', ?, 1, 'seed-demo', datetime('now'), datetime('now'))", [id, appts[a][0], appts[a][1], appts[a][4]]);
    run1(db, onMutate, 'INSERT OR IGNORE INTO appointment_students (appointment_id, student_id, attendance) VALUES (?, ?, ?)', [id, appts[a][2], appts[a][3]]);
  }
  onMutate();
  return secret;
}

// ——— شیم‌های runtime ابر ———
export function installRuntimeShims(target) {
  try {
    if (!target.process) target.process = {
      env: { NODE_ENV: 'production' }, version: 'v22.0.0', platform: 'browser', argv: [],
      nextTick: function (f) { Promise.resolve().then(f); }, cwd: function () { return '/'; }
    };
    if (!target.Buffer) target.Buffer = {
      byteLength: function (s) { try { return new TextEncoder().encode(String(s)).length; } catch (e) { return String(s).length; } },
      isBuffer: function () { return false; },
      from: function (s) { return new TextEncoder().encode(String(s)); },
      alloc: function (n) { return new Uint8Array(n); }
    };
    if (!target.caches) target.caches = {};
    if (!target.caches.default) target.caches.default = { match: async function () { return undefined; }, put: async function () {} };
  } catch (e) {}
}
