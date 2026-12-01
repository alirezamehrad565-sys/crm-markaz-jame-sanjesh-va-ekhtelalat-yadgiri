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


SC = []

SC.append((
"""  tabs,
  collapseRemove,
  flashNode,
  lockBtn
} from '../ui.js';""",
"""  tabs,
  collapseRemove,
  flashNode,
  lockBtn,
  card,
  chipFilter,
  sparkChart
} from '../ui.js';"""
))

SC.append((
"""  const preChips = el('div', { class: 'sanj-chips' });
  const drawChips = () => {
    preChips.replaceChildren(
      ...PREDEFINED.map((t) =>
        el('button', {
          type: 'button',
          class: `chip${composer.toggles.has(t.label) ? ' is-active' : ''}`,
          'aria-pressed': composer.toggles.has(t.label) ? 'true' : 'false',
          onclick: () => {
            composer.toggles.has(t.label) ? composer.toggles.delete(t.label) : composer.toggles.add(t.label);
            drawChips();
            drawPreview();
          }
        }, t.label)
      )
    );
  };
  drawChips();""",
"""  const preChips = chipFilter({
    class: 'sanj-chips',
    items: PREDEFINED.map((t) => ({
      label: t.label,
      isOn: () => composer.toggles.has(t.label),
      onSelect: () => {
        composer.toggles.has(t.label) ? composer.toggles.delete(t.label) : composer.toggles.add(t.label);
        drawPreview();
      }
    }))
  });"""
))

SC.append((
"""        drawPreview();
        drawChips();
      }))""",
"""        drawPreview();
        preChips.paint();
      }))"""
))

SC.append((
"""    setExtraValues(e);
    drawChips();
    drawPreview();
    syncComposerMode();
    input.focus();
  };""",
"""    setExtraValues(e);
    preChips.paint();
    drawPreview();
    syncComposerMode();
    input.focus();
  };"""
))

SC.append((
"""    setExtraValues(null);
    drawChips();
    drawPreview();
    syncComposerMode();
    input.focus();
  };""",
"""    setExtraValues(null);
    preChips.paint();
    drawPreview();
    syncComposerMode();
    input.focus();
  };"""
))

SC.append((
"""      setExtraValues(null);
      drawChips();
      drawPreview();
      input.focus();""",
"""      setExtraValues(null);
      preChips.paint();
      drawPreview();
      input.focus();"""
))

SC.append((
"""        el('div', { class: 'sanj-hint', style: { marginBottom: 'var(--sp-2)' } }, 'برچسب وضعیت (لمس کنید تا روشن شود)'),
        preChips
      ),""",
"""        el('div', { class: 'sanj-hint', style: { marginBottom: 'var(--sp-2)' } }, 'برچسب وضعیت (لمس کنید تا روشن شود)'),
        preChips.root
      ),"""
))

SC.append((
"""  const rowsZone = el('div', { class: 'card__body' });""",
"""  const rowsZone = el('div', {});"""
))

SC.append((
"""  const listCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, isToday ? 'لیست روز سنجش امروز' : `لیست روز سنجش — ${formatJalaliFull(selected)}`),
      listCount
    ),
    rowsZone
  );""",
"""  const listCard = card({
    title: isToday ? 'لیست روز سنجش امروز' : `لیست روز سنجش — ${formatJalaliFull(selected)}`,
    badge: listCount,
    body: rowsZone
  });"""
))

SC.append((
"""  const quickBtns = QUICKS.map((q) =>
    el('button', {
      type: 'button',
      class: `chip${state.quick === q.id ? ' is-active' : ''}`,
      'aria-pressed': String(state.quick === q.id),
      onclick: () => {
        if (state.quick === q.id) return;
        state.quick = q.id;
        syncQuickUI();
        customDates.style.display = state.quick === 'custom' ? '' : 'none';
        void refreshResults();
      }
    }, q.label)
  );

  const quickChips = el('div', { class: 'sanj-chips', role: 'group', 'aria-label': 'بازهٔ سریع' }, ...quickBtns);
  const syncQuickUI = () => {
    quickBtns.forEach((b, i) => {
      const on = state.quick === QUICKS[i].id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  };""",
"""  const quickChips = chipFilter({
    class: 'sanj-chips',
    ariaLabel: 'بازهٔ سریع',
    items: QUICKS.map((q) => ({
      label: q.label,
      isOn: () => state.quick === q.id,
      onSelect: () => {
        if (state.quick === q.id) return;
        state.quick = q.id;
        customDates.style.display = state.quick === 'custom' ? '' : 'none';
        void refreshResults();
      }
    }))
  });"""
))

