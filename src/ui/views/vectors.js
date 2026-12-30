// Texts as points: what means something similar is close together.

import { h, svg } from '../dom.js';

/** report.extra.vectors: [{ x, y, text, tone, big }], report.extra.links: [[i, j, score]] */
export function vectorsView(host, report) {
  const list = report.extra?.vectors ?? [];
  const links = report.extra?.links ?? [];
  const W = 560;
  const H = 400;
  const X = (v) => 30 + v.x * (W - 60);
  const Y = (v) => 24 + v.y * (H - 48);
  host.replaceChildren(svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vectors', role: 'img', 'aria-label': `${list.length} texts placed by meaning.` },
    links.map(([a, b, score]) => svg('g', {}, svg('line', { x1: X(list[a]), y1: Y(list[a]), x2: X(list[b]), y2: Y(list[b]), stroke: 'var(--ember)', 'stroke-width': 1.5 }), svg('text', { x: (X(list[a]) + X(list[b])) / 2 - 7, y: (Y(list[a]) + Y(list[b])) / 2 + 4, class: 'lab hot', 'text-anchor': 'end' }, score.toFixed(2)))),
    list.map((v) => {
      const right = v.x < 0.62;
      return svg('g', {}, svg('circle', { cx: X(v), cy: Y(v), r: v.big ? 8 : 5, fill: v.big ? 'var(--ember-fill)' : `var(--${v.tone ?? 'near'})` }), svg('text', { x: X(v) + (right ? 10 : -10), y: Y(v) + 4, class: `lab ${v.big ? 'strong' : ''}`, 'text-anchor': right ? 'start' : 'end' }, v.text));
    })));
  if (!list.length) host.replaceChildren(h('p.quiet', 'There is nothing to place yet.'));
  return { draw() {} };
}
