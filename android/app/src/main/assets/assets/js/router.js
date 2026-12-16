import { el, errorState } from './ui.js';
import { setViewSignal } from './api.js';

const routes = [];

let notFoundRoute = null;

function enterFade(host) {
  host.classList.add('view-enter');
  const done = () => host.classList.remove('view-enter');
  host.addEventListener('animationend', done, { once: true });
  setTimeout(done, 340);
}

export function registerNotFound(route) {
  notFoundRoute = route;
}

export function register(pattern, view) {
  const keys = [];
  const regexStr = pattern
    .replace(/^#\//, '')
    .split('/')
    .map((seg) => {
      if (seg.startsWith(':')) {
        keys.push(seg.slice(1));
        return '([^/]+)';
      }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  routes.push({ regex: new RegExp(`^${regexStr}$`), keys, view });
}

export function navigate(hash) {
  if (location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash;
  }
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const path = pathPart ?? '';
  const query = {};
  if (queryPart) {
    for (const pair of queryPart.split('&')) {
      const [k, v] = pair.split('=');
      if (k) query[decodeURIComponent(k)] = decodeURIComponent(v ?? '');
    }
  }
  return { path, query };
}

let renderSeq = 0;
let viewAbort = null;

export async function render(outlet) {
  const seq = ++renderSeq;
  viewAbort?.abort();
  viewAbort = new AbortController();
  setViewSignal(viewAbort.signal);

  window.scrollTo(0, 0);

  const { path, query } = parseHash();
  for (const route of routes) {
    const match = path.match(route.regex);
    if (match) {
      const params = {};
      route.keys.forEach((k, i) => {
        params[k] = decodeURIComponent(match[i + 1]);
      });
      const host = document.createElement('div');
      host.className = 'view-host';
      outlet.replaceChildren(host);
      const ctx = { params, query, path };
      try {
        await route.view.render(host, ctx);
      } catch (err) {
        if (seq !== renderSeq) return route.view;
        outlet.replaceChildren(errorState(err, () => render(outlet)));
      }
      if (seq !== renderSeq) return route.view;
      enterFade(host);
      document.dispatchEvent(new CustomEvent('routechange', { detail: { path, view: route.view } }));
      return route.view;
    }
  }
  if (!path) {
    navigate('#/dashboard');
    return null;
  }
  if (!notFoundRoute) {
    navigate('#/dashboard');
    return null;
  }
  const host = document.createElement('div');
  host.className = 'view-host';
  outlet.replaceChildren(host);
  const ctx = { params: {}, query, path };
  try {
    await notFoundRoute.render(host, ctx);
  } catch (err) {
    if (seq !== renderSeq) return notFoundRoute;
    outlet.replaceChildren(errorState(err, () => render(outlet)));
  }
  if (seq !== renderSeq) return notFoundRoute;
  enterFade(host);
  document.dispatchEvent(new CustomEvent('routechange', { detail: { path, view: notFoundRoute, notFound: true } }));
  return notFoundRoute;
}

export function start(outlet) {
  window.addEventListener('hashchange', () => render(outlet));
  render(outlet);
}
