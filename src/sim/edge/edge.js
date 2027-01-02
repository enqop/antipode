// What happens to a request inside one of Cloudflare's data centers.
//
// It passes a row of gates. Each one can let it through, change it, or answer it
// on the spot. What is left is answered by a Worker, by the cache, or by the
// server that the site had all along. The order of the gates is Cloudflare's:
// developers.cloudflare.com/ruleset-engine/reference/phases-list

import { fact } from '../../../facts/facts.js';
import { MODEL } from '../numbers.js';
import { nearest, roundTrip, km, place as placeOf } from '../geo.js';
import { Request, Response, arrived } from '../http.js';
import { page } from '../runtime.js';
import { ColoCache, decide, isStatic } from './cache.js';
import { compile, RuleError } from './rules.js';

const PHASES = [
  ['http_request_dynamic_redirect', 'Redirect rules'],
  ['ddos_l7', 'HTTP DDoS protection'],
  ['http_request_firewall_custom', 'Custom rules'],
  ['http_ratelimit', 'Rate limiting'],
  ['http_request_firewall_managed', 'Managed rules'],
];
/** What Cloudflare's own rules recognize in this simulation: three old tricks. */
const ATTACKS = [
  [/('|%27)\s*(or|union|;)\s|union(\s|\+|%20)+select/i, 'SQL injection', 'sqli'],
  [/<script|%3cscript|onerror=/i, 'cross-site scripting', 'xss'],
  [/\.\.\/|%2e%2e%2f|\/etc\/passwd|\/\.env$|\/wp-login\.php/i, 'looking for files that should not be public', 'files'],
];
/** The Cloudflare Free Managed Ruleset. */
const FREE_RULES = '77454fe2d30c4220b5701f6fdfb893ba';
const PLANS = ['free', 'pro', 'business', 'enterprise'];
/** The longest period of a rate limit, in seconds, on each plan. */
const LONGEST = fact('ratelimit.longest').v;
/** Programs that say who they are in a way that Cloudflare does not let in on workers.dev. */
const LAZY = /^python-urllib/i;

export class Edge {
  colos = new Map();
  counters = new Map();
  warm = new Map();
  waves = new Map();
  blocked = [];

  constructor(planet, runtime, servers, zone) {
    Object.assign(this, { planet, runtime, servers, zone });
    this.plan = zone.plan ?? 'free';
    this.level = PLANS.indexOf(this.plan);
    this.rules = {};
    for (const { phase, rules } of zone.rulesets ?? []) {
      // Terraform has read the numbers before. What a plan allows is only known here.
      const patient = phase === 'http_ratelimit' && rules.find((r) => r.ratelimit?.period > LONGEST[this.level]);
      if (patient) throw new RuleError(`On the ${PLANS[this.level]} plan, a rate limit can count for ${LONGEST[this.level]} seconds at most, and this one says ${patient.ratelimit.period}.`, 0);
      if (phase === 'http_request_firewall_managed' && this.level < 1 && rules.some((r) => r.action === 'execute' && r.action_parameters?.id !== FREE_RULES)) {
        throw new RuleError('The big set of managed rules comes with the Pro plan. The free plan has a small one, which is always on.', 0);
      }
      (this.rules[phase] ??= []).push(...rules.filter((r) => r.enabled !== false).map((r, i) => ({ ...r, n: i + 1, test: compile(r.expression, { regex: this.level >= 2, level: this.level }) })));
    }
    this.upper = zone.tiered && servers[0] ? nearest(servers[0].at, planet.colos) : null;
    runtime.internet = (request, cf) => this.internet(request, cf);
    runtime.purge = (o) => this.purge(o);
    runtime.caches = this.#cachesApi();
  }

  cacheAt(at, kind = 'cache') {
    const key = `${kind}/${at.id}`;
    if (!this.colos.has(key)) this.colos.set(key, new ColoCache(this.planet, at, kind));
    return this.colos.get(key);
  }

  /** The record that says where a name leads. */
  record(host) {
    const { records = [], name, elsewhere } = this.zone;
    // Every name under workers.dev leads to Cloudflare, also those that nobody uses.
    if (host.endsWith('.workers.dev')) return { type: 'A', name: host, content: '104.16.8.1', proxied: true, ttl: 300 };
    if (elsewhere?.[host]) return { type: 'A', name: host, content: elsewhere[host].ip, proxied: Boolean(elsewhere[host].origin), ttl: 300 };
    const full = (r) => (r.name === '@' || r.name === name ? name : r.name.endsWith(name) ? r.name : `${r.name}.${name}`);
    return records.find((r) => full(r) === host && ['A', 'AAAA', 'CNAME'].includes(r.type)) ?? records.find((r) => r.name.startsWith('*') && host.endsWith(full(r).slice(1)));
  }

  // ----------------------------------------------------------------- gates ---

  async handle(request, visitor, at, trace) {
    const { planet, zone } = this;
    const url = new URL(request.url);
    await planet.sleep(MODEL.edgeWork);
    const leaked = this.#leaked(request);
    const facts = { request, url: normal(url), ip: visitor.ip, country: visitor.city.country, asn: visitor.asn, ja4: visitor.ja4, bot: visitor.bot, colo: at.id, lists: zone.lists, leaked };
    const gates = (trace.gates ??= []);
    const stop = (response, by) => {
      trace.by ??= by ?? 'edge';
      return this.#finish(response, at, trace);
    };
    const refuse = (status, code, why) => {
      this.blocked.push({ at: planet.now, why, path: url.pathname, ip: visitor.ip });
      // Rate limits have a number, 1015. A blocked request gets a page that says so in words.
      return stop(code ? new Response(`error code: ${code}`, { status, headers: { 'content-type': 'text/plain; charset=UTF-8' } })
        : new Response(`<h1>Sorry, you have been blocked</h1><p>You are unable to access ${zone.name}</p>`, { status, headers: { 'content-type': 'text/html; charset=UTF-8' } }));
    };

    if (url.hostname.endsWith('.workers.dev')) return this.#platform(request, url, visitor, at, trace, stop);
    if (zone.elsewhere?.[url.hostname]) {
      // Somebody else's domain, in somebody else's account. None of our rules are there.
      gates.push({ gate: 'Another account', decision: 'pass', rule: 'your rules are not here' });
      const server = this.servers.find((s) => s.ip === zone.elsewhere[url.hostname].origin);
      trace.by = 'origin';
      return this.#finish((await this.#reach(request, url, at, trace, server)).response, at, trace);
    }

    if (zone.always_use_https && url.protocol === 'http:') {
      gates.push({ gate: 'Always Use HTTPS', decision: 'redirect' });
      return stop(Response.redirect(url.href.replace('http:', 'https:'), 301));
    }

    const skipped = new Set();
    for (const [phase, title] of PHASES) {
      if (skipped.has(phase)) {
        gates.push({ gate: title, decision: 'skipped' });
        continue;
      }
      if (phase === 'ddos_l7') {
        const found = zone.ddos !== false && this.#wave(visitor, at);
        if (found) {
          gates.push({ gate: title, decision: 'block', rule: found });
          return refuse(429, 1015, found);
        }
        continue;
      }
      if (phase === 'http_request_firewall_managed') {
        const verdict = this.#managed(facts, url, request);
        gates.push({ gate: title, ...verdict });
        if (verdict.decision === 'block') return refuse(403, null, verdict.rule);
        continue;
      }
      let passed = this.rules[phase]?.length ? 'pass' : 'none';
      for (const rule of this.rules[phase] ?? []) {
        if (!rule.test(facts)) continue;
        const name = rule.description ?? `rule ${rule.n}`;
        if (phase === 'http_request_dynamic_redirect') {
          const to = rule.action_parameters?.from_value ?? {};
          gates.push({ gate: title, decision: 'redirect', rule: name });
          return stop(Response.redirect(new URL(to.target_url?.value ?? '/', url).href, to.status_code ?? 301));
        }
        if (phase === 'http_ratelimit') {
          const verdict = this.#count(rule, facts, at);
          if (!verdict.over) {
            gates.push({ gate: title, decision: 'pass', rule: `${name}: ${verdict.n} of ${rule.ratelimit.requests_per_period}` });
            passed = null;
            continue;
          }
        }
        if (rule.action === 'log') {
          gates.push({ gate: title, decision: 'log', rule: name });
          passed = null;
          continue;
        }
        if (rule.action === 'skip') {
          gates.push({ gate: title, decision: 'skip', rule: name });
          const p = rule.action_parameters ?? {};
          for (const x of p.phases ?? []) skipped.add(x);
          passed = null;
          if (p.ruleset === 'current') break;
          continue;
        }
        if (/challenge/.test(rule.action)) {
          if (visitor.cleared?.has(url.hostname)) continue;
          gates.push({ gate: title, decision: 'challenge', rule: name });
          const r = await stop(new Response('Just a moment...', { status: 403, headers: { 'cf-mitigated': 'challenge', 'content-type': 'text/html' } }));
          r.challenge = true;
          return r;
        }
        gates.push({ gate: title, decision: 'block', rule: name });
        return phase === 'http_ratelimit' ? refuse(429, 1015, name) : refuse(403, null, name);
      }
      if (passed) gates.push({ gate: title, decision: passed });
    }

    if (zone.bot_fight_mode && visitor.bot && !visitor.bot.verified && visitor.bot.score < 30) {
      gates.push({ gate: 'Bot Fight Mode', decision: 'challenge' });
      const r = await stop(new Response('Just a moment...', { status: 403, headers: { 'cf-mitigated': 'challenge' } }));
      r.challenge = true;
      return r;
    }

    // "The password in this request has been seen in a list." Said to the site, in a header.
    request.headers.delete('exposed-credential-check');
    if (zone.transforms?.has('add_waf_credential_check_status_header')) {
      if (leaked?.pair && this.level >= 1) request.headers.set('exposed-credential-check', '1');
      else if (leaked?.password) request.headers.set('exposed-credential-check', '4');
    }

    const route = (zone.routes ?? []).find((r) => matches(r.pattern, url));
    const closed = this.#atTheDoor(request, url, visitor, trace, route && { worker: route.worker });
    if (closed) return stop(closed);
    return this.#finish(await this.#answer(request, url, visitor, at, trace, facts), at, trace);
  }

  /** What Access says. Returns the answer for those who stay outside, and marks the request of those who get in. */
  #atTheDoor(request, url, visitor, trace, target) {
    const door = this.#door(request, url, visitor, target);
    if (!door) return null;
    trace.gates.push({ gate: 'Access', decision: door.ok ? 'pass' : 'block', rule: door.why });
    if (door.open) return null;
    if (!door.ok) {
      if (visitor.identity === undefined) {
        return new Response(null, { status: 302, headers: { location: `https://quieto.cloudflareaccess.com/cdn-cgi/access/login/${url.hostname}` } });
      }
      this.blocked.push({ at: this.planet.now, why: 'Access', path: url.pathname, ip: visitor.ip });
      return new Response('Forbidden. You don’t have permission to view this.', { status: 403, headers: { 'content-type': 'text/plain; charset=UTF-8' } });
    }
    if (door.email) request.headers.set('cf-access-authenticated-user-email', door.email);
    const card = { iss: 'https://quieto.cloudflareaccess.com', aud: [door.aud], ...(door.email ? { email: door.email } : { common_name: door.token }) };
    request.headers.set('cf-access-jwt-assertion', ['{"alg":"RS256"}', JSON.stringify(card), 'signed by Cloudflare'].map((x) => btoa(x)).join('.'));
    request.access = { aud: door.aud, getIdentity: async () => ({ ...(visitor.identity ?? { common_name: door.token }) }) };
    return null;
  }

  /**
   * An address under workers.dev: the same Worker, by a side entrance. The rules of
   * the zone are not here. There is a small check of its own, and Access, if somebody
   * has put it in front of the Worker and not only in front of a name.
   */
  async #platform(request, url, visitor, at, trace, stop) {
    const { runtime, zone, planet } = this;
    const agent = request.headers.get('user-agent') ?? '';
    if (LAZY.test(agent)) {
      trace.gates.push({ gate: 'Browser Integrity Check', decision: 'block', rule: agent.split('/')[0] });
      this.blocked.push({ at: planet.now, why: 'Browser Integrity Check', path: url.pathname, ip: visitor.ip });
      return stop(new Response('error code: 1010', { status: 403, headers: { 'content-type': 'text/plain; charset=UTF-8' } }));
    }
    trace.gates.push({ gate: 'Browser Integrity Check', decision: 'pass' });
    const label = url.hostname.slice(0, -'.workers.dev'.length);
    const spot = zone.platform?.get(label);
    if (!spot || !runtime.workers.has(spot.worker)) {
      return stop(new Response('There is nothing here yet', { status: 404, headers: { 'content-type': 'text/html; charset=UTF-8' } }));
    }
    const closed = this.#atTheDoor(request, url, visitor, trace, { worker: spot.of ?? spot.worker, preview: spot.preview });
    if (closed) return stop(closed);
    const facts = { request, url, ip: visitor.ip, country: visitor.city.country, colo: at.id };
    const response = await this.#answer(request, url, visitor, at, trace, facts, { worker: spot.worker, pattern: `${url.hostname}/*` });
    const out = this.#finish(response, at, trace);
    if (spot.preview) out.headers.set('x-robots-tag', 'noindex');
    return out;
  }

  /** The rules that Cloudflare writes and keeps up to date. In Terraform one can say what they do when they find something. */
  #managed(facts, url, request) {
    const { zone } = this;
    if (zone.managed_rules === false) return { decision: 'none' };
    const known = [...(zone.signatures ?? []), ...ATTACKS];
    const text = url.pathname + url.search;
    const all = [text, plain(text), request.payload?.text ?? ''];
    const find = (skipped) => known.find(([re, , id]) => !skipped.has(id) && all.some((t) => re.test(t)));
    const list = this.rules.http_request_firewall_managed;
    const off = new Set();
    let seen = null;
    for (const rule of list ?? [{ action: 'execute', test: () => true }]) {
      if (!rule.test(facts)) continue;
      const p = rule.action_parameters ?? {};
      if (rule.action === 'skip') {
        // A skip only counts for what comes after it.
        if (p.ruleset === 'current' || p.rulesets) return seen ?? { decision: 'skip', rule: rule.description };
        for (const ids of Object.values(p.rules ?? {})) for (const id of [ids].flat().join(',').split(',')) off.add(id.trim());
        seen ??= off.size ? { decision: 'skip', rule: rule.description } : null;
        continue;
      }
      if (rule.action !== 'execute') continue;
      const { overrides = {} } = p;
      if (overrides.enabled === false) continue;
      const hit = find(off);
      if (!hit) continue;
      const own = overrides.rules?.find((r) => r.id === hit[2]);
      if (own?.enabled === false) continue;
      const action = own?.action ?? overrides.action ?? 'block';
      if (action !== 'log') return { decision: 'block', rule: hit[1] };
      seen = { decision: 'log', rule: `${hit[1]}, only written down` };
    }
    return seen ?? { decision: 'pass' };
  }

  /** Is the password in this request on one of the lists that thieves trade? Cloudflare looks, in every login it recognizes. */
  #leaked(request) {
    const { leaked, leaked_check: on = this.level === 0 } = this.zone;
    if (!leaked || !on || request.method !== 'POST') return null;
    const text = request.payload?.text ?? '';
    let f;
    try {
      f = text.trim()[0] === '{' ? JSON.parse(text) : Object.fromEntries(new URLSearchParams(text));
    } catch {
      return null;
    }
    const password = f.password ?? f.pass ?? f.pwd;
    const user = f.email ?? f.username ?? f.user;
    if (password == null) return null;
    const pair = (leaked.pairs ?? []).some(([u, p]) => u === user && p === password);
    return { pair, password: pair || (leaked.passwords ?? []).includes(password) || (leaked.pairs ?? []).some(([, p]) => p === password) };
  }

  /** Same for everything that leaves: who sent it and from where. */
  #finish(response, at, trace) {
    const r = response;
    try {
      r.headers.set('server', 'cloudflare');
      r.headers.set('cf-ray', `${(trace.id + 0x8f3a21).toString(16).padStart(8, '0')}-${at.id}`);
    } catch {
      // Headers of a passed-on response are fixed. Give it new ones.
      const copy = new Response(null, { status: r.status, statusText: r.statusText, headers: r.headers, webSocket: r.webSocket });
      copy.payload = r.payload;
      copy.streamed = r.streamed;
      return this.#finish(copy, at, trace);
    }
    return r;
  }

  /**
   * Cloudflare compares requests with each other, and when very many look alike
   * it writes a rule against them. That takes a moment: here, three seconds.
   */
  #wave(visitor, at) {
    const { wave } = visitor.bot ?? {};
    if (!wave) return null;
    const key = wave;
    const w = this.waves.get(key) ?? { hits: [], since: null };
    this.waves.set(key, w);
    const { now } = this.planet;
    while (w.hits[0] < now - 1000) w.hits.shift();
    w.hits.push(now);
    if (w.hits.length > 40) w.since ??= now;
    return w.since != null && now - w.since > 3000 ? 'many requests that look the same' : null;
  }

  /** Requests per period, counted in each data center by itself. */
  #count(rule, facts, at) {
    const { requests_per_period: max, period, mitigation_timeout: timeout = period, characteristics = ['ip.src'] } = rule.ratelimit;
    const who = characteristics.map((c) => (c === 'cf.colo.id' ? '' : c === 'ip.src' ? facts.ip : compileValue(c, facts))).join('/');
    const key = `${rule.n}/${at.id}/${who}`;
    const c = this.counters.get(key) ?? { hits: [], until: 0 };
    this.counters.set(key, c);
    const now = this.planet.now;
    if (now < c.until) return { over: true, n: c.hits.length };
    c.hits = c.hits.filter((t) => t > now - period * 1000);
    c.hits.push(now);
    if (c.hits.length > max) {
      c.until = now + timeout * 1000;
      return { over: true, n: c.hits.length };
    }
    return { over: false, n: c.hits.length };
  }

  /** Zero Trust: is there an application on this address, and does its policy know you? */
  #door(request, url, visitor, target) {
    // The closest description counts: an address, then one Worker, then all of them.
    const fits = (a) => {
      const at = (domain) => {
        const [host, ...rest] = (domain ?? '').split('/');
        const path = `/${rest.join('/')}`.replace(/\*$/, '');
        return host === url.hostname && url.pathname.startsWith(path) ? 100 + path.length : 0;
      };
      const mine = (d) => !d.worker_id || nameOf(d.worker_id) === target.worker || !this.runtime.workers.has(nameOf(d.worker_id));
      const by = {
        public: (d) => at(d.uri), worker: (d) => target && mine(d) && 10, preview_worker: (d) => target?.preview && mine(d) && 11,
        all_workers: () => target && 1, all_preview_workers: () => target?.preview && 2,
      };
      return Math.max(0, a.worker === true && target ? 10 : 0, at(a.domain), ...(a.destinations ?? []).map((d) => Number(by[d.type]?.(d)) || 0));
    };
    const app = (this.zone.access ?? []).map((a) => [fits(a), a]).filter(([n]) => n).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (!app) return null;
    const who = visitor.identity;
    const token = request.headers.get('cf-access-client-secret') && request.headers.get('cf-access-client-id');
    const is = (rule) =>
      rule.everyone ? Boolean(who) :
      rule.email ? who?.email === rule.email.email || [rule.email].flat().includes(who?.email) :
      rule.email_domain ? who?.email?.endsWith(`@${rule.email_domain.domain ?? rule.email_domain}`) :
      rule.group ? who?.groups?.includes(rule.group.id ?? rule.group) :
      rule.ip ? visitor.ip === (rule.ip.ip ?? rule.ip) :
      rule.geo ? visitor.city.country === (rule.geo.country_code ?? rule.geo) :
      rule.auth_method ? who?.methods?.includes(rule.auth_method.auth_method ?? rule.auth_method) :
      rule.service_token ? Boolean(token) && token === tokenOf(rule.service_token.token_id ?? rule.service_token) :
      rule.any_valid_service_token ? Boolean(token) : false;
    // Machines first, then people. Within each group, the lowest precedence comes first.
    const first = (p) => (p.decision === 'non_identity' || p.decision === 'bypass' ? 0 : 1);
    const list = [...(app.policies ?? [])].sort((a, b) => first(a) - first(b) || (a.precedence ?? 0) - (b.precedence ?? 0));
    const aud = `aud-of-${(app.name ?? 'app').toLowerCase().replace(/\W+/g, '-')}`;
    for (const p of list) {
      const everybody = p.decision === 'bypass' && (p.include ?? []).some((r) => r.everyone);
      const known = (p.include ?? []).some(is) && (p.require ?? []).every(is) && !(p.exclude ?? []).some(is);
      if (everybody || (known && p.decision === 'bypass')) return { ok: true, open: true, why: p.name };
      if (!known) continue;
      if (p.decision === 'deny') return { ok: false, why: p.name };
      if (p.decision === 'non_identity' && !token) continue;
      // "allow" is for people. A machine that knocks there is sent to the login page.
      if (p.decision === 'allow' && !who) continue;
      const mfa = p.mfa ?? app.mfa;
      if (p.decision === 'allow' && mfa?.allowed_authenticators && !mfa.mfa_disabled && !mfa.allowed_authenticators.some((m) => who.methods?.includes(m))) {
        return { ok: false, why: `needs ${mfa.allowed_authenticators.map((m) => FACTORS[m] ?? m).join(' or ')}` };
      }
      return { ok: true, why: p.name, aud, ...(p.decision === 'non_identity' ? { token } : { email: who?.email }) };
    }
    return { ok: false, why: 'no policy lets you in' };
  }

  // --------------------------------------------------------------- answering ---

  async #answer(request, url, visitor, at, trace, facts, side) {
    const { planet, runtime, zone } = this;
    const route = side ?? (zone.routes ?? []).find((r) => matches(r.pattern, url));
    const bucket = zone.buckets?.[url.hostname];

    if (route && runtime.workers.has(route.worker)) {
      const worker = runtime.workers.get(route.worker);
      const version = runtime.choose(worker);
      const incoming = new Request(request);
      incoming.access = request.access;
      for (const [k, v] of [['cf-connecting-ip', visitor.ip], ['cf-ray', `${(trace.id + 0x8f3a21).toString(16).padStart(8, '0')}-${at.id}`], ['cf-ipcountry', visitor.city.country], ['x-forwarded-proto', url.protocol.slice(0, -1)]]) incoming.headers.set(k, v);
      incoming.cf = {
        colo: at.id, country: visitor.city.country, city: visitor.city.name, latitude: String(visitor.city.lat), longitude: String(visitor.city.lon),
        timezone: visitor.city.timezone ?? zoneOf(visitor.city), asn: visitor.asn ?? 64496, httpProtocol: 'HTTP/3', tlsVersion: 'TLSv1.3',
        clientTcpRtt: Math.round(roundTrip(visitor.city, at) + 6),
      };
      // Files that belong to the Worker answer first, unless it wants to see everything.
      if (version.assets) {
        const first = version.config.assets?.run_worker_first;
        const mine = first === true || (Array.isArray(first) && first.some((p) => matches(url.hostname + p, url)));
        if (!mine || !version.config.main) {
          const hit = version.assets.find(url.pathname);
          if (hit && (request.method === 'GET' || request.method === 'HEAD') || !version.config.main) {
            trace.by = 'assets';
            return version.assets.respond(request, trace, at);
          }
        }
      }
      // The free plan has an end every day.
      if (planet.plan === 'free' && (planet.usage['workers.requests'] ?? 0) + (zone.today ?? 0) >= planet.fact('workers.free.requests').v) {
        if (route.fail_open && !side) return (await this.#site(request, url, at, trace, facts)).response;
        trace.by = 'edge';
        trace.error = { code: 1027, message: 'the Worker has used up its requests for today' };
        return page(1027, 429, 'edge');
      }
      const call = async (t) => {
        const place = runtime.site(version, at);
        let out;
        if (place !== at) {
          const move = t.open('hop', `to ${place.name}, next to the data`, { at: at.id, to: place.id });
          await planet.sleep(roundTrip(at, place) / 2);
          t.close(move);
          out = await runtime.fetch(worker, incoming, { at: place, trace: t });
          const back = t.open('hop', 'back', { at: place.id, to: at.id });
          await planet.sleep(roundTrip(at, place) / 2);
          t.close(back);
        } else out = await runtime.fetch(worker, incoming, { at, trace: t });
        trace.version = out.version.n;
        // Workers Logs decides at the beginning of a request if it will be written down.
        const share = out.version.config.observability?.logs?.head_sampling_rate ?? out.version.config.observability?.head_sampling_rate ?? 1;
        if (share < 1) trace.kept = planet.dice() < share;
        if (out.failed && out.own.passThrough) return { response: (await this.#site(request, url, at, t, facts)).response };
        return out;
      };
      trace.by = 'worker';
      if (version.config.cache?.enabled && request.method === 'GET') {
        planet.meter('workers.requests', 0);
        const store = this.cacheAt(at, 'cache in front of the Worker');
        const r = await store.get(url.href, trace, { eligible: true }, (t) => call(t ?? trace));
        const status = r.headers.get('cf-cache-status');
        if (status === 'HIT') planet.meter('workers.requests');
        trace.cache = status;
        if (status !== 'MISS' && status !== 'EXPIRED' && status !== 'BYPASS') trace.by = 'cache';
        return r;
      }
      return (await call(trace)).response;
    }

    if (bucket) {
      const store = runtime.r2Of(bucket);
      const next = async (t) => {
        const span = t?.open('r2', `R2 ${bucket}`, { at: at.id, to: store.home.id });
        await planet.sleep(roundTrip(at, store.home) / 2);
        const response = await store.serve(url.pathname.slice(1));
        await planet.sleep(roundTrip(at, store.home) / 2);
        t?.close(span);
        return { response };
      };
      trace.by = 'bucket';
      return this.#throughCache(request, url, at, trace, facts, next);
    }

    trace.by = 'origin';
    return (await this.#site(request, url, at, trace, facts)).response;
  }

  /** The site as it was before any Worker: cache first, then the server. */
  async #site(request, url, at, trace, facts, cf) {
    const r = await this.#throughCache(request, url, at, trace, facts, (t) => this.toServer(request, url, at, t ?? trace), cf);
    return { response: r };
  }

  /** What the cache rules say about this request. */
  #cacheRules(facts, cf) {
    // A request with a pass is about one person. That matters when the answer is kept.
    const out = { pass: Boolean(facts?.request.headers.has('authorization')) };
    for (const rule of this.rules.http_request_cache_settings ?? []) {
      if (!facts || !rule.test(facts)) continue;
      const p = rule.action_parameters ?? {};
      if (p.cache != null) Object.assign(out, { eligible: p.cache, rule: true });
      if (p.edge_ttl?.mode === 'override_origin') out.edgeTtl = p.edge_ttl.default;
      for (const s of p.edge_ttl?.status_code_ttl ?? []) (out.statusTtl ??= {})[s.status_code] = s.value;
      if (p.cache_key?.custom_key?.query_string) out.query = p.cache_key.custom_key.query_string;
    }
    if (cf?.cacheEverything) out.eligible = true;
    if (cf?.cacheTtl != null) Object.assign(out, { eligible: true, edgeTtl: cf.cacheTtl });
    return out;
  }

  async #throughCache(request, url, at, trace, facts, next, cf) {
    const rules = this.#cacheRules(facts, cf);
    if (request.method !== 'GET' && request.method !== 'HEAD') return (await next(trace)).response;
    if (!(rules.eligible ?? isStatic(url.pathname))) {
      const { response } = await next(trace);
      response.headers.set('cf-cache-status', 'DYNAMIC');
      trace.cache = 'DYNAMIC';
      return response;
    }
    const key = keyOf(url, rules);
    let up = next;
    const far = this.upper && this.upper !== at ? this.upper : null;
    if (far) {
      // Tiered cache: ask the data center next to the server before asking the server.
      up = async (t) => {
        const own = t ?? trace;
        const hop = own.open('hop', `ask ${far.name} first`, { at: at.id, to: far.id });
        await this.planet.sleep(roundTrip(at, far) / 2);
        own.close(hop);
        const r = await this.cacheAt(far).get(key, own, rules, (x) => this.toServer(request, url, far, x ?? own));
        const back = own.open('hop', 'back', { at: far.id, to: at.id });
        await this.planet.sleep(roundTrip(at, far) / 2);
        own.close(back);
        return { response: r };
      };
    }
    const r = await this.cacheAt(at).get(key, trace, rules, up);
    trace.cache = r.headers.get('cf-cache-status');
    if (['HIT', 'STALE', 'UPDATING'].includes(trace.cache)) trace.by = 'cache';
    return r;
  }

  // ----------------------------------------------------------- to the server ---

  /** Which server does this name lead to, and is it answering? */
  #pick(url, at, not) {
    const { balancer } = this.zone;
    if (balancer && balancer.hostname === url.hostname) {
      const alive = (s) => s && this.health(s);
      const list = balancer.servers.map((ip) => this.servers.find((s) => s.ip === ip)).filter((s) => s && s !== not);
      if (balancer.steering === 'geo') {
        const ok = list.filter(alive);
        return ok.sort((a, b) => km(at, a.at) - km(at, b.at))[0] ?? list[0];
      }
      return list.find(alive) ?? list[0];
    }
    let record = this.record(url.hostname);
    // A name that leads to another name of the same site.
    for (let i = 0; i < 8 && record?.type === 'CNAME' && (record.content === this.zone.name || record.content.endsWith(`.${this.zone.name}`)); i++) record = this.record(record.content);
    if (!record) return null;
    if (/cfargotunnel\.com$/.test(record.content)) {
      const t = this.zone.tunnel;
      if (!t) return null;
      if (!t.ingress) return { tunnel: t, server: this.servers.find((s) => s.name === t.server) ?? this.servers[0] };
      // cloudflared looks through its list from the top and takes the first line that fits.
      const line = t.ingress.find((l) => !l.hostname || l.hostname === url.hostname || (l.hostname.startsWith('*.') && url.hostname.endsWith(l.hostname.slice(1))));
      const status = /^http_status:(\d+)/.exec(line?.service ?? 'http_status:503')?.[1];
      const scheme = /^(\w+):\/\//.exec(line?.service ?? '')?.[1];
      const port = Number(/:(\d+)\/?$/.exec(line?.service ?? '')?.[1] ?? (scheme === 'https' ? 443 : 80));
      const server = this.servers.find((s) => s.port === port);
      // The line and the program have to speak the same language.
      const deaf = !server || status ? null
        : scheme === 'https' && !server.https ? `cloudflared speaks https with ${server.name}, and that only understands http`
        : scheme && !/^https?$/.test(scheme) ? `the line for this name carries ${scheme}, and a browser asks for a page`
        : null;
      return { tunnel: t, status: status && Number(status), service: line?.service, server, deaf };
    }
    // An address where nobody is, or a name that leads nowhere: two different errors.
    return this.servers.find((s) => s.ip === record.content || s.hostname === record.content) ?? (record.type === 'CNAME' ? null : { missing: record.content });
  }

  health(server) {
    return this.zone.balancer?.monitor ? (server.healthy ?? true) : true;
  }

  /** The monitor of a load balancer: asks every server, again and again, if it is there. */
  async watch(until) {
    const { planet } = this;
    const { servers, monitor } = this.zone.balancer;
    const { interval = 60, timeout = 5, retries = 2 } = monitor;
    await Promise.all(servers.map(async (ip, i) => {
      const server = this.servers.find((s) => s.ip === ip);
      await planet.sleep(1000 * (1 + (i * 7) % interval));
      while (planet.now < until) {
        let ok = false;
        for (let n = 0; n <= retries && !ok; n++) {
          ok = server.up && !server.dark;
          await planet.sleep(ok ? 100 : server.dark ? timeout * 1000 : 100);
        }
        if (ok !== (server.healthy ?? true)) planet.event('note', { text: `the monitor says: ${server.name} is ${ok ? 'back' : 'down'}` });
        server.healthy = ok;
        planet.meter('monitor.probes');
        await planet.sleep(interval * 1000);
      }
    }));
  }

  async toServer(request, url, at, trace) {
    const { balancer } = this.zone;
    const first = await this.#reach(request, url, at, trace);
    // If another server in the pool is healthy, a failed connection is tried once more, there.
    if (balancer?.hostname !== url.hostname || ![521, 522, 523, 525, 526].includes(trace.error?.code)) return first;
    const again = this.#pick(url, at, first.server);
    if (!again || !this.health(again)) return first;
    trace.error = undefined;
    trace.by = undefined;
    return this.#reach(request, url, at, trace, again);
  }

  async #reach(request, url, at, trace, chosen) {
    const { planet, zone } = this;
    const fail = async (code, ms, why, status = code) => {
      const span = trace.open('wait', why, { at: at.id });
      await planet.sleep(ms);
      trace.close(span, { failed: `error ${code}` });
      trace.error ??= { code, message: why };
      trace.by = 'edge';
      return { response: page(code, status, 'edge'), server: found };
    };
    const found = chosen ?? this.#pick(url, at);
    if (!found) return fail(1016, 20, 'there is no DNS record that says where the server is', 530);
    if (found.missing) return fail(522, planet.fact('error.522').v, `nobody answers at ${found.missing}`);

    const { tunnel } = found;
    const server = tunnel ? found.server : found;
    const mode = zone.ssl ?? 'full';
    const secure = !tunnel && (mode === 'full' || mode === 'strict');

    if (tunnel && !tunnel.connected) return fail(1033, 30, 'the tunnel is not connected', 530);
    if (tunnel && found.status) return { response: new Response(`${found.status} from cloudflared`, { status: found.status }) };
    if (tunnel && !server) return fail(502, roundTrip(at, planet.home), `cloudflared finds nothing at ${found.service}`);
    if (tunnel && found.deaf) return fail(502, roundTrip(at, planet.home), found.deaf);
    if (!tunnel) {
      if (server.dark) return fail(522, planet.fact('error.522').v, `${server.name} is silent`);
      if (server.firewall === 'closed') return fail(522, planet.fact('error.522').v, 'the firewall of the server drops every packet');
      if (!server.up) return fail(521, roundTrip(at, server.at), 'the server refuses the connection');
      if (secure && !server.https) return fail(521, roundTrip(at, server.at), 'nothing is listening on port 443');
    }

    // Open a connection unless one is still open from before.
    const conn = `${at.id}/${server.ip}`;
    // On a busy site it always is: `warm` in the scene says so.
    const cold = !zone.warm && !(planet.now - (this.warm.get(conn) ?? -Infinity) < 90_000);
    const via = tunnel ? nearest(server.at, planet.colos) : null;
    const rtt = tunnel ? roundTrip(at, via) + roundTrip(via, server.at) : roundTrip(at, server.at);
    if (cold && !tunnel) {
      const span = trace.open('connect', `connect to ${server.name}`, { at: at.id, to: server.at.id, note: secure ? 'TCP, then TLS: 2 round trips' : 'TCP: 1 round trip' });
      await planet.sleep(rtt * (secure ? 2 : 1));
      trace.close(span);
      if (secure) {
        if (!server.cert) return fail(525, 0, 'the TLS handshake with the server failed');
        if (mode === 'strict' && !['valid', 'origin-ca'].includes(server.cert)) return fail(526, 0, `the certificate of the server is ${server.cert}`);
      }
    }
    this.warm.set(conn, planet.now);

    const out = trace.open('hop', tunnel ? 'through the tunnel' : `to ${server.name}`, { at: at.id, to: server.at.id, via: via?.id, locked: secure || Boolean(tunnel) });
    await planet.sleep(rtt / 2);
    trace.close(out);
    const started = planet.now;
    const gone = Symbol('late');
    const patience = planet.fact('error.524').v;
    let timer;
    const answer = await Promise.race([
      server.serve(request, trace, { secure: secure || Boolean(tunnel) }),
      new Promise((r) => (timer = planet.clock.at(started + patience, () => r(gone)))),
    ]);
    timer.off = true;
    if (answer === gone) return fail(524, 0, 'the server did not answer for 125 seconds');
    if (answer === null) return fail(522, planet.fact('error.522').v, 'the server is too busy to accept a connection');
    if (server.empty) return fail(520, rtt / 2, 'the server closed the connection without an answer');
    const back = trace.open('hop', 'back', { at: server.at.id, to: at.id, locked: secure || Boolean(tunnel) });
    await planet.sleep(rtt / 2);
    trace.close(back);
    const { response, lag } = answer;
    if (response.payload && lag > 0.05) response.payload = { ...response.payload, lag };
    return { response };
  }

  /** fetch() inside a Worker, which may lose its patience. */
  internet(request, cf) {
    const { signal } = request;
    const { clock } = this.planet;
    const inv = clock.owner;
    return new Promise((ok, no) => {
      if (signal.aborted) return no(signal.reason);
      const first = inv?.trace?.spans.length ?? 0;
      signal.addEventListener('abort', () => {
        for (const s of inv.trace.spans.slice(first)) if (s.end == null) Object.assign(inv.trace.close(s, { failed: 'given up' }), { quit: true });
        clock.at(clock.now, () => no(signal.reason), inv);
      }, { once: true });
      this.#internet(request, cf).then(ok, no);
    });
  }

  /** To the site's own server, or anywhere else. */
  async #internet(request, cf) {
    const { planet, runtime } = this;
    const inv = planet.clock.owner;
    if (!inv?.pay) throw new Error('Disallowed operation called within global scope.');
    inv.calls++;
    const max = planet.fact(planet.plan === 'free' ? 'workers.free.subrequests' : 'workers.paid.subrequests').v;
    if (inv.calls > max) throw new Error('Too many subrequests by single Worker invocation.');
    await inv.pay();
    // No more than six calls may be waiting for an answer at the same time.
    inv.open = (inv.open ?? 0) + 1;
    if (inv.open > planet.fact('workers.connections').v) {
      const wait = inv.trace.open('wait', 'six calls are already waiting', { at: inv.at.id });
      await planet.clock.join(new Promise((r) => (inv.line ??= []).push(r)));
      inv.trace.close(wait);
    }
    try {
      const url = new URL(request.url);
      if (url.hostname === this.zone.name || url.hostname.endsWith(`.${this.zone.name}`)) {
        const facts = { request, url, ip: '2a06:98c0:3600::103', country: 'XX', colo: inv.at.id };
        const { response } = await this.#site(request, url, inv.at, inv.trace, facts, cf ?? request.cf);
        const { lag } = response.payload ?? {};
        if (lag) response.payload = { ...response.payload, lag: undefined, wait: () => planet.sleep(lag) };
        return arrived(response, url.href);
      }
      const there = runtime.resources.internet?.[url.hostname] ?? this.zone.elsewhere?.[url.hostname];
      if (!there) {
        // Nobody has this name here. To find that out takes a moment too, and in this moment others can come in.
        const look = inv.trace.open('wait', `nobody is called ${url.hostname}`, { at: inv.at.id });
        await planet.sleep(20);
        inv.trace.close(look, { failed: 'error 1016' });
        return arrived(page(1016, 530, 'edge'), url.href);
      }
      const to = there.at === 'edge' ? inv.at : placeOf(there.at ?? 'IAD');
      const r = await inv.trip('fetch', `${url.hostname}${url.pathname.length > 1 && url.pathname.length < 24 ? url.pathname : ''}`, to, async () => {
        await planet.sleep((typeof there.ms === 'function' ? there.ms(planet) : there.ms) ?? 50);
        planet.meter('internet.calls');
        return (await there.handle?.(request, planet)) ?? new Response('ok');
      });
      return arrived(r, url.href);
    } finally {
      inv.open--;
      inv.line?.shift()?.();
    }
  }

  // ------------------------------------------------------------------- cache ---

  /** Forget something, everywhere, within a fraction of a second. */
  async purge({ files, tags, prefixes, hosts, everything, purgeEverything } = {}) {
    const all = everything || purgeEverything;
    this.planet.event('purge', { what: all ? 'everything' : [files, tags, prefixes, hosts].flat().filter(Boolean).join(', ') });
    await this.planet.sleep(150);
    for (const c of this.colos.values()) {
      c.purge((key, e) => all || files?.includes(key) || tags?.some((t) => e.tags.includes(t)) || prefixes?.some((p) => key.includes(p)) || hosts?.includes(new URL(key).hostname));
    }
    return { success: true };
  }

  /** The Cache API: the cache of this one data center, by hand. */
  #cachesApi() {
    const edge = this;
    const make = (name) => {
      const store = () => {
        const inv = edge.planet.clock.owner;
        return { inv, cache: edge.cacheAt(inv.at, `Cache API ${name}`) };
      };
      const href = (r) => new Request(r).url;
      return {
        async match(request) {
          const { inv, cache } = store();
          await inv.pay();
          const span = inv.trace.open('cache', 'caches.match', { at: inv.at.id });
          await edge.planet.sleep(MODEL.cacheWork);
          const e = cache.entries.get(href(request));
          const ok = e && edge.planet.now < e.fresh;
          inv.trace.close(span, { note: ok ? 'found' : 'not here' });
          return ok ? arrived(cache.copy(e, 'HIT'), href(request)) : undefined;
        },
        async put(request, response) {
          const { inv, cache } = store();
          if (new Request(request).method !== 'GET') throw new TypeError('Cannot cache response to non-GET request.');
          await inv.pay();
          const d = decide(edge.planet, '/x', response, { eligible: true });
          await edge.planet.sleep(MODEL.cacheWork);
          if (d.keep) cache.put(href(request), response, d);
        },
        async delete(request) {
          const { inv, cache } = store();
          await inv.pay();
          return cache.entries.delete(href(request));
        },
      };
    };
    const named = new Map();
    return { default: make('default'), open: async (n) => named.get(n) ?? (named.set(n, make(n)), named.get(n)) };
  }
}

