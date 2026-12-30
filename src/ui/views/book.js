// The audit log. Every line says when, what, with which key, and from where. What the
// question has found is marked, and if it was one of us, that is said, too.

import { h } from '../dom.js';

export function bookView(host, report, { wall }) {
  const { rows } = report.extra.book;
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: wall, weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const clock = (t) => f.format(new Date(report.start + t)).replace(',', '');
  const hidden = rows.some((r) => r.hidden);
  host.replaceChildren(h('.auditlog',
    h('p.filter', hidden ? ['Filter: ', h('b', 'action type is not “view”')] : 'No filter. All lines.'),
    h('ol', rows.filter((r) => !r.hidden).map((r) =>
      h('li', { class: r.found ? (r.bad ? 'found' : 'found wrong') : '' },
        h('time', clock(r.at)),
        h('span.did', r.what, r.times > 1 ? h('b', ` ${r.times} times`) : null, r.found ? h('em', r.bad ? 'the stranger' : 'that was us') : null),
        h('span.who', r.key ? h('code', r.name) : r.name, h('small', r.ip)))))));
  return { draw() {} };
}
