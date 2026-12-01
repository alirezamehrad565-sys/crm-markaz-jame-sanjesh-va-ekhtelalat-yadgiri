# -*- coding: utf-8 -*-
import io

BASE = '/home/z/my-project/public/assets/js/views/'


def apply(path, pairs):
    full = BASE + path
    with io.open(full, encoding='utf-8') as f:
        src = f.read()
    before = src.count('\n') + 1
    for i, (old, new) in enumerate(pairs):
        n = src.count(old)
        assert n == 1, '%s pair %d: count=%d' % (path, i, n)
        src = src.replace(old, new)
    after = src.count('\n') + 1
    with io.open(full, 'w', encoding='utf-8') as f:
        f.write(src)
    print('%s: %d replacements, lines %d->%d (%+d)' % (path, len(pairs), before, after, after - before))


PR = []

PR.append((
"import { el, icon, skeletonState, errorState, emptyState, toast, markScrollable } from '../ui.js';",
"import { el, icon, skeletonState, errorState, emptyState, toast, markScrollable, card } from '../ui.js';"
))

PR.append((
"""  sheetParts.push(el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('trendingUp', 16), 'روند تسلط مهارتی — جلسه به جلسه'),
      sessions.length ? el('span', { class: `badge ${tv.cls}` }, tv.label) : null),
    el('div', { class: 'card__body' },
      sessions.length
        ? [
            deferredChart(() => lineChart({ points: scorePoints, yMin: 0, yMax: 100 }), { reserveH: 190 }),
            el('div', { class: 'cell-sub' },
              `نمرهٔ ترکیبی از ${fa(Math.round(firstScore))}٪ در جلسهٔ اول به ${fa(Math.round(lastScore))}٪ در آخرین جلسه رسیده است — ${tv.text}`),
            el('div', { class: 'pr-note' },
              `نمرهٔ جلسه = (بلد×۱ + با‌کمک×۰٫۵) ÷ مهارت‌های ارزیابی‌شدهٔ همان جلسه؛ شیب روند با رگرسیون خطی کمینه‌مربع‌ها: ${slope >= 0 ? '+' : '−'}${fa(Math.abs(Math.round(slope * 10) / 10))} نمره در هر جلسه. تسلط فقط با قاعدهٔ دوجلسه‌ای («بلد» در دو جلسهٔ متوالی) تأیید می‌شود.`)
          ]
        : emptyState({
            iconName: 'trendingUp',
            title: 'هنوز جلسه‌ای ثبت نشده است',
            hint: 'پس از ثبت جلسات چک‌لیست مهارتی، نمودار روند و شیب پیشرفت همین‌جا می‌نشیند.'
          })
    )
  ));""",
"""  sheetParts.push(card({
    title: 'روند تسلط مهارتی — جلسه به جلسه',
    icon: 'trendingUp',
    badge: sessions.length ? el('span', { class: `badge ${tv.cls}` }, tv.label) : null,
    body: sessions.length
      ? [
          deferredChart(() => lineChart({ points: scorePoints, yMin: 0, yMax: 100 }), { reserveH: 190 }),
          el('div', { class: 'cell-sub' },
            `نمرهٔ ترکیبی از ${fa(Math.round(firstScore))}٪ در جلسهٔ اول به ${fa(Math.round(lastScore))}٪ در آخرین جلسه رسیده است — ${tv.text}`),
          el('div', { class: 'pr-note' },
            `نمرهٔ جلسه = (بلد×۱ + با‌کمک×۰٫۵) ÷ مهارت‌های ارزیابی‌شدهٔ همان جلسه؛ شیب روند با رگرسیون خطی کمینه‌مربع‌ها: ${slope >= 0 ? '+' : '−'}${fa(Math.abs(Math.round(slope * 10) / 10))} نمره در هر جلسه. تسلط فقط با قاعدهٔ دوجلسه‌ای («بلد» در دو جلسهٔ متوالی) تأیید می‌شود.`)
        ]
      : emptyState({
          iconName: 'trendingUp',
          title: 'هنوز جلسه‌ای ثبت نشده است',
          hint: 'پس از ثبت جلسات چک‌لیست مهارتی، نمودار روند و شیب پیشرفت همین‌جا می‌نشیند.'
        })
  }));"""
))

