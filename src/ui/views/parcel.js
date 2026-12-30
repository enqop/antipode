// Everything that comes along with a few lines in package.json. How old each version
// is stands next to it, because this is the only thing that npm can tell you about it.

import { h } from '../dom.js';

const HOUR = 3_600_000;
export const old = (ms) => (ms < HOUR ? `${Math.round(ms / 60_000)} minutes old` : ms < 48 * HOUR ? `${Math.round(ms / HOUR)} hours old` : ms < 90 * 24 * HOUR ? `${Math.round(ms / 24 / HOUR)} days old` : `${Math.round(ms / 24 / HOUR / 30.4)} months old`);

export function parcelView(host, report) {
  const b = report.builds.at(-1);
  if (!b?.tree) return host.replaceChildren(h('p.quiet', 'No packages have been installed.')), { draw() {} };
  const pieces = [];
  const wakes = Math.min(...b.jobs.flatMap((j) => j.steps.filter((s) => s.awake.length).map((s) => s.at)));
  const branch = (by) => {
    const mine = b.tree.filter((p) => p.by === by);
    return mine.length ? h('ul', mine.map((p) => {
      const mark = h('strong.mark', 'a passenger is in here');
      const el = h('li', h('.pack', h('b', p.name), h('code', p.version), h('span', { class: p.age < 72 * HOUR ? 'young' : '' }, old(p.age)), p.newest !== p.version ? h('em', `${p.newest} is too young`) : null, p.passenger ? mark : null), branch(p.name));
      if (p.passenger) pieces.push((t) => {
        const on = t >= (Number.isFinite(wakes) ? wakes : b.end);
        el.firstChild.classList.toggle('bad', on);
        mark.hidden = !on;
      });
      return el;
    })) : null;
  };
  const asked = b.tree.filter((p) => !p.by).length;
  const tree = h('.parcel', h('p', h('b', `You have asked for ${asked}.`), ` ${b.tree.length} have come.`), branch(null));
  const empty = h('p.quiet', 'Nothing is installed yet.');
  host.replaceChildren(empty, tree);
  return {
    draw(t) {
      tree.hidden = !(empty.hidden = t >= b.found);
      pieces.forEach((p) => p(t));
    },
  };
}