SC.append((
"""  const filterChips = [el('button', {
    type: 'button',
    'data-tag': '__all_referrals__',
    class: `chip${allReferralsSelected() ? ' is-active' : ''}`,
    'aria-pressed': String(allReferralsSelected()),
    onclick: () => {
      state.tagFilter = state.tagFilter.length > 0 ? [] : [...REFERRALS];
      syncTagUI();
      void refreshResults();
    }
  }, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } }, icon('alert', 13), 'نیازمند پیگیری (همهٔ ارجاع‌ها)')),
  ...PREDEFINED.map((t) =>
    el('button', {
      type: 'button',
      'data-tag': t.label,
      class: `chip${state.tagFilter.includes(t.label) ? ' is-active' : ''}`,
      'aria-pressed': state.tagFilter.includes(t.label) ? 'true' : 'false',
      onclick: () => {
        state.tagFilter.includes(t.label)
          ? state.tagFilter = state.tagFilter.filter((x) => x !== t.label)
          : state.tagFilter.push(t.label);
        syncTagUI();
        void refreshResults();
      }
    }, t.label)
  ),
  ...customTags.map((t) =>
    el('button', {
      type: 'button',
      'data-tag': t.label,
      class: `chip${state.tagFilter.includes(t.label) ? ' is-active' : ''}`,
      'aria-pressed': state.tagFilter.includes(t.label) ? 'true' : 'false',
      onclick: () => {
        state.tagFilter.includes(t.label)
          ? state.tagFilter = state.tagFilter.filter((x) => x !== t.label)
          : state.tagFilter.push(t.label);
        syncTagUI();
        void refreshResults();
      }
    }, '# ', t.label)
  )];

  const clearChip = el('button', {
    type: 'button',
    class: 'chip',
    style: { display: state.tagFilter.length > 0 ? '' : 'none' },
    onclick: () => { state.tagFilter = []; syncTagUI(); void refreshResults(); }
  }, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } }, icon('x', 12), 'پاک‌کردن فیلتر برچسب‌ها'));

  const syncTagUI = () => {
    for (const b of [...filterChips, clearChip]) {
      const label = b.getAttribute('data-tag');
      if (!label) continue;
      const on = label === '__all_referrals__' ? allReferralsSelected() : state.tagFilter.includes(label);
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    clearChip.style.display = state.tagFilter.length > 0 ? '' : 'none';
  };

  const tagFilterChips = el('div', { class: 'sanj-chips', role: 'group', 'aria-label': 'فیلتر پیگیری' }, ...filterChips, clearChip);""",
"""  const clearChip = el('button', {
    type: 'button',
    class: 'chip',
    style: { display: state.tagFilter.length > 0 ? '' : 'none' },
    onclick: () => { state.tagFilter = []; tagChips.paint(); clearChip.style.display = 'none'; void refreshResults(); }
  }, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } }, icon('x', 12), 'پاک‌کردن فیلتر برچسب‌ها'));

  const toggleTag = (label) => {
    state.tagFilter.includes(label)
      ? state.tagFilter = state.tagFilter.filter((x) => x !== label)
      : state.tagFilter.push(label);
    clearChip.style.display = state.tagFilter.length > 0 ? '' : 'none';
    void refreshResults();
  };

  const tagChips = chipFilter({
    class: 'sanj-chips',
    ariaLabel: 'فیلتر پیگیری',
    items: [
      {
        dataset: { tag: '__all_referrals__' },
        label: el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } }, icon('alert', 13), 'نیازمند پیگیری (همهٔ ارجاع‌ها)'),
        isOn: () => allReferralsSelected(),
        onSelect: () => {
          state.tagFilter = state.tagFilter.length > 0 ? [] : [...REFERRALS];
          clearChip.style.display = state.tagFilter.length > 0 ? '' : 'none';
          void refreshResults();
        }
      },
      ...PREDEFINED.map((t) => ({
        dataset: { tag: t.label },
        label: t.label,
        isOn: () => state.tagFilter.includes(t.label),
        onSelect: () => toggleTag(t.label)
      })),
      ...customTags.map((t) => ({
        dataset: { tag: t.label },
        label: ['# ', t.label],
        isOn: () => state.tagFilter.includes(t.label),
        onSelect: () => toggleTag(t.label)
      })),
      { node: clearChip }
    ]
  });
  const tagFilterChips = tagChips.root;"""
))