PR.append((
"""  sheetParts.push(el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('compass', 16), 'منحنی محو راهنما — استقلال‌یابی'),
      promptPoints.length >= 2 ? el('span', { class: `badge ${pv.cls}` }, pv.label) : null),
    el('div', { class: 'card__body' },
      promptPoints.length >= 2
        ? [
            deferredChart(() => lineChart({ points: promptPoints, yMin: 0, yMax: 4, valueFormatter: (v) => fa(Math.round(v * 100) / 100) }), { reserveH: 190 }),
            el('div', { class: 'cell-sub' }, pv.text),
            el('div', { class: 'pr-note' },
              `میانگین سطح راهنمای مهارت‌های «با کمک» در هر جلسه — ۱: راهنمای کلامی · ۲: ژستی/الگودهی · ۳: لمسی جزئی · ۴: راهنمای فیزیکی کامل (سلسله‌مراتب least-to-most prompting). شیب: ${pSlope >= 0 ? '+' : '−'}${fa(Math.abs(Math.round(pSlope * 100) / 100))} سطح در هر جلسه.${noHelpSessions ? ` در ${fa(noHelpSessions)} جلسه هیچ مهارتی «با کمک» انجام نشده و نقطه‌ای ندارد.` : ''}`)
          ]
        : emptyState({
            iconName: 'compass',
            title: 'دادهٔ سطح راهنما کافی نیست',
            hint: 'این منحنی پس از حداقل دو جلسهٔ دارای مهارت «با کمک» (با ثبت سطح راهنما) رسم می‌شود.'
          })
    )
  ));""",
"""  sheetParts.push(card({
    title: 'منحنی محو راهنما — استقلال‌یابی',
    icon: 'compass',
    badge: promptPoints.length >= 2 ? el('span', { class: `badge ${pv.cls}` }, pv.label) : null,
    body: promptPoints.length >= 2
      ? [
          deferredChart(() => lineChart({ points: promptPoints, yMin: 0, yMax: 4, valueFormatter: (v) => fa(Math.round(v * 100) / 100) }), { reserveH: 190 }),
          el('div', { class: 'cell-sub' }, pv.text),
          el('div', { class: 'pr-note' },
            `میانگین سطح راهنمای مهارت‌های «با کمک» در هر جلسه — ۱: راهنمای کلامی · ۲: ژستی/الگودهی · ۳: لمسی جزئی · ۴: راهنمای فیزیکی کامل (سلسله‌مراتب least-to-most prompting). شیب: ${pSlope >= 0 ? '+' : '−'}${fa(Math.abs(Math.round(pSlope * 100) / 100))} سطح در هر جلسه.${noHelpSessions ? ` در ${fa(noHelpSessions)} جلسه هیچ مهارتی «با کمک» انجام نشده و نقطه‌ای ندارد.` : ''}`)
        ]
      : emptyState({
          iconName: 'compass',
          title: 'دادهٔ سطح راهنما کافی نیست',
          hint: 'این منحنی پس از حداقل دو جلسهٔ دارای مهارت «با کمک» (با ثبت سطح راهنما) رسم می‌شود.'
        })
  }));"""
))

PR.append((
"""    return el('div', { class: 'card' },
      el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('clipboard', 16), 'چک‌لیست مهارتی — وضعیت فعلی')),
      el('div', { class: 'card__body' }, emptyState({
        iconName: 'clipboard',
        title: 'چک‌لیست مهارتی در دسترس نیست',
        hint: 'پس از فعال‌سازی پروتکل و چک‌لیست مهارتی، وضعیت هر مهارت این‌جا چاپ می‌شود.'
      })));""",
"""    return card({
      title: 'چک‌لیست مهارتی — وضعیت فعلی',
      icon: 'clipboard',
      body: emptyState({
        iconName: 'clipboard',
        title: 'چک‌لیست مهارتی در دسترس نیست',
        hint: 'پس از فعال‌سازی پروتکل و چک‌لیست مهارتی، وضعیت هر مهارت این‌جا چاپ می‌شود.'
      })
    });"""
))

