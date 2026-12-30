// The bindings that fit in a few lines each.

import { MODEL } from '../numbers.js';
import { roundTrip, place, REGIONS } from '../geo.js';
import { Request, Response, payloadOf } from '../http.js';

/** Counts per key, separately in every data center, so ten cities get ten times the limit. */
export const limiter = (planet, { name, simple: { limit, period } }) => {
  const counts = new Map();
  return {
    async limit({ key }) {
      const inv = planet.clock.owner;
      await inv.pay();
      const id = `${inv.at.id}/${key}`;
      const now = planet.now;
      const recent = (counts.get(id) ?? []).filter((t) => t > now - period * 1000);
      const success = recent.length < limit;
      if (success) recent.push(now);
      counts.set(id, recent);
      inv.trace.mark('limit', `${name} ${key}`, { at: inv.at.id, note: success ? `${recent.length} of ${limit}` : 'over the limit', failed: success ? undefined : 'over the limit' });
      return { success };
    },
  };
};

export const mailbox = (planet) => ({
  async send(message) {
    const inv = planet.clock.owner;
    await inv.pay();
    const span = inv.trace.open('email', `email to ${[message.to].flat().map((t) => t?.email ?? t).join(', ')}`, { at: inv.at.id });
    await planet.sleep(planet.slowMail ?? 120);
    // `true` for ever, or a moment until which it is broken.
    if (planet.broken?.email === true || planet.now < planet.broken?.email) {
      inv.trace.close(span, { failed: 'the mail service did not answer' });
      throw Object.assign(new Error('Email could not be sent: temporary failure'), { code: 'E_TEMPORARY' });
    }
    inv.trace.close(span);
    planet.meter('email.sent');
    planet.outbox.push({ at: planet.now, to: message.to, subject: message.subject, text: message.text ?? message.html });
    return { messageId: planet.uuid() };
  },
});

export const metrics = (planet, dataset) => ({
  writeDataPoint({ blobs = [], doubles = [], indexes = [] } = {}) {
    planet.points.push({ dataset, at: planet.now, blobs, doubles, indexes });
  },
});

/** Files that were uploaded together with the Worker. They are in every data center. */
export class Assets {
  constructor(planet, files, config = {}) {
    this.planet = planet;
    this.files = files;
    this.config = config;
  }
  find(path) {
    const { files, config } = this;
    const html = config.html_handling !== 'none';
    const tries = [path, ...(html ? [`${path.replace(/\/$/, '')}.html`, `${path.replace(/\/$/, '')}/index.html`] : [])];
    const hit = tries.find((p) => files[p] != null);
    if (hit) return { path: hit, status: 200 };
    if (config.not_found_handling === 'single-page-application' && files['/index.html'] != null) return { path: '/index.html', status: 200 };
    if (config.not_found_handling === '404-page' && files['/404.html'] != null) return { path: '/404.html', status: 404 };
    return null;
  }
  respond(request, trace, at) {
    const url = new URL(request.url);
    const hit = this.find(url.pathname);
    trace?.mark('assets', `file ${hit?.path ?? url.pathname}`, { at: at.id, note: hit ? 'a static file, free' : 'no such file' });
    this.planet.meter('assets.requests');
    if (!hit) return new Response('Not found', { status: 404, headers: { 'x-from': 'assets' } });
    const file = this.files[hit.path];
    const payload = payloadOf(file.body ?? file);
    const etag = `"${(payload.size * 31 + (payload.text?.length ?? 0)).toString(16)}${hashOf(payload.text ?? hit.path)}"`;
    const headers = {
      'content-type': type(hit.path),
      etag,
      // Browsers may keep a file but must ask if it is still the same, unless a _headers file says more.
      'cache-control': file.cacheControl ?? 'public, max-age=0, must-revalidate',
      'cf-cache-status': 'HIT',
    };
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    const r = new Response(null, { status: hit.status, headers });
    r.payload = payload;
    return r;
  }
  binding() {
    return {
      fetch: async (input, init) => {
        const inv = this.planet.clock.owner;
        await inv.pay();
        return this.respond(new Request(input, init), inv.trace, inv.at);
      },
    };
  }
}
const hashOf = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7).toString(16);
export const type = (path) =>
  ({
    html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', txt: 'text/plain; charset=utf-8',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', woff2: 'font/woff2', mp4: 'video/mp4', xml: 'application/xml',
  })[/\.(\w+)$/.exec(path)?.[1]?.toLowerCase()] ?? (/\.\w+$/.test(path) ? 'application/octet-stream' : 'text/html; charset=utf-8');

