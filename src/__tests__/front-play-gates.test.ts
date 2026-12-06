import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORBIDDEN_TEXT_PATTERNS } from '../domain/games/pure';

const PLAY = join(__dirname, '../../public/assets/play');
const read = (p: string) => readFileSync(p, 'utf8');

const playJs = read(join(PLAY, 'play.js'));
const previewJs = read(join(PLAY, 'preview.js'));
const gonogoJs = read(join(PLAY, 'kinds/gonogo.js'));
const scanKindJs = read(join(PLAY, 'kinds/scan.js'));
const numlineKindJs = read(join(PLAY, 'kinds/numline.js'));
const stroopKindJs = read(join(PLAY, 'kinds/stroop.js'));
const flankerKindJs = read(join(PLAY, 'kinds/flanker.js'));
const nbackKindJs = read(join(PLAY, 'kinds/nback.js'));
const corsiKindJs = read(join(PLAY, 'kinds/corsi.js'));
const simonKindJs = read(join(PLAY, 'kinds/simon.js'));
const spanKindJs = read(join(PLAY, 'kinds/span.js'));
const sceneJs = read(join(PLAY, 'scene.js'));
const playCss = read(join(PLAY, 'play.css'));
const fxJs = read(join(PLAY, 'fx.js'));
const engineJs = ['machine.js', 'timing.js', 'response.js', 'trials.js', 'session.js', 'scoring.js', 'observe.js']
  .map((f) => read(join(PLAY, 'engine', f))).join('\n');
const pageSrc = read(join(__dirname, '../domain/games/page.ts'));
const routesSrc = read(join(__dirname, '../domain/games/routes.ts'));
const allPlaySrc = playJs + previewJs + gonogoJs + scanKindJs + numlineKindJs + stroopKindJs + flankerKindJs + sceneJs + playCss + fxJs + engineJs;