PR.append((
"""  return el('div', { class: 'card card--break' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('clipboard', 16), 'چک‌لیست مهارتی — وضعیت فعلی'),
      el('span', { class: 'badge badge--info' }, `${fa(profile.totals?.scored ?? 0)} از ${fa(profile.totals?.total ?? 0)} مهارت ارزیابی‌شده`)),
    el('div', { class: 'card__body' },
      ...domainBlocks,
      el('div', { class: 'pr-note' },
        'وضعیت‌ها از آخرین ثبت هر مهارت در جلسات کاردرمانی ذهنی استخراج شده است. «تسلط دوجلسه‌ای» یعنی «بلد است» در دو جلسهٔ متوالی — طبق قاعدهٔ داوری دوجلسه‌ای سامانه؛ سطح راهنما فقط برای وضعیت «با کمک» معنا دارد.')
    )
  );""",
"""  return card({
    title: 'چک‌لیست مهارتی — وضعیت فعلی',
    icon: 'clipboard',
    badge: el('span', { class: 'badge badge--info' }, `${fa(profile.totals?.scored ?? 0)} از ${fa(profile.totals?.total ?? 0)} مهارت ارزیابی‌شده`),
    class: 'card--break',
    body: [
      ...domainBlocks,
      el('div', { class: 'pr-note' },
        'وضعیت‌ها از آخرین ثبت هر مهارت در جلسات کاردرمانی ذهنی استخراج شده است. «تسلط دوجلسه‌ای» یعنی «بلد است» در دو جلسهٔ متوالی — طبق قاعدهٔ داوری دوجلسه‌ای سامانه؛ سطح راهنما فقط برای وضعیت «با کمک» معنا دارد.')
    ]
  });"""
))

PR.append((
"""function buildBaselineCard({ fxFirst, fxLast, hasRetest, rehabCount = 0 }) {
  const head = el('div', { class: 'card__head' },
    el('div', { class: 'card__title' }, icon('brain', 16), 'خط پایهٔ عملکردی ↔ بازسنجی — شش حیطهٔ شناختی'));
  if (!fxLast) {
    return el('div', { class: 'card' }, head,
      el('div', { class: 'card__body' }, emptyState({
        iconName: 'brain',
        title: 'خط پایهٔ عملکردی ثبت نشده است',
        hint: 'شش تکلیف کوتاه خط پایه (≈۲۰ دقیقه) در جلسهٔ اول مسیر ثبت می‌شود؛ مقایسهٔ قبل/بعد و RCI از همین ثبت ساخته می‌شود.'
      })));
  }""",
"""function buildBaselineCard({ fxFirst, fxLast, hasRetest, rehabCount = 0 }) {
  if (!fxLast) {
    return card({
      title: 'خط پایهٔ عملکردی ↔ بازسنجی — شش حیطهٔ شناختی',
      icon: 'brain',
      body: emptyState({
        iconName: 'brain',
        title: 'خط پایهٔ عملکردی ثبت نشده است',
        hint: 'شش تکلیف کوتاه خط پایه (≈۲۰ دقیقه) در جلسهٔ اول مسیر ثبت می‌شود؛ مقایسهٔ قبل/بعد و RCI از همین ثبت ساخته می‌شود.'
      })
    });
  }"""
))

PR.append((
"""  return el('div', { class: 'card' }, head,
    el('div', { class: 'card__body' },
      el('div', { class: 'pr-scroll' },
        el('table', { class: 'pr-table', 'aria-label': 'پایش تسلط مهارت‌ها به تفکیک حیطه' },thead, el('tbody', null, ...rows))),
      el('div', { class: 'pr-note' }, noteText)
    )
  );""",
"""  return card({
    title: 'خط پایهٔ عملکردی ↔ بازسنجی — شش حیطهٔ شناختی',
    icon: 'brain',
    body: [
      el('div', { class: 'pr-scroll' },
        el('table', { class: 'pr-table', 'aria-label': 'پایش تسلط مهارت‌ها به تفکیک حیطه' },thead, el('tbody', null, ...rows))),
      el('div', { class: 'pr-note' }, noteText)
    ]
  });"""
))

