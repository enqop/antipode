// Workers KV: write in one place, read from everywhere, soon.
//
// The value itself lives in a central store. Every data center that reads a key
// keeps what it got for `cacheTtl` seconds and does not ask again until then.
// That is why reads are fast, and why a change takes up to a minute to arrive.

import { MODEL } from '../numbers.js';
import { place, nearest } from '../geo.js';
import { payloadOf, textOf, bytesOf, sizeOf } from '../http.js';

const STORES = ['ORD', 'FRA'].map(place);

/** Is this a name that KV takes? */
function named(key, doing) {
  if (key === '') throw new TypeError('Key name cannot be empty.');
  if (key === '.' || key === '..') throw new TypeError(`"${key}" is not allowed as a key name.`);
  const size = sizeOf(String(key));
  if (size > 512) throw new Error(`KV ${doing} failed: 414 UTF-8 encoded length of ${size} exceeds key length limit of 512.`);
}

export class KV {
  constructor(planet, name) {
    this.planet = planet;
    this.name = name;
    this.store = new Map(); // key → { value, metadata, expires, written }
    this.near = new Map(); // data center → Map(key → { entry, until })
  }

  /** Put something in before the story starts. */
  seed(key, value, metadata = null) {
    this.store.set(key, { value: payloadOf(typeof value === 'object' && !value.size ? JSON.stringify(value) : value), metadata, written: -Infinity });
  }

