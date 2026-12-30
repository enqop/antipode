// A key, and everything that it opens. Above the doors: from where it works, and
// until when. A door that somebody has really used is drawn wide open.

import { h, svg } from '../dom.js';
import { opening } from './island';
import { door } from './notebook.js';
import { ROOMS } from '../../sim/account.js';

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A key with one tooth for each door. */
function key(teeth) {
  const w = 74 + teeth * 14;
  return svg('svg', { viewBox: `0 0 ${w + 6} 44`, width: w + 6, height: 44, class: 'the-key', 'aria-hidden': 'true' },
    svg('circle', { cx: 20, cy: 18, r: 13, fill: 'none', 'stroke-width': 7 }),
    svg('path', { d: `M33 18H${w}${Array.from({ length: teeth }, (_, i) => `M${w - 4 - i * 14} 18v${i % 2 ? 14 : 20}`).join('')}`, fill: 'none', 'stroke-width': 7, 'stroke-linecap': 'round' }));
}

export function keysView(host, report) {
  const { tokens, log } = report.account;
  const pieces = [];
  const islands = [];
  const rooms = ROOMS.filter((r) => r.id !== 'book');
  host.replaceChildren(h('.keyring', tokens.map((t) => {
    const opens = (r) => t.permissions.some((p) => p.startsWith(r.group));
    const uses = log.filter((l) => l.actor.token_id === t.id);
    const n = rooms.filter(opens).length;
    const stamp = h('span.dead', 'deleted');
    const lines = uses.map((u) => {
      const good = u.action.result === 'success';
      const el = h('li', { class: good ? 'good' : 'bad' }, h('b', u.action.description), h('span', `from ${u.actor.ip_address}`));
      pieces.push((at) => void (el.hidden = u.at > at));
      return el;
    });
    const book = lines.length ? opening([{ value: 'uses', title: 'Every use of this key, from the audit log', content: h('ol.uses', lines) }]) : null;
    if (book) islands.push(book);
    const el = h('section.key', { 'aria-label': `The key ${t.name}` },
      h('header', key(Math.max(1, n)), h('h3', t.name, stamp)),
      h('dl.limits',
        h('dt', 'Opens'), h('dd', { class: n > 1 ? 'wide' : '' }, n > 1 ? `${n} doors of ${rooms.length}` : n ? '1 door' : 'nothing'),
        h('dt', 'Works from'), h('dd', { class: t.ips.length ? '' : 'wide' }, t.ips.length ? t.ips.join(', ') : 'every place in the world'),
        h('dt', 'Until'), h('dd', { class: t.until ? '' : 'wide' }, t.until ? day(t.until) : 'for ever')),
      h('ul.doors', rooms.map((r) => {
        const can = opens(r);
        const picture = h('span.picture');
        const word = h('small.state');
        let was = null;
        const used = uses.filter((u) => u.resource.id !== r.short && u.action.result === 'success' && u.raw.uri.includes(r.short));
        pieces.push((at) => {
          const state = !can ? 'locked' : used.some((u) => u.at <= at) ? 'open' : 'ajar';
          if (state === was) return;
          was = state;
          picture.replaceChildren(door(state));
          word.textContent = { locked: 'closed', ajar: 'fits', open: 'was used' }[state];
        });
        return h('li.door', { class: can ? 'fits' : 'shut' }, picture, h('span', r.name), word);
      })),
      book?.el ?? null);
    pieces.push((at) => {
      const gone = t.gone !== null && t.gone <= at;
      el.classList.toggle('gone', gone);
      stamp.hidden = !gone;
      el.hidden = t.born > at;
    });
    return el;
  })));
  return { draw: (t) => pieces.forEach((p) => p(t)), close: () => islands.forEach((i) => i.close()) };
}