PR.append((
"""  return el('div', { class: 'card card--break' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('target', 16), 'اهداف دوره و توصیه‌ها')),
    el('div', { class: 'card__body', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      goals ? el('div', null,
        el('div', { class: 'cell-sub' }, el('strong', null, 'اهداف ثبت‌شدهٔ دوره (توسط درمانگر):')),
        el('div', { style: { whiteSpace: 'pre-wrap', fontSize: 'var(--fs-sm)' } }, goals)) : null,
      plan ? el('div', null,
        el('div', { class: 'cell-sub' }, el('strong', null, 'برنامهٔ جلسات ثبت‌شده:')),
        el('div', { style: { whiteSpace: 'pre-wrap', fontSize: 'var(--fs-sm)' } }, plan)) : null,
      withHelpSkills.length
        ? el('div', null,
            el('div', { class: 'cell-sub' }, el('strong', null, `اهداف نزدیک — انتقال به «بلد است» (${fa(withHelpSkills.length)} مهارت در حال تمرین با کمک):`)),
            el('div', { class: 'pr-chips' },
              ...withHelpSkills.slice(0, 8).map((s) => el('span', { class: 'chip', title: s.domain },
                s.title, s.prompt ? el('span', { class: 'cell-sub' }, ` — ${OT_PROMPT_LEVELS[s.prompt] ?? s.prompt}`) : null))))
        : el('div', { class: 'cell-sub' }, 'مهارتی در وضعیت «با کمک» نیست — اهداف بعدی از مهارت‌های «هنوز نه» یا بازسنجی خط پایه انتخاب شود.'),
      priorityDomains.length
        ? el('div', { class: 'cell-sub' },
            icon('brain', 12), el('strong', null, ' اولویت‌های خط پایهٔ عملکردی: '), priorityDomains.join(' · '))
        : null,
      el('div', { class: 'pr-note' },
        'پیشنهاد خودکار سامانه صرفاً از دادهٔ ثبت‌شده ساخته می‌شود و جای تصمیم بالینی درمانگر را نمی‌گیرد؛ برای دورهٔ بعد، بازسنجی شش حیطه و تازه‌سازی اهداف SMART توصیه می‌شود.')
    )
  );""",
"""  return card({
    title: 'اهداف دوره و توصیه‌ها',
    icon: 'target',
    class: 'card--break',
    bodyStyle: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' },
    body: [
      goals ? el('div', null,
        el('div', { class: 'cell-sub' }, el('strong', null, 'اهداف ثبت‌شدهٔ دوره (توسط درمانگر):')),
        el('div', { style: { whiteSpace: 'pre-wrap', fontSize: 'var(--fs-sm)' } }, goals)) : null,
      plan ? el('div', null,
        el('div', { class: 'cell-sub' }, el('strong', null, 'برنامهٔ جلسات ثبت‌شده:')),
        el('div', { style: { whiteSpace: 'pre-wrap', fontSize: 'var(--fs-sm)' } }, plan)) : null,
      withHelpSkills.length
        ? el('div', null,
            el('div', { class: 'cell-sub' }, el('strong', null, `اهداف نزدیک — انتقال به «بلد است» (${fa(withHelpSkills.length)} مهارت در حال تمرین با کمک):`)),
            el('div', { class: 'pr-chips' },
              ...withHelpSkills.slice(0, 8).map((s) => el('span', { class: 'chip', title: s.domain },
                s.title, s.prompt ? el('span', { class: 'cell-sub' }, ` — ${OT_PROMPT_LEVELS[s.prompt] ?? s.prompt}`) : null))))
        : el('div', { class: 'cell-sub' }, 'مهارتی در وضعیت «با کمک» نیست — اهداف بعدی از مهارت‌های «هنوز نه» یا بازسنجی خط پایه انتخاب شود.'),
      priorityDomains.length
        ? el('div', { class: 'cell-sub' },
            icon('brain', 12), el('strong', null, ' اولویت‌های خط پایهٔ عملکردی: '), priorityDomains.join(' · '))
        : null,
      el('div', { class: 'pr-note' },
        'پیشنهاد خودکار سامانه صرفاً از دادهٔ ثبت‌شده ساخته می‌شود و جای تصمیم بالینی درمانگر را نمی‌گیرد؛ برای دورهٔ بعد، بازسنجی شش حیطه و تازه‌سازی اهداف SMART توصیه می‌شود.')
    ]
  });"""
))