describe('گیت ۱.۲۵.۰۸ — لحن و امنیت متن کودک', () => {
  it('متن‌های روبه‌کودک هیچ واژهٔ ممنوعی ندارند (لینت مشترک با بسته‌ها) — شامل همهٔ نوع‌بازی‌ها، صحنه، موتور و fx (G3)', () => {
    for (const [name, src] of [['play.js', playJs], ['kinds/gonogo.js', gonogoJs], ['kinds/scan.js', scanKindJs], ['kinds/numline.js', numlineKindJs], ['kinds/stroop.js', stroopKindJs], ['kinds/flanker.js', flankerKindJs], ['kinds/nback.js', nbackKindJs], ['scene.js', sceneJs], ['fx.js', fxJs], ['page.ts', pageSrc], ['engine/*', engineJs]] as const) {
      for (const w of FORBIDDEN_TEXT_PATTERNS) {
        expect(src.includes(w), `${name} حاوی واژهٔ ممنوع «${w}» است`).toBe(false);
      }
    }
  });

  it('پخش‌کننده هیچ منبع بیرونی و هیچ ارزیابی پویا ندارد (§۱۱) — شامل همهٔ نوع‌بازی‌ها، صحنه، موتور، fx و پیش‌نمایش', () => {
    for (const [name, src] of [['play.js', playJs], ['preview.js', previewJs], ['kinds/gonogo.js', gonogoJs], ['kinds/scan.js', scanKindJs], ['kinds/numline.js', numlineKindJs], ['kinds/stroop.js', stroopKindJs], ['kinds/flanker.js', flankerKindJs], ['kinds/nback.js', nbackKindJs], ['scene.js', sceneJs], ['fx.js', fxJs], ['engine/*', engineJs]] as const) {
      expect(src, `${name} نباید URL مطلق بیرونی داشته باشد`).not.toMatch(/https?:\/\//);
      expect(src, `${name} نباید eval داشته باشد`).not.toMatch(/\beval\s*\(|new\s+Function/);
    }
  });

  it('تک‌نقطهٔ شبکهٔ کل پخش‌کننده + پیش‌نمایش: فقط requestJson، هر مسیر با API خودش', () => {
    const fetches = allJsFetches(playJs, engineJs, previewJs);
    expect(fetches.length).toBe(2);
    for (const f of fetches) expect(f).toContain('API + path');
    expect(playJs).toContain("'/api/m/'");
    expect(previewJs).toContain("'/api/play/preview/'");
    expect(previewJs).not.toContain('/api/m/');
    expect(previewJs).not.toContain('/attempts');
  });
});

describe('گیت ۱.۲۵.۰۸ — قواعد حسی §۹', () => {
  it('نسخهٔ کودک بی‌صداست — هیچ Audio یا صوتی در ماژول بازی و موتور نیست', () => {
    expect(gonogoJs).not.toMatch(/\bAudio\b|new Audio|<audio|\.play\s*\(|replay_audio/);
    expect(playJs + engineJs).not.toMatch(/\bAudio\b|new Audio|<audio/);
  });

  it('محرک‌ها وکتور درون‌کدند — بدون <img و بدون فایل دارایی', () => {
    expect(gonogoJs).toContain('<svg');
    expect(gonogoJs).not.toMatch(/<img\b/);
    expect(gonogoJs).not.toMatch(/\.png|\.jpg|\.webp|\.mp3|\.ogg/);
  });

  it('بدون شمارش‌معکوس نمایشی؛ ساعت واکنش روی visibilitychange می‌ایستد — در کل موتور', () => {
    expect(allPlaySrc).not.toMatch(/setInterval\s*\(/);
    expect(allPlaySrc).toContain('visibilitychange');
    expect(allPlaySrc).toMatch(/performance\.now\(\)/);
  });

  it('کاهش‌جنبش محترم است و هیچ انیمیشن تندی تعریف نشده', () => {
    expect(playCss).toContain('prefers-reduced-motion');
    expect(playCss).not.toMatch(/animation:[^;]*0\.\d+s/);
    expect(playCss).not.toMatch(/@keyframes/);
  });

  it('هدف لمسی سخاوتمند: دکمه و گزینه ۶۴px، صحنه ۲۴۰px (≥۴۸ قاعدهٔ کف)', () => {
    expect(playCss).toMatch(/\.play-btn\s*\{[^}]*min-height:\s*64px/);
    expect(playCss).toMatch(/\.play-option\s*\{[^}]*min-height:\s*64px/);
    expect(playCss).toMatch(/\.play-stage\s*\{[^}]*min-height:\s*240px/);
  });
});

describe('گیت ۱.۲۵.۰۸ — اتصال صفحه به پخش‌کننده', () => {
  it('دارایی‌های بازی در شاخه‌های child_active و child_done و شاخهٔ پیش‌نمایش فقط-پرسنلی سرو می‌شوند (css + js با نسخه)', () => {
    const occurrences = pageSrc.match(/assets\/play\//g) ?? [];
    expect(occurrences.length).toBe(7);
    const childBranch = pageSrc.slice(
      pageSrc.indexOf("state === 'child_active'"),
      pageSrc.indexOf("state === 'child_done'")
    );
    expect(childBranch).toContain('id="play-root"');
    expect(childBranch).toContain('data-kind=');
    expect(childBranch).toContain('data-hint=');
    expect(childBranch).toContain('APP_VERSION');
    expect(childBranch).toContain('skinLink(model.playGame)');
    const previewBranch = pageSrc.slice(pageSrc.indexOf('renderPreviewPage'));
    expect(previewBranch).toContain('id="play-root"');
    expect(previewBranch).toContain('data-protocol=');
    expect(previewBranch).toContain('preview.js');
    expect(previewBranch.indexOf('play.css')).toBeGreaterThan(-1);
    expect(previewBranch).toContain('skinLink(state.game)');
    expect(pageSrc).toContain('/assets/play/skins/');
    expect(previewBranch).not.toContain('play.js?');
  });

  it('بازطراحی بصری کودک — نقطه‌های پیشرفت سروررندر، قهرمان پنهان و نقشهٔ مراحل روی کارت پایان (بخش ج سند UI)', () => {
    const childBranch = pageSrc.slice(
      pageSrc.indexOf("state === 'child_active'"),
      pageSrc.indexOf("state === 'child_done'")
    );
    expect(childBranch).toContain('stageDotsHtml(model.playStage.index');
    expect(childBranch).toContain('heroFig(model.playGame)');
    expect(pageSrc).toContain('id="play-hero"');
    expect(pageSrc).toContain('play-hero__halo');
    expect(childBranch).not.toContain('play-progress');
    expect(childBranch).not.toContain('id="play-bar"');
    expect(pageSrc).toContain('stageDotsHtml');
    expect(pageSrc).toContain('stageMapHtml');
    const doneBranch = pageSrc.slice(
      pageSrc.indexOf("state === 'child_done'"),
      pageSrc.indexOf("state === 'parent_gate'")
    );
    expect(doneBranch).toContain('play-endcard');
    expect(doneBranch).not.toContain('play-endcard__total');
    expect(doneBranch).not.toContain('مجموع ستاره‌های تو');
    expect(doneBranch).toContain('stageMapHtml(r.index, r.passed)');
    expect(pageSrc).toContain('مسیر مراحل امروز');
    expect(doneBranch).toContain('assets/play/play.css?v=${APP_VERSION}');
    expect(pageSrc).toContain("import { STAGE_TOTAL } from './stages'");
    expect(playJs).toContain('function placeDots');
    expect(playJs).toContain('placeDots(target, false)');
    expect(playJs).not.toMatch(/insertAdjacentHTML\('beforebegin', dotsHtml/);
    expect(playCss).toMatch(/\.play-intro__row\s*\{/);
    expect(playCss).toMatch(/\.play-intro__row > \.play-intro__kicker/);
  });

  it('توکن‌های رنگ جدول ۴-۵ و اجزای تازهٔ پوستهٔ کودک در play.css حاضرند', () => {
    expect(playCss).toContain('--p-ok: #2F9E6E');
    expect(playCss).toContain('--p-ok-deep: #1E6B44');
    expect(playCss).toContain('--p-lock: #A9B4AC');
    expect(playCss).toContain('--p-glow: #FFE2A8');
    expect(playCss).toMatch(/\.play-dots__dot--cur\s*\{/);
    expect(playCss).toMatch(/\.play-map__node--done\s*\{/);
    expect(playCss).toMatch(/\.play-map__node--cur\s*\{/);
    expect(playCss).toMatch(/\.play-map__node--lock\s*\{/);
    expect(playCss).toMatch(/\.play-map__trail\s*\{/);
    expect(playCss).toMatch(/\.play-hero__halo\s*\{/);
    expect(playCss).toMatch(/\.play-intro__kicker\s*\{/);
    expect(playCss).toMatch(/\.play-cheer\s*\{/);
    expect(playCss).toMatch(/\.play-sr\s*\{/);
    expect(playCss).not.toMatch(/\.play-progress/);
    expect(playCss).not.toMatch(/\.play-intro__remain/);
  });

  it('جنبش تازه فقط در گارد no-preference است و حالت ساکن معادل دارد (پرش ستاره در page.ts، تپش گره و حلقه)', () => {
    expect(pageSrc).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(pageSrc).toMatch(/\.play-map__node--cur\s*\{ animation: map-pulse/);
    expect(pageSrc).toMatch(/\.play-cheer\s*\{ animation: cheer-pop/);
    expect(playCss).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*\.play-map__node--cur\s*\{ animation: none/);
    expect(playCss).toMatch(/\.play-map__node--cur\s*\{[^}]*box-shadow: 0 0 0 5px rgba\(67, 140, 137, \.25\)/);
  });

  it('CSP صفحهٔ کودک/پیش‌نمایش بدون unsafe-inline اسکریپت است و از ثابت مشترک می‌آید (ADR-004 — ۱.۲۷.۸۲)', () => {
    const cspSrc = read('src/core/shared/csp.ts');
    expect(cspSrc).toContain("script-src 'self'");
    expect(cspSrc).not.toMatch(/script-src[^;\n]*'unsafe-inline'/);
    expect(cspSrc).toContain("style-src 'self' 'unsafe-inline'");
    expect(cspSrc).toContain("default-src 'none'");
    expect(cspSrc).toContain("frame-ancestors 'none'");
    expect(routesSrc).toContain('EMBEDDABLE_ACTIVITY_PAGE_CSP');
    expect(routesSrc).not.toContain("'Content-Security-Policy': PUBLIC_PAGE_CSP");
    expect(routesSrc).not.toContain("'unsafe-inline'");
    expect(pageSrc).toContain('application/json" id="page-boot"');
    expect(pageSrc).toContain('/assets/play/page-boot.js');
  });
});

describe('گیت موج D2 کلاینت بازی‌ها — فالبک شناسه، بی‌شمارش‌معکوس، اهرم ن‌پشت، باف پاسخ، ISI و کیبورد', () => {
  const sessionJs = read(join(PLAY, 'engine/session.js'));

  it('شناسهٔ idempotency از هلپر مشترک با فالبک امن می‌آید — روی زمینهٔ غیرامن (HTTP لوکال) کرش نمی‌کند', () => {
    expect(sessionJs).toContain('function sessionIdemKey');
    expect(sessionJs).toContain('getRandomValues');
    expect(sessionJs.match(/idem_key:\s*sessionIdemKey\(\)/g)?.length).toBe(10);
    expect(sessionJs).not.toMatch(/idem_key:\s*crypto\.randomUUID\(\)/);
  });

  it('شمارش معکوس مرئی حذف شده — هیچ نوار __timer در markup kinds و هیچ انیمیشن width→صفر در موتور نیست', () => {
    for (const [name, src] of [['stroop', stroopKindJs], ['flanker', flankerKindJs], ['corsi', corsiKindJs], ['simon', simonKindJs], ['span', spanKindJs], ['scan', scanKindJs]] as const) {
      expect(src, name + ' نباید نوار زمان داشته باشد').not.toContain('__timer');
    }
    expect(sessionJs).not.toContain('__timer');
    expect(sessionJs).not.toMatch(/style\.width\s*=\s*['"]0%['"]/);
  });

  it('اهرم L۴ ن‌پشت وصل است — پنجرهٔ مرحله‌ای سرور (۱۲۰۰..۸۰۰۰ms) اگر در snapshot باشد بر پنجرهٔ بانک مقدم است', () => {
    expect(sessionJs).toContain('response_window_ms:');
    expect(sessionJs).toMatch(/P\.response_window_ms !== null && P\.response_window_ms !== undefined/);
  });

  it('پاسخ آخرین آیتم باف محلی دارد — localStorage فضانام‌دار + تلاش دوبارهٔ خودکار محدود، فقط از راه requestJson', () => {
    expect(playJs).toContain("'play-pending-attempt:v1:'");
    expect(playJs).toContain('function submitWithBuffer');
    expect(playJs).toContain('function flushPendingAttempt');
    expect(playJs).toContain("window.localStorage");
    expect(allJsFetches(playJs).length).toBe(1);
  });

  it('ISI واقعی ثبت می‌شود — فاصلهٔ پایان محرک تا شروع محرک بعدی بدون زمان مکث، در همهٔ شاخه‌های آزمون', () => {
    expect(sessionJs).toContain('const measureIsi');
    expect(sessionJs).toContain('const markStimEnd');
    expect(sessionJs.match(/isi_ms: isiMeasured/g)?.length).toBe(9);
  });

  it('پاسخ‌ها با Enter/Space هم پذیرفته می‌شوند — keydown موازی pointerdown در موتور و تمرین kinds؛ جادهٔ خط عددی role=button دارد', () => {
    expect(sessionJs.match(/addEventListener\('keydown'/g)?.length).toBeGreaterThanOrEqual(8);
    for (const src of [stroopKindJs, flankerKindJs, corsiKindJs, simonKindJs, spanKindJs, scanKindJs, numlineKindJs, gonogoJs, nbackKindJs]) {
      expect(src).toContain("addEventListener('keydown'");
    }
    expect(numlineKindJs).toContain('role="button"');
  });
});

function allJsFetches(...sources: string[]): string[] {
  return sources.flatMap((src) => src.match(/fetch\([^;]*?\)/g) ?? []);
}

describe('گیت G1 تثبیت موتور و صحت داده (۱.۲۵.۳۵) — رگرسیون‌های ممیزی M0', () => {
  const sessionJs = read(join(PLAY, 'engine/session.js'));
  const observeJs = read(join(PLAY, 'engine/observe.js'));

  it('شواهد صفر هاردکد ممنوع در پنج شاخهٔ خاص (P1-2) — همه از observe.js می‌آیند', () => {
    expect(sessionJs).not.toMatch(/premature_count:\s*0[,}]/);
    expect(sessionJs).not.toMatch(/multiple_count:\s*0[,}]/);
    expect(sessionJs).not.toMatch(/out_of_surface_count:\s*0[,}]/);
    expect(sessionJs).not.toMatch(/frame_drops:\s*0[,}]/);
    for (const marker of ['createTouchLedger', 'attachTouchEvidence', 'observeDisplayFrames']) {
      expect(sessionJs, marker).toContain(marker);
    }
    expect(observeJs).toContain('classifyTouch');
  });

  it('ساعت RT مکث‌پذیر در هر شاخهٔ خاص (P1-1) — هر شاخه ساعت خودش را دارد', () => {
    expect(sessionJs.match(/createPausableClock/g)?.length).toBeGreaterThanOrEqual(5);
    for (const clock of ['clockN', 'clockS', 'clockT', 'clockC']) {
      expect(sessionJs, clock).toMatch(new RegExp('const ' + clock + ' = createPausableClock()'));
      expect(sessionJs, clock).toMatch(new RegExp(clock + '\\.start\\(\\)'));
    }
    expect(sessionJs.match(/trialHooks\.pause = null/g)?.length).toBeGreaterThanOrEqual(4);
    expect(sessionJs.match(/trialHooks\.resume = null/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it('پنجرهٔ پاسخ پروتکل‌محور برای خط عددی، choice و گله (P2-1) — بی‌پاسخ = اُمیشن نه گیر بی‌نهایت', () => {
    expect(sessionJs).toContain('response_window_extended_ms');
    const numlineBranch = sessionJs.split("item.type === 'numline'")[1]?.split('continue;')[0] ?? '';
    const herdBranch = sessionJs.split("item.type === 'choice' && item.stim && Array.isArray(item.stim.herd)")[1]?.split('continue;')[0] ?? '';
    const choiceBranch = sessionJs.split("item.type === 'choice' && Array.isArray(item.options)")[1]?.split('continue;')[0] ?? '';
    for (const [name, body] of [['numline', numlineBranch], ['herd', herdBranch], ['choice', choiceBranch]] as const) {
      expect(body, name).toContain('sleeper.sleep(');
      expect(body, name).toContain('sleeper.cancel');
      expect(body, name).toContain('timedOut');
    }
    expect(numlineBranch).toContain('window_ms: winN');
    expect(herdBranch).toContain('window_ms: winH');
    expect(choiceBranch).toContain('window_ms: winC');
  });

  it('max_frame_delta در همهٔ شاخه‌ها ثبت می‌شود — ستون مایگریشن ۰۰۹۱ دیگر همیشه null نیست', () => {
    expect(sessionJs.match(/max_frame_delta:/g)?.length).toBeGreaterThanOrEqual(5);
  });
});

describe('گیت فاز ۳ بازطراحی — موتور ۱۴-حالته (۱.۲۵.۱۳)', () => {
  it('ماشین ۱۴-حالته دفترچهٔ وظیفه در engine/machine.js حاضر است', () => {
    for (const s of ['IDLE', 'INSTRUCTION', 'DEMONSTRATION', 'PRACTICE', 'READY', 'FIXATION',
      'STIMULUS', 'RESPONSE_WINDOW', 'INTER_TRIAL_INTERVAL', 'BREAK', 'COMPLETED',
      'PAUSED', 'INTERRUPTED', 'INVALID']) {
      expect(engineJs).toContain(s);
    }
  });

  it('پاسخ زودتر از محرک و لمس‌های چندگانه ثبت می‌شوند (C4/C5 ممیزی)', () => {
    expect(engineJs).toContain('premature');
    expect(engineJs).toContain('multiple');
    expect(engineJs).toContain('out_of_surface');
    expect(engineJs).toContain('classifyTouch');
  });

  it('دو حالت از یک موتور — behavior پروتکل تصمیم می‌گیرد نه if هاردکد', () => {
    expect(engineJs).toMatch(/feedback_in_main/);
    expect(engineJs).toMatch(/star_basket/);
    expect(playJs).toMatch(/dataset\.protocol/);
  });

  it('کلید پاسخ هرگز به کلاینت نمی‌رود — موتور گو بودن را نمی‌داند', () => {
    expect(engineJs).not.toContain('correct_touch');
    expect(engineJs).not.toContain("correct'");
    expect(engineJs).not.toContain('correct"');
    expect(previewJs).not.toContain('correct_touch');
  });

  it('مُهر نمایش واقعی و افت فریم ثبت می‌شوند (C7 ممیزی)', () => {
    expect(engineJs).toMatch(/presented_at/);
    expect(engineJs).toMatch(/frame_drops/);
    expect(engineJs).toMatch(/requestAnimationFrame/);
  });
});

describe('گیت فاز ۹+۱۰ بازطراحی — پرهیز از نشت واریانت و QA (۱.۲۵.۱۹)', () => {
  it('هیچ کد واریانت پیشرفته (cued/distractor/auditory/variable) در دارایی‌های پخش‌کننده نیست', () => {
    expect(allPlaySrc.toLowerCase()).not.toMatch(/distractor|cued|auditory|variable_timing/);
  });

  it('دو حالت از موتور: data-protocol صفحه + behavior پروتکل + امنیت ارزیابی', () => {
    expect(pageSrc).toContain('data-protocol=');
    expect(engineJs).toMatch(/feedback_in_main/);
    expect(engineJs).toMatch(/isAssessment/);
    expect(engineJs).toMatch(/star_basket && !isAssessment/);
  });

  it('شواهد نمایش فاز ۴ در کل زنجیره حاضرند (مُهر نمایش/افت فریم/لمس‌ها)', () => {
    expect(engineJs).toMatch(/presented_at/);
    expect(engineJs).toMatch(/frame_drops/);
    expect(engineJs).toMatch(/pause_count|pause_total_ms/);
  });

  it('نظافت تک‌نقطهٔ شبکهٔ کل پخش‌کننده پس از موتور جدید', () => {
    expect(allJsFetches(playJs, engineJs).length).toBe(1);
    expect(engineJs).not.toMatch(/fetch\(/);
  });
});

describe('گیت فاز ۲ بازطراحی — پالت/فونت/پنج‌شِمال (۱.۲۵.۱۲)', () => {
  it('پالت دفترچهٔ وظیفه §۲ در CSS و محرک‌ها حاضر است', () => {
    expect(playCss).toContain('#153E50');
    expect(playCss).toContain('#438C89');
    expect(playCss).toContain('#E4AA46');
    expect(playCss).toContain('#F5F0E5');
    expect(gonogoJs).toContain('#438C89');
    expect(gonogoJs).toContain('#E4AA46');
  });

  it('آبی/زرد قدیمی محرک‌ها هیچ‌جا باقی نمانده (تعارض پالت ممیزی §۳.۴)', () => {
    expect(allPlaySrc).not.toContain('#4E8DD4');
    expect(allPlaySrc).not.toContain('#F2C14E');
    expect(allPlaySrc).not.toContain('#229ED9');
  });

  it('فونت Vazirmatn فقط خودی است — بدون هیچ URL بیرونی', () => {
    expect(playCss).toContain("font-family: 'Vazirmatn Play'");
    expect(playCss).toContain('/assets/fonts/vazirmatn-fa-regular.woff2');
    expect(playCss).toContain('/assets/fonts/vazirmatn-fa-bold.woff2');
    expect(read('src/core/shared/csp.ts')).toContain("font-src 'self'");
  });

  it('پنج‌شِمال: شِمال‌های آموزش/اجرای اصلی/پایان جدا دارند؛ اجرای اصلی بی‌چرم است', () => {
    expect(playCss).toMatch(/\.play-stage--teach/);
    expect(playCss).toMatch(/\.play-stage--main/);
    expect(playCss).toMatch(/\.play-stage--end/);
  });

  it('ارزیابی بی‌نوار پیشرفت و بی‌سبد ستاره — تمایز دو حالت در CSS', () => {
    expect(playCss).toMatch(/data-mode='assessment'\] \.play-dots/);
    expect(playCss).toMatch(/data-basket='on'\] \.play-basket/);
    expect(pageSrc).toContain('data-protocol=');
    expect(pageSrc).toContain('id="play-basket"');
  });

  it('مقیاس محرک سن‌محور با متغیر پروتکل — بدون عدد جادویی مستقل', () => {
    expect(playCss).toContain('--stim-scale');
    expect(playCss).toMatch(/\.play-svg\s*\{[^}]*var\(--stim-scale\)/);
  });
});

describe('گیت لایهٔ حسی بازی — گیم‌فیل (۱.۲۵.۲۱)', () => {
  it('همهٔ جنبش تزئینی فقط از fx.js است — با گارد کاهش‌جنبش و WAAPI، بدون ساعت اندازه‌گیری و بدون شبکه', () => {
    expect(fxJs).toContain('prefers-reduced-motion');
    expect(fxJs).toMatch(/\.animate\(/);
    expect(fxJs).not.toMatch(/performance\.now|fetch\(|setInterval|Audio/);
    expect(fxJs).toMatch(/fade === false/);
  });

  it('حباب بازخورد شناور بالای صحنه است — دیگر در جریان پایین صفحه نیست؛ دو لحن جدا دارد', () => {
    expect(playCss).toMatch(/\.play-bubble\s*\{[^}]*position:\s*fixed/);
    expect(playCss).toMatch(/\.play-bubble--ok/);
    expect(playCss).toMatch(/\.play-bubble--calm/);
    expect(playCss).toMatch(/\.play-pill/);
    expect(playCss).toMatch(/\.play-fx-bit\s*\{[^}]*pointer-events:\s*none/);
    expect(playCss).toMatch(/\.play-fx-star\s*\{[^}]*pointer-events:\s*none/);
  });

  it('سرشت آزمون دست‌نخورده ماند: برداشت ITI فوری و پنجرهٔ پاسخ بدون تأخیر ادراکی', () => {
    expect(engineJs).toMatch(/pointerEvents = 'none'/);
    expect(engineJs).toMatch(/outThenRemove/);
    const trialsSrc = read(join(PLAY, 'engine/trials.js'));
    expect(trialsSrc.indexOf('stimulus_presented')).toBeLessThan(trialsSrc.indexOf('fx.popIn'));
  });
});

describe('گیت جادهٔ عددها — مسیر ماشین و نمایش خط عددی (۱.۲۵.۲۸)', () => {
  const sessionJs = read(join(PLAY, 'engine/session.js'));

  it('شاخهٔ خط عددی و choice از مسیر اجباری ماشین می‌گذرند — FIXATION پیش از STIMULUS', () => {
    const branches = sessionJs.split("if (item.type === '").slice(1);
    for (const src of branches) {
      const body = src.split('continue;')[0];
      if (!body.includes('numline') && !body.includes('choice')) continue;
      const fixAt = body.indexOf('STATES.FIXATION');
      const stimAt = body.indexOf('STATES.STIMULUS');
      expect(fixAt).toBeGreaterThan(-1);
      expect(stimAt).toBeGreaterThan(fixAt);
    }
  });

  it('نمایش خط عددی بی‌کلید است — tolerance/correct هرگز در ماژول نمایش نیست؛ جنبش فقط از fx', () => {
    expect(numlineKindJs).not.toMatch(/tolerance|correct_touch|\bcorrect\b/);
    expect(numlineKindJs).not.toMatch(/fetch\(|XMLHttpRequest|eval\(/);
    expect(numlineKindJs).not.toMatch(/\.animate\(/);
    expect(playCss).toMatch(/\.play-numline__road\s*\{[^}]*touch-action:\s*none/);
    expect(playCss).toMatch(/height:\s*78px/);
  });

  it('نمایش موج جاسوس‌ها بی‌کلید است (۱.۲۵.۳۰) — correct/hits کلیدی در ماژول نمایش نیست؛ شبکه لمسی ثابت', () => {
    const scanKindJs = read(join(PLAY, 'kinds/scan.js'));
    expect(scanKindJs).toContain('<svg');
    expect(scanKindJs).not.toMatch(/<img\b|\.png|\.jpg|\.webp|\.mp3|\.ogg/);
    expect(scanKindJs).not.toMatch(/tolerance|correct_touch|answer_display/);
    expect(scanKindJs).not.toMatch(/fetch\(|XMLHttpRequest|eval\(|\.animate\(/);
    expect(scanKindJs).not.toMatch(/https?:\/\//);
    const scanBranch = sessionJs.split("if (item.type === '").slice(1)
      .find((src) => src.startsWith('scan'));
    expect(scanBranch).toBeDefined();
    const body = scanBranch!.split('continue;')[0];
    const fixAt = body.indexOf('STATES.FIXATION');
    const stimAt = body.indexOf('STATES.STIMULUS');
    expect(fixAt).toBeGreaterThan(-1);
    expect(stimAt).toBeGreaterThan(fixAt);
    expect(body).toContain('api.submit');
    expect(body).toContain('sleeper.cancel');
    expect(body).not.toMatch(/\.animate\(/);
    expect(playCss).toMatch(/\.play-stage--scan/);
    expect(playCss).toMatch(/\.play-scan__tile\s*\{[^}]*min-height:\s*76px/);
    expect(playJs).toContain('scanMarkup');
  });
});