SC.append((
"""  const filterCard = el('div', { class: 'card' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'فیلتر گزارش'),
      filterSub
    ),
    el('div', { class: 'card__body sanj-composer' },
      quickChips,
      customDates,
      searchInput,
      el('div', {},
        el('div', { class: 'sanj-hint', style: { marginBottom: 'var(--sp-2)' } }, 'فیلتر برچسب (پیش‌فرض: بدون فیلتر)'),
        tagFilterChips
      )
    )
  );""",
"""  const filterCard = card({
    title: 'فیلتر گزارش',
    badge: filterSub,
    bodyClass: 'card__body sanj-composer',
    body: [
      quickChips.root,
      customDates,
      searchInput,
      el('div', {},
        el('div', { class: 'sanj-hint', style: { marginBottom: 'var(--sp-2)' } }, 'فیلتر برچسب (پیش‌فرض: بدون فیلتر)'),
        tagFilterChips
      )
    ]
  });"""
))

SC.append((
"""    const breakdownCard = stats.perTag.length === 0 ? null : el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'تفکیک برچسب‌ها'),
        el('span', { class: 'cell-sub' }, 'کارمند سنجش‌گر، مهدکودک مبدأ و وضعیت‌ها')
      ),
      el('div', { class: 'card__body', style: { display: 'grid', gap: 'var(--sp-2)' } },
        ...stats.perTag.slice(0, 12).map((t) => {
          const max = Math.max(...stats.perTag.map((x) => x.count));
          const color = t.kind === 'referral' ? 'var(--error)' : t.kind === 'status' ? 'var(--accent)' : 'var(--primary)';
          return el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' } },
            el('span', { class: 'cell-main', style: { width: '150px', flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
              t.kind === 'custom' ? '# ' : '', t.label
            ),
            el('div', { class: 'sanj-bar' },
              el('span', { style: { width: `${Math.max(6, (t.count / max) * 100)}%`, background: color } })
            ),
            el('b', { style: { width: '28px', textAlign: 'left', fontSize: 'var(--fs-sm)' } }, fa(t.count))
          );
        })
      )
    );""",
"""    const breakdownCard = stats.perTag.length === 0 ? null : card({
      title: 'تفکیک برچسب‌ها',
      badge: el('span', { class: 'cell-sub' }, 'کارمند سنجش‌گر، مهدکودک مبدأ و وضعیت‌ها'),
      style: { marginTop: 'var(--sp-4)' },
      bodyStyle: { display: 'grid', gap: 'var(--sp-2)' },
      body: stats.perTag.slice(0, 12).map((t) => {
        const max = Math.max(...stats.perTag.map((x) => x.count));
        const color = t.kind === 'referral' ? 'var(--error)' : t.kind === 'status' ? 'var(--accent)' : 'var(--primary)';
        return el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' } },
          el('span', { class: 'cell-main', style: { width: '150px', flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
            t.kind === 'custom' ? '# ' : '', t.label
          ),
          el('div', { class: 'sanj-bar' },
            el('span', { style: { width: `${Math.max(6, (t.count / max) * 100)}%`, background: color } })
          ),
          el('b', { style: { width: '28px', textAlign: 'left', fontSize: 'var(--fs-sm)' } }, fa(t.count))
        );
      })
    });"""
))