PR.append((
"""  return el('div', { class: 'card pr-path-picker print-hide' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('target', 16), 'گزارش دورهٔ مداخله — طرح درمان'),
      el('span', { class: 'badge badge--neutral' }, `${fa(paths.length)} طرح`)),
    el('div', { class: 'card__body' },
      el('div', { class: 'pr-path-picker__list' },
        ...paths.map((p) => el('div', { class: 'pr-path-picker__row' },
          el('div', { class: 'pr-path-picker__name' },
            p.targetTitle,
            p.templateTitle ? el('span', { class: 'badge badge--info' }, `طرح: ${p.templateTitle}`) : null,
            el('span', { class: `badge ${PATH_STATUS_BADGE[p.status] ?? 'badge--neutral'}` }, PATH_STATUS_LABEL[p.status] ?? p.status),
            el('span', { class: 'cell-sub' }, `${fa((p.sessions ?? []).filter((s) => s.status === 'done').length)} از ${fa((p.sessions ?? []).length)} جلسه انجام شده`)),
          el('button', {
            class: 'btn btn--soft btn--sm',
            title: 'گزارش چاپی دورهٔ مداخله این طرح — تجمیع جلسات، کارت‌ها و نتیجه‌ها',
            onclick: () => { location.hash = `#/students/${studentId}/progress-report?pathway=${p.id}`; }
          }, icon('printer', 13), 'گزارش دوره')))))
  );""",
"""  return card({
    title: 'گزارش دورهٔ مداخله — طرح درمان',
    icon: 'target',
    badge: el('span', { class: 'badge badge--neutral' }, `${fa(paths.length)} طرح`),
    class: 'pr-path-picker print-hide',
    body: el('div', { class: 'pr-path-picker__list' },
      ...paths.map((p) => el('div', { class: 'pr-path-picker__row' },
        el('div', { class: 'pr-path-picker__name' },
          p.targetTitle,
          p.templateTitle ? el('span', { class: 'badge badge--info' }, `طرح: ${p.templateTitle}`) : null,
          el('span', { class: `badge ${PATH_STATUS_BADGE[p.status] ?? 'badge--neutral'}` }, PATH_STATUS_LABEL[p.status] ?? p.status),
          el('span', { class: 'cell-sub' }, `${fa((p.sessions ?? []).filter((s) => s.status === 'done').length)} از ${fa((p.sessions ?? []).length)} جلسه انجام شده`)),
        el('button', {
          class: 'btn btn--soft btn--sm',
          title: 'گزارش چاپی دورهٔ مداخله این طرح — تجمیع جلسات، کارت‌ها و نتیجه‌ها',
          onclick: () => { location.hash = `#/students/${studentId}/progress-report?pathway=${p.id}`; }
        }, icon('printer', 13), 'گزارش دوره'))))
  });"""
))

PR.append((
"""      return el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('heart', 16), v.headline)),
        el('div', { class: 'card__body' },
          ...(v.paragraphs ?? []).map((p) => el('p', { style: { margin: 'var(--sp-2) 0', lineHeight: 'var(--lh-relaxed)' } }, p)),
          el('div', { class: 'clx-sub__title', style: { marginTop: 'var(--sp-3)' } }, 'پیشنهادهای خانه:'),
          el('ul', { class: 'pr-variant-list' }, ...(v.tips ?? []).map((t) => el('li', {}, t)))));""",
"""      return card({
        title: v.headline,
        icon: 'heart',
        body: [
          ...(v.paragraphs ?? []).map((p) => el('p', { style: { margin: 'var(--sp-2) 0', lineHeight: 'var(--lh-relaxed)' } }, p)),
          el('div', { class: 'clx-sub__title', style: { marginTop: 'var(--sp-3)' } }, 'پیشنهادهای خانه:'),
          el('ul', { class: 'pr-variant-list' }, ...(v.tips ?? []).map((t) => el('li', {}, t)))
        ]
      });"""
))

