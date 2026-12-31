#!/usr/bin/env node
/* بذر دادهٔ بررسی آموزش مجازی روی موتور محلی (فقط توسعه): BASE=http://127.0.0.1:8799 node scripts/dev-seed-virtual.mjs
   ورود ali/1234 → نوبت مجازی امروز + نوبت حضوری + تمرین + پیوند چت بات → آمار /api/my/virtual-stats پر می‌شود */

const BASE = process.env.BASE ?? 'http://127.0.0.1:8799';

const call = async (token, method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (res.status >= 400) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  return json.data;
};

const iso = (minutesFromNow, durationMin = 45) => {
  const start = new Date(Math.floor(Date.now() / 900_000) * 900_000 + minutesFromNow * 60_000);
  return { start_at: start.toISOString(), end_at: new Date(start.getTime() + durationMin * 60_000).toISOString() };
};

const ali = await call(null, 'POST', '/api/auth/login', { username: 'ali', password: '1234' });
const token = ali.token ?? ali.access_token;
const me = await call(token, 'GET', '/api/me');
const staffId = me.staffId ?? me.id ?? ali.user?.staffId;
console.log('login ok — role:', me.role, '| staffId:', staffId);

const students = await call(token, 'GET', '/api/appointments/my-students');
const st = students[0];
if (!st) throw new Error('دانش‌آموزی برای درمانگر ali نیست — اول seed-dev را بزنید');
console.log('student:', st.firstName, st.lastName, st.id);

/* تمرین برای ارسال ربات */
const ex = await call(token, 'POST', '/api/exercises', {
  title: 'درسنامه مجازی — تمرین روخوانی خانه',
  description: 'برای روز تعطیلی حضوری — با ربات بله ارسال می‌شود.',
  format: 'homework',
  published: true
});

/* پیوند چت بات خانواده‌ها از بیرون ثبت می‌شود:
   npx wrangler d1 execute center-system-db --local --command "INSERT OR IGNORE INTO bot_links (...) SELECT ... FROM students ..." */

/* نوبت مجازی امروز (۶۰ دقیقه بعد) + نوبت حضوری امروز */
const virtual = await call(token, 'POST', '/api/appointments', { ...iso(60), staff_id: staffId, delivery_mode: 'virtual', students: [{ student_id: st.id }], note: 'روز تعطیلی حضوری — جلسهٔ مجازی' });
const plain = await call(token, 'POST', '/api/appointments', { ...iso(180), staff_id: staffId, students: [{ student_id: st.id }] });
console.log('virtual appt:', virtual.appointment?.id ?? virtual.id, '| plain appt:', plain.appointment?.id ?? plain.id);

/* بستهٔ تمرین چسبیده به جلسهٔ مجازی + ارسال */
const apptId = virtual.appointment?.id ?? virtual.id;
const batch = await call(token, 'POST', `/api/students/${st.id}/exercises/batches`, { exercise_ids: [ex.id], appointment_id: apptId, note: 'درسنامهٔ جلسهٔ مجازی امروز' });
console.log('batch:', batch.id, 'appointmentId:', batch.appointmentId);
const sendRes = await fetch(`${BASE}/api/exercises/batches/${batch.id}/send`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}' });
const sendJson = await sendRes.json().catch(() => ({}));
console.log('send:', sendRes.status, JSON.stringify(sendJson.data ?? {}));

/* آمار */
const stats = await call(token, 'GET', `/api/my/virtual-stats?from=${new Date().toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`);
console.log('virtual-stats totals:', JSON.stringify(stats.totals), '| sessions:', stats.sessions.length);
console.log('SEED-VIRTUAL-OK');
