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


REPORTS = []

REPORTS.append((
"import { el, icon, skeletonState, errorState, dataTable, emptyState, toast, kpi, KPI_ALERT_RATE, statusBadge, markScrollable } from '../ui.js';",
"import { el, icon, skeletonState, errorState, dataTable, emptyState, toast, kpi, KPI_ALERT_RATE, statusBadge, markScrollable, card } from '../ui.js';"
))

REPORTS.append((
"""  const trendCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'روند روزانه نوبت‌ها'),
      el('span', { class: 'badge badge--neutral' }, chartMode === 'recent' && points.length > CHART_WINDOW
        ? '۱۴ روز اخیر از بازه'
        : `${formatJalaliNumeric(r.from)} تا ${formatJalaliNumeric(r.to)}`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام چیدمان برنامهٔ هفته: کدام روزها اوج و افت دارند تا تصمیم ظرفیت و پذیرش تنظیم شود.'),
    ),
    el('div', { class: 'card__body' }, trendToggle, chartMount)
  );""",
"""  const trendCard = card({
    title: 'روند روزانه نوبت‌ها',
    badge: el('span', { class: 'badge badge--neutral' }, chartMode === 'recent' && points.length > CHART_WINDOW
      ? '۱۴ روز اخیر از بازه'
      : `${formatJalaliNumeric(r.from)} تا ${formatJalaliNumeric(r.to)}`),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام چیدمان برنامهٔ هفته: کدام روزها اوج و افت دارند تا تصمیم ظرفیت و پذیرش تنظیم شود.'),
    body: [trendToggle, chartMount]
  });"""
))

REPORTS.append((
"""  const donutCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'وضعیت حضور دانش‌آموزان'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر و درمانگر، در مرور دوره: چه کسانی غیبت تکراری دارند تا تصمیم گفت‌وگو با خانواده گرفته شود.')),
    el('div', { class: 'card__body' }, attDonut),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/working-day'; } }, 'بورد جلسات روز', icon('chevL', 13))
    )
  );""",
"""  const donutCard = card({
    title: 'وضعیت حضور دانش‌آموزان',
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر و درمانگر، در مرور دوره: چه کسانی غیبت تکراری دارند تا تصمیم گفت‌وگو با خانواده گرفته شود.'),
    body: attDonut,
    foot: el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/working-day'; } }, 'بورد جلسات روز', icon('chevL', 13))
    )
  });"""
))

REPORTS.append((
"""  const staffCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'بار کاری همکاران'),
      el('span', { class: 'badge badge--neutral' }, 'تعداد جلسه در بازه'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام توزیع پروندهٔ تازه: بار هر همکار چند است تا تصمیم تقسیم کار عادلانه گرفته شود.'),
    ),
    el('div', { class: 'card__body' },
      r.perStaff.length === 0
        ? emptyState({ iconName: 'users', title: 'نوبتی در این بازه ثبت نشده', hint: 'بازهٔ گزارش را عوض کنید، یا بعد از ثبت نوبت‌های تازه همین‌جا را ببینید.' })
        : deferredChart(() => hbars({
            items: r.perStaff.map((s) => ({
              label: s.staffName,
              value: s.sessions,
              hint: `${fa(s.hours)} ساعت · ${fa(s.cancelled)} لغوشده`,
              tone: 'accent'
            })),
            valueFormatter: (v) => fa(v)
          }), { reserveH: Math.max(1, r.perStaff.length) * 56 + 16 })
    ),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/staff'; } }, 'مدیریت کارکنان', icon('chevL', 13))
    )
  );""",
"""  const staffCard = card({
    title: 'بار کاری همکاران',
    badge: el('span', { class: 'badge badge--neutral' }, 'تعداد جلسه در بازه'),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام توزیع پروندهٔ تازه: بار هر همکار چند است تا تصمیم تقسیم کار عادلانه گرفته شود.'),
    body: r.perStaff.length === 0
      ? emptyState({ iconName: 'users', title: 'نوبتی در این بازه ثبت نشده', hint: 'بازهٔ گزارش را عوض کنید، یا بعد از ثبت نوبت‌های تازه همین‌جا را ببینید.' })
      : deferredChart(() => hbars({
          items: r.perStaff.map((s) => ({
            label: s.staffName,
            value: s.sessions,
            hint: `${fa(s.hours)} ساعت · ${fa(s.cancelled)} لغوشده`,
            tone: 'accent'
          })),
          valueFormatter: (v) => fa(v)
        }), { reserveH: Math.max(1, r.perStaff.length) * 56 + 16 }),
    foot: el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/staff'; } }, 'مدیریت کارکنان', icon('chevL', 13))
    )
  });"""
))