PR.append((
"""      return el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, icon('book', 16), v.headline)),
        el('div', { class: 'card__body' },
          el('div', { class: 'clx-sub__title' }, 'عملکرد کلاس:'),
          el('ul', { class: 'pr-variant-list' }, ...(v.performance ?? []).map((p) => el('li', {}, p))),
          el('div', { class: 'clx-sub__title', style: { marginTop: 'var(--sp-3)' } }, 'توصیه‌های اجرایی برای معلم:'),
          el('ul', { class: 'pr-variant-list' }, ...(v.actions ?? []).map((a) => el('li', {}, a)))));""",
"""      return card({
        title: v.headline,
        icon: 'book',
        body: [
          el('div', { class: 'clx-sub__title' }, 'عملکرد کلاس:'),
          el('ul', { class: 'pr-variant-list' }, ...(v.performance ?? []).map((p) => el('li', {}, p))),
          el('div', { class: 'clx-sub__title', style: { marginTop: 'var(--sp-3)' } }, 'توصیه‌های اجرایی برای معلم:'),
          el('ul', { class: 'pr-variant-list' }, ...(v.actions ?? []).map((a) => el('li', {}, a)))
        ]
      });"""
))

PR.append((
"""  parts.push(el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('trendingUp', 16), 'روند تجمعی کارت‌های انجام‌شده — جلسه به جلسه'),
      trendPoints.length >= 2 ? el('span', { class: 'badge badge--info' }, `${fa(cardsAcc)} کارت تا پایان دوره`) : null),
    el('div', { class: 'card__body' },
      trendPoints.length >= 2 && summary.cardsTotal > 0
        ? [
            deferredChart(() => lineChart({ points: trendPoints, yMin: 0, yMax: summary.cardsTotal }), { reserveH: 190 }),
            el('div', { class: 'pr-note' },
              `هر نقطه، مجموع کارت‌های انجام‌شده تا پایان آن جلسه است — از ${fa(summary.cardsTotal)} کارتِ برنامه‌ریزی‌شده در جلسات این بازه. نرخ کل: ${summary.cardsDonePct != null ? `${fa(summary.cardsDonePct)}٪` : '—'}.`)
          ]
        : emptyState({
            iconName: 'trendingUp',
            title: 'دادهٔ کافی برای رسم روند نیست',
            hint: 'این نمودار پس از حداقل دو جلسهٔ انجام‌شدهٔ دارای کارت رسم می‌شود.'
          })
    )
  ));""",
"""  parts.push(card({
    title: 'روند تجمعی کارت‌های انجام‌شده — جلسه به جلسه',
    icon: 'trendingUp',
    badge: trendPoints.length >= 2 ? el('span', { class: 'badge badge--info' }, `${fa(cardsAcc)} کارت تا پایان دوره`) : null,
    body: trendPoints.length >= 2 && summary.cardsTotal > 0
      ? [
          deferredChart(() => lineChart({ points: trendPoints, yMin: 0, yMax: summary.cardsTotal }), { reserveH: 190 }),
          el('div', { class: 'pr-note' },
            `هر نقطه، مجموع کارت‌های انجام‌شده تا پایان آن جلسه است — از ${fa(summary.cardsTotal)} کارتِ برنامه‌ریزی‌شده در جلسات این بازه. نرخ کل: ${summary.cardsDonePct != null ? `${fa(summary.cardsDonePct)}٪` : '—'}.`)
        ]
      : emptyState({
          iconName: 'trendingUp',
          title: 'دادهٔ کافی برای رسم روند نیست',
          hint: 'این نمودار پس از حداقل دو جلسهٔ انجام‌شدهٔ دارای کارت رسم می‌شود.'
        })
  }));"""
))

PR.append((
"""  parts.push(el('div', { class: 'card card--break' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('heart', 16), 'خلاصه برای خانواده'),
      el('span', { class: 'badge badge--success' }, 'قابل ارائه به والد')),
    el('div', { class: 'card__body' },
      el('p', { class: 'pr-family' }, familySummary),
      el('div', { class: 'pr-note' },
        'این خلاصه به‌طور خودکار از اعداد همین گزارش ساخته می‌شود؛ متن کامل نتیجه‌ها در جدول جلسات است و تفسیر نهایی با درمانگر.'))
  ));""",
"""  parts.push(card({
    title: 'خلاصه برای خانواده',
    icon: 'heart',
    badge: el('span', { class: 'badge badge--success' }, 'قابل ارائه به والد'),
    class: 'card--break',
    body: [
      el('p', { class: 'pr-family' }, familySummary),
      el('div', { class: 'pr-note' },
        'این خلاصه به‌طور خودکار از اعداد همین گزارش ساخته می‌شود؛ متن کامل نتیجه‌ها در جدول جلسات است و تفسیر نهایی با درمانگر.')
    ]
  }));"""
))

