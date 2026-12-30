// A night with somebody inside. Above: every door of the stranger, for as long as it
// is open. In the middle: who of us does what. Below: how many people are gone.

import { h, svg } from '../dom.js';
import { wallClock } from './lanes.js';

const MIN = 60_000;
const NAME = { one: 'The key “sunday-copy”', two: 'The key “sunday-copy-2”', three: 'Its own program in our place' };

export function runbookView(host, report, { wall }) {
  const d = report.extra.drill;
  const clock = wallClock(report, wall);
  const a = d.from - 3 * MIN;
  const b = report.end;
  const x = (t) => Math.max(0, Math.min(100, ((t - a) / (b - a)) * 100));
  const pieces = [];

  const row = (label, bars, cls = '') => {
    const note = h('small');
    const track = h('.track', { class: cls }, bars.map((bar) => bar.el));
    pieces.push((t) => {
      for (const { el, from, to } of bars) {
        el.style.left = `${x(from)}%`;
        el.style.width = `${Math.max(0, x(Math.min(t, to ?? b)) - x(from))}%`;
        el.hidden = t < from;
        el.classList.toggle('over', to !== null && to !== undefined && t >= to);
      }
    });
    return [h('.lane', h('span', label), note), track, note];
  };

  const doors = Object.keys(NAME).map((id) => {
    const mine = d.doors.filter((x) => x.id === id);
    if (!mine.length) return null;
    const [what, track, note] = row(NAME[id], mine.map((m) => ({ ...m, el: h('i') })), 'door-open');
    pieces.push((t) => {
      const seen = mine.filter((m) => m.from <= t);
      const now = seen.find((m) => m.to === null || m.to > t);
      note.textContent = now ? 'open' : seen.length ? `closed at ${clock(seen.at(-1).to)}` : '';
      note.className = now ? 'bad' : 'good';
    });
    return [what, track];
  });
  const people = ['Tomás', 'Inés'].map((who) => {
    const mine = d.tasks.filter((t) => t.who === who);
    if (!mine.length) return null;
    const [what, track, note] = row(who, mine.map((m) => ({ ...m, el: h('i', { title: m.say }, h('b', String(m.n))) })), 'does');
    pieces.push((t) => (note.textContent = mine.find((m) => m.from <= t && m.to > t)?.say ?? ''));
    return [what, track];
  });
  const shut = d.closed.length ? row('The site is closed for everybody', d.closed.map((c) => ({ ...c, el: h('i') })), 'shut').slice(0, 2) : null;

  // The curve goes up in steps: each step is one question to the database.
  const y = (n) => 40 - (n / d.people) * 38;
  const line = (t) => {
    let last = 0;
    let path = `M${x(d.from)} ${y(0)}`;
    for (const [at, n] of d.bag) {
      if (at > t) break;
      path += `H${x(at)}V${y(n)}`;
      last = n;
    }
    return { path: `${path}H${Math.max(x(d.from), x(t))}`, last };
  };
  const area = svg('path', { class: 'area' });
  const edge = svg('path', { class: 'edge', 'vector-effect': 'non-scaling-stroke' });
  const gone = h('strong');
  pieces.push((t) => {
    const { path, last } = line(t);
    edge.setAttribute('d', path);
    area.setAttribute('d', `${path}V40H${x(d.from)}Z`);
    gone.textContent = `${last.toLocaleString('en')} of ${d.people.toLocaleString('en')} people`;
  });

  const marks = [];
  for (let t = Math.ceil((report.start + a) / (15 * MIN)) * 15 * MIN - report.start; t < b - 3 * MIN; t += 15 * MIN) marks.push(h('span', { style: { left: `${x(t)}%` } }, clock(t)));
  const hand = h('.hand');
  const story = d.story.toSorted((p, q) => p.at - q.at).map((s) => {
    const el = h('li', { class: s.bad ? 'bad' : s.good ? 'good' : '' }, h('time', clock(s.at)), h('span', s.say));
    pieces.push((t) => void (el.hidden = t < s.at));
    return el;
  });
  host.replaceChildren(h('.drill',
    h('.tracks',
      doors.some(Boolean) ? [h('h4', 'The doors of the stranger'), doors] : h('h4', 'The stranger has not opened any door'),
      people.some(Boolean) || shut ? [h('h4', 'You'), people, shut] : null,
      h('h4', 'Gone'),
      h('.lane.sum', gone),
      h('.track.tall', svg('svg', { viewBox: '0 0 100 40', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, area, edge)),
      h('.axis', { 'aria-hidden': 'true' }, marks), hand),
    story.length ? h('ol.story', story) : null));
  return {
    draw(t) {
      hand.style.left = `${x(t)}%`;
      hand.hidden = t < a || t >= b;
      for (const p of pieces) p(t);
    },
  };
}