REPORTS.append((
"""  const schoolsCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'مدارس مبدأ دانش‌آموزان'),
      el('span', { class: 'badge badge--neutral' }, 'فقط مدارس دارای دانش‌آموز'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در گزارش فصلی: از کدام مدارس مراجعه بیشتر است تا تصمیم همکاری با همان مدارس گرفته شود.'),
    ),
    el('div', { class: 'card__body' },
      r.schools.length === 0
        ? emptyState({ iconName: 'school', title: 'دانش‌آموزی با مدرسه ثبت‌شده نیست', hint: 'مدرسهٔ هر دانش‌آموز را از «دانش‌آموزان ← ویرایش» انتخاب کنید تا این‌جا شمرده شود.' })
        : dataTable({
            columns: [
              { key: 'name', label: 'مدرسه', render: (s) => el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'دانش‌آموزان این مدرسه', onclick: () => { location.hash = `#/students?school_id=${encodeURIComponent(s.schoolId)}`; } }, s.name) },
              { key: 'students', label: 'دانش‌آموز', render: (s) => fa(s.students), align: 'end' }
            ],
            rows: r.schools
          })
    )
  );""",
"""  const schoolsCard = card({
    title: 'مدارس مبدأ دانش‌آموزان',
    badge: el('span', { class: 'badge badge--neutral' }, 'فقط مدارس دارای دانش‌آموز'),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در گزارش فصلی: از کدام مدارس مراجعه بیشتر است تا تصمیم همکاری با همان مدارس گرفته شود.'),
    body: r.schools.length === 0
      ? emptyState({ iconName: 'school', title: 'دانش‌آموزی با مدرسه ثبت‌شده نیست', hint: 'مدرسهٔ هر دانش‌آموز را از «دانش‌آموزان ← ویرایش» انتخاب کنید تا این‌جا شمرده شود.' })
      : dataTable({
          columns: [
            { key: 'name', label: 'مدرسه', render: (s) => el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'دانش‌آموزان این مدرسه', onclick: () => { location.hash = `#/students?school_id=${encodeURIComponent(s.schoolId)}`; } }, s.name) },
            { key: 'students', label: 'دانش‌آموز', render: (s) => fa(s.students), align: 'end' }
          ],
          rows: r.schools
        })
  });"""
))

REPORTS.append((
"""  const topStudentsCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'پرتکرارترین دانش‌آموزان'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام مرور پوشش خدمات: چه کسانی بیشترین مراجعه را دارند تا تصمیم ادامهٔ مسیر درمانشان گرفته شود.')),
    el('div', { class: 'card__body' },
      r.topStudents.length === 0
        ? emptyState({ iconName: 'student', title: 'جلسه‌ای در این بازه ثبت نشده', hint: 'بازهٔ گزارش را عوض کنید، یا بعد از برگزاری جلسه‌ها همین‌جا را ببینید.' })
        : dataTable({
            columns: [
              { key: 'studentName', label: 'دانش‌آموز' },
              { key: 'sessions', label: 'جلسات', render: (s) => fa(s.sessions) },
              { key: 'absents', label: 'غیبت', render: (s) => s.absents > 0 ? el('span', { class: 'badge badge--error' }, fa(s.absents)) : fa(0) },
              { key: 'go', label: 'پروفایل', align: 'end', render: (s) => s.studentId
                ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'پروفایل', 'aria-label': `پروفایل ${s.studentName ?? 'دانش‌آموز'}`, onclick: () => { location.hash = `#/students/${s.studentId}`; } }, icon('user', 15))
                : el('span', { class: 'cell-sub', title: 'دانش‌آموز این رکورد حذف شده است' }, '—') }
            ],
            rows: r.topStudents
          })
    )
  );""",
"""  const topStudentsCard = card({
    title: 'پرتکرارترین دانش‌آموزان',
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام مرور پوشش خدمات: چه کسانی بیشترین مراجعه را دارند تا تصمیم ادامهٔ مسیر درمانشان گرفته شود.'),
    body: r.topStudents.length === 0
      ? emptyState({ iconName: 'student', title: 'جلسه‌ای در این بازه ثبت نشده', hint: 'بازهٔ گزارش را عوض کنید، یا بعد از برگزاری جلسه‌ها همین‌جا را ببینید.' })
      : dataTable({
          columns: [
            { key: 'studentName', label: 'دانش‌آموز' },
            { key: 'sessions', label: 'جلسات', render: (s) => fa(s.sessions) },
            { key: 'absents', label: 'غیبت', render: (s) => s.absents > 0 ? el('span', { class: 'badge badge--error' }, fa(s.absents)) : fa(0) },
            { key: 'go', label: 'پروفایل', align: 'end', render: (s) => s.studentId
              ? el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'پروفایل', 'aria-label': `پروفایل ${s.studentName ?? 'دانش‌آموز'}`, onclick: () => { location.hash = `#/students/${s.studentId}`; } }, icon('user', 15))
              : el('span', { class: 'cell-sub', title: 'دانش‌آموز این رکورد حذف شده است' }, '—') }
          ],
          rows: r.topStudents
        })
  });"""
))

