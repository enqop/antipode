// A month of nights. A gray dot is an alarm for nothing. In one of the nights, somebody
// was really there, and you see if the telephone has rung, and if anybody still heard it.

import { h } from '../dom.js';

const SAYS = {
  'at once': 'It rings rarely. So he gets up when it does.',
  morning: 'It rings every other day. He turns around, and looks in the morning.',
  never: 'It rings all the time. Since the second week, a filter moves these mails into a folder that nobody opens.',
  silent: 'It has not rung. Everybody slept very well.',
};

export function alarmsView(host, report) {
  const m = report.extra.month;
  const cells = m.days.map((d) => {
    const here = d.day === m.night;
    const wrong = d.rings.filter((r) => r.false).length;
    const right = d.rings.length - wrong;
    return h('li', { class: here ? 'here' : '', 'aria-label': `Night ${d.day}: ${wrong} false alarms${here ? `. The stranger is here, and ${right ? 'it rings' : 'nothing rings'}` : ''}` },
      h('small', String(d.day)), h('.dots', Array.from({ length: Math.min(9, wrong) }, () => h('i')), here ? h('i', { class: right ? 'right' : 'missed' }) : null));
  });
  host.replaceChildren(h('.month', h('ol', cells),
    h('ul.legend', h('li', h('i'), 'a false alarm'), h('li', h('i.right'), 'the stranger, and it rings'), h('li', h('i.missed'), 'the stranger, and nothing rings')),
    h('p', { class: m.habit === 'at once' ? 'good' : 'bad' }, SAYS[m.habit])));
  return { draw() {} };
}
