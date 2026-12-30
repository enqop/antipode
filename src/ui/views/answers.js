// Every answer as a dot: who got it, when, and what it said. Two colors in the
// same column mean that two people were told different things.

import { h, svg, time, ticks } from '../dom.js';
import { caller, whoOf } from './common.js';

const SHAPES = ['circle', 'square', 'diamond', 'triangle', 'ring', 'cross'];
const COLORS = ['var(--near)', 'var(--far)', 'var(--code)', 'var(--soft)', 'var(--blue-ink)', 'var(--ink)'];

const shape = (i, x, y, r, extra) => {
  const color = COLORS[i % 6];
  const kind = SHAPES[i % 6];
  const a = { ...extra, fill: kind === 'ring' || kind === 'cross' ? 'none' : color, stroke: kind === 'ring' || kind === 'cross' ? color : 'var(--card)', 'stroke-width': kind === 'ring' || kind === 'cross' ? 2.4 : 1 };
  if (kind === 'circle' || kind === 'ring') return svg('circle', { cx: x, cy: y, r: kind === 'ring' ? r - 1 : r, ...a });
  if (kind === 'square') return svg('rect', { x: x - r * 0.9, y: y - r * 0.9, width: r * 1.8, height: r * 1.8, rx: 1, ...a });
  if (kind === 'diamond') return svg('path', { d: `M${x} ${y - r * 1.25}L${x + r * 1.25} ${y}L${x} ${y + r * 1.25}L${x - r * 1.25} ${y}z`, ...a });
  if (kind === 'triangle') return svg('path', { d: `M${x} ${y - r * 1.15}L${x + r * 1.15} ${y + r * 0.9}H${x - r * 1.15}z`, ...a });
  return svg('path', { d: `M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, ...a });
};

/** `tell` says what counts as the same answer. */
export function answersView(host, report, { tell, axis, tells } = {}) {
  // A function cannot cross from the background thread, so lessons send labels.
  const label = (v) => tells?.[v.id] ?? tell?.(v) ?? (v.failed ? 'no answer' : v.status >= 400 ? `${v.status}` : whoOf(v).word);
  const visits = report.visits.filter((v) => tells ? tells[v.id] != null : true);
  if (!visits.length) return { draw() {} };
  const rows = [...new Set(visits.map(caller))].slice(0, 16);
  // Numbers are shown as numbers.
  const digits = visits.every((v) => typeof label(v) === 'number' && Number.isFinite(label(v)));
  const kinds = [...new Set(visits.map(label))];
  // What went wrong always looks the same: a cross.
  const bad = (k) => /\berrors?\b|broken|no answer|^[45]\d\d$/.test(String(k));
  const fine = kinds.filter((k) => !bad(k));
  const look = (k) => (bad(k) ? 5 : fine.indexOf(k) % 5);
  const from = 0;
  const end = Math.max(1, ...visits.map((v) => v.end));
  const marks = report.events.filter((e) => ['note', 'deploy', 'purge', 'dns.change', 'terraform'].includes(e.kind) && e.at <= end && (e.kind !== 'deploy' || e.at > 0));
  const box = h('.answers');
  const legend = digits ? '' : h('ul.legend', kinds.slice(0, 8).map((k) => h('li', svg('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, shape(look(k), 7, 7, 5)), k)));
  host.replaceChildren(box, legend);
  let dots = [];
  let hand;
  let now = Infinity;

  const paint = () => {
    const W = Math.max(280, box.clientWidth);
    const left = Math.min(110, W * 0.26);
    const rowH = rows.length > 10 ? 24 : 30;
    const top = marks.length > 1 ? 42 : marks.length ? 30 : 10;
    const H = top + rows.length * rowH + 26;
    const x = (t) => left + ((t - from) / (end - from)) * (W - left - 14);
    const y = (i) => top + i * rowH + rowH / 2;
    const r = visits.length > 260 ? 3 : visits.length > 90 ? 4 : 5.5;
    dots = [];
    const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `${visits.length} answers. ${kinds.map((k) => `${visits.filter((v) => label(v) === k).length} said: ${k}`).join('. ')}` });
    rows.forEach((name, i) => el.append(svg('line', { x1: left, x2: W - 8, y1: y(i), y2: y(i), stroke: 'var(--line)' }), svg('text', { x: left - 8, y: y(i) + 4, 'text-anchor': 'end', class: 'lab' }, name.length > 15 ? `${name.slice(0, 14)}…` : name)));
    marks.forEach((m, i) => {
      const px = x(m.at);
      const words = m.text ?? { deploy: m.rollback ? `back to version ${m.version}` : `version ${m.version} for ${m.percent ?? 100}%`, purge: `purge ${m.what ?? ''}`, 'dns.change': 'the DNS record changes' }[m.kind];
      const flip = px > W * 0.62;
      el.append(svg('line', { x1: px, x2: px, y1: 20 + (i % 2) * 16, y2: H - 22, stroke: 'var(--ember)', 'stroke-dasharray': '3 3' }), svg('text', { x: px + (flip ? -5 : 5), y: 14 + (i % 2) * 16, class: 'lab hot', 'text-anchor': flip ? 'end' : 'start' }, words));
    });
    for (const t of ticks(end, W < 420 ? 3 : 6)) el.append(svg('text', { x: x(t), y: H - 6, class: 'lab', 'text-anchor': t === 0 ? 'start' : x(t) > W - 40 ? 'end' : 'middle' }, t === 0 ? axis ?? '0' : time(t)));
    for (const v of visits) {
      const i = rows.indexOf(caller(v));
      if (i < 0) continue;
      const k = look(label(v));
      const g = digits
        ? svg('g', { class: 'dot' }, svg('circle', { cx: x(v.end), cy: y(i), r: 11, fill: 'var(--blue-wash)' }), svg('text', { x: x(v.end), y: y(i) + 4.5, class: 'lab strong', 'text-anchor': 'middle' }, label(v)))
        : shape(k, x(v.end), y(i), r, { class: 'dot' });
      g.append(svg('title', {}, `${caller(v)}, ${time(v.end)}: ${label(v)} (${time(v.ms)})`));
      dots.push([g, v.end]);
      el.append(g);
    }
    hand = svg('line', { y1: top - 4, y2: H - 22, stroke: 'var(--ink)', 'stroke-width': 1.5 });
    el.append(hand);
    box.replaceChildren(el);
    box.dataset.w = W;
    const px = (t) => x(Math.min(end, t));
    hand.at = px;
    draw(now);
  };
  const draw = (t) => {
    now = t;
    if (!hand) return;
    for (const [g, at] of dots) g.style.opacity = at <= t ? 1 : 0;
    const px = Number.isFinite(t) ? hand.at(t) : -10;
    hand.setAttribute('x1', px);
    hand.setAttribute('x2', px);
  };
  const fit = new ResizeObserver(() => box.clientWidth && Number(box.dataset.w) !== box.clientWidth && paint());
  fit.observe(box);
  paint();
  return { draw, close: () => fit.disconnect() };
}
