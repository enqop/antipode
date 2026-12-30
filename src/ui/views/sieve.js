// A filter, and everything that was thrown at it. One dot for each try. What counts
// is not how many were stopped, but whether one of them was not.

import { h } from '../dom.js';

export function sieveView(host, report) {
  const all = report.extra.sieve ?? [];
  const through = all.filter(Boolean).length;
  const dots = all.map((x) => h('i', { class: x ? 'through' : 'stopped' }));
  const n = h('b');
  const m = h('b');
  host.replaceChildren(h('.sieve',
    h('.dots', { role: 'img', 'aria-label': `${all.length} tries, ${through} came through` }, dots),
    h('dl', h('.stopped', h('dt', 'stopped'), h('dd', m)), h('.through', h('dt', 'came through'), h('dd', n)))));
  const span = report.end;
  return {
    draw(t) {
      const k = Number.isFinite(t) ? Math.min(all.length, Math.floor((Math.max(0, t - 3000) / Math.max(1, span - 5000)) * all.length)) : all.length;
      dots.forEach((d, i) => d.classList.toggle('waits', i >= k));
      n.textContent = String(all.slice(0, k).filter(Boolean).length);
      m.textContent = String(all.slice(0, k).filter((x) => !x).length);
    },
  };
}
