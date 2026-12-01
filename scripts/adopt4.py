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


WD = []

WD.append((
"import { el, icon, toast, toastError, skeletonState, errorState, emptyState, statusBadge, formModal, confirmModal, collapseRemove } from '../ui.js';",
"import { el, icon, toast, toastError, skeletonState, errorState, emptyState, statusBadge, formModal, confirmModal, collapseRemove, card } from '../ui.js';"
))

WD.append((
"""  const rel = relativeDayLabel(local.date);
  return el('div', { class: 'card wd-cal-card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('calendar', 16), 'تقویم'),
      quick
    ),
    el('div', { class: 'card__body' },
      el('div', { class: 'wd-cal__bar' },
        el('b', { class: 'wd-cal__date' }, formatJalaliFull(local.date)),
        board.isToday
          ? el('span', { class: 'badge badge--success' }, 'امروز')
          : el('span', { class: 'badge badge--neutral' }, rel ?? formatJalaliNumeric(local.date)),
        el('span', { class: 'wd-cal__count', title: 'جلسه‌های این روز (بدون لغوشده)' }, icon('board', 13), `${fa(board.sessionStats.total)} جلسه`)
      ),
      el('div', { class: 'wd-cal__wrap' }, monthNav, grid)
    )
  );""",
"""  const rel = relativeDayLabel(local.date);
  return card({
    title: 'تقویم',
    icon: 'calendar',
    badge: quick,
    class: 'wd-cal-card',
    body: [
      el('div', { class: 'wd-cal__bar' },
        el('b', { class: 'wd-cal__date' }, formatJalaliFull(local.date)),
        board.isToday
          ? el('span', { class: 'badge badge--success' }, 'امروز')
          : el('span', { class: 'badge badge--neutral' }, rel ?? formatJalaliNumeric(local.date)),
        el('span', { class: 'wd-cal__count', title: 'جلسه‌های این روز (بدون لغوشده)' }, icon('board', 13), `${fa(board.sessionStats.total)} جلسه`)
      ),
      el('div', { class: 'wd-cal__wrap' }, monthNav, grid)
    ]
  });"""
))

WD.append((
"""  return el('div', { class: 'card wd-att-card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('users', 16), 'حضور و غیاب همکاران'),
      el('div', { class: 'wd-att__chips' },
        chip(counts.present, 'حاضر', 'success'),
        chip(counts.absent, 'غایب', 'error'),
        chip(counts.late, 'تأخیر', 'warn'),
        chip(counts.leave, 'مرخصی', 'accent'),
        chip(counts.sick, 'بیمار', 'sick'),
        chip(counts.unmarked, 'بدون ثبت', 'neutral')
      )
    ),
    el('div', { class: 'card__body' }, body, offLine)
  );""",
"""  return card({
    title: 'حضور و غیاب همکاران',
    icon: 'users',
    badge: el('div', { class: 'wd-att__chips' },
      chip(counts.present, 'حاضر', 'success'),
      chip(counts.absent, 'غایب', 'error'),
      chip(counts.late, 'تأخیر', 'warn'),
      chip(counts.leave, 'مرخصی', 'accent'),
      chip(counts.sick, 'بیمار', 'sick'),
      chip(counts.unmarked, 'بدون ثبت', 'neutral')
    ),
    class: 'wd-att-card',
    body: [body, offLine]
  });"""
))

WD.append((
"""  return el('div', { class: 'card wd-appts-card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('board', 16), isTherapist() ? 'جلسات من' : 'درمانگران و نوبت‌ها'),
      el('div', { class: 'wd-att__chips' },
        chip(ss.total, 'جلسه', 'primary', 'جلسه‌های این روز'),
        ss.pending > 0 ? chip(ss.pending, 'بدون ثبت', 'neutral', 'جلسات بدون ثبت حضور دانش‌آموز') : null,
        ss.present > 0 ? chip(ss.present, 'حاضر', 'success') : null,
        ss.absent > 0 ? chip(ss.absent, 'غایب', 'error') : null,
        board.assessmentsToday > 0 ? chip(board.assessmentsToday, 'ارزیابی امروز', 'accent', 'گزارش‌های جلسهٔ ثبت‌شدهٔ امروز') : null
      )
    ),
    el('div', { class: 'card__body' }, body)
  );""",
"""  return card({
    title: isTherapist() ? 'جلسات من' : 'درمانگران و نوبت‌ها',
    icon: 'board',
    badge: el('div', { class: 'wd-att__chips' },
      chip(ss.total, 'جلسه', 'primary', 'جلسه‌های این روز'),
      ss.pending > 0 ? chip(ss.pending, 'بدون ثبت', 'neutral', 'جلسات بدون ثبت حضور دانش‌آموز') : null,
      ss.present > 0 ? chip(ss.present, 'حاضر', 'success') : null,
      ss.absent > 0 ? chip(ss.absent, 'غایب', 'error') : null,
      board.assessmentsToday > 0 ? chip(board.assessmentsToday, 'ارزیابی امروز', 'accent', 'گزارش‌های جلسهٔ ثبت‌شدهٔ امروز') : null
    ),
    class: 'wd-appts-card',
    body
  });"""
))

