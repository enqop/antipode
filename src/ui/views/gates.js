// The row of gates that every request passes, and who got no further.

import { h } from '../dom.js';
import { caller } from './common.js';

const ORDER = ['Always Use HTTPS', 'Redirect rules', 'HTTP DDoS protection', 'Custom rules', 'Rate limiting', 'Managed rules', 'Bot Fight Mode', 'Access'];

export function gatesView(host, report) {
  const rows = new Map(ORDER.map((g) => [g, { stopped: [], asked: [], active: false, rules: new Set() }]));
  const through = [];
  for (const v of report.visits) {
    if (!v.gates) continue;
    const end = [...v.gates].reverse().find((g) => ['block', 'redirect', 'challenge'].includes(g.decision));
    let stopped = false;
    for (const g of v.gates) {
      const row = rows.get(g.gate);
      if (!row) continue;
      if (g.decision !== 'none') row.active = true;
      if (g.rule && g.decision !== 'pass') row.rules.add(g.rule);
      if (g === end && !(g.decision === 'challenge' && v.status < 400) && (g.decision !== 'redirect' || !v.redirects)) (row.stopped.push(v), stopped = true);
      else if (g.decision === 'challenge') row.asked.push(v);
    }
    if (!stopped && !v.failed) through.push(v);
  }
  const seats = [];
  const one = (v, stopped) => {
    const el = h('span.seat', { class: `${v.bot ? 'bot' : 'person'} ${stopped ? 'stopped' : ''}`, title: `${caller(v)}: ${v.method} ${v.path}, ${v.status}` });
    seats.push([el, v.end]);
    return el;
  };
  const group = (list, stopped) => h('.seats', list.slice(0, 160).map((v) => one(v, stopped)), list.length > 160 ? h('small', ` and ${list.length - 160} more`) : '');
  host.replaceChildren(
    h('ol.gates', [...rows].filter(([, r]) => r.active).map(([name, r]) =>
      h('li', h('.gate', h('strong', name), h('small', [...r.rules].slice(0, 3).join(', ') || 'nothing to object')), h('.at', group(r.stopped, true), h('small', r.stopped.length ? `${r.stopped.length} stopped here` : r.asked.length ? `${r.asked.length} asked to prove they are people, and did` : 'everybody passes')))),
      h('li.home', h('.gate', h('strong', 'Your site')), h('.at', group(through, false), h('small', `${through.length} got here`)))),
    h('ul.legend', h('li', h('span.seat.person'), 'a person'), h('li', h('span.seat.bot'), 'a program')));
  return { draw: (t) => seats.forEach(([el, at]) => el.classList.toggle('off', at > t)) };
}
