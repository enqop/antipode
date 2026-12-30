// Everything that ran, one bar each, one lane per thing that ran it.

import { h, svg, time, ticks } from '../dom.js';
import { nameOf } from './common.js';

const TITLE = { visit: 'Visitors', queue: 'Queue', workflow: 'Workflow', cron: 'Cron', alarm: 'Alarm', object: 'Object', message: 'Messages' };

export function lanesView(host, report, { hide = [] } = {}) {
  const lanes = [];
  const put = (group, item) => {
    const mine = lanes.filter((l) => l.group === group);
    let lane = mine.find((l) => l.free <= item.start + 1e-6);
    if (!lane) lanes.push((lane = { group, items: [], free: 0 }));
    lane.items.push(item);
    lane.free = item.end;
  };
  for (const t of [...report.visits, ...report.jobs]) {
    if (hide.includes(t.kind) || t.kind === 'message') continue;
    const end = t.end ?? Math.max(t.start, ...t.spans.map((s) => s.end ?? s.start));
    const bad = t.failed || t.status >= 500 || t.outcome === 'failed' || t.error;
    if (t.kind === 'workflow') {
      for (const s of t.spans) if (s.end != null && s.kind !== 'cpu') put(`Workflow ${t.label ?? ''}`.trim(), { start: s.start, end: Math.max(s.end, s.start + 0.1), name: s.name, tone: s.failed ? 'bad' : s.kind === 'sleep' || s.kind === 'wait' ? 'wait' : 'code' });
      continue;
    }
    put(t.kind === 'visit' ? 'Visitors' : t.label ? `${TITLE[t.kind] ?? t.kind}: ${t.label}` : TITLE[t.kind] ?? t.kind, { start: t.start, end: Math.max(end, t.start + 0.1), name: t.kind === 'visit' ? `${t.who ?? nameOf(t.from)} ${t.method} ${t.path}, ${t.status || t.failed}` : t.label ?? t.kind, tone: bad ? 'bad' : t.kind === 'visit' ? 'near' : 'code' });
  }
  lanes.sort((a, b) => (a.group === b.group ? 0 : a.group === 'Visitors' ? -1 : b.group === 'Visitors' ? 1 : 0));
  const box = h('.answers');
  host.replaceChildren(box, h('ul.legend', [['near', 'a visitor waits'], ['code', 'your code works'], ['wait', 'asleep or waiting'], ['bad', 'failed']].map(([t, w]) => h('li', h('span.swatch', { class: `t-${t}` }), w))));
  const end = Math.max(1, ...lanes.flatMap((l) => l.items.map((i) => i.end)));
  let hand;
  let bars = [];
  let x;
  let now = Infinity;
  const paint = () => {
    const W = Math.max(280, box.clientWidth);
    const shown = lanes.slice(0, 26);
    const rowH = 17;
    let y = 4;
    x = (t) => 8 + (Math.min(end, t) / end) * (W - 16);
    bars = [];
    const g = svg('g');
    let group = null;
    for (const l of shown) {
      if (l.group !== group) {
        group = l.group;
        g.append(svg('text', { x: 8, y: y + 13, class: 'lab strong' }, group.length > 60 ? `${group.slice(0, 58)}…` : group));
        y += 19;
      }
      g.append(svg('line', { x1: 8, x2: W - 8, y1: y + 7, y2: y + 7, stroke: 'var(--line)' }));
      for (const i of l.items) {
        const w = Math.max(3, x(i.end) - x(i.start));
        const b = svg('rect', { x: x(i.start), y: y + 1, width: w, height: 12, rx: 3, class: `t-${i.tone}` }, svg('title', {}, `${i.name}: ${time(i.end - i.start)}`));
        bars.push([b, i, w]);
        g.append(b);
        if (w > i.name.length * 6.4 + 10) g.append(svg('text', { x: x(i.start) + 5, y: y + 11, class: 'inbar' }, i.name));
      }
      y += rowH;
    }
    if (lanes.length > shown.length) (g.append(svg('text', { x: 8, y: y + 12, class: 'lab' }, `and ${lanes.length - shown.length} more lanes`)), (y += 18));
    const H = y + 24;
    hand = svg('line', { y1: 0, y2: H - 20, stroke: 'var(--ink)', 'stroke-width': 1.5 });
    box.replaceChildren(svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `${report.visits.length} visits and ${report.jobs.length} pieces of work in ${time(end)}` }, g, ticks(end, W < 420 ? 3 : 6).map((t) => svg('text', { x: x(t), y: H - 5, class: 'lab', 'text-anchor': t === 0 ? 'start' : x(t) > W - 40 ? 'end' : 'middle' }, t ? time(t) : '0')), hand));
    box.dataset.w = W;
    draw(now);
  };
  const draw = (t) => {
    now = t;
    if (!hand) return;
    const px = Number.isFinite(t) ? x(t) : -9;
    hand.setAttribute('x1', px);
    hand.setAttribute('x2', px);
    for (const [b, i, w] of bars) {
      const f = !Number.isFinite(t) || t >= i.end ? 1 : t <= i.start ? 0 : (t - i.start) / (i.end - i.start);
      b.setAttribute('width', w * f);
    }
  };
  const fit = new ResizeObserver(() => box.clientWidth && Number(box.dataset.w) !== box.clientWidth && paint());
  fit.observe(box);
  paint();
  return { draw, close: () => fit.disconnect() };
}
