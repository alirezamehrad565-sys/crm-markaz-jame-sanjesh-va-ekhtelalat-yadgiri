import { el, icon } from '../ui.js';
import { openPalette } from '../global-search.js';


export async function renderNotFound(container, ctx) {
  const requested = location.hash || `#/${ctx?.path ?? ''}`;
  container.replaceChildren(
    el('div', { class: 'empty' },
      el('div', {
        'aria-hidden': 'true',
        style: {
          fontSize: 'calc(var(--fs-3xl) * 2.5)',
          fontWeight: '700',
          lineHeight: '1.15',
          letterSpacing: '0.04em',
          color: 'var(--primary-hover)'
        }
      }, '۴۰۴'),
      el('div', { class: 'empty__title', style: { fontSize: 'var(--fs-3xl)' } }, 'این صفحه پیدا نشد'),
      el('div', { class: 'empty__hint' }, 'ممکن است لینک تغییر کرده باشد یا آدرس اشتباه وارد شده باشد.'),
      el('div', {
        class: 'empty__hint',
        style: {
          fontSize: 'var(--fs-xs)',
          direction: 'ltr',
          maxWidth: 'none',
          overflowWrap: 'anywhere',
          opacity: '0.75'
        }
      }, requested),
      el('div', {
        style: { display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-2)', flexWrap: 'wrap', justifyContent: 'center' }
      },
        el('button', {
          type: 'button',
          class: 'btn btn--primary',
          onclick: () => { location.hash = '#/dashboard'; }
        }, icon('dashboard', 16), 'بازگشت به داشبورد'),
        el('button', {
          type: 'button',
          class: 'btn btn--ghost',
          onclick: () => openPalette()
        }, icon('search', 16), 'جستجوی دانش‌آموز')
      )
    )
  );
}