REPORTS.append((
"""  const tagsCard = r.topTags.length > 0
    ? el('div', { class: 'card' },
        el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'برچسب‌های پرتکرار'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر و درمانگر، در مرور بایگانی: کدام موضوعها تکرار می‌شوند تا تصمیم محتوای دانش‌افزایی گرفته شود.')),
        el('div', { class: 'card__body', style: { display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' } },
          r.topTags.map((t) => el('span', { class: 'badge badge--neutral', role: 'link', tabindex: 0, style: { cursor: 'pointer' }, title: `برچسب «${t.name}» (${t.category}) — مشاهدهٔ دانش‌آموزان`, onclick: () => { location.hash = `#/students?tag_id=${encodeURIComponent(t.tagId)}`; }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = `#/students?tag_id=${encodeURIComponent(t.tagId)}`; } } }, `${t.name} · ${fa(t.count)}`))
        )
      )
    : null;""",
"""  const tagsCard = r.topTags.length > 0
    ? card({
        title: 'برچسب‌های پرتکرار',
        hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر و درمانگر، در مرور بایگانی: کدام موضوعها تکرار می‌شوند تا تصمیم محتوای دانش‌افزایی گرفته شود.'),
        bodyStyle: { display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' },
        body: r.topTags.map((t) => el('span', { class: 'badge badge--neutral', role: 'link', tabindex: 0, style: { cursor: 'pointer' }, title: `برچسب «${t.name}» (${t.category}) — مشاهدهٔ دانش‌آموزان`, onclick: () => { location.hash = `#/students?tag_id=${encodeURIComponent(t.tagId)}`; }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = `#/students?tag_id=${encodeURIComponent(t.tagId)}`; } } }, `${t.name} · ${fa(t.count)}`))
      })
    : null;"""
))

REPORTS.append((
"""  const weeklyCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'روند هفتگی جلسات'),
      el('span', { class: 'badge badge--neutral' }, `${formatJalaliNumeric(adv.from)} تا ${formatJalaliNumeric(adv.to)}`),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در مقایسهٔ هفته‌ها: رشد یا افت جلسات کجاست تا تصمیم برنامهٔ ظرفیت بعدی گرفته شود.'),
    ),
    el('div', { class: 'card__body' },
      deferredChart(() => barChart({
        points: adv.weeks.map((w) => ({
          date: jalaliTick(w.weekStart),
          total: w.sessions,
          cancelled: w.cancelled
        }))
      }), { reserveH: 170 }),
      adv.weeks.length > 0
        ? el('p', { class: 'kpi__sub', style: { marginTop: 'var(--sp-2)' } }, 'هر ستون: جلسات هفته (شنبه‌محور) — بخش روشن: لغوشده')
        : null
    )
  );""",
"""  const weeklyCard = card({
    title: 'روند هفتگی جلسات',
    badge: el('span', { class: 'badge badge--neutral' }, `${formatJalaliNumeric(adv.from)} تا ${formatJalaliNumeric(adv.to)}`),
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، در مقایسهٔ هفته‌ها: رشد یا افت جلسات کجاست تا تصمیم برنامهٔ ظرفیت بعدی گرفته شود.'),
    body: [
      deferredChart(() => barChart({
        points: adv.weeks.map((w) => ({
          date: jalaliTick(w.weekStart),
          total: w.sessions,
          cancelled: w.cancelled
        }))
      }), { reserveH: 170 }),
      adv.weeks.length > 0
        ? el('p', { class: 'kpi__sub', style: { marginTop: 'var(--sp-2)' } }, 'هر ستون: جلسات هفته (شنبه‌محور) — بخش روشن: لغوشده')
        : null
    ]
  });"""
))

