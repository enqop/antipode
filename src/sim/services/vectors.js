// Vectorize: find what is close in meaning. Every text has become a list of
// numbers, an arrow in a space with many directions. Close means that two
// arrows point the same way.

import { nearest, HOMES } from '../geo.js';

const SETTLE = 4000; // a new vector can be found after a few seconds

export class Vectors {
  items = new Map();
  constructor(planet, name, { dimensions } = {}) {
    Object.assign(this, { planet, name, dimensions, home: nearest(planet.home, HOMES) });
  }

  binding() {
    const { planet, items } = this;
    const trip = (label, work, fn, more) => planet.clock.owner.trip('vector', `Vectorize ${label}`, this.home, async (span) => {
      await planet.sleep(work);
      return fn(span);
    }, { store: this.name, ...more });
    const check = (v) => {
      this.dimensions ??= v.length;
      if (v.length !== this.dimensions) throw new Error(`VECTOR_QUERY_ERROR (code = 40006): vector length mismatch: expected ${this.dimensions}, got ${v.length}`);
    };
    const put = (list) => trip(`upsert ${list.length}`, 20, () => {
      for (const v of list) {
        check(v.values);
        // Until the new one can be found, the old one still is.
        const before = visible(items.get(v.id), planet.now);
        items.set(v.id, { ...structuredClone(v), values: [...v.values], ready: planet.now + SETTLE, before });
      }
      return { mutationId: planet.uuid() };
    }, { write: true });

    return {
      insert: put,
      upsert: put,
      deleteByIds: (ids) => trip('delete', 20, () => (ids.forEach((i) => items.delete(i)), { mutationId: planet.uuid() }), { write: true }),
      getByIds: (ids) => trip('get', 15, () => ids.map((i) => visible(items.get(i), planet.now)).filter(Boolean)),
      describe: () => trip('describe', 10, () => ({ dimensions: this.dimensions, vectorCount: items.size })),
      query: (vector, { topK = 5, returnMetadata = 'none', returnValues = false, filter, namespace } = {}) => {
        check(vector);
        const most = returnMetadata === 'all' || returnValues ? 50 : 100;
        if (topK > most) throw new Error(`VECTOR_QUERY_ERROR (code = 40025): top_k should be ≤ ${most}`);
        return trip(`query, best ${topK}`, 25, (span) => {
          const ready = [...items.values()].map((v) => visible(v, planet.now)).filter((v) => v && (!namespace || v.namespace === namespace) && fits(v.metadata, filter));
          planet.meter('vectorize.queried', (items.size + 1) * this.dimensions);
          const matches = ready
            .map((v) => ({ id: v.id, score: +cosine(vector, v.values).toFixed(4), ...(returnMetadata !== 'none' && { metadata: v.metadata }), ...(returnValues && { values: v.values }) }))
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);
          span.note = matches.length ? `closest: ${matches[0].id} (${matches[0].score})` : 'nothing there yet';
          return { count: matches.length, matches };
        });
      },
    };
  }

  seed(list) {
    for (const v of list) {
      this.dimensions ??= v.values.length;
      this.items.set(v.id, { ...v, ready: 0 });
    }
  }
}

const visible = (v, now) => (!v || v.ready <= now ? v : visible(v.before, now));

const fits = (meta = {}, filter) =>
  !filter || Object.entries(filter).every(([k, f]) => (typeof f === 'object' && f
    ? Object.entries(f).every(([op, x]) => ({ $eq: meta[k] === x, $ne: meta[k] !== x, $in: x?.includes?.(meta[k]), $nin: !x?.includes?.(meta[k]), $gt: meta[k] > x, $gte: meta[k] >= x, $lt: meta[k] < x, $lte: meta[k] <= x })[op])
    : meta[k] === f));

export function cosine(a, b) {
  let dot = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    x += a[i] * a[i];
    y += b[i] * b[i];
  }
  return dot / (Math.sqrt(x * y) || 1);
}