/**
 * A Postgres somewhere else in the world, and `pg`, the package that talks to it.
 * Opening a connection takes several round trips before the first question.
 * Hyperdrive keeps connections open next to the database, and the handshake
 * happens with the data center you are in.
 */
export class Postgres {
  constructor(planet, { at = 'IAD', schema = '', connections = 100 } = {}) {
    Object.assign(this, { planet, at: place(REGIONS[at] ?? at), connections, open: 0, most: 0, refused: 0, cache: new Map() });
    this.db = planet.openDatabase();
    if (schema) this.db.script(schema);
  }

  connectionString(hyperdrive) {
    return `postgres://observer:secret@${hyperdrive ? 'hyperdrive.local' : 'db.quieto.example'}:5432/quieto`;
  }

  client() {
    const pg = this;
    const { planet } = this;
    return class Client {
      constructor(options) {
        this.near = String(options?.connectionString ?? options).includes('hyperdrive');
      }
      async connect() {
        const inv = planet.clock.owner;
        if (this.near) {
          await inv.pay();
          const span = inv.trace.open('pg', 'connect to Hyperdrive', { at: inv.at.id, note: 'the connection to the database is already open' });
          await planet.sleep(3);
          inv.trace.close(span);
          return;
        }
        // TCP, TLS and the login of Postgres: seven round trips to the database.
        await inv.pay();
        const span = inv.trace.open('pg', 'connect to the database', { at: inv.at.id, to: pg.at.id, note: '7 round trips' });
        const trip = roundTrip(inv.at, pg.at);
        await planet.sleep(4 * trip);
        if (pg.open >= pg.connections) {
          pg.refused++;
          inv.trace.close(span, { failed: 'too many clients' });
          throw new Error('sorry, too many clients already');
        }
        pg.open++;
        pg.most = Math.max(pg.most, pg.open);
        this.opened = true;
        // The place is taken from now on, although nothing has been asked yet.
        await planet.sleep(3 * trip);
        inv.trace.close(span);
      }
      async query(sql, params = []) {
        const inv = planet.clock.owner;
        const text = typeof sql === 'object' ? sql.text : sql;
        const values = typeof sql === 'object' ? (sql.values ?? params) : params;
        const label = text.replace(/\s+/g, ' ').trim();
        const key = JSON.stringify([label, values]);
        const reads = /^\s*select/i.test(text);
        const kept = this.near && reads && pg.cache.get(key);
        if (kept && kept.until > planet.now) {
          await inv.pay();
          const span = inv.trace.open('pg', label, { at: inv.at.id, note: 'from the cache of Hyperdrive' });
          await planet.sleep(3);
          inv.trace.close(span);
          return kept.result;
        }
        return inv.trip('pg', label, pg.at, async (span) => {
          const r = pg.db.run(text.replace(/\$(\d+)/g, '?$1'), values);
          await planet.sleep(MODEL.d1Query + r.read * MODEL.d1Row + 1);
          span.note = `${r.read} rows read`;
          const result = { rows: r.rows, rowCount: r.rows.length || r.changes };
          if (this.near && reads) pg.cache.set(key, { result, until: planet.now + 60_000 });
          return result;
        });
      }
      async end() {
        if (!this.opened) return;
        this.opened = false;
        await planet.sleep(roundTrip(planet.clock.owner?.at ?? pg.at, pg.at) / 2);
        pg.open--;
      }
    };
  }
}
