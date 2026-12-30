// People with browsers, and programs that pretend to be people.

import { MODEL, download } from './numbers.js';
import { roundTrip, LAST_MILE, place } from './geo.js';
import { Request, Response, textOf, directives } from './http.js';
import { Trace } from './trace.js';
import { open } from './page.js';

const ANYCAST = '104.16.8.1'; // one address, announced from every data center
const REDIRECTS = 20;

/** The phone book. Every city has a resolver that remembers what it was told. */
export class Dns {
  resolvers = new Map(); // city → Map(name → { ip, until })
  asked = 0;
  constructor(planet, edge, zone) {
    Object.assign(this, { planet, edge, zone });
    this.provider = zone.dns ?? { at: null }; // null: Cloudflare, which answers from everywhere
  }

  async resolve(host, city, trace) {
    const { planet } = this;
    if (!this.resolvers.has(city.id)) this.resolvers.set(city.id, new Map());
    const known = this.resolvers.get(city.id);
    const kept = known.get(host);
    const span = trace.open('dns', `where is ${host}?`, { at: city.id });
    await planet.sleep(LAST_MILE);
    if (kept && kept.until > planet.now) {
      if (kept.none) return trace.close(span, { failed: 'the resolver nearby remembers that there is no such name' }), null;
      trace.close(span, { note: 'the resolver nearby remembers', answer: kept.ip });
      return kept;
    }
    const authority = this.provider.at ? place(this.provider.at) : planet.nearest(city);
    const record = this.edge.record(host);
    this.asked++;
    planet.meter('dns.queries');
    await planet.sleep(roundTrip(city, authority) + MODEL.dnsWork);
    if (!record) {
      // "There is no such name" is an answer too, and it is remembered.
      known.set(host, { none: true, until: planet.now + planet.fact('dns.negative').v * 1000 });
      trace.close(span, { failed: 'no such name', to: authority.id });
      return null;
    }
    const proxied = Boolean(record.proxied) && !this.provider.at;
    const ttl = !record.ttl || record.ttl === 1 ? 300 : record.ttl;
    const answer = { ip: proxied ? ANYCAST : record.content, proxied, until: planet.now + ttl * 1000, ttl };
    known.set(host, answer);
    trace.close(span, { note: `asked ${this.provider.at ? 'the name server' : 'Cloudflare'}, may keep it for ${ttl} s`, answer: answer.ip, to: authority.id });
    return answer;
  }
}


/** Where /about is: at the name of the site, or at the one name that a Worker has. */
export const front = (zone) => zone.front ?? zone.name;

export class Visitor {
  connections = new Map();
  kept = new Map(); // the cache of the browser
  cookies = new Map();
  cleared = new Set();

  constructor(world, { from = 'lisbon', name, agent, bot, identity, ip, browser = true, asn, ja4 } = {}) {
    this.world = world;
    this.planet = world.planet;
    this.city = place(from);
    this.name = name ?? null;
    this.n = world.planet.people = (world.planet.people ?? 0) + 1;
    this.ip = ip ?? `2001:db8:${(this.n >> 8).toString(16)}:${(this.n & 255).toString(16)}::1`;
    this.agent = agent ?? (bot ? 'python-requests/2.32' : 'Mozilla/5.0 (Quieto; like Firefox)');
    this.bot = bot ? { score: 2, verified: false, ...(bot === true ? {} : bot) } : null;
    this.identity = identity;
    this.browser = browser && !bot;
    this.asn = asn;
    this.ja4 = ja4;
  }

  sleep(ms) {
    return this.planet.sleep(ms);
  }
  get(path, init) {
    return this.fetch(path, init);
  }
  post(path, body, init = {}) {
    const json = typeof body === 'object' && !(body instanceof URLSearchParams);
    return this.fetch(path, {
      method: 'POST', ...init,
      body: json ? JSON.stringify(body) : body,
      headers: { ...(json && { 'content-type': 'application/json' }), ...init.headers },
    });
  }

  /** Look at a page, with its pictures and scripts. */
  open(path, init) {
    return open(this, path, init);
  }

