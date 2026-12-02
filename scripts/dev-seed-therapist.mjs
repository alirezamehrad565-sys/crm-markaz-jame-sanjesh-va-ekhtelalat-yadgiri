#!/usr/bin/env node
// بذر دادهٔ نمایشی برای بررسی دستی داشبورد درمانگر روی موتور محلی (فقط توسعه): BASE=http://127.0.0.1:8799 node scripts/dev-seed-therapist.mjs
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

const therapist = await call(null, 'POST', '/api/auth/login', { username: 'therapist', password: '1234' });
const token = therapist.token;
const staffId = therapist.staff.id;

const names = [
  ['آرش', 'کمانگیر'],
  ['بهنام', 'سپهر'],
  ['نازنین', 'راد']
];
let nidCounter = 791000000 + Math.floor(Math.random() * 9000);
const makeNationalId = () => {
  nidCounter += 137;
  let core = String(nidCounter).padStart(9, '8').slice(-9);
  if (core[0] === '0') core = `7${core.slice(1)}`;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(core[i]) * (10 - i);
  const remainder = sum % 11;
  return core + String(remainder < 2 ? remainder : 11 - remainder);
};

const students = [];
for (const [first, last] of names) {
  const s = await call(token, 'POST', '/api/students', {
    national_id: makeNationalId(),
    first_name: first,
    last_name: last,
    gender: 'male',
    grade: 'سوم',
    guardian_name: 'ولی دانش‌آموز',
    guardian_relation: 'father',
    guardian_phone: '09121112233'
  });
  students.push(s.id);
}

const plan = [
  { key: 'past-present', min: -180, students: [students[0]], attendance: 'present' },
  { key: 'past-late', min: -120, students: [students[1]], attendance: 'late' },
  { key: 'past-pending', min: -60, students: [students[2]], attendance: null },
  { key: 'now', min: -15, students: [students[0]], attendance: null },
  { key: 'next', min: 120, students: [students[1]], attendance: null },
  { key: 'group', min: 180, students: [students[0], students[1], students[2]], attendance: null }
];
const made = [];
for (const p of plan) {
  const a = await call(token, 'POST', '/api/appointments', { staff_id: staffId, ...iso(p.min), students: p.students.map((id) => ({ student_id: id })) });
  made.push({ ...p, id: a.id });
  if (p.attendance) await call(token, 'PATCH', `/api/attendance/${a.id}/${p.students[0]}`, { status: p.attendance });
}

const attention = await call(token, 'GET', '/api/dashboard/attention');
console.log(JSON.stringify({ staffId, students, appointments: made.map((m) => m.key), missingNotes: attention.missingNotes, pendingSurveys: attention.pendingSurveys }, null, 2));
