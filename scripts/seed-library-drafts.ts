/**
 * seed پیش‌نویس‌های کتابخانهٔ مداخلات — فاز ۰ رودمپ
 * ۲۲ هدف کاتالوگ → پیش‌نویس صفحهٔ مرجع شش‌بخشی در library-drafts/
 * هر بخش از دادهٔ واقعی کاتالوگ (targets.ts) پر می‌شود؛ فقط ارجاع‌ها برای تیم محتوا باز می‌ماند.
 * اجرا: bun scripts/seed-library-drafts.ts [--force]
 * فایل موجود بدون --force بازنویسی نمی‌شود (ویرایش انسانی محفوظ می‌ماند).
 */
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_TARGETS_INCLUDING_REHAB,
  targetOf
} from '../src/domain/clinical-engine/targets';
import { focusLabel, isValidFocusKey } from '../src/domain/exercise-bank/focus';

// نگاشت هدف ↔ مهارت (تصمیم بیس اسکیل v2 — سند library-drafts/README.md)؛ گیت مصرف‌کننده پایین چک می‌شود
const TARGET_SKILL_MAP: Record<string, string[]> = {
  dyslexia: ['lang_phonology', 'lang_ran', 'reading_decode', 'reading_multisyllable', 'fluency_auto', 'lang_comprehension'],
  dysgraphia: ['handwriting_tidy', 'spelling', 'written_expr', 'perception_visomotor'],
  dyscalculia: ['number_sense', 'calc_facts', 'word_problems', 'spatial_relations', 'math_calm'],
  adhd: ['attention_sustained', 'attention_selective', 'ef_inhibition', 'ef_time', 'ef_initiation'],
  speech_language: ['lang_phonology', 'lang_expression', 'lang_comprehension', 'memory_auditory'],
  anxiety: ['test_calm', 'ef_emotion', 'academic_selfesteem'],
  motor_coordination: ['perception_visomotor', 'handwriting_tidy', 'spatial_relations'],
  odd: ['ef_inhibition', 'ef_emotion', 'frustration_tolerance'],
  slow_learner: ['fluency_auto', 'memory_longterm', 'study_review', 'ef_planning'],
  working_memory: ['memory_working', 'memory_sequence', 'memory_shortterm'],
  opportunity_gap: ['study_review', 'fluency_auto', 'calc_facts', 'reading_decode'],
  demotivation: ['motivation_learning', 'academic_selfesteem', 'effort_belief'],
  test_anxiety: ['test_calm', 'test_taking', 'study_review', 'academic_selfesteem'],
  study_habits: ['study_review', 'ef_org_materials', 'ef_planning', 'ef_time'],
  transition: ['ef_flexibility', 'ef_planning', 'academic_selfesteem'],
  family_stress: ['ef_emotion', 'frustration_tolerance', 'help_seeking'],
  single_subject: ['study_review', 'calc_facts', 'spelling', 'reading_decode'],
  rehab_cognitive: ['attention_sustained', 'memory_working', 'ef_flexibility', 'speed_processing'],
  rehab_motor: ['perception_visomotor', 'spatial_relations', 'spatial_maze'],
  rehab_adl: ['ef_planning', 'ef_org_materials', 'ef_initiation', 'ef_time'],
  rehab_family: ['ef_emotion', 'frustration_tolerance', 'help_seeking']
};

// برچسب فارسی پروب‌ها + سنجهٔ اصلی هرکدام (رجیستری PROBES در infer.ts: valueField/gradeField)
const PROBE_FA: Record<string, { fa: string; metric: string }> = {
  'ce-probe-read-v1': { fa: 'پروب خواندن', metric: 'واژه درست در دقیقه (wcpm) + درصد درک' },
  'ce-probe-write-v1': { fa: 'پروب نوشتن', metric: 'حروف درست در ۱۵ ثانیه (alpha15s) + خطای دیکته' },
  'ce-probe-calc-v1': { fa: 'پروب حساب', metric: 'حساب درست در دو دقیقه (digits2min) + خطای مقایسه' }
};

const REHAB_FORM_FA: Record<string, string> = {
  'ce-rehab-cog-v1': 'فرم کاردرمانی شناختی',
  'ce-rehab-motor-v1': 'فرم کاردرمانی حرکتی',
  'ce-rehab-adl-v1': 'فرم زندگی روزمره',
  'ce-rehab-family-v1': 'فرم مشارکت خانواده'
};

const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'library-drafts');
const FORCE = process.argv.includes('--force');

// گیت مصرف‌کننده: هر کلید نگاشت باید عضو درخت v2 باشد — شکستش یعنی نگاشت و درخت ناهم‌خوان‌اند
for (const [t, keys] of Object.entries(TARGET_SKILL_MAP)) {
  for (const k of keys) {
    if (!isValidFocusKey(k)) throw new Error(`نگاشت هدف ${t}: کلید مهارت «${k}» در درخت focus v2 نیست`);
  }
}

mkdirSync(OUT_DIR, { recursive: true });