  /** Open a page the way a browser does. */
  async fetch(path, init = {}) {
    const { planet, world } = this;
    // "//admin" is an odd path here, not the name of another computer.
    const start = new URL(path.startsWith('//') ? `https://${front(world.zone)}${path}` : path, `https://${front(world.zone)}`);
    const trace = new Trace(planet, 'visit', { from: this.city.id, who: this.name, method: init.method ?? 'GET', path: start.pathname + start.search, host: start.hostname, tag: init.tag, bot: Boolean(this.bot) || undefined });
    let url = start;
    let method = init.method ?? 'GET';
    let result;
    for (let hops = 0; ; hops++) {
      result = await this.#once(url, { ...init, method }, trace);
      if (result.failed) break;
      const to = result.response.headers.get('location');
      if (!to || result.response.status < 300 || result.response.status > 399 || init.redirect === 'manual') break;
      const next = new URL(to, url);
      if (hops >= REDIRECTS) {
        result = { failed: 'ERR_TOO_MANY_REDIRECTS' };
        break;
      }
      // Signing in: a page of the identity provider, a password, a second factor.
      if (next.hostname.endsWith('.cloudflareaccess.com')) {
        const span = trace.open('login', 'sign in', { at: this.city.id });
        await planet.sleep(2500);
        trace.close(span);
        this.identity ??= null;
        continue;
      }
      trace.redirects = hops + 1;
      if (result.response.status === 303 || (result.response.status < 307 && method === 'POST')) (method = 'GET'), (init = { ...init, body: undefined });
      url = next;
    }

    trace.end = planet.now;
    trace.ms = planet.now - trace.start;
    if (result.failed) {
      trace.status = 0;
      trace.failed = result.failed;
      trace.error ??= { message: result.failed };
      return { status: 0, ok: false, error: result.failed, ms: trace.ms, text: '', headers: new Headers(), json: () => null, trace };
    }
    const { response } = result;
    const text = response.payload ? await textOf({ ...response.payload, wait: undefined }) : '';
    trace.status = response.status;
    trace.cache ??= response.headers.get('cf-cache-status') ?? undefined;
    trace.body = text.slice(0, 1500);
    trace.size = response.payload?.size ?? 0;
    trace.headers = Object.fromEntries(response.headers);
    trace.first = result.first - trace.start;
    const parse = () => {
      try {
        return JSON.parse(text);
      } catch {
        return null;
      }
    };
    return { status: response.status, ok: response.ok, ms: trace.ms, text, headers: response.headers, json: parse, trace, socket: response.webSocket };
  }