SC.append((
"""    const followCard = el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'نیازمند پیگیری (ارجاع هوش)'),
        el('span', { class: `badge ${followUps.length > 0 ? 'badge--error' : 'badge--success'}` }, fa(followUps.length))
      ),
      el('div', { class: 'card__body' },
        followUps.length === 0
          ? emptyState({ iconName: 'check', title: 'در این بازه مورد ارجاع هوش وجود ندارد', hint: 'نوآموزانِ ارجاع‌شده به آزمون هوش اینجا فهرست می‌شوند؛ با ثبت نتیجه از همین کارت به «نتایج ثبت‌شده» می‌روند.' })
          : el('div', { class: 'sanj-rows' },
              ...followUps.map((e) =>
                el('div', { class: 'sanj-row' },
                  el('div', { class: 'sanj-row__main' },
                    el('span', { class: 'cell-main' }, e.name),
                    el('span', { class: 'cell-sub' }, formatJalaliShort(e.day))
                  ),
                  el('div', { class: 'sanj-row__tags' },
                    e.tags.filter((t) => t === IQ_REFERRAL).map((t) => tagBadge(t))
                  ),
                  el('div', { class: 'sanj-row__actions' },
                    el('button', {
                      class: 'btn btn--soft btn--sm',
                      title: 'مودال ثبت اظهارنظر و پیشنهاد ارزیابی — نتیجهٔ ارزیابی تخصصی',
                      onclick: () => openIqResultModal(e, false, refreshResults)
                    }, icon('clipboard', 13), 'ثبت تست تخصصی')
                  )
                )
              )
            )
      )
    );""",
"""    const followCard = card({
      title: 'نیازمند پیگیری (ارجاع هوش)',
      badge: el('span', { class: `badge ${followUps.length > 0 ? 'badge--error' : 'badge--success'}` }, fa(followUps.length)),
      style: { marginTop: 'var(--sp-4)' },
      body: followUps.length === 0
        ? emptyState({ iconName: 'check', title: 'در این بازه مورد ارجاع هوش وجود ندارد', hint: 'نوآموزانِ ارجاع‌شده به آزمون هوش اینجا فهرست می‌شوند؛ با ثبت نتیجه از همین کارت به «نتایج ثبت‌شده» می‌روند.' })
        : el('div', { class: 'sanj-rows' },
            ...followUps.map((e) =>
              el('div', { class: 'sanj-row' },
                el('div', { class: 'sanj-row__main' },
                  el('span', { class: 'cell-main' }, e.name),
                  el('span', { class: 'cell-sub' }, formatJalaliShort(e.day))
                ),
                el('div', { class: 'sanj-row__tags' },
                  e.tags.filter((t) => t === IQ_REFERRAL).map((t) => tagBadge(t))
                ),
                el('div', { class: 'sanj-row__actions' },
                  el('button', {
                    class: 'btn btn--soft btn--sm',
                    title: 'مودال ثبت اظهارنظر و پیشنهاد ارزیابی — نتیجهٔ ارزیابی تخصصی',
                    onclick: () => openIqResultModal(e, false, refreshResults)
                  }, icon('clipboard', 13), 'ثبت تست تخصصی')
                )
              )
            )
      )
    });"""
))

SC.append((
"""    const handledCard = followHandled.length === 0 ? null : el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'نتایج ثبت‌شده (ارجاع هوش)'),
        el('span', { class: 'badge badge--success' }, fa(followHandled.length))
      ),
      el('div', { class: 'card__body' },
        el('div', { class: 'sanj-rows' },
          ...followHandled.map((e) =>
            el('div', { class: 'sanj-row' },
              el('div', { class: 'sanj-row__main' },
                el('span', { class: 'cell-main' }, e.name),
                el('span', { class: 'cell-sub' }, `نتیجه ثبت شد — ${formatJalaliShort(e.day)}`)
              ),
              el('div', { class: 'sanj-row__tags' },
                el('span', { class: 'badge badge--success' }, 'ثبت‌شده')
              ),
              el('div', { class: 'sanj-row__actions' },
                el('button', {
                  class: 'btn btn--ghost btn--sm',
                  title: 'ویرایش نتیجهٔ ثبت‌شده — همهٔ مقادیر قبلی در فرم بارگذاری می‌شود',
                  onclick: () => openIqResultModal(e, true, refreshResults)
                }, icon('edit', 13), 'ویرایش نتیجهٔ تست تخصصی')
              )
            )
          )
        )
      )
    );""",
"""    const handledCard = followHandled.length === 0 ? null : card({
      title: 'نتایج ثبت‌شده (ارجاع هوش)',
      badge: el('span', { class: 'badge badge--success' }, fa(followHandled.length)),
      style: { marginTop: 'var(--sp-4)' },
      body: el('div', { class: 'sanj-rows' },
        ...followHandled.map((e) =>
          el('div', { class: 'sanj-row' },
            el('div', { class: 'sanj-row__main' },
              el('span', { class: 'cell-main' }, e.name),
              el('span', { class: 'cell-sub' }, `نتیجه ثبت شد — ${formatJalaliShort(e.day)}`)
            ),
            el('div', { class: 'sanj-row__tags' },
              el('span', { class: 'badge badge--success' }, 'ثبت‌شده')
            ),
            el('div', { class: 'sanj-row__actions' },
              el('button', {
                class: 'btn btn--ghost btn--sm',
                title: 'ویرایش نتیجهٔ ثبت‌شده — همهٔ مقادیر قبلی در فرم بارگذاری می‌شود',
                onclick: () => openIqResultModal(e, true, refreshResults)
              }, icon('edit', 13), 'ویرایش نتیجهٔ تست تخصصی')
            )
          )
        )
      )
    });"""
))

