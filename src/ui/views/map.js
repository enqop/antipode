// The planet, seen from far away. Comets are messages on their way.

import { h, onMode, time } from '../dom.js';
import { PlanetMap } from '../planet.js';
import { place, colos, MOUNTAIN } from '../../sim/geo.js';
import { broke, WHO } from './common.js';

const GLYPH = { database: 'D1', replica: 'copy', bucket: 'R2', object: 'object', postgres: 'database' };

export function mapView(host, report, { center, camera, proxied = true } = {}) {
  const canvas = h('canvas.map', { role: 'img' });
  const legend = h('ul.legend');
  const table = h('div.sr-only');
  host.replaceChildren(h('.mapbox', canvas), legend, table);
  const map = new PlanetMap(canvas, { plates: 2, center, camera });
  let at = [Infinity, Infinity];

  // What moves, and when.
  const moves = [];
  const seen = new Set();
  const active = new Map();
  for (const v of [...report.visits, ...report.jobs]) {
    if (v.kind === 'message') {
      const legs = v.path.slice(1).map((to, i) => [v.path[i], to]);
      const each = (v.end - v.start) / (legs.length || 1);
      legs.forEach(([a, b], i) => moves.push({ from: place(a), to: place(b), start: v.start + each * i, end: v.start + each * (i + 1), color: 'code' }));
      continue;
    }
    const color = broke(v) ? 'bad' : v.by === 'nobody' ? 'ink' : v.by === 'edge' ? 'label' : { origin: 'far', cache: 'near', browser: 'near', assets: 'near', bucket: 'code', worker: 'code' }[v.by] ?? 'code';
    for (const s of v.spans) {
      if (!s.to || !s.at || s.to === s.at || s.end == null) continue;
      const a = place(s.at);
      const b = place(s.to);
      const own = { origin: 'far' }[s.kind] ?? color;
      for (const p of [a, b]) if (p.kind === 'colo') active.set(p.id, Math.min(active.get(p.id) ?? Infinity, s.start));
      if (s.kind === 'connect' || s.kind === 'tls') moves.push({ from: a, to: b, start: s.start, end: s.end, color: own, thin: true, round: true });
      else if (s.kind === 'hop') moves.push({ from: a, to: b, start: s.start, end: s.end, color: s.name === 'the question' ? 'label' : own, back: s.name === 'the answer', locked: s.locked });
      else if (s.kind === 'dns') continue;
      else moves.push({ from: a, to: b, start: s.start, end: s.end, color: own, round: true, failed: s.failed });
    }
    if (v.colo) active.set(v.colo, Math.min(active.get(v.colo) ?? Infinity, v.start));
  }
  const cities = new Map();
  for (const v of report.visits) {
    if (!cities.has(v.from)) cities.set(v.from, []);
    cities.get(v.from).push(v);
  }
  const few = cities.size <= 16;
  const things = report.things.filter((t) => t.at && !seen.has(t.kind + t.at) && seen.add(t.kind + t.at));
  const servers = report.servers;

  // Say in words what the picture shows.
  const by = new Map();
  const count = (words, color) => by.set(words, { n: (by.get(words)?.n ?? 0) + 1, color });
  for (const v of report.visits) {
    if (v.failed) count('got no answer', 'var(--ember)');
    else if (broke(v)) count(`got an error from ${WHO[v.by]?.word ?? v.by}`, 'var(--ember)');
    else count(`answered by ${WHO[v.by]?.word ?? v.by}`, WHO[v.by]?.color ?? 'var(--soft)');
  }
  legend.append(...[...by].map(([words, { n, color }]) => h('li', h('span.swatch', { style: { background: color } }), `${n.toLocaleString('en')} ${words}`)));
  canvas.setAttribute('aria-label', `Map of the world. ${[...by].map(([words, { n }]) => `${n} of ${report.visits.length} visits ${/^got/.test(words) ? '' : 'were '}${words}`).join('. ')}.`);

  // And who waited how long, for everybody who does not see it.
  if (few) table.append(h('p', 'How long each city waited:'), h('ul', [...cities].map(([id, list]) => {
    const times = list.filter((v) => !v.failed).map((v) => v.ms);
    return h('li', `${place(id).name}: ${times.length ? time(times.reduce((a, b) => a + b) / times.length) : 'no answer'}${list.length > 1 ? `, ${list.length} visits` : ''}`);
  })));

  const paint = () => {
    if (!map.box) return;
    const [t, show] = at;
    const c = (map.begin(), map.c);
    const { ctx } = map;
    const col = (k) => c[k];
    const s = Math.max(0.8, Math.min(1.35, map.box.w / 620));

    if (proxied) for (const p of colos) {
      const on = active.get(p.id) <= t;
      map.dot(p, (on ? 3.6 : 1.9) * s, c.sea);
      map.dot(p, (on ? 2.6 : 1.2) * s, on ? c.near : c.dot);
    }
    for (const x of servers) map.dome(place(x.at), 6.5 * s, { color: c.far, label: camera ? 'the observatory' : map.w > 430 && servers.length > 1 ? x.name : '' });
    for (const x of things) {
      const p = place(x.at);
      const [px, py] = map.xy(p.lon, p.lat);
      ctx.fillStyle = c.code;
      ctx.strokeStyle = c.sea;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (x.kind === 'object') (ctx.moveTo(px, py - 7 * s), ctx.lineTo(px + 6 * s, py), ctx.lineTo(px, py + 7 * s), ctx.lineTo(px - 6 * s, py), ctx.closePath());
      else if (x.kind === 'bucket') (ctx.moveTo(px - 6 * s, py - 5 * s), ctx.lineTo(px + 6 * s, py - 5 * s), ctx.lineTo(px + 4 * s, py + 6 * s), ctx.lineTo(px - 4 * s, py + 6 * s), ctx.closePath());
      else (ctx.ellipse(px, py - 4 * s, 5.5 * s, 2.4 * s, 0, Math.PI, 0), ctx.lineTo(px + 5.5 * s, py + 4 * s), ctx.ellipse(px, py + 4 * s, 5.5 * s, 2.4 * s, 0, 0, Math.PI), ctx.closePath());
      ctx.stroke();
      ctx.fill();
      if (x.kind !== 'replica') map.label(GLYPH[x.kind], px, py - 9 * s, { size: 11.5, bold: true });
    }

    // Waiting rings, and results.
    for (const [id, list] of cities) {
      const p = place(id);
      const now = list.find((v) => v.start <= t && t < v.end);
      const last = list.filter((v) => v.end <= t).at(-1);
      if (now) map.dot(p, (3.4 + Math.min(9, (show - now.start) / 90)) * s, now.by === 'origin' ? c.far : c.label, { ring: true, alpha: 0.75 });
      map.dot(p, 3.2 * s, c.sea);
      // An error is a cross, so that nobody has to tell it by its color.
      if (last && broke(last)) map.cross(p, 3.6 * s, c.bad);
      else map.dot(p, 2.4 * s, last ? ({ origin: c.far, worker: c.code, bucket: c.code, edge: c.label }[last.by] ?? c.near) : c.label);
      if (last && few && map.w > 340) {
        const [x, y] = map.xy(p.lon, p.lat);
        const words = last.failed ? 'no answer' : broke(last) ? String(last.status) : time(last.ms);
        const more = { size: camera ? 14 : 12.5, bold: true, color: broke(last) ? c.bad : c.label, polite: true };
        // Next to the mountain there is no room above.
        if (Math.abs(p.lon - MOUNTAIN.lon) < 9 && Math.abs(p.lat - MOUNTAIN.lat) < 15) map.label(words, x - 8 * s, y + 7, { ...more, align: 'right' });
        else map.label(words, x, y - 6 * s, more);
        if (camera) map.label(p.name, x - 8 * s, y + 24, { size: 13, align: 'right' });
      }
    }
    if (!Number.isFinite(t)) {
      // At the end the ways stay visible, so the picture can be read without motion.
      if (few) for (const m of moves) if (!m.thin && m.color !== 'label') map.line(m.from, m.to, col(m.color), { alpha: 0.28, width: 1.4 });
      return;
    }
    for (const m of moves) {
      if (t < m.start || t > m.end + 30) continue;
      const f = Math.max(0, Math.min(1, (t - m.start) / Math.max(1, m.end - m.start)));
      map.line(m.from, m.to, col(m.color), { alpha: m.thin ? 0.16 : 0.3, width: 1 });
      const q = m.round ? (f < 0.5 ? f * 2 : 2 - f * 2) : f;
      map.comet(m.from, m.to, q, col(m.color), { size: (m.thin ? 1.9 : 3.1) * s, tail: m.round && f > 0.5 ? 0 : 0.3 });
    }
  };
  const fit = new ResizeObserver(() => map.resize() && paint());
  fit.observe(canvas);
  const deaf = onMode(() => ((map.base = null), paint()));
  map.setTime(report.start);
  map.ready().then(() => map.resize() && paint());
  document.fonts?.ready.then(() => paint());
  return {
    draw: (t, show) => ((at = [t, show]), paint()),
    close: () => (fit.disconnect(), deaf()),
  };
}