  async #once(url, init, trace) {
    const { planet, world, city } = this;
    const request = new Request(url, { method: init.method, headers: init.headers, body: init.body });
    request.headers.set('user-agent', init.headers?.['user-agent'] ?? this.agent);
    if (this.cookies.size) request.headers.set('cookie', [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '));

    // The browser has its own cache, and the fastest request is the one never sent.
    const mine = this.browser && request.method === 'GET' && this.kept.get(url.href);
    if (mine && mine.until > planet.now && !init.reload) {
      trace.by = 'browser';
      trace.mark('browser', 'the browser still has it', { at: city.id });
      return { response: mine.response.clone(), first: planet.now };
    }
    if (mine?.etag) request.headers.set('if-none-match', mine.etag);

    // A number needs no phone book.
    const answer = /^[\d.]+$/.test(url.hostname) ? { ip: url.hostname, proxied: false } : await world.dns.resolve(url.hostname, city, trace);
    if (!answer) return { failed: 'ERR_NAME_NOT_RESOLVED' };
    const { proxied } = answer;
    const server = proxied ? null : world.servers.find((s) => s.ip === answer.ip);
    const colo = proxied ? planet.nearest(city) : null;
    const to = proxied ? colo : server?.at;
    trace.colo ??= colo?.id;

    if (!proxied && (!server || !server.up || server.firewall === 'cloudflare' || server.firewall === 'closed')) {
      const refused = server && !server.up;
      const span = trace.open('connect', `connect to ${answer.ip}`, { at: city.id, to: server?.at.id });
      await planet.sleep(refused ? roundTrip(city, server.at) + LAST_MILE : 30_000);
      trace.close(span, { failed: refused ? 'refused' : 'nobody answers' });
      trace.by = 'nobody';
      return { failed: refused ? 'ERR_CONNECTION_REFUSED' : 'ERR_CONNECTION_TIMED_OUT' };
    }

    const rtt = roundTrip(city, to) + LAST_MILE;
    const secure = url.protocol === 'https:';
    const key = `${url.protocol}${url.hostname}/${answer.ip}`;
    const fresh = !(this.connections.get(key) > planet.now - 60_000);
    if (fresh) {
      const tcp = trace.open('connect', proxied ? `connect to Cloudflare in ${colo.name}` : `connect to ${server.name}`, { at: city.id, to: to.id, note: '1 round trip' });
      await planet.sleep(rtt);
      trace.close(tcp);
      if (secure) {
        if (server && (!server.https || !server.cert)) return { failed: 'ERR_CONNECTION_REFUSED' };
        const tls = trace.open('tls', 'agree on a secret', { at: city.id, to: to.id, note: '1 round trip', locked: true });
        await planet.sleep(rtt);
        trace.close(tls);
        if (server && !['valid'].includes(server.cert)) return { failed: 'ERR_CERT_AUTHORITY_INVALID' };
      }
    }
    this.connections.set(key, planet.now);

    const out = trace.open('hop', 'the question', { at: city.id, to: to.id, locked: secure });
    await planet.sleep(rtt / 2 + download(request.payload?.size ?? 0, rtt, MODEL.homeMbps, fresh));
    trace.close(out);

    let response;
    let lag = 0;
    const arrivedAt = planet.now;
    if (proxied) response = await world.edge.handle(request, this, colo, trace);
    else {
      trace.by = 'origin';
      const answered = await server.serve(request, trace, { secure, who: this });
      if (!answered) {
        await planet.sleep(30_000);
        return { failed: 'ERR_CONNECTION_TIMED_OUT' };
      }
      ({ response, lag } = answered);
    }
    trace.thinking = planet.now - arrivedAt;
    lag = Math.max(lag, response.payload?.lag ?? 0);
    this.connections.set(key, planet.now);

    if (response.webSocket) {
      const socket = response.webSocket;
      const { object } = socket.wire;
      socket.wire.way = rtt / 2 + (object ? roundTrip(colo, object.at) / 2 : 0);
      socket.wire.arrived = (from, sent, event) => {
        const inward = from === socket;
        if (event.type === 'message') {
          const t = new Trace(planet, 'message', { from: city.id, inward, at: colo.id, text: String(event.data).slice(0, 200) });
          t.start = sent;
          t.end = planet.now;
          const path = [city.id, colo.id, ...(object ? [object.at.id] : [])];
          if (!inward) path.reverse();
          t.path = path;
          if (inward && object) planet.meter('do.requests', 1 / 20);
        }
      };
      socket.accept();
    }

    const size = response.payload?.size ?? 0;
    const back = trace.open('hop', 'the answer', { at: to.id, to: city.id, locked: secure, size });
    await planet.sleep(rtt / 2);
    const first = planet.now - (response.streamed ?? 0);
    const rest = Math.max(lag, download(size + 400, rtt, MODEL.homeMbps, fresh));
    if (request.method !== 'HEAD') await planet.sleep(rest);
    trace.close(back);
    planet.meter('visitors.bytes', size);

    for (const [k, v] of response.headers) {
      if (k !== 'set-cookie') continue;
      const [pair] = v.split(';');
      const [name, ...value] = pair.split('=');
      this.cookies.set(name.trim(), value.join('='));
    }
    if (response.challenge && !init.again) {
      const span = trace.open('challenge', this.bot ? 'a check it cannot pass' : 'a short check: are you a person?', { at: city.id });
      await planet.sleep(1200);
      trace.close(span, this.bot || !this.browser ? { failed: 'not passed' } : {});
      if (!this.bot && this.browser) {
        this.cleared.add(url.hostname);
        return this.#once(url, { ...init, again: true }, trace);
      }
    }
    if (response.status === 304 && mine) {
      mine.until = planet.now + mine.keep * 1000;
      const kept = mine.response.clone();
      return { response: kept, first };
    }
    const cc = directives(response.headers.get('cache-control'));
    const etag = response.headers.get('etag');
    if (this.browser && response.status === 200 && request.method === 'GET' && !cc['no-store'] && (cc['max-age'] > 0 || etag)) {
      const keep = cc['no-cache'] ? 0 : cc['max-age'] ?? 0;
      const copy = new Response(null, { status: 200, headers: response.headers });
      copy.payload = response.payload && { ...response.payload, wait: undefined, lag: undefined };
      this.kept.set(url.href, { response: copy, until: planet.now + keep * 1000, keep, etag });
    }
    return { response, first };
  }

  /** Open a connection that stays open. */
  async socket(path, onMessage) {
    const r = await this.fetch(path, { headers: { upgrade: 'websocket' } });
    if (!r.socket) return { ok: false, status: r.status, send() {}, close() {}, messages: [] };
    const messages = [];
    r.socket.addEventListener('message', (e) => {
      messages.push({ at: this.planet.now, data: e.data });
      onMessage?.(e.data);
    });
    return { ok: true, status: 101, messages, send: (d) => r.socket.send(typeof d === 'string' ? d : JSON.stringify(d)), close: (c) => r.socket.close(c) };
  }
}