SC.append((
"""    const listCard = el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
      el('div', { class: 'card__head' },
        el('div', { class: 'card__title' }, 'سنجش‌های بازه'),
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center' } },
          el('span', { class: 'badge badge--neutral' }, `${fa(entries.length)} ردیف`),
          el('button', {
            class: 'btn btn--soft btn--sm',
            disabled: entries.length === 0 ? true : null,
            onclick: () => exportCsv(entries, range)
          }, icon('download', 15), 'خروجی CSV')
        )
      ),
      el('div', { class: 'card__body card__body--flush', style: { overflowX: 'auto' } },
        entries.length === 0
          ? el('div', { style: { padding: 'var(--sp-4)' } }, emptyState({ iconName: 'clip', title: 'برای این فیلترها موردی نیست', hint: 'بازهٔ زمانی یا فیلتر برچسب را عوض کنید — ثبت تازه هم از تب «ثبت روزانه» انجام می‌شود.' }))
          : buildEntriesTable(entries)
      )
    );""",
"""    const listCard = card({
      title: 'سنجش‌های بازه',
      badge: el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center' } },
        el('span', { class: 'badge badge--neutral' }, `${fa(entries.length)} ردیف`),
        el('button', {
          class: 'btn btn--soft btn--sm',
          disabled: entries.length === 0 ? true : null,
          onclick: () => exportCsv(entries, range)
        }, icon('download', 15), 'خروجی CSV')),
      style: { marginTop: 'var(--sp-4)' },
      bodyClass: 'card__body card__body--flush',
      bodyStyle: { overflowX: 'auto' },
      body: entries.length === 0
        ? el('div', { style: { padding: 'var(--sp-4)' } }, emptyState({ iconName: 'clip', title: 'برای این فیلترها موردی نیست', hint: 'بازهٔ زمانی یا فیلتر برچسب را عوض کنید — ثبت تازه هم از تب «ثبت روزانه» انجام می‌شود.' }))
        : buildEntriesTable(entries)
    });"""
))

SC.append((
"""  const max = Math.max(1, ...cols.map((c) => c.count));
  return el('div', { class: 'card', style: { marginTop: 'var(--sp-4)' } },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'روند روزانهٔ سنجش'),
      el('span', { class: 'cell-sub' }, 'بازهٔ ۱۴ روز اخیر')
    ),
    el('div', { class: 'card__body' },
      el('div', { class: 'sanj-chart' },
        ...cols.map((c) =>
          el('div', { class: 'sanj-chart__col', 'aria-label': `${formatJalaliFull(c.day)} — ${fa(c.count)} سنجش`, role: 'img' },
            el('span', { class: 'sanj-chart__label' }, c.count > 0 ? fa(c.count) : ''),
            c.count === 0
              ? el('div', { class: 'sanj-chart__bar', style: { height: '3px', opacity: '.35' } })
              : el('div', { class: 'sanj-chart__bar', style: { height: `${Math.max(3, (c.count / max) * 72)}px` } }),
            el('span', { class: 'sanj-chart__label' }, fa(toJalali(...c.day.split('-').map(Number)).jd))
          )
        )
      )
    )
  );""",
"""  return card({
    title: 'روند روزانهٔ سنجش',
    badge: el('span', { class: 'cell-sub' }, 'بازهٔ ۱۴ روز اخیر'),
    style: { marginTop: 'var(--sp-4)' },
    body: sparkChart(cols.map((c) => c.count), cols.map((c) => fa(toJalali(...c.day.split('-').map(Number)).jd)), {
      class: 'sanj-chart',
      tag: 'span',
      numClass: 'sanj-chart__label',
      dayClass: 'sanj-chart__label',
      barClass: 'sanj-chart__bar',
      zeroHeight: 3,
      minHeight: 3,
      round: false,
      hideZeroNum: true,
      colAttrs: (v, i) => ({ 'aria-label': `${formatJalaliFull(cols[i].day)} — ${fa(v)} سنجش`, role: 'img' })
    })
  });"""
))

SC.append((
"""  const card = el('div', { class: 'card sanj-widget' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title', title: 'فهرست غربال نوآموزانِ همین روز — از ماژول سنجش روزانه' },
        icon('board', 16), 'سنجش‌های این روز'),
      headCount
    ),
    body
  );
  box.appendChild(card);""",
"""  const widgetCard = el('div', { class: 'card sanj-widget' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title', title: 'فهرست غربال نوآموزانِ همین روز — از ماژول سنجش روزانه' },
        icon('board', 16), 'سنجش‌های این روز'),
      headCount
    ),
    body
  );
  box.appendChild(widgetCard);"""
))

apply('screening.js', SC)
