// A list, and one question that was asked about it. The longest bar is on top.
// The names on the right are for us. A program only sees what is on the left.

import { h } from '../dom.js';
import { listing } from '../editor.js';

export function topView(host, report) {
  const { sql, rows } = report.extra.top;
  const most = Math.max(...rows.map((r) => r.n));
  const bars = rows.map((r) => [h('.much', { style: { width: `${(r.n / most) * 100}%` } }), r.n]);
  host.replaceChildren(h('.toplist', listing('question.sql', sql, { label: null }),
    h('ol', rows.map((r, i) => h('li', { class: r.bad ? 'bad' : '' },
      h('.who', h('code', r.who), h('span', r.name)),
      h('.track', bars[i][0]), h('b', r.n.toLocaleString('en')))))));
  return { draw() {} };
}
