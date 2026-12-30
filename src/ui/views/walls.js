// What is left after each wall. The longest bar is everything that there is to steal.

import { h } from '../dom.js';

export function wallsView(host, report) {
  const { bars, of } = report.extra.walls;
  host.replaceChildren(h('.leftover', h('ol', bars.map((b) => h('li', { class: b.last ? 'last' : '' },
    h('p', h('strong', b.say), h('span', b.note)),
    h('.path', h('i', { style: { width: `${(b.n / of) * 100}%` } })),
    h('p.n', b.n.toLocaleString('en')))))));
  return { draw() {} };
}
