// The telephone next to somebody's bed. Each message with the time at which it rings.

import { h } from '../dom.js';
import { wallClock } from './lanes.js';

export function inboxView(host, report, { wall = 'UTC', inbox } = {}) {
  const say = wallClock(report, wall);
  const all = report.outbox.filter((m) => !inbox || m.to === inbox);
  const empty = h('p.none', 'No messages.');
  const count = h('p.count');
  const rows = all.slice(0, 40).map((m) => [h('li', h('small', say(m.at)), h('b', m.subject), m.text ? h('span', m.text) : null), m.at]);
  const list = h('ol', { tabindex: '0', 'aria-label': 'Messages' }, rows.map(([el]) => el));
  const clock = h('p.now', { 'aria-hidden': 'true' });
  host.replaceChildren(h('.phone', clock, empty, list, count));
  return {
    draw(t) {
      const n = all.filter((m) => m.at <= t).length;
      clock.textContent = say(Math.min(t, report.end));
      rows.forEach(([el, at]) => (el.hidden = at > t));
      empty.hidden = n > 0;
      count.textContent = n > 40 ? `and ${n - 40} more` : '';
      if (Number.isFinite(t)) list.scrollTop = list.scrollHeight;
    },
  };
}