const compileValue = (field, facts) => {
  const h = /^http\.request\.headers\["([^"]+)"\]$/.exec(field);
  if (h) return facts.request.headers.get(h[1]) ?? '';
  return field === 'http.request.uri.path' ? facts.url.pathname : field === 'http.host' ? facts.url.hostname : '';
};

/**
 * Under which name is this kept? A cache rule can leave out parts of the question
 * after the "?", or name the only parts that count.
 */
export function keyOf(url, { query } = {}) {
  const { include, exclude } = query ?? {};
  const all = (x) => x === '*' || x?.all === true || x?.list?.includes('*');
  const list = (x) => [x?.list ?? (typeof x === 'object' && !Array.isArray(x) ? [] : x)].flat();
  if ((!include && !exclude) || all(include)) return url.href;
  const u = new URL(url);
  if (all(exclude)) u.search = '';
  else if (exclude) for (const k of list(exclude)) u.searchParams.delete(k);
  else {
    const counts = new Set(list(include));
    for (const k of new Set(u.searchParams.keys())) if (!counts.has(k)) u.searchParams.delete(k);
  }
  return u.href;
}

/** A route: quieto.example/api/* */
export function matches(pattern, url) {
  const p = pattern.replace(/^https?:\/\//, '');
  const re = new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  return re.test(url.hostname + url.pathname) || re.test(url.hostname);
}

/** What people call the ways to prove once more who they are. */
const FACTORS = { totp: 'a code from an app', biometrics: 'a finger or a face', security_key: 'a security key' };
/** cloudflare_workers_script.comet.id, or the name itself. */
const nameOf = (id) => (id?.ref ? /_(?:script|worker)\.([\w-]+)/.exec(id.ref)?.[1] : id);

/** A service token named "station" in Terraform has the client id station.access here. */
const tokenOf = (id) => (id?.ref ? `${/service_token\.([\w-]+)\./.exec(id.ref)?.[1]}.access` : id);

/** A rough time zone for a place, good enough for "good evening". */
const zoneOf = (p) => {
  const h = Math.round(p.lon / 15);
  return `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}`;
};

const plain = (s) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
};

/** An address in its plain form, so that a rule cannot be fooled with %61dmin or //admin. */
function normal(url) {
  const path = url.pathname
    .replace(/%([\da-f]{2})/gi, (all, hex) => (/[\w.~-]/.test(String.fromCharCode(parseInt(hex, 16))) ? String.fromCharCode(parseInt(hex, 16)) : all))
    .replace(/\\|%5c/gi, '/')
    .replace(/\/{2,}/g, '/');
  if (path === url.pathname) return url;
  const out = new URL(url);
  out.pathname = path;
  return out;
}