REPORTS.append((
"""  const funnelCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'قیف لیست انتظار — کل تاریخ'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام سنجش پذیرش: خانواده‌ها در کدام مرحلهٔ قیف می‌مانند تا تصمیم بازکردن گلوگاه جذب گرفته شود.')),
    el('div', { class: 'card__body' },
      adv.waitlist.total === 0
        ? emptyState({ iconName: 'clock', title: 'متقاضی‌ای ثبت نشده', hint: 'متقاضی‌های لیست انتظار از ماژول «لیست انتظار» ثبت می‌شوند.' })
        : funnelDonut
    ),
    el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/waitlist'; } }, 'لیست انتظار', icon('chevL', 13))
    )
  );""",
"""  const funnelCard = card({
    title: 'قیف لیست انتظار — کل تاریخ',
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای مدیر، هنگام سنجش پذیرش: خانواده‌ها در کدام مرحلهٔ قیف می‌مانند تا تصمیم بازکردن گلوگاه جذب گرفته شود.'),
    body: adv.waitlist.total === 0
      ? emptyState({ iconName: 'clock', title: 'متقاضی‌ای ثبت نشده', hint: 'متقاضی‌های لیست انتظار از ماژول «لیست انتظار» ثبت می‌شوند.' })
      : funnelDonut,
    foot: el('div', { style: { padding: '0 var(--sp-5) var(--sp-4)' } },
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { location.hash = '#/waitlist'; } }, 'لیست انتظار', icon('chevL', 13))
    )
  });"""
))

REPORTS.append((
"""  const weeksCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' }, el('div', { class: 'card__title' }, 'جزئیات هفته‌ها'),
      el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، در پیگیری قیف: هر هفته چند فراخوان و پذیرش بوده تا تصمیم اقدام هفتهٔ بعد گرفته شود.')),
    el('div', { class: 'card__body' }, weeksTable.root ?? weeksTable)
  );""",
"""  const weeksCard = card({
    title: 'جزئیات هفته‌ها',
    hint: el('p', { class: 'hint-text', style: { flexBasis: '100%', margin: '0' } }, 'برای دفتر، در پیگیری قیف: هر هفته چند فراخوان و پذیرش بوده تا تصمیم اقدام هفتهٔ بعد گرفته شود.'),
    body: weeksTable.root ?? weeksTable
  });"""
))

REPORTS.append((
"""    el('div', { class: 'card' },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'خلاصهٔ هر همکار'),
        el('span', { class: 'badge badge--neutral' }, `${fa(model.days.length)} روز`)),
      el('div', { class: 'card__body' }, summaryTable)),
    el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'دفتر روزبه‌روز — فقط روزهای کاری هر همکار'),
        el('span', { class: 'badge badge--neutral' }, 'اسکرول افقی')),
      el('div', { class: 'card__body' }, ledger)),""",
"""    card({
      title: 'خلاصهٔ هر همکار',
      badge: el('span', { class: 'badge badge--neutral' }, `${fa(model.days.length)} روز`),
      body: summaryTable
    }),
    card({
      title: 'دفتر روزبه‌روز — فقط روزهای کاری هر همکار',
      badge: el('span', { class: 'badge badge--neutral' }, 'اسکرول افقی'),
      style: { marginTop: 'var(--sp-4)' },
      body: ledger
    }),"""
))

apply('reports.js', REPORTS)