  #live(key) {
    const e = this.store.get(key);
    return e && !(e.expires <= this.planet.date / 1000) ? e : null;
  }
  #cache(at) {
    if (!this.near.has(at.id)) this.near.set(at.id, new Map());
    return this.near.get(at.id);
  }
  #limit(inv) {
    inv.kvCalls = (inv.kvCalls ?? 0) + 1;
    if (inv.kvCalls > this.planet.fact('kv.calls').v) throw new Error('Too many API requests by single Worker invocation.');
  }

  async #read(key, { cacheTtl } = {}) {
    const { planet } = this;
    const inv = planet.clock.owner;
    const ttl = cacheTtl ?? planet.fact('kv.ttl').v;
    if (ttl < planet.fact('kv.ttl.min').v) {
      throw new Error(`KV GET failed: 400 Invalid cache_ttl of ${ttl}. Cache TTL must be at least ${planet.fact('kv.ttl.min').v}.`);
    }
    if (new TextEncoder().encode(key).length > 512) throw new Error('KV GET failed: 414 UTF-8 encoded length exceeds key length limit of 512.');
    this.#limit(inv);
    planet.meter('kv.reads');

    await inv.pay();
    const cache = this.#cache(inv.at);
    const kept = cache.get(key);
    if (kept && kept.until > planet.now) {
      const span = inv.trace.open('kv', `KV get ${key}`, { at: inv.at.id, note: 'already here', store: this.name });
      await planet.sleep(MODEL.kvNear);
      inv.trace.close(span, { stale: kept.entry !== this.#live(key) });
      return kept.entry;
    }
    const store = nearest(inv.at, STORES);
    return inv.trip('kv', `KV get ${key}`, store, async (span) => {
      await planet.sleep(MODEL.kvStore);
      const entry = this.#live(key);
      span.note = 'from the central store';
      cache.set(key, { entry, until: planet.now + ttl * 1000 });
      planet.event('kv.arrive', { store: this.name, key, at: planet.now, colo: inv.at.id, found: Boolean(entry) });
      return entry;
    }, { store: this.name });
  }

  binding() {
    const kv = this;
    const { planet } = this;
    const as = async (entry, type) => {
      if (!entry) return null;
      if (type === 'json') return JSON.parse(await textOf(entry.value));
      if (type === 'arrayBuffer') return (await bytesOf(entry.value)).slice().buffer;
      if (type === 'stream') return new Blob([await bytesOf(entry.value)]).stream();
      return textOf(entry.value);
    };
    const options = (o) => (typeof o === 'string' ? { type: o } : (o ?? {}));

    return {
      async get(key, o) {
        const { type = 'text', ...rest } = options(o);
        for (const k of [key].flat()) named(k, 'GET');
        if (Array.isArray(key)) {
          return new Map(await Promise.all(key.map(async (k) => [k, await as(await kv.#read(k, rest), type)])));
        }
        return as(await kv.#read(key, rest), type);
      },
      async getWithMetadata(key, o) {
        const { type = 'text', ...rest } = options(o);
        const e = await kv.#read(key, rest);
        return { value: await as(e, type), metadata: e?.metadata ?? null, cacheStatus: null };
      },
      async put(key, value, { expirationTtl, expiration, metadata = null } = {}) {
        const inv = planet.clock.owner;
        named(key, 'PUT');
        if (value === null || (typeof value === 'object' && !(value instanceof ArrayBuffer || ArrayBuffer.isView(value) || value instanceof ReadableStream))) {
          throw new TypeError('KV put() accepts only strings, ArrayBuffers, ArrayBufferViews, and ReadableStreams as values.');
        }
        kv.#limit(inv);
        if (expirationTtl != null && expirationTtl < 60) {
          throw new Error(`KV PUT failed: 400 Invalid expiration_ttl of ${expirationTtl}. Expiration TTL must be at least 60.`);
        }
        const payload = payloadOf(value);
        if (payload?.size > planet.fact('kv.value').v) throw new Error(`KV PUT failed: 413 Value length of ${payload.size} exceeds limit of 26214400.`);
        planet.meter('kv.writes');
        return inv.trip('kv', `KV put ${key}`, nearest(inv.at, STORES), async () => {
          await planet.sleep(MODEL.kvStore);
          const last = kv.store.get(key)?.written ?? -Infinity;
          if (planet.now - last < 1000 / planet.fact('kv.writes').v) throw new Error('KV PUT failed: 429 Too Many Requests');
          const entry = {
            value: payload,
            metadata,
            written: planet.now,
            expires: expiration ?? (expirationTtl ? planet.date / 1000 + expirationTtl : undefined),
          };
          kv.store.set(key, entry);
          // The place that wrote it sees it at once. Everybody else waits for their copy to run out.
          kv.#cache(inv.at).set(key, { entry, until: planet.now + planet.fact('kv.ttl').v * 1000 });
          planet.event('kv.write', { store: kv.name, key, colo: inv.at.id });
        }, { store: kv.name, write: true });
      },
      async delete(key) {
        const inv = planet.clock.owner;
        kv.#limit(inv);
        planet.meter('kv.writes');
        return inv.trip('kv', `KV delete ${key}`, nearest(inv.at, STORES), async () => {
          await planet.sleep(MODEL.kvStore);
          kv.store.delete(key);
          kv.#cache(inv.at).delete(key);
          planet.event('kv.write', { store: kv.name, key, colo: inv.at.id });
        }, { store: kv.name, write: true });
      },
      async list({ prefix = '', limit = 1000, cursor } = {}) {
        const inv = planet.clock.owner;
        kv.#limit(inv);
        planet.meter('kv.writes'); // a list costs as much as a write
        return inv.trip('kv', `KV list ${prefix}`, nearest(inv.at, STORES), async () => {
          await planet.sleep(MODEL.kvStore);
          const all = [...kv.store.keys()].filter((k) => k.startsWith(prefix) && kv.#live(k)).sort();
          const from = cursor ? Number(cursor) : 0;
          const keys = all.slice(from, from + limit).map((name) => {
            const { metadata, expires } = kv.store.get(name);
            return { name, ...(expires && { expiration: expires }), ...(metadata && { metadata }) };
          });
          const complete = from + limit >= all.length;
          return { keys, list_complete: complete, ...(complete ? {} : { cursor: String(from + limit) }), cacheStatus: null };
        }, { store: kv.name });
      },
    };
  }
}