PR.append((
"""  return el('div', { class: 'card card--break' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('clipboard', 16), 'جلسات طرح درمان — هدف، معیار تسلط و نتیجه'),
      el('span', { class: 'badge badge--neutral' }, `${fa(sessions.length)} جلسه در این بازه`)),
    el('div', { class: 'card__body' },
      rows.length
        ? el('div', { class: 'pr-scroll' },
            el('table', { class: 'pr-table', 'aria-label': 'پایش تسلط مهارت‌ها به تفکیک حیطه' },
              el('thead', null, el('tr', null,
                el('th', {}, 'جلسه'),
                el('th', {}, 'هدف جلسه'),
                el('th', {}, 'معیار تسلط'),
                el('th', {}, 'وضعیت'),
                el('th', {}, 'تاریخ انجام'),
                el('th', {}, 'نتیجهٔ جلسه'),
                el('th', {}, 'کارت‌های جلسه'))),
              el('tbody', null, ...rows)),
            el('div', { class: 'pr-note' },
              period.from || period.to
                ? 'در گزارش دوره‌ای فقط جلسات انجام‌شدهٔ همین بازه می‌آیند — جلسات برنامه‌ریزی‌شده و رد‌شده در گزارش «کل دوره» دیده می‌شوند.'
                : 'وضعیت و نتیجهٔ هر جلسه از ثبت درمانگر در پنل «برنامهٔ جلسه به جلسه» پرونده می‌آید؛ علامت ✓ یعنی کارت در جلسه انجام شده است.'))
        : emptyState({
            iconName: 'clipboard',
            title: 'در این بازه جلسه‌ای ثبت نشده است',
            hint: 'بازهٔ «کل دوره» را انتخاب کنید یا پس از ثبت جلسات، گزارش را دوباره باز کنید.'
          })
    )
  );""",
"""  return card({
    title: 'جلسات طرح درمان — هدف، معیار تسلط و نتیجه',
    icon: 'clipboard',
    badge: el('span', { class: 'badge badge--neutral' }, `${fa(sessions.length)} جلسه در این بازه`),
    class: 'card--break',
    body: rows.length
      ? el('div', { class: 'pr-scroll' },
          el('table', { class: 'pr-table', 'aria-label': 'پایش تسلط مهارت‌ها به تفکیک حیطه' },
            el('thead', null, el('tr', null,
              el('th', {}, 'جلسه'),
              el('th', {}, 'هدف جلسه'),
              el('th', {}, 'معیار تسلط'),
              el('th', {}, 'وضعیت'),
              el('th', {}, 'تاریخ انجام'),
              el('th', {}, 'نتیجهٔ جلسه'),
              el('th', {}, 'کارت‌های جلسه'))),
            el('tbody', null, ...rows)),
          el('div', { class: 'pr-note' },
            period.from || period.to
              ? 'در گزارش دوره‌ای فقط جلسات انجام‌شدهٔ همین بازه می‌آیند — جلسات برنامه‌ریزی‌شده و رد‌شده در گزارش «کل دوره» دیده می‌شوند.'
              : 'وضعیت و نتیجهٔ هر جلسه از ثبت درمانگر در پنل «برنامهٔ جلسه به جلسه» پرونده می‌آید؛ علامت ✓ یعنی کارت در جلسه انجام شده است.'))
      : emptyState({
          iconName: 'clipboard',
          title: 'در این بازه جلسه‌ای ثبت نشده است',
          hint: 'بازهٔ «کل دوره» را انتخاب کنید یا پس از ثبت جلسات، گزارش را دوباره باز کنید.'
        })
  });"""
))

apply('progress-report.js', PR)
