// Eight roads from the stranger to the list of members. Each one crosses the same three
// countries: Cloudflare, our program, our data. A line ends where a wall has held it.

import { h } from '../dom.js';

const STOP = { nobody: [7, 'There is no such door'], firewall: [22, 'The firewall holds'], access: [29, 'Access asks who it is'], key: [29, 'The key does not work from there'], pace: [36, 'The brake holds'], code: [59, 'Your program says no'], inside: [100, ''] };

export function roadsView(host, report, { evening, only }) {
  const roads = report.extra.roads.filter((r) => !only || r.id === only);
  const pieces = [];
  const rows = roads.map((r) => {
    const [to, word] = STOP[r.at];
    const open = r.at === 'inside';
    const line = h('i', { class: open ? 'open' : '' });
    const wall = h('b', { style: { left: `${to}%` } });
    const end = h('p.end', { class: open || r.hole ? 'bad' : 'good' }, open ? `${r.n.toLocaleString('en')} ${r.what}` : r.hole ? 'Only the firewall holds. Behind it is a hole' : word);
    const el = h('li', h('p.name', r.name), end, h('.path', { class: r.hole ? 'hole' : '' }, line, open ? null : wall));
    pieces.push((t) => {
      const f = Math.max(0, Math.min(1, (t - r.from) / Math.max(1, r.to - r.from)));
      line.style.width = `${f * to}%`;
      wall.hidden = f < 1;
      end.style.visibility = f < 1 ? 'hidden' : '';
      el.classList.toggle('waits', f === 0);
    });
    return el;
  });
  const e = evening?.(report);
  host.replaceChildren(h('.roads',
    h('.lands', { 'aria-hidden': 'true' }, h('span', 'Cloudflare'), h('span', 'Your program'), h('span', 'Your data')),
    h('ol', rows),
    e ? h('.others', h('h4', `${e.all - e.sad.length} of ${e.all} people had a normal evening`),
      h('.dots', { 'aria-hidden': 'true' }, Array.from({ length: e.all }, (_, i) => h('i', { class: i >= e.all - e.sad.length ? 'sad' : '' }))),
      e.sad.length ? h('ul', [...Map.groupBy(e.sad, (x) => x.what)].map(([what, who]) => h('li', `${[...new Set(who.map((x) => x.who))].join(', ')}: ${what}.`))) : null) : null));
  return { draw: (t) => pieces.forEach((p) => p(t)) };
}
