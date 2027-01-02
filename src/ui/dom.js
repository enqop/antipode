// Small helpers for making elements, and for the few things that are remembered.

/** h('p.lead', { id: 'x' }, 'text', child) */
export function h(tag, attrs, ...children) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) (children.unshift(attrs), (attrs = {}));
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // only ever given text from this repository, through md()
    else if (k === 'class') el.className = [el.className, v].filter(Boolean).join(' ');
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && !['list', 'form', 'width', 'height', 'role'].includes(k) && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(9).filter((c) => c != null && c !== false).map((c) => (typeof c === 'number' ? String(c) : c)));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...children.flat(9).filter((c) => c != null && c !== false).map((c) => (typeof c === 'number' ? String(c) : c)));
  return el;
}

/** Icons are drawn here, on a grid of 20. */
const ICONS = {
  play: 'M6 4l10 6-10 6z', pause: 'M6 4h3v12H6zM11 4h3v12h-3z', again: 'M10 4a6 6 0 1 1-5.7 4.1M4 3.5V8h4.5', back: 'M12 4l-6 6 6 6', next: 'M8 4l6 6-6 6', check: 'M4 10.5l4 4 8-9', close: 'M5 5l10 10M15 5L5 15', sun: 'M10 6.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M16 4l-1.4 1.4M5.4 14.6L4 16', moon: 'M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z', copy: 'M7 7V4h9v9h-3M4 7h9v9H4z', lock: 'M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9', plus: 'M10 4v12M4 10h12', up: 'M10 16V4M5 9l5-5 5 5', down: 'M10 4v12M5 11l5 5 5-5',
};
const FILLED = new Set(['play', 'pause']);
export const icon = (name, label) =>
  svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': label ? null : 'true', role: label ? 'img' : null, 'aria-label': label }, svg('path', { d: ICONS[name], fill: FILLED.has(name) ? 'currentColor' : 'none', stroke: FILLED.has(name) ? 'none' : 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

const KEY = 'antipode';
/** Progress and answers, kept in this browser and nowhere else. */
export const store = {
  refused: false,
  ears: new Set(),
  listen: (f) => (store.ears.add(f), () => store.ears.delete(f)),
  read() {
    if (this.refused) return this.memory;
    try {
      const all = JSON.parse(localStorage.getItem(KEY));
      return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
    } catch {
      return this.memory ?? {};
    }
  },
  get(key, or) {
    return this.read()[key] ?? or;
  },
  set(key, value) {
    const all = this.read();
    all[key] = value;
    this.memory = all;
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      // Private windows may refuse, and storage can be full. Then it lasts as long as the page does.
      this.refused = true;
      for (const f of this.ears) f();
    }
  },
};

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isDark = () => {
  const { mode } = document.documentElement.dataset;
  return mode === 'dark' || (mode !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
};

/** Light and dark can change while the page is open. Pictures on a canvas have to know. */
export function onMode(f) {
  const seen = new MutationObserver(f);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
  const device = matchMedia('(prefers-color-scheme: dark)');
  device.addEventListener('change', f);
  return () => (seen.disconnect(), device.removeEventListener('change', f));
}

/** Milliseconds for people. */
export function time(ms) {
  if (ms == null) return '';
  if (ms < 1) return '<1 ms';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  if (ms < 3_600_000) {
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
  }
  if (ms < 172_800_000) return `${+(ms / 3_600_000).toFixed(1)} h`;
  return `${+(ms / 86_400_000).toFixed(1)} days`;
}
export const many = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)} billion` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)} million` : Math.round(n).toLocaleString('en'));

/** Round moments for the axis of a chart. */
export function ticks(end, most = 5) {
  const S = 1000;
  const M = 60 * S;
  const H = 60 * M;
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, S, 2 * S, 5 * S, 10 * S, 15 * S, 30 * S, M, 2 * M, 5 * M, 10 * M, 15 * M, 30 * M, H, 2 * H, 3 * H, 6 * H, 12 * H, 24 * H, 48 * H, 168 * H, 336 * H];
  const step = steps.find((s) => end / s <= most) ?? end;
  return Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step);
}
