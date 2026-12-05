import { test, expect, type Page, type APIResponse } from '@playwright/test';

// آزمون مرورگری «قطار حساب» (kind تازهٔ mathfacts — mathfacts1@1.0.0) با زنجیرهٔ واقعی
// publish(migration) → prescription → mission → link → صفحهٔ /m/<token> روی موتور واقعی 8791
// (بستهٔ mathfacts1 از مایگریشن 0151 منتشرشده است؛ هدف math_facts با همان مایگریشن به mathfacts1 بسته شده).
//
// همان شکل numcompare-session.spec.ts با سه دکمهٔ گزینه: موتور نشست شاخهٔ generic choice را اجرا می‌کند
// (session.js:1498-1593 — prompt معادله + سه .play-option) و kind قطار (kinds/mathfacts.js) پردهٔ آغاز،
// تمرین دوقدمی و اختتام را می‌سازد. پین نشت و پین ترتیب همان قرارداد: ترتیب سروِشده = ترتیب آرایهٔ بانک
// در مرحلهٔ s1 (service.ts:1280-1296؛ MATHFACTS_STAGE_BANDS.s1=['a'] — ۷ آموزش باند a و سپس ۶ پروب).
// درستی هر آیتم از شناسهٔ واقعی سرو‌شده + بانک مولد (item.correct) تعیین و ضربه با pointerdown واقعی زده می‌شود.

import { MATHFACTS_BANKS } from '../../scripts/make-mathfacts-seed-sql.mjs';

test.use({ viewport: { width: 834, height: 1112 } });

const SCHOOL_ID = '40000000-0000-4000-8000-000000000401'; // seed نمایشی موتور (seed-demo.mjs:46)
const PKG = { id: 'mathfacts1', version: '1.0.0', goal: 'math_facts', mission_ref: 'mathfacts_m1' } as const;
const METRIC_ID = 'accuracy_facts_math';
const STAGE1_TITLE = 'ایستگاه کوچک';
const NEXT_STAGE_TITLE = 'ایستگاه دوم';
const FEEDBACK_OK = 'گرفتی!';

const bank = MATHFACTS_BANKS[0];
const mission = bank.body.missions[0];
const truthById = new Map<string, number>(mission.items.map((it) => [it.id, it.correct]));
// ترتیب موردانتظار مرحلهٔ s1 — آینهٔ itemInStageFor('mathfacts', item, 's1')
const STAGE1_EXPECTED_IDS: string[] = mission.items
  .filter((it) => it.phase === 'probe' || (it.phase === 'train' && it.stim.band === 'a'))
  .map((it) => it.id);
const STAGE1_TRAIN_COUNT = STAGE1_EXPECTED_IDS.filter((id) => id.includes('-train-')).length;

function truthOf(id: string): number {
  const t = truthById.get(id);
  if (t === undefined) throw new Error(`آیتم «${id}» در بانک mathfacts نیست`);
  return t;
}

// تمرین تعاملی kind (kinds/mathfacts.js:84-87): هر دو قدم گزینهٔ درست index=۱ دارند
// («۲ + ۳» از ۴/۵/۱۲ و «۶ − ۲» از ۳/۴/۸)
function practiceTruthOf(badge: string): number {
  if (badge.includes('۱') || badge.includes('۲')) return 1;
  throw new Error(`نشان قدم تمرین شناخته نشد: «${badge}»`);
}

function todayYmd(): string {
  return new Date(Date.now() + 3.5 * 3600 * 1000).toISOString().slice(0, 10); // روز تهران
}

// کد ملی یکتا در هر اجرا با رقم کنترل معتبر — پایگاه موتور ماندگار است و تکرار کد ملی خطای CONFLICT می‌دهد
function makeNationalId(): string {
  const core = String(Math.floor(100000000 + Math.random() * 899999999));
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(core[i]) * (10 - i);
  const rem = sum % 11;
  return core + String(rem < 2 ? rem : 11 - rem);
}

async function dataOf<T>(res: APIResponse, label: string): Promise<T> {
  const body = (await res.json()) as { data?: T; error?: unknown; message?: string };
  if (body?.data === undefined) {
    throw new Error(`${label}: پاسخ بدون data — ${JSON.stringify(body).slice(0, 300)}`);
  }
  return body.data;
}

type ServedItem = {
  id: string;
  phase: string;
  type: string;
  prompt?: string;
  options?: { label: string }[];
  stim?: Record<string, unknown>;
};

