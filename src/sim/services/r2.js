// R2: files. Everyone sees a change at once, because there is one place to ask.
// The price is the trip to that place, which is why it goes well with the cache.

import { MODEL } from '../numbers.js';
import { place, REGIONS, nearest, HOMES } from '../geo.js';
import { payloadOf, textOf, bytesOf, Response } from '../http.js';
import { md5 } from '../md5.js';

export class R2 {
  constructor(planet, name, { location } = {}) {
    this.planet = planet;
    this.name = name;
    this.home = location ? place(REGIONS[location] ?? location) : nearest(planet.home, HOMES);
    this.files = new Map();
  }

  seed(key, value, { type = 'image/jpeg', cacheControl, metadata = {} } = {}) {
    this.#store(key, payloadOf(value), { httpMetadata: { contentType: type, cacheControl }, customMetadata: metadata });
  }

  #store(key, payload, { httpMetadata = {}, customMetadata = {} } = {}) {
    // The etag is the MD5 of the content. A photo of which we only know the size gets one of its description.
    const content = payload?.bytes ?? new TextEncoder().encode(payload ? payload.text ?? `${key} ${payload.kind} ${payload.size} ${this.planet.now}` : '');
    const etag = md5(content);
    const meta = httpMetadata instanceof Headers
      ? { contentType: httpMetadata.get('content-type'), cacheControl: httpMetadata.get('cache-control') }
      : { ...httpMetadata };
    const file = { key, payload: payload ?? { text: '', size: 0 }, etag, uploaded: new Date(this.planet.date), httpMetadata: meta, customMetadata };
    this.files.set(key, file);
    return file;
  }

  #head(f) {
    return {
      key: f.key,
      size: f.payload.size,
      etag: f.etag,
      httpEtag: `"${f.etag}"`,
      version: f.etag,
      uploaded: f.uploaded,
      httpMetadata: f.httpMetadata,
      customMetadata: f.customMetadata,
      storageClass: 'Standard',
      writeHttpMetadata(headers) {
        if (f.httpMetadata.contentType) headers.set('content-type', f.httpMetadata.contentType);
        if (f.httpMetadata.cacheControl) headers.set('cache-control', f.httpMetadata.cacheControl);
      },
    };
  }

  async #body(f, range) {
    const r = new Response(null);
    r.payload = f.payload;
    if (range && !f.payload.kind) r.payload = await cut(f.payload, range);
    return Object.defineProperties(Object.assign(this.#head(f), range && { range }), {
      body: { get: () => r.body, enumerable: true },
      bodyUsed: { get: () => r.bodyUsed },
      text: { value: () => r.text() },
      json: { value: () => r.json() },
      arrayBuffer: { value: () => r.arrayBuffer() },
      bytes: { value: () => r.bytes() },
      blob: { value: () => r.blob() },
    });
  }

  /** Used by the cache when a bucket is connected to a domain. */
  async serve(key) {
    await this.planet.sleep(MODEL.r2Work);
    this.planet.meter('r2.b');
    const f = this.files.get(key);
    if (!f) return new Response('Object not found', { status: 404 });
    const r = new Response(null, { headers: { etag: `"${f.etag}"` } });
    this.#head(f).writeHttpMetadata(r.headers);
    r.payload = f.payload;
    return r;
  }

  binding() {
    const { planet } = this;
    const trip = (name, kind, fn, more) => {
      planet.meter(kind);
      return planet.clock.owner.trip('r2', name, this.home, async (span) => {
        await planet.sleep(MODEL.r2Work);
        return fn(span);
      }, { store: this.name, ...more });
    };
    const matches = (f, only) =>
      !only ||
      (!(only.etagMatches && only.etagMatches !== f?.etag) &&
        !(only.etagDoesNotMatch && (only.etagDoesNotMatch === f?.etag || (only.etagDoesNotMatch === '*' && f))) &&
        !(only.uploadedBefore && !(f?.uploaded < only.uploadedBefore)));

    return {
      get: (key, { onlyIf, range } = {}) => trip(`R2 get ${key}`, 'r2.b', (span) => {
        const f = this.files.get(key);
        if (!f) return null;
        span.size = f.payload.size;
        return matches(f, onlyIf instanceof Headers ? { etagDoesNotMatch: onlyIf.get('if-none-match')?.replace(/"/g, '') } : onlyIf) ? this.#body(f, part(range, f.payload.size)) : this.#head(f);
      }),
      head: (key) => trip(`R2 head ${key}`, 'r2.b', () => (this.files.has(key) ? this.#head(this.files.get(key)) : null)),
      put: async (key, value, options = {}) => {
        const payload = payloadOf(value);
        if (payload?.stream) await textOf(payload);
        return trip(`R2 put ${key}`, 'r2.a', () => {
          if (!matches(this.files.get(key), options.onlyIf)) return null;
          const f = this.#store(key, payload, options);
          planet.event('r2.write', { store: this.name, key, size: payload?.size ?? 0 });
          return this.#head(f);
        }, { write: true, size: payload?.size });
      },
      delete: (keys) => trip(`R2 delete`, 'r2.free', () => void [keys].flat().forEach((k) => this.files.delete(k)), { write: true }),
      list: ({ prefix = '', limit = 1000, cursor, delimiter } = {}) => trip(`R2 list ${prefix}`, 'r2.a', () => {
        let all = [...this.files.keys()].filter((k) => k.startsWith(prefix)).sort();
        let folders = [];
        if (delimiter) {
          const cut = (k) => k.indexOf(delimiter, prefix.length);
          folders = [...new Set(all.filter((k) => cut(k) >= 0).map((k) => k.slice(0, cut(k) + 1)))];
          all = all.filter((k) => cut(k) < 0);
        }
        const from = Number(cursor ?? 0);
        const truncated = from + limit < all.length;
        return {
          objects: all.slice(from, from + limit).map((k) => this.#head(this.files.get(k))),
          delimitedPrefixes: folders,
          truncated,
          ...(truncated && { cursor: String(from + limit) }),
        };
      }),
    };
  }
}

/** Which part of a file: { offset, length, suffix }, or the header `range: bytes=0-99`. */
function part(range, size) {
  if (!range) return null;
  if (range instanceof Headers) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.get('range') ?? '');
    if (!m) return null;
    range = m[1] ? { offset: +m[1], length: m[2] ? m[2] - m[1] + 1 : undefined } : { suffix: +m[2] };
  }
  if (range.suffix) return { offset: Math.max(0, size - range.suffix), length: Math.min(size, range.suffix) };
  const offset = range.offset ?? 0;
  if (offset >= size) throw new Error('get: The requested range is not satisfiable (10039)');
  return { offset, length: Math.min(range.length ?? Infinity, size - offset) };
}
async function cut(payload, { offset, length }) {
  const bytes = (await bytesOf(payload)).slice(offset, offset + length);
  return { bytes, size: bytes.length };
}
