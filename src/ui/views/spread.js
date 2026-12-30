// How long everybody waited. One dot is one visit. The line in the middle says
// where half of them are, and the line on the right where the unlucky ones begin.

import { h, svg, time } from '../dom.js';
import { caller, good } from './common.js';

const at = (list, p) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

export function spreadView(host, report) {
  const visits = report.visits.filter((v) => v.ms != null && !v.failed).sort((a, b) => a.ms - b.ms);
  if (!visits.length) return host.replaceChildren(h('p.quiet', 'Nobody came.')), { draw() {} };
  const all = visits.map((v) => v.ms);
  const average = all.reduce((n, x) => n + x, 0) / all.length;
  const lines = [['half wait less', at(all, 0.5)], ['the average', average], ['99 of 100 wait less', at(all, 0.99)]];
  const box = h('.answers');
  const worst = visits.at(-1);
  host.replaceChildren(box, h('p.small.quiet', `Every dot is a visit. The scale is not even: each step to the right is longer than the one before. The longest wait was ${time(worst.ms)}, for ${caller(worst)}.`));
  let dots = [];
  let now = Infinity;
  const paint = () => {
    const W = Math.max(280, box.clientWidth);
    const low = Math.log(Math.max(1, all[0] * 0.8));
    const high = Math.log(all.at(-1) * 1.25);
    const x = (ms) => 14 + ((Math.log(ms) - low) / (high - low || 1)) * (W - 28);
    const r = visits.length > 400 ? 2.6 : visits.length > 150 ? 3.4 : 4.6;
    const columns = new Map();
    const placed = visits.map((v) => {
      const column = Math.round(x(v.ms) / (2 * r + 0.6));
      const n = columns.get(column) ?? 0;
      columns.set(column, n + 1);
      return [v, column * (2 * r + 0.6), n];
    });
    const tall = Math.max(8, ...columns.values());
    const step = Math.min(2 * r + 0.6, 190 / tall);
    const floor = 62 + tall * step;
    const H = floor + 26;
    const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `${visits.length} visits. Half waited less than ${time(lines[0][1])}. The average is ${time(average)}. One in a hundred waited longer than ${time(lines[2][1])}.` });
    const scale = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 60_000].filter((t) => Math.log(t) >= low && Math.log(t) <= high);
    let free = -99;
    for (const t of scale) if (x(t) - free > 54) (el.append(svg('text', { x: x(t), y: H - 6, class: 'lab', 'text-anchor': 'middle' }, time(t)), svg('line', { x1: x(t), x2: x(t), y1: floor, y2: floor + 5, stroke: 'var(--soft)' })), (free = x(t)));
    el.append(svg('line', { x1: 8, x2: W - 8, y1: floor + 1, y2: floor + 1, stroke: 'var(--line)' }));
    dots = placed.map(([v, cx, n]) => {
      const c = svg('circle', { cx, cy: floor - r - n * step, r, fill: good(v) ? v.ms > lines[2][1] || v === worst ? 'var(--far)' : 'var(--near)' : 'var(--ink)' });
      el.append(c);
      return [c, v.end];
    });
    lines.forEach(([word, ms], i) => {
      const px = x(ms);
      const flip = px > W * 0.6;
      const y = 13 + i * 16;
      el.append(svg('line', { x1: px, x2: px, y1: y - 9, y2: floor, stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': i === 1 ? '3 3' : 'none' }),
        svg('text', { x: px + (flip ? -6 : 6), y, class: 'lab strong', 'text-anchor': flip ? 'end' : 'start' }, `${word}: ${time(ms)}`));
    });
    box.replaceChildren(el);
    draw(now);
  };
  const draw = (t) => {
    now = t;
    for (const [c, end] of dots) c.style.opacity = end > t ? 0.12 : 1;
  };
  paint();
  const watch = new ResizeObserver(() => box.clientWidth && Math.abs(box.clientWidth - (box.firstChild?.width?.baseVal?.value ?? 0)) > 2 && paint());
  watch.observe(box);
  return { draw, close: () => watch.disconnect() };
}
