// What the stranger knows. Above, the houses it has visited, with every door as
// it sees them. Below, its notebook, which grows while the clock runs.

import { h, svg } from '../dom.js';
import { wallClock } from './lanes.js';

const WORDS = {
  locked: 'locked', ajar: 'talks', open: 'open', looted: 'emptied', public: 'for everybody',
};
const KINDS = {
  nothing: ['M4 10h12', 'nothing'], wall: ['M3 5h14v10H3zM3 10h14M8 5v5M12 10v5', 'a wall'], clue: ['M7 8a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M10 16v.2', 'a hint'],
  door: ['M6 17V3h8v14M4 17h12M11.5 10v.2', 'an open door'], loot: ['M3 8h14v9H3zM3 8l2-4h10l2 4M10 8v9', 'something to take'],
};

/** 0:07, 12:30, 3:04:00: the clock on the wall of somebody who counts from the beginning. */
const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  const two = (n) => String(n).padStart(2, '0');
  return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};
/** A long path may break after a slash. */
const breaks = (path) => path.split(/(?<=\/)(?=.)/).flatMap((x, i) => (i ? [document.createElement('wbr'), x] : [x]));

/** One door, 60 by 76. The state is drawn and also written under it. */
export function door(state) {
  const light = state === 'open' || state === 'looted';
  return svg('svg', { viewBox: '0 0 60 76', 'aria-hidden': 'true' },
    light ? svg('path', { d: 'M14 66h32l10 10H4z', class: 'beam' }) : state === 'ajar' ? svg('path', { d: 'M39 66h7l8 10H41z', class: 'beam' }) : null,
    svg('rect', { x: 11, y: 7, width: 38, height: 61, rx: 2, class: 'frame' }),
    svg('rect', { x: 15, y: 11, width: 30, height: 55, class: light || state === 'ajar' ? 'glow' : 'dark' }),
    state === 'locked' || state === 'public' ? svg('rect', { x: 15, y: 11, width: 30, height: 55, class: 'leaf' }) : null,
    state === 'ajar' ? svg('path', { d: 'M15 11l22 4v47l-22 4z', class: 'leaf' }) : null,
    light ? svg('path', { d: 'M15 11l7 5v45l-7 5z', class: 'leaf' }) : null,
    state === 'locked' ? [svg('circle', { cx: 38, cy: 40, r: 3.4, class: 'knob' }), svg('path', { d: 'M38 40v6', class: 'key' })] : null,
    state === 'public' ? [svg('rect', { x: 21, y: 18, width: 18, height: 18, rx: 9, class: 'glass-lit' }), svg('circle', { cx: 39, cy: 44, r: 2.4, class: 'knob' })] : null,
    state === 'ajar' ? svg('circle', { cx: 33, cy: 40, r: 2.4, class: 'knob' }) : null,
    state === 'looted' ? [svg('path', { d: 'M27 54h24v18H27z', class: 'crate' }), svg('path', { d: 'M27 60h24M39 54v18', class: 'lines' })] : null);
}

export function notebookView(host, report, { wall } = {}) {
  const s = report.stranger;
  const say = wall ? wallClock(report, wall) : clock;
  if (!s) return host.replaceChildren(h('p.quiet', 'Nobody was here.')), { draw() {} };
  const pieces = [];
  // A house is worth drawing if there is something to say about it.
  const houses = s.houses.filter((x) => x.doors.length || x.walls).map((house) => {
    const doors = house.doors.map((d) => {
      const picture = h('span.picture');
      const word = h('small.state');
      const el = h('li.door.unseen', picture, h('code', breaks(d.path)), word);
      let was = null;
      pieces.push((t) => {
        const move = d.moves.filter((m) => m.at <= t).at(-1) ?? null;
        if (move === was) return;
        was = move;
        el.className = `door ${move?.state ?? 'unseen'}`;
        if (move) (picture.replaceChildren(door(move.state)), word.replaceChildren(h('b', WORDS[move.state]), move.note ? `: ${move.note}` : ''));
      });
      return el;
    });
    return h('section.house', { 'aria-label': house.host },
      h('h3', house.host),
      doors.length ? h('ul.doors', doors) : null,
      h('p.walls', house.walls ? `${house.walls} other knocks, all on the wall.` : doors.length ? '' : 'No door found.'));
  });
  const notes = s.notebook.map((n) => {
    const [path, word] = KINDS[n.kind];
    const el = h('li', { class: n.kind === 'door' ? 'door-note' : n.kind },
      svg('svg', { viewBox: '0 0 20 20', role: 'img', 'aria-label': word }, svg('path', { d: path, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
      h('p.did', h('span', n.did), h('small', say(n.at))),
      h('p.saw', n.saw),
      h('p.so', n.so));
    return [el, n.at];
  });
  // Its stopwatch, if it has used one.
  const slowest = Math.max(1, ...(s.clock?.times ?? []).map((x) => x.ms));
  const watch = s.clock && h('.fall.watch', { 'aria-label': 'How long each answer takes' }, [{ name: 'nobody at all', ms: s.clock.zero }, ...s.clock.times].map((x) =>
    h('.fallrow', h('span.what', x.name.split('@')[0]), h('.track', h('span.bar', { class: x.member ? 'far' : 'near', style: { width: `${(x.ms / slowest) * 100}%` } })), h('span.howlong', `${Math.round(x.ms)} ms`))));
  const list = h('ol.notes', { tabindex: '0', 'aria-label': `The notebook of ${s.name.toLowerCase()}` }, notes.map(([el]) => el));
  // What it carries. Only drawn if it ever carries something.
  const bag = s.bag?.length ? h('p.bag') : null;
  if (bag) {
    const number = h('b');
    const word = h('span');
    bag.append('In its bag: ', number, word);
    let was = -1;
    pieces.push((t) => {
      const n = s.bag.filter((b) => b.at <= t).at(-1)?.people ?? 0;
      if (n === was) return;
      was = n;
      number.textContent = n ? n.toLocaleString('en') : 'nothing';
      word.textContent = n ? ` ${n === 1 ? 'person' : 'people'}` : '';
      bag.classList.toggle('full', n > 0);
    });
  }
  host.replaceChildren(h('.houses', houses), bag ?? '', h('.ledger', h('h3.of', 'Its notebook'), list), watch ? h('.ledger', h('h3.of', 'Its stopwatch'), watch) : '');
  let shown = 0;
  return {
    draw(t) {
      for (const p of pieces) p(t);
      if (watch) watch.parentElement.hidden = Number.isFinite(t);
      let n = 0;
      for (const [el, at] of notes) {
        const on = at <= t;
        el.hidden = !on;
        if (on) n++;
      }
      // Follow the pen while it writes. When all is written, leave the reader alone.
      if (n > shown && (Number.isFinite(t) || shown > 0)) list.scrollTop = list.scrollHeight;
      if (!Number.isFinite(t) && shown === 0) list.scrollTop = 0;
      shown = n;
    },
  };
}