WD.append((
"""  return el('div', { class: 'card wd-notes-card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('edit', 16), 'توضیحات روز'),
      el('span', { class: 'badge badge--neutral' }, `${fa(board.notes.length)} ثبت`)
    ),
    el('div', { class: 'card__body' }, list, addForm)
  );""",
"""  return card({
    title: 'توضیحات روز',
    icon: 'edit',
    badge: el('span', { class: 'badge badge--neutral' }, `${fa(board.notes.length)} ثبت`),
    class: 'wd-notes-card',
    body: [list, addForm]
  });"""
))

WD.append((
"""  const card = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, icon('bell', 16), 'ثبت‌های عقب‌افتاده'),
      el('span', { class: 'badge badge--warning' }, `${fa(pending.length)} نوبت`)
    ),
    el('div', { class: 'card__body att-list' },
      shown.map((p) =>
        el('div', { class: 'att-row att-row--student', dataset: { apptId: p.appointmentId, studentId: p.studentId } },
          el('div', { class: 'att-row__id' },
            el('div', { class: 'staff-mini__avatar staff-mini__avatar--alt' }, p.studentName.trim().charAt(0)),
            el('div', {},
              el('div', { class: 'att-row__name' }, p.studentName),
              el('div', { class: 'att-row__meta' }, `${formatJalaliNumeric(p.startAt.slice(0, 10))} · ساعت ${fa(tehranTimeOfIso(p.startAt))}`)
            )
          ),
          el('div', { class: 'att-row__seg att-row__seg--actions' },
            el('button', { class: 'btn btn--sm btn--primary', type: 'button', onclick: (e) => markOverdue(p, 'present', e.currentTarget) }, icon('check', 15), 'حاضر'),
            el('button', { class: 'btn btn--sm btn--danger-ghost', type: 'button', onclick: (e) => markOverdue(p, 'absent', e.currentTarget) }, icon('x', 15), 'غایب')
          )
        )
      ),
      pending.length > shown.length
        ? el('div', { class: 'hint-text', style: { marginTop: 'var(--sp-3)' } }, `و ${fa(pending.length - shown.length)} مورد دیگر — پس از ثبت همین‌ها به‌روزرسانی می‌شود`)
        : null
    )
  );
  slot.appendChild(card);""",
"""  const overdueCard = card({
    title: 'ثبت‌های عقب‌افتاده',
    icon: 'bell',
    badge: el('span', { class: 'badge badge--warning' }, `${fa(pending.length)} نوبت`),
    bodyClass: 'card__body att-list',
    body: [
      shown.map((p) =>
        el('div', { class: 'att-row att-row--student', dataset: { apptId: p.appointmentId, studentId: p.studentId } },
          el('div', { class: 'att-row__id' },
            el('div', { class: 'staff-mini__avatar staff-mini__avatar--alt' }, p.studentName.trim().charAt(0)),
            el('div', {},
              el('div', { class: 'att-row__name' }, p.studentName),
              el('div', { class: 'att-row__meta' }, `${formatJalaliNumeric(p.startAt.slice(0, 10))} · ساعت ${fa(tehranTimeOfIso(p.startAt))}`)
            )
          ),
          el('div', { class: 'att-row__seg att-row__seg--actions' },
            el('button', { class: 'btn btn--sm btn--primary', type: 'button', onclick: (e) => markOverdue(p, 'present', e.currentTarget) }, icon('check', 15), 'حاضر'),
            el('button', { class: 'btn btn--sm btn--danger-ghost', type: 'button', onclick: (e) => markOverdue(p, 'absent', e.currentTarget) }, icon('x', 15), 'غایب')
          )
        )
      ),
      pending.length > shown.length
        ? el('div', { class: 'hint-text', style: { marginTop: 'var(--sp-3)' } }, `و ${fa(pending.length - shown.length)} مورد دیگر — پس از ثبت همین‌ها به‌روزرسانی می‌شود`)
        : null
    ]
  });
  slot.appendChild(overdueCard);"""
))

CS = []

CS.append((
"""    return el('div', { class: 'card', style: { marginBottom: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('h3', { style: { margin: 0 } }, 'ساخت مرکز ابری با کلید کلادفلر'),
        el('span', { class: 'badge badge--neutral' }, 'A1')
      ),
      el('div', { class: 'card__body' },""",
"""    return card({
      title: el('h3', { style: { margin: 0 } }, 'ساخت مرکز ابری با کلید کلادفلر'),
      badge: el('span', { class: 'badge badge--neutral' }, 'A1'),
      style: { marginBottom: 'var(--sp-4)' },
      body: ["""
))

CS.append((
"""            verifyBtn,
            el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.step = 'choice'; paint(); } }, 'بازگشت')
          )
        )
      )
    );
  }""",
"""            verifyBtn,
            el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.step = 'choice'; paint(); } }, 'بازگشت')
          )
        )
      ]
    });
  }"""
))

apply('working-day.js', WD)
apply('cloud-setup.js', CS)
