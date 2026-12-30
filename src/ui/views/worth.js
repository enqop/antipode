// Who is worth a visit? One row for each house: how much a visit brings on
// average. A line across all of them: what a visit costs.

import { h } from '../dom.js';

const LOW = 0.001;
const HIGH = 2_000_000;
const at = (usd) => Math.max(0, Math.min(1, Math.log(Math.max(usd, LOW) / LOW) / Math.log(HIGH / LOW)));
export const money = (n) => (n < 0.01 ? `${+(n * 100).toPrecision(1)} cent` : n < 10 ? `$${n.toFixed(2).replace('.00', '')}` : `$${Math.round(n).toLocaleString('en')}`);

export function worthView(host, report) {
  const { cost, who, sites } = report.extra.worth;
  host.replaceChildren(
    h('.worth', { style: { '--at': `${at(cost) * 100}%` } },
      h('p.cost', `One visit by ${who} costs `, h('b', money(cost))),
      h('ol', sites.map((s) => {
        const comes = s.brings > cost;
        return h('li', { class: `${comes ? 'comes' : 'stays'}${s.you ? ' you' : ''}` },
          h('span.name', s.name),
          h('.scale', h('span.bar', { style: { width: `${Math.max(1.5, at(s.brings) * 100)}%` } }), h('span.mark')),
          h('span.sum', money(s.brings)),
          h('span.verdict', comes ? 'comes' : 'not worth it'));
      })),
      h('p.quiet', 'The bar is what a visit brings on average: what there is to take, times how often it works. The line is what the visit costs.')));
  return { draw() {} };
}