type AttemptFeedback = { item_id?: string; recorded?: boolean; phase?: string; correct?: boolean; message?: string };

type Collector = {
  served: ServedItem[];
  nextRawBodies: string[];
  attempts: AttemptFeedback[];
};

function attachCollector(page: Page, token: string): Collector {
  const col: Collector = { served: [], nextRawBodies: [], attempts: [] };
  const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nextRe = new RegExp(`/api/m/${esc}/next-item$`);
  const attemptRe = new RegExp(`/api/m/${esc}/attempts$`);
  page.on('response', (res) => {
    const url = res.url();
    if (nextRe.test(url) && res.request().method() === 'GET') {
      res.text().then((txt) => {
        col.nextRawBodies.push(txt);
        try {
          const j = JSON.parse(txt) as { data?: { item?: ServedItem | null } };
          if (j?.data?.item) col.served.push(j.data.item);
        } catch { /* بدنهٔ ناقص — در پین نشت پوشش داده می‌شود */ }
      }).catch(() => { /* بدنه پس از ناوبری در دسترس نیست */ });
      return;
    }
    if (attemptRe.test(url) && res.request().method() === 'POST') {
      res.json().then((j) => {
        const d = (j as { data?: AttemptFeedback })?.data;
        if (d) col.attempts.push(d);
      }).catch(() => { /* ignore */ });
    }
  });
  return col;
}

const TAP_INIT = { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'touch', isPrimary: true };
const CLICK_INIT = { bubbles: true, cancelable: true, composed: true };

async function driveChildSession(
  page: Page,
  col: Collector,
  opts: { truthOf: (id: string) => number; practiceTruthOf: (badge: string) => number; finishText: string; label: string }
): Promise<void> {
  const stage = page.locator('#play-stage');
  const introBtn = page.locator('#play-stage .play-btn--intro');
  const options = page.locator('#play-stage .play-option');
  const stageBtn = page.locator('#play-stage button.play-btn');
  const deadline = Date.now() + 240_000;
  let lastSig = '';
  while (Date.now() < deadline) {
    if (col.served.length === 0) {
      if ((await introBtn.count()) > 0) {
        if (lastSig !== 'intro') {
          lastSig = 'intro';
          await introBtn.dispatchEvent('click', CLICK_INIT);
          await page.waitForTimeout(300);
        }
        await page.waitForTimeout(150);
        continue;
      }
      const n = await options.count();
      if (n > 0) {
        const badge = ((await page.locator('#play-stage .play-step-badge').first().textContent().catch(() => '')) ?? '').trim();
        const line = ((await page.locator('#play-stage .play-line').first().textContent().catch(() => '')) ?? '').trim();
        const sig = `practice|${badge}|${line}`;
        if (sig !== lastSig) {
          lastSig = sig;
          const idx = opts.practiceTruthOf(badge);
          try {
            await options.nth(idx).dispatchEvent('pointerdown', TAP_INIT);
          } catch { /* بازرندر میان شمارش و ضربه — تیک بعدی */ }
          await page.waitForTimeout(400);
        }
        await page.waitForTimeout(150);
        continue;
      }
      const txt = ((await stage.textContent().catch(() => '')) ?? '').trim().slice(0, 80);
      const sig = `screen|${txt}`;
      if (sig !== lastSig) {
        lastSig = sig;
        await stage.dispatchEvent('pointerdown', TAP_INIT);
      }
      await page.waitForTimeout(200);
      continue;
    }

    const btnCount = await stageBtn.count();
    if (btnCount > 0) {
      const btnTxt = ((await stageBtn.first().textContent().catch(() => '')) ?? '').trim();
      if (!btnTxt.includes(opts.finishText)) {
        await page.waitForTimeout(200);
        continue;
      }
      const sig = 'finish';
      if (lastSig !== sig) {
        lastSig = sig;
        await stageBtn.first().dispatchEvent('click', CLICK_INIT);
        await expect(page.locator('#btn-gate-open'), `${opts.label}: پردهٔ پایان والد پس از اتمام مأموریت`)
          .toBeVisible({ timeout: 20_000 });
        return;
      }
      await page.waitForTimeout(200);
      continue;
    }
    const n = await options.count();
    if (n > 0) {
      const cur = col.served[col.served.length - 1];
      const sig = `item|${cur.id}`;
      if (sig !== lastSig) {
        lastSig = sig;
        const truth = opts.truthOf(cur.id);
        if (!(truth >= 0 && truth < n)) {
          throw new Error(`${opts.label}: گزینهٔ درست آیتم ${cur.id} بیرون از محدوده است (${truth} از ${n})`);
        }
        try {
          await options.nth(truth).dispatchEvent('pointerdown', TAP_INIT);
        } catch { /* بازرندر میان شمارش و ضربه — تیک بعدی */ }
        const clearDeadline = Date.now() + 6000;
        while (Date.now() < clearDeadline && (await options.count()) > 0) await page.waitForTimeout(120);
        await page.waitForTimeout(200);
      }
      await page.waitForTimeout(150);
      continue;
    }
    await page.waitForTimeout(150);
  }
  throw new Error(`${opts.label}: مهلت رانندگی نشست تمام شد — آخرین وضعیت «${lastSig}»`);
}

