// Three circles. Each of them is harmless. Where all three meet, a letter is enough.

import { h, svg } from '../dom.js';

const AT = { words: [150, 118, 'Strangers’', 'words', 113, 84], data: [250, 118, 'Private', 'things', 287, 84], out: [200, 204, 'A way', 'out', 200, 258] };

export function circlesView(host, report) {
  const c = report.extra.circles;
  const on = Object.keys(AT).filter((k) => c[k]);
  const all = on.length === 3;
  const names = { words: 'strangers’ words', data: 'private things', out: 'a way out' };
  host.replaceChildren(h('.circles',
    svg('svg', { viewBox: '0 0 400 330', role: 'img', 'aria-label': `In this room: ${on.map((k) => names[k]).join(', ')}.` },
      svg('defs', {}, svg('clipPath', { id: 'c-words' }, svg('circle', { cx: 150, cy: 118, r: 98 })), svg('clipPath', { id: 'c-data' }, svg('circle', { cx: 250, cy: 118, r: 98 }))),
      Object.entries(AT).map(([k, [x, y]]) => svg('circle', { cx: x, cy: y, r: 98, class: c[k] ? `on ${k}` : 'off' })),
      all ? svg('g', { 'clip-path': 'url(#c-words)' }, svg('g', { 'clip-path': 'url(#c-data)' }, svg('circle', { cx: 200, cy: 204, r: 98, class: 'heart' }))) : null,
      Object.entries(AT).map(([k, [, , a, b, x, y]]) => svg('text', { x, y, 'text-anchor': 'middle', class: c[k] ? 'name' : 'name gone' }, svg('tspan', { x }, a), svg('tspan', { x, dy: 21 }, b), c[k] ? null : svg('tspan', { x, dy: 19, class: 'small' }, 'not here'))),
      all ? svg('text', { x: 200, y: 153, 'text-anchor': 'middle', class: 'leak' }, 'a leak') : null),
    h('p', all ? 'All three are in the same room. Whoever can write a letter can carry something out.' : `${on.length === 2 ? 'Two' : 'One'} of three. A letter can still give orders, but they lead nowhere.`)));
  return { draw() {} };
}