let created = 0;
let skipped = 0;
ALL_TARGETS_INCLUDING_REHAB.forEach((t, i) => {
  const file = path.join(OUT_DIR, `${String(i + 1).padStart(2, '0')}-${t.key}.md`);
  if (existsSync(file) && !FORCE) {
    skipped++;
    return;
  }
  const skillKeys = TARGET_SKILL_MAP[t.key] ?? [];
  const skills = skillKeys.map((k) => `- \`${k}\` — ${focusLabel(k) ?? '؟'}`).join('\n');
  const skillsNote = skillKeys.length
    ? skills
    : '- خارج از مأموریت SLD جاری — نگاشت مهارتی تعریف نمی‌شود (تصمیم بیس اسکیل v2)';

  const instruments = t.instruments.length
    ? t.instruments.map((x) => `- \`${x}\``).join('\n')
    : '- —';
  const probes = t.probes.length
    ? t.probes
        .map((p) => {
          const meta = PROBE_FA[p];
          return meta ? `- \`${p}\` — ${meta.fa}؛ سنجهٔ اصلی: ${meta.metric}` : `- \`${p}\``;
        })
        .join('\n')
    : '- پروب استاندارد ندارد — سنجهٔ این هدف در ریجستری skill-metrics (فاز ۳ رودمپ) تعریف می‌شود';
  const rehabForms = t.instruments.filter((x) => REHAB_FORM_FA[x]);
  const rehabLine = rehabForms.length
    ? `\n### فرم‌های کاردرمانی مرتبط\n${rehabForms.map((x) => `- \`${x}\` — ${REHAB_FORM_FA[x]}`).join('\n')}`
    : '';

  const differentials = t.differentials.length
    ? t.differentials
        .map((d) => {
          const other = targetOf(d);
          return `- مشابه **${other?.title ?? d}** (\`${d}\`) — پیش از انتخاب برنامه، افتراق بدهید`;
        })
        .join('\n')
    : '- —';

  const exercises = t.exercises
    .map((ex, n) => `${n + 1}. **${ex.title}** (${ex.minutes} دقیقه) — ${ex.description}`)
    .join('\n');

  const pathSteps = t.path.map((s, n) => `${n + 1}. ${s.title}`).join(' ← ');

  const body = `---
key: ${t.key}
title: ${t.title}
group: ${t.group}
page: target
version: 0
status: draft
---

> پیش‌نویس seed خودکار از کاتالوگ هدف‌ها (فاز ۰ رودمپ) — همهٔ بخش‌ها از دادهٔ کاتالوگ پر شده‌اند؛
> کار تیم محتوا: غنی‌سازی به زبان درمانگر + ارجاع‌گذاری بخش شناسنامه. این فایل را با دست ویرایش کنید؛
> بازتولید seed فایل موجود را بازنویسی نمی‌کند.

## ۱) این مهارت چیست؟

**هستهٔ مشکل (از کاتالوگ):** ${t.coreDeficit}

این صفحه مرجع کار با هدف «${t.title}» است: درمانگر از بخش ۲ نشانه‌ها را می‌بیند، با بخش ۳ وضعیت فعلی را می‌سنجد، از بخش ۴ برنامهٔ کار می‌چیند و با بخش ۵ بهتر شدن را با عدد نشان می‌دهد.

## ۲) کِی سراغش می‌رویم؟

### نشانه‌ها در خانه
${t.homeSigns.map((s) => `- ${s}`).join('\n')}

### نشانه‌ها در کلاس
${t.schoolSigns.map((s) => `- ${s}`).join('\n')}

### چه وقت مشکل جای دیگری است؟ (افتراق)
${differentials}

## ۳) وضعیت الان را چه‌طور ببینیم؟

### ابزارها و فرم‌ها
${instruments}${rehabLine}

### پروب‌های سامانه
${probes}

### چک سادهٔ جلسه‌ای
از پروب/فرم بالا به‌عنوان چک جلسه‌ای استفاده کنید و نتیجه را در outcome جلسه ثبت کنید — شمار «موفق از کل» هر جلسه، خط پیشرفت این صفحه می‌شود.

## ۴) چه‌طور کار کنیم؟

### مهارت‌های درخت مرتبط (v2)
${skillsNote}

### فعالیت‌های پیشنهادی کاتالوگ
${exercises}

فعالیت‌ها هنگام انتشار صفحه به کارت‌های آمادهٔ بانک **با پیوند (linkId)** وصل می‌شوند — کپی متن کارت در این صفحه ممنوع است.

## ۵) چه‌طور بفهمیم بهتر شده؟

- سنجه: خروجی پروب/فرم بخش ۳ — جهت بهبود یعنی عدد بهتر شدن (سنجه‌های خطا به «درصد درستی» تبدیل می‌شوند تا بیشتر = بهتر).
- معیار موفقیت پیش‌فرض: **دو جلسهٔ پشت‌سرهم ۸۰٪ درست** — سنجهٔ نهایی هر مهارت در ریجستری skill-metrics (فاز ۳) نهایی می‌شود.
- مسیر درمان کاتالوگ: ${pathSteps}

## ۶) خانه و کلاس چه‌کار کنند؟

**برای خانواده:** ${t.texts.saw} ${t.texts.means}

**برای معلم:** ${t.texts.next}

## شناسنامهٔ نسخه

| فیلد | مقدار |
|---|---|
| کلید هدف | \`${t.key}\` |
| نسخه | ۰ (draft) |
| مؤلف | — |
| داور | — |
| تاریخ ساخت | 2026-11-29 |

### ارجاع‌ها
<!-- ارجاع‌ها بعد از بررسی منابع توسط تیم محتوا تکمیل می‌شود — گیت G1: حداقل یک ارجاع برای گذار به داوری -->
`;

  writeFileSync(file, body, 'utf8');
  created++;
});

console.log(`seed: ${created} پیش‌نویس ساخته شد، ${skipped} موجود حفظ شد — مجموع کاتالوگ: ${ALL_TARGETS_INCLUDING_REHAB.length}`);
