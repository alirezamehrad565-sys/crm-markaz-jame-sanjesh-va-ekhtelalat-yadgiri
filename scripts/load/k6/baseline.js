import http from 'k6/http';
import { check } from 'k6';

const BASE = __ENV.BASE_URL || 'http://127.0.0.1:8787';
const USERNAME = __ENV.LOAD_USER || 'manager';
const PASSWORD = __ENV.LOAD_PASS || '1234';

function tehranYmd(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400_000 + 3.5 * 3600_000);
  return d.toISOString().slice(0, 10);
}

const TODAY = tehranYmd(0);

const SUMMARY_FROM = tehranYmd(-1);
const SUMMARY_TO = tehranYmd(0);
const SUMMARY_30D_FROM = tehranYmd(-29);
const SUMMARY_30D_TO = tehranYmd(0);

export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(50)', 'p(95)', 'p(99)'],

  scenarios: {
    health: {
      executor: 'constant-arrival-rate',
      rate: 20,
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 10,
      maxVUs: 20,
      exec: 'healthScenario',
    },

    login: {
      executor: 'constant-arrival-rate',
      rate: 2,
      timeUnit: '1s',
      duration: '30s',
      startTime: '5s',
      preAllocatedVUs: 4,
      maxVUs: 8,
      exec: 'loginScenario',
    },

    dashboard_summary: {
      executor: 'constant-arrival-rate',
      rate: 8,
      timeUnit: '1s',
      duration: '40s',
      startTime: '10s',
      preAllocatedVUs: 8,
      maxVUs: 24,
      exec: 'summaryScenario',
    },
    dashboard_today: {
      executor: 'constant-arrival-rate',
      rate: 8,
      timeUnit: '1s',
      duration: '40s',
      startTime: '10s',
      preAllocatedVUs: 8,
      maxVUs: 24,
      exec: 'todayScenario',
    },
    reports: {
      executor: 'constant-arrival-rate',
      rate: 4,
      timeUnit: '1s',
      duration: '40s',
      startTime: '10s',
      preAllocatedVUs: 4,
      maxVUs: 12,
      exec: 'reportsScenario',
    },

    dashboard_summary_30d: {
      executor: 'constant-arrival-rate',
      rate: 1,
      timeUnit: '1s',
      duration: '20s',
      startTime: '10s',
      preAllocatedVUs: 2,
      maxVUs: 4,
      exec: 'summary30dScenario',
    },
  },

  thresholds: {
    'http_req_failed{scenario:health}': [{ threshold: 'rate<0.02', abortOnFail: false }],
    'http_req_failed{scenario:login}': [{ threshold: 'rate<0.02', abortOnFail: false }],
    'http_req_failed{scenario:dashboard_summary}': [{ threshold: 'rate<0.02', abortOnFail: false }],
    'http_req_failed{scenario:dashboard_today}': [{ threshold: 'rate<0.02', abortOnFail: false }],
    'http_req_failed{scenario:reports}': [{ threshold: 'rate<0.02', abortOnFail: false }],

    'http_req_duration{scenario:health}': [{ threshold: 'p(95)<60000', abortOnFail: false }],
    'http_req_duration{scenario:login}': [{ threshold: 'p(95)<60000', abortOnFail: false }],
    'http_req_duration{scenario:dashboard_summary}': [{ threshold: 'p(95)<60000', abortOnFail: false }],
    'http_req_duration{scenario:dashboard_today}': [{ threshold: 'p(95)<60000', abortOnFail: false }],
    'http_req_duration{scenario:reports}': [{ threshold: 'p(95)<60000', abortOnFail: false }],
    'http_req_duration{scenario:dashboard_summary_30d}': [{ threshold: 'p(95)<60000', abortOnFail: false }],

    'http_reqs{scenario:health}': [{ threshold: 'count>0', abortOnFail: false }],
    'http_reqs{scenario:login}': [{ threshold: 'count>0', abortOnFail: false }],
    'http_reqs{scenario:dashboard_summary}': [{ threshold: 'count>0', abortOnFail: false }],
    'http_reqs{scenario:dashboard_today}': [{ threshold: 'count>0', abortOnFail: false }],
    'http_reqs{scenario:reports}': [{ threshold: 'count>0', abortOnFail: false }],
    'http_reqs{scenario:dashboard_summary_30d}': [{ threshold: 'count>0', abortOnFail: false }],

    'checks{scenario:health}': [{ threshold: 'rate>0.98', abortOnFail: false }],
    'checks{scenario:login}': [{ threshold: 'rate>0.98', abortOnFail: false }],
    'checks{scenario:dashboard_summary}': [{ threshold: 'rate>0.98', abortOnFail: false }],
    'checks{scenario:dashboard_today}': [{ threshold: 'rate>0.98', abortOnFail: false }],
    'checks{scenario:reports}': [{ threshold: 'rate>0.98', abortOnFail: false }],
    'checks{scenario:dashboard_summary_30d}': [{ threshold: 'rate>0.5', abortOnFail: false }],
  },

  discardResponseBodies: false,
};

export function setup() {
  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ username: USERNAME, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { scenario: 'setup' } }
  );
  check(res, {
    'setup login 200': (r) => r.status === 200,
    'setup token exists': (r) => typeof r.json('data.token') === 'string' && r.json('data.token').length > 20,
  });
  if (res.status !== 200) {
    throw new Error(`setup login failed: ${res.status} ${res.body}`);
  }
  return { token: res.json('data.token') };
}

function authHeaders(token) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  };
}

export function healthScenario() {
  const res = http.get(`${BASE}/health`, { tags: { scenario: 'health' } });
  check(res, {
    'health 200': (r) => r.status === 200,
    'health ok:true': (r) => r.json('ok') === true,
  });
}

export function loginScenario() {
  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ username: USERNAME, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { scenario: 'login' } }
  );
  check(res, {
    'login 200': (r) => r.status === 200,
    'login token exists': (r) => typeof r.json('data.token') === 'string',
  });
}

export function summaryScenario(data) {
  const res = http.get(
    `${BASE}/api/dashboard/summary?from=${SUMMARY_FROM}&to=${SUMMARY_TO}`,
    authHeaders(data.token)
  );
  check(res, { 'summary(2d) 200': (r) => r.status === 200 }, { scenario: 'dashboard_summary' });
}

export function summary30dScenario(data) {
  const res = http.get(
    `${BASE}/api/dashboard/summary?from=${SUMMARY_30D_FROM}&to=${SUMMARY_30D_TO}`,
    authHeaders(data.token)
  );
  check(res, {
    'summary(30d) 200 — پس از رفع تکه‌بندی IN': (r) => r.status === 200,
    'summary(30d) بدنهٔ JSON معتبر': (r) => {
      try { JSON.parse(r.body); return true; } catch { return false; }
    },
  }, {
    scenario: 'dashboard_summary_30d',
  });
}

export function todayScenario(data) {
  const res = http.get(
    `${BASE}/api/dashboard/today?date=${TODAY}`,
    authHeaders(data.token)
  );
  check(res, { 'today 200': (r) => r.status === 200 }, { scenario: 'dashboard_today' });
}

export function reportsScenario(data) {
  const res = http.get(
    `${BASE}/api/reports?from=${SUMMARY_30D_FROM}&to=${SUMMARY_30D_TO}`,
    authHeaders(data.token)
  );
  check(res, { 'reports 200': (r) => r.status === 200 }, { scenario: 'reports' });
}

export default function () {
}
