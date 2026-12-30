// How busy a server is: its hands, and the line in front of it.

import { h, svg, time } from '../dom.js';

export function loadView(host, report) {
  const s = report.servers.reduce((a, b) => (b.requests > (a?.requests ?? -1) ? b : a), null);
  const box = h('.answers');
  host.replaceChildren(box, h('ul.legend', h('li', h('span.swatch', { style: { background: 'var(--near)' } }), `being answered (it has ${s?.hands ?? 0} hands)`), h('li', h('span.swatch', { style: { background: 'var(--far)' } }), 'waiting in line')));
  let cover;
  let x;
  let now = Infinity;
  const paint = () => {
    const W = Math.max(280, box.clientWidth);
    const H = 240;
    const end = Math.max(1, report.end);
    const top = Math.max(s.hands * 1.4, ...s.samples.map((p) => p.busy + p.waiting));
    x = (t) => 34 + (Math.min(end, t) / end) * (W - 44);
    const y = (n) => H - 24 - (n / top) * (H - 44);
    const steps = (f) => {
      let d = `M${x(0)} ${y(0)}`;
      let last = 0;
      for (const p of s.samples) (d += `H${x(p.at)}V${y(f(p))}`), (last = f(p));
      return `${d}H${x(end)}V${y(0)}z`;
    };
    void 0;
    const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `The server answered ${s.requests} requests. At the worst moment ${s.most} were there at once.` },
      svg('path', { d: steps((p) => p.busy + p.waiting), fill: 'var(--far)' }),
      svg('path', { d: steps((p) => p.busy), fill: 'var(--near)' }),
      svg('line', { x1: x(0), x2: x(end), y1: y(s.hands), y2: y(s.hands), stroke: 'var(--ink)', 'stroke-dasharray': '4 4' }),
      svg('text', { x: 6, y: y(s.hands) + 4, class: 'lab' }, String(s.hands)),
      svg('text', { x: 6, y: y(top) + 8, class: 'lab' }, String(Math.round(top))),
      svg('text', { x: x(0), y: H - 6, class: 'lab' }, '0'), svg('text', { x: x(end), y: H - 6, class: 'lab', 'text-anchor': 'end' }, time(end)));
    cover = svg('rect', { y: 0, height: H - 23, fill: 'var(--card)', opacity: 0.86 });
    el.append(cover);
    box.dataset.w = W;
    box.replaceChildren(el);
    draw(now);
  };
  const draw = (t) => {
    now = t;
    if (!cover) return;
    const px = Number.isFinite(t) ? x(t) : box.clientWidth;
    cover.setAttribute('x', px);
    cover.setAttribute('width', Math.max(0, box.clientWidth - px));
  };
  if (s) {
    const fit = new ResizeObserver(() => box.clientWidth && Number(box.dataset.w) !== box.clientWidth && paint());
    fit.observe(box);
    paint();
    return { draw, close: () => fit.disconnect() };
  }
  return { draw };
}
