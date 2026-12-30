// What it would cost if it went on like this for a month.

import { h, many } from '../dom.js';
import { dollars } from '../../sim/bill.js';
import { fact, link } from '../../../facts/facts.js';

export function billView(host, report, { month } = {}) {
  const { lines, base, total } = report.bill;
  const paid = lines.filter((l) => !l.free);
  const most = Math.max(1, ...paid.map((l) => l.cost));
  host.replaceChildren(
    h('table.bill', h('caption', month ?? 'If a whole month went like this'),
      h('thead', h('tr', h('th', 'What'), h('th', 'Used'), h('th', 'Included'), h('th', 'Costs'))),
      h('tbody',
        base ? h('tr', h('th', 'The paid plan'), h('td', ''), h('td', ''), h('td', dollars(base))) : null,
        paid.map((l) => h('tr', h('th', h('a', { href: link(fact(l.fact)), target: '_blank', rel: 'noopener', title: fact(l.fact).say }, l.name), h('span.costbar', { style: { width: `${(l.cost / most) * 100}%` } })), h('td', `${many(l.used)}${l.unit ? ` ${l.unit}` : ''}`), h('td', many(l.included)), h('td', dollars(l.cost)))),
        lines.filter((l) => l.free).map((l) => h('tr.free', h('th', l.name), h('td', many(l.used)), h('td', ''), h('td', '$0')))),
      h('tfoot', h('tr', h('th', 'Together'), h('td', ''), h('td', ''), h('td', dollars(total))))));
  return { draw() {} };
}