async function bearerOf(page: Page): Promise<string> {
  const res = await page.context().request.post('/api/auth/login', { data: { username: 'manager', password: '1234' } });
  expect(res.status(), 'ورود API مدیر (قرارداد پین manager/1234)').toBe(200);
  const body = (await res.json()) as { data?: { token?: string } };
  const token = body?.data?.token ?? '';
  expect(token, 'توکن نشست مدیر در پوش data').not.toBe('');
  return token;
}

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

test.describe('قطار حساب (mathfacts) — زنجیرهٔ کامل کودک روی موتور واقعی', () => {

  test('پیوند مأموریت → صفحهٔ کودک با سه دکمه → حل واقعی ۱۳ آیتم مرحلهٔ ۱ → پایان → دروازهٔ والد → تأیید پایبندی → سنجهٔ دقت ۱۰۰٪', async ({ page }) => {
    test.setTimeout(420_000);

    // —— ورود مدیر از رابط واقعی (قرارداد پین ورود: manager/1234)
    await page.goto('/');
    await expect(page.locator('#login-username')).toBeVisible({ timeout: 15_000 });
    await page.fill('#login-username', 'manager');
    await page.fill('#login-password', '1234');
    await page.click('#login-submit');
    await page.waitForURL(/#\/dashboard/, { timeout: 15_000 });

    // —— زنجیرهٔ سرور با API واقعی موتور
    const bearer = await bearerOf(page);
    const api = page.context().request;
    const H = authHeaders(bearer);

    const student = await dataOf<{ id: string }>(await api.post('/api/students', {
      data: {
        national_id: makeNationalId(),
        first_name: 'بازی‌آزمون',
        last_name: `قطارشماره${Date.now().toString(36)}`,
        gender: 'female',
        grade: 'سوم',
        school_id: SCHOOL_ID,
        guardian_name: 'ولی بازی‌آزمون',
        guardian_relation: 'mother',
        guardian_phone: '09121110001'
      },
      headers: H
    }), 'ساخت دانش‌آموز');

    const rx = await dataOf<{ id: string }>(await api.post('/api/games/prescriptions', {
      data: { child_id: student.id, package_id: PKG.id, package_version: PKG.version, goal_id: PKG.goal },
      headers: H
    }), 'تجویز mathfacts1');

    const missionRow = await dataOf<{ id: string }>(await api.post('/api/games/missions', {
      data: { prescription_id: rx.id, mission_ref: PKG.mission_ref, scheduled_for: todayYmd() },
      headers: H
    }), 'زمان‌بندی مأموریت');

    const link = await dataOf<{ jti: string; token: string; url: string; expiresAt: string }>(
      await api.post(`/api/games/missions/${missionRow.id}/link`, { data: {}, headers: H }),
      'صدور پیوند مأموریت');
    expect(link.token, 'توکن پیوند دوضئیتی jti.secret').toMatch(/^[0-9a-f-]{36}\.[0-9a-f]{64}$/);

    // —— صفحهٔ والد پیش از شروع (parent_pre) با متن پیش از بازیِ بانک
    const col = attachCollector(page, link.token);
    const res = await page.goto(`/m/${link.token}`, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ /m').toBe(200);
    await expect(page.locator('#btn-start'), 'دکمهٔ «آمادهٔ شروع هستیم» در حالت parent_pre').toBeVisible({ timeout: 15_000 });
    await expect(page.locator('h1')).toContainText('قطار حساب');
    await expect(page.locator('.pill')).toContainText('حس عدد — قطار حساب');
    const preHtml = await page.content();
    expect(preHtml, 'پین نشت: محتوای parent_pre بدون کلید').not.toContain('correct');

    // —— شروع توسط والد → child_active با نشانه‌گذاری kind قطار حساب
    await page.locator('#btn-start').click();
    await expect(page.locator('#play-root'), 'صحنهٔ بازی کودک پس از شروع').toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#play-root')).toHaveAttribute('data-kind', 'mathfacts');

    const activeHtml = await page.content();
    expect(activeHtml, 'نشان kind در نشانه‌گذاری صفحهٔ کودک').toContain('data-kind="mathfacts"');
    expect(activeHtml, 'پین نشت: محتوای صفحهٔ کودک هیچ رشتهٔ correct ندارد').not.toContain('correct');

    const activeState = await dataOf<{ state: string; playStage?: { id: string; title_fa: string } }>(
      await api.get(`/api/m/${link.token}/state`, { headers: H }), 'وضعیت پس از شروع');
    expect(activeState.state, 'وضعیت پس از شروع child_active است').toBe('child_active');
    expect(activeState.playStage?.id, 'مرحلهٔ جاری s1 است').toBe('s1');
    expect(activeState.playStage?.title_fa, `عنوان مرحلهٔ ۱ «${STAGE1_TITLE}»`).toBe(STAGE1_TITLE);

    // —— حل واقعی: پردهٔ آغاز، تمرین دوقدمی سه‌گزینه‌ای، پردهٔ مرحله، ۱۳ آیتم، پایان
    await expect(page.locator('#play-stage .play-btn--intro'), 'دکمهٔ بزرگ پردهٔ آغاز').toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#play-stage .play-intro__name')).toContainText('قطار حساب');

    await driveChildSession(page, col, {
      truthOf,
      practiceTruthOf,
      finishText: 'اتمام مأموریت',
      label: 'mathfacts'
    });

    // —— پین ترتیب: آیتم‌های سرو‌شدهٔ واقعی دقیقاً ترتیب بانک در مرحلهٔ s1
    const servedIds = col.served.map((it) => it.id);
    expect(col.served.length, 'دقیقاً ۱۳ آیتم مرحلهٔ s1 سرو شد').toBe(13);
    expect(servedIds, 'ترتیب سروِشده = ترتیب بانک (اثبات کد service.ts:1280-1296)').toEqual(STAGE1_EXPECTED_IDS);
    expect(STAGE1_TRAIN_COUNT, 'هفت آموزش باند a در مرحلهٔ ۱').toBe(7);
    for (const it of col.served) {
      expect(it.type, `نوع آیتم ${it.id}`).toBe('choice');
      expect(it.options ?? [], `سه‌گزینه‌ای بودن ${it.id}`).toHaveLength(3);
      expect((it.prompt ?? '').includes('؟'), `معادله در پرامپت ${it.id}`).toBe(true);
    }
    for (const raw of col.nextRawBodies) {
      expect(raw, 'پین نشت: بدنهٔ هر پاسخ next-item بدون کلید').not.toContain('correct');
    }

    // —— بازخورد واقعی: آموزش با پیام آرام، پروب بی‌پیام
    expect(col.attempts.length, '۱۳ بازخورد ثبت شد').toBe(13);
    const trainFb = col.attempts.filter((f) => f.phase === 'train');
    const probeFb = col.attempts.filter((f) => f.phase === 'probe');
    expect(trainFb.length, 'هفت بازخورد آموزش').toBe(7);
    expect(probeFb.length, 'شش پروب بی‌بازخورد').toBe(6);
    for (const f of trainFb) {
      expect(f.correct, 'همهٔ تمرین‌ها درست حل شد').toBe(true);
      expect(f.message, 'پیام آموزشی «گرفتی!»').toBe(FEEDBACK_OK);
    }
    for (const f of probeFb) {
      expect(f.correct, 'پروب پیام درستی ندارد').toBeUndefined();
      expect(f.message, 'پروب بی‌پیام است').toBeUndefined();
    }

    // —— پردهٔ پایان کودک (child_done)
    const doneHtml = await page.content();
    expect(doneHtml, 'پین نشت: پردهٔ پایان هم بدون کلید').not.toContain('correct');
    await expect(page.locator('h1')).toContainText('امروز تمام شد!');
    await expect(page.locator('.stage-done__badge')).toContainText(`مرحلهٔ ۱ — ${STAGE1_TITLE}`);
    await expect(page.locator('.stage-done__stars .star--lit'), 'سه ستارهٔ روشن').toHaveCount(3);
    await expect(page.locator('.stage-done .play-endcard__note--ok')).toContainText('این مرحله را کامل کردی!');
    await expect(page.locator('.stage-done')).toContainText(`مرحلهٔ بعدی: ${NEXT_STAGE_TITLE}`);
    await expect(page.locator('.stage-done')).toContainText('مجموع ستاره‌های تو: ۳');

    // —— دروازهٔ والد دوضربه‌ای و دو تأیید پایبندی (page-boot.js:17-21)
    await page.locator('#btn-gate-open').click();
    await expect(page.locator('h1')).toContainText('تأیید والد', { timeout: 15_000 });
    await expect(page.locator('#btn-gate-solve')).toBeVisible();

    await page.locator('#btn-gate-solve').click();
    const confirmBtn = page.locator('#btn-confirm1');
    await expect(confirmBtn).toBeVisible({ timeout: 15_000 });
    await expect(confirmBtn).toContainText('تأیید انجام شد (۱)');

    // قرارداد واقعی صفحه (page.ts:205 و service.confirm:1631-1651): برچسب دکمه از adherenceConfirmed
    // (confirm2_at) می‌خواند و تأیید دوم در همان گام وضعیت را closed می‌کند — پس برچسب هر دو ضربه
    // «تأیید انجام شد (۱)» است و ضربهٔ دوم مستقیم به پردهٔ «ثبت شد» می‌رسد.
    await confirmBtn.click();
    await expect(confirmBtn).toBeVisible({ timeout: 15_000 });
    await expect(confirmBtn).toContainText('تأیید انجام شد (۱)');

    await confirmBtn.click();
    await expect(page.locator('h1')).toContainText('ثبت شد', { timeout: 15_000 });

    // —— وضعیت پایانی از API عمومی پیوند
    const finalState = await dataOf<{ state: string; adherenceConfirmed: boolean; validity?: string }>(
      await api.get(`/api/m/${link.token}/state`, { headers: H }), 'وضعیت پایانی');
    expect(finalState.state, 'وضعیت نهایی پیوند closed است').toBe('closed');
    expect(finalState.adherenceConfirmed, 'پایبندی با دو تأیید ثبت شد').toBe(true);
    expect(finalState.validity, 'اعتبار نشست valid').toBe('valid');

    // —— سنجه از جزئیات نشست مدیر: accuracy_facts_math = ۱۰۰ از ۶ پروب + ۱۳ پاسخ درست
    const detail = await dataOf<{
      sessions: Array<{ state: string; validity: string; metrics: Array<{ metricId: string; value: number; probeCount: number }> | null; summary: { pct?: { accuracy?: number | null } } | null }>;
      attempts: Array<{ itemId: string; phase: string; correct: boolean | null }>;
    }>(await api.get(`/api/games/missions/${missionRow.id}/sessions`, { headers: H }), 'جزئیات نشست');

    expect(detail.sessions.length, 'یک نشست ثبت شد').toBe(1);
    const sess = detail.sessions[0]!;
    expect(sess.state, 'نشست closed است').toBe('closed');
    expect(sess.validity, 'نشست valid است').toBe('valid');
    const metric = (sess.metrics ?? []).find((m) => m.metricId === METRIC_ID);
    expect(metric?.value, `${METRIC_ID} با حل بی‌نقص برابر ۱۰۰`).toBe(100);
    expect(metric?.probeCount, 'سنجه فقط از شش پروب ساخته شد').toBe(6);
    expect(sess.summary?.pct?.accuracy, 'دقت کل خلاصهٔ نشست ۱۰۰').toBe(100);

    expect(detail.attempts.length, '۱۳ پاسخ ثبت شده در سرور').toBe(13);
    expect(detail.attempts.filter((a) => a.phase === 'train'), 'هفت پاسخ آموزش').toHaveLength(7);
    expect(detail.attempts.filter((a) => a.phase === 'probe'), 'شش پاسخ پروب').toHaveLength(6);
    for (const a of detail.attempts) {
      expect(a.correct, `پاسخ آیتم ${a.itemId} درست ثبت شده`).toBe(true);
    }
  });
});
