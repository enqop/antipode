// Things that many lessons need.

import { cities, place, MOUNTAIN, km, roundTrip, nearest } from '../src/sim/geo.js';

export { cities, place, MOUNTAIN, km, roundTrip, nearest };
export { file, Response } from '../src/sim/http.js';

export const KB = 1000;
export const MB = 1000 * 1000;

/** The ten places that most lessons listen to. */
export const TEN = ['santiago', 'lima', 'newyork', 'sanfrancisco', 'lisbon', 'berlin', 'lagos', 'mumbai', 'tokyo', 'sydney'];

/** One visit from each place, a little apart. */
export const oneEach = (places = TEN, more = {}, gap = 0) => places.map((from, i) => ({ from, at: i * gap, path: '/', ...more }));

/** Many visitors, spread by chance but always the same way. */
export const crowd = (n, { over = 1000, start = 0, places = cities.map((c) => c.id), path = '/', ...more } = {}) => (dice) =>
  Array.from({ length: n }, (_, i) => ({
    at: start + dice() * over,
    from: places[Math.floor(dice() * places.length)],
    path: typeof path === 'function' ? path(i, dice) : path,
    ...more,
  }));

export const sum = (list) => list.reduce((a, b) => a + b, 0);
export const avg = (list) => (list.length ? sum(list) / list.length : 0);
export const max = (list) => (list.length ? Math.max(...list) : 0);
/** The value that `q` of the list is below: pct(list, .5) is the middle. */
export const pct = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;
export const from = (r, id) => r.visits.find((v) => v.from === id);
export const count = (list, f) => list.filter(f).length;

/** Times, sizes and shares, the way people say them. */
export const ms = (n) => (n < 1000 ? `${Math.round(n)} ms` : n < 60_000 ? `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)} s` : n < 3_600_000 ? `${Math.round(n / 60_000)} min` : `${+(n / 3_600_000).toFixed(1)} h`);
export const size = (n) => (n < 1000 ? `${n} B` : n < MB ? `${Math.round(n / 1000)} KB` : n < 1e9 ? `${+(n / MB).toFixed(n < 1e7 ? 1 : 0)} MB` : n < 1e12 ? `${+(n / 1e9).toFixed(1)} GB` : `${+(n / 1e12).toFixed(1)} TB`);
export const share = (n) => `${Math.round(n * 100)}%`;
export const num = (n) => Math.round(n).toLocaleString('en');
export const usd = (n) => (n === 0 ? '$0' : n < 0.01 ? '<$0.01' : n < 100 ? `$${n.toFixed(2)}` : `$${num(n)}`);
