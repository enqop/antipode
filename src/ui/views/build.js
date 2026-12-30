// The computer that builds and publishes. Each job is a new computer with nobody on
// it. Next to every step: is the key in the room, and who else is there?

import { h, svg } from '../dom.js';

const key = () => svg('svg', { viewBox: '0 0 34 16', 'aria-hidden': 'true' }, svg('circle', { cx: 8, cy: 8, r: 5, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), svg('path', { d: 'M13 8h18M29 8v6M23 8v5', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }));
const guest = () => svg('svg', { viewBox: '0 0 20 22', 'aria-hidden': 'true' }, svg('circle', { cx: 10, cy: 6, r: 4.5, fill: 'currentColor' }), svg('path', { d: 'M1.5 21c0-6 3.6-9 8.5-9s8.5 3 8.5 9z', fill: 'currentColor' }));

export function buildView(host, report) {
  const b = report.builds.at(-1);
  if (!b) return host.replaceChildren(h('p.quiet', 'Nothing has been built.')), { draw() {} };
  const pieces = [];
  const jobs = b.jobs.map((j) => h('section.machine', { 'aria-label': `The job ${j.id}` },
    h('header', h('h4', j.id), h('span', j.skipped ? `was not started, because “${j.needs[0]}” has failed` : j.needs.length ? `another new computer, after “${j.needs.join('” and “')}”` : 'a new computer')),
    h('ol', j.steps.map((s) => {
      const lines = h('.told', s.said.map((l) => h('code', l)));
      const el = h('li', { class: [s.took.length ? 'taken' : '', s.ok ? '' : 'failed'].join(' ') },
        h('.does', h('code', s.say), s.keys.length ? h('span.chip-key', key(), s.keys.length === 1 ? 'the key is here' : `${s.keys.length} keys are here`) : null),
        s.awake.length ? h('p.awake', guest(), h('span', h('b', s.awake.join(', ')), s.took.length ? ' is awake, and reads the key.' : ' is awake. There is no key in this room.')) : null,
        lines);
      pieces.push((t) => {
        el.classList.toggle('waits', s.at > t);
        el.classList.toggle('now', s.at <= t && t < (s.end ?? 0));
        lines.hidden = (s.end ?? 0) > t;
      });
      return el;
    }))));
  const end = h('p.outcome', { class: b.live ? 'good' : 'bad' }, b.live ? 'A new version is live.' : 'Nothing was published. The old version is still there.');
  pieces.push((t) => void (end.hidden = b.end > t));
  host.replaceChildren(h('.builds', jobs, end));
  return { draw: (t) => pieces.forEach((p) => p(t)) };
}
