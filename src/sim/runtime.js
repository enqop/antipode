// Runs Workers: one copy of the code in every data center that needs it, with
// its own memory, started when the first request arrives and forgotten when
// nobody has called for a while.

import { HTMLRewriter } from './rewriter.js';
import { MODEL } from './numbers.js';
import { place, REGIONS, nearest } from './geo.js';
import { load, whereIn, CodeError } from './code.js';
import { Request, Response, arrived, knocked, textOf, tidy } from './http.js';
import { Invocation } from './trace.js';
import { KV } from './services/kv.js';
import { R2 } from './services/r2.js';
import { D1 } from './services/d1.js';
import { ObjectNamespace } from './services/objects.js';
import { Queue } from './services/queues.js';
import { Workflow, NonRetryableError } from './services/workflows.js';
import { AI } from './services/ai.js';
import { Vectors } from './services/vectors.js';
import { pairOf } from './services/sockets.js';
import { Assets, Postgres, limiter, mailbox, metrics } from './services/small.js';

const TOO_EARLY = 'Disallowed operation called within global scope. Asynchronous I/O (ex: fetch() or connect()), setting a timeout, and generating random values are not allowed within global scope.';
const noCode = () => {
  throw new EvalError('Code generation from strings disallowed for this context');
};

export class Runtime {
  workers = new Map();
  kv = new Map();
  r2 = new Map();
  d1 = new Map();
  queues = new Map();
  vectors = new Map();
  objects = new Map();
  workflows = new Map();
  databases = new Map();
  isolates = new Map();

  constructor(planet, resources = {}) {
    this.planet = planet;
    planet.outbox = [];
    planet.points = [];
    this.ai = new AI(planet);
    this.resources = resources;
    for (const [id, s] of Object.entries(resources.gateways ?? {})) this.ai.gateway(id).settings = s;
  }

  /** The one thing with this name, made when somebody first mentions it. */
  #make(kind, name, make) {
    if (!this[kind].has(name)) this[kind].set(name, make(this.resources[kind]?.[name] ?? {}));
    return this[kind].get(name);
  }
  kvOf(name) {
    return this.#make('kv', name, (seed) => {
      const kv = new KV(this.planet, name);
      for (const [k, v] of Object.entries(seed)) kv.seed(k, v);
      return kv;
    });
  }
  r2Of(name) {
    return this.#make('r2', name, ({ location, files = {} }) => {
      const r2 = new R2(this.planet, name, { location });
      for (const [k, f] of Object.entries(files)) r2.seed(k, f.body ?? f, f.body ? f : undefined);
      return r2;
    });
  }
  d1Of(name) {
    return this.#make('d1', name, (o) => new D1(this.planet, name, o));
  }
  queueOf(name) {
    return this.#make('queues', name, (o) => new Queue(this.planet, name, o));
  }
  vectorsOf(name) {
    return this.#make('vectors', name, ({ seed = [], ...o }) => {
      const v = new Vectors(this.planet, name, o);
      v.seed(seed);
      return v;
    });
  }
  postgresOf(name) {
    return this.#make('databases', name, (o) => new Postgres(this.planet, o));
  }

  // ------------------------------------------------------------- deploying ---

  /**
   * Put a version of a Worker into the world. `percent` of the requests go to
   * it, the rest stays with the versions that were there before.
   */
  deploy(name, { files, config, assets, secrets = {}, percent = 100, tag }) {
    if (!this.workers.has(name)) this.workers.set(name, { name, versions: [], traffic: [] });
    const w = this.workers.get(name);
    const version = {
      id: this.planet.uuid(), n: w.versions.length + 1, tag, files, config, secrets, worker: w,
      assets: config.assets ? new Assets(this.planet, assets ?? {}, config.assets) : null,
      born: this.planet.now,
    };
    w.versions.push(version);
    w.traffic = percent >= 100 ? [{ version, percent: 100 }] : [{ version, percent }, ...w.traffic.map((t) => ({ ...t, percent: (t.percent * (100 - percent)) / 100 }))];
    this.planet.event('deploy', { worker: name, version: version.n, percent, tag });

    for (const c of config.queues?.consumers ?? []) {
      this.queueOf(c.queue).connect({ runtime: this, worker: w }, c, c.dead_letter_queue ? this.queueOf(c.dead_letter_queue) : null);
    }
    return version;
  }

  /** What Cloudflare does before it accepts a Worker: run the top of the file once. */
  async check(name) {
    const worker = this.workers.get(name);
    const version = worker.versions.at(-1);
    if (version.config.main || version.files['src/index.js'] != null) await this.#start({}, worker, version);
  }

  /** Send everybody to one version, as `wrangler rollback` does. */
  rollback(name, n) {
    const w = this.workers.get(name);
    const version = w.versions[n - 1];
    w.traffic = [{ version, percent: 100 }];
    this.planet.event('deploy', { worker: name, version: n, percent: 100, rollback: true });
  }

  /** Which version answers? A key keeps one visitor on one version. */
  choose(worker, key) {
    if (worker.traffic.length === 1) return worker.traffic[0].version;
    let at = (key ? [...key].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) / 2 ** 32 : this.planet.dice()) * 100;
    for (const t of worker.traffic) if ((at -= t.percent) < 0) return t.version;
    return worker.traffic.at(-1).version;
  }

  cpuLimit(worker) {
    const v = worker.traffic?.[0]?.version ?? worker;
    if (this.planet.plan === 'free') return this.planet.fact('workers.free.cpu').v;
    return v.config.limits?.cpu_ms ?? this.planet.fact('workers.paid.cpu').v;
  }

  // --------------------------------------------------------------- isolates ---

  /** The running copy of a Worker in a place. Starts one if there is none. */
  async isolate(worker, at, trace, version = this.choose(worker)) {
    const { planet } = this;
    const key = `${worker.name}/${version.n}/${at.id}`;
    let iso = this.isolates.get(key);
    if (iso && planet.now - iso.last > MODEL.isolateIdle && !iso.running) iso = null;
    if (!iso) {
      iso = { key, at, version, born: planet.now, running: 0, last: planet.now };
      this.isolates.set(key, iso);
      iso.ready = planet.clock.track(this.#start(iso, worker, version));
      iso.ready.catch(() => this.isolates.delete(key));
      const span = trace?.open('start', `${worker.name} starts here`, { at: at.id, note: 'first request in this place' });
      planet.event('isolate', { worker: worker.name, colo: at.id, version: version.n });
      await planet.clock.join(iso.ready);
      await planet.sleep(MODEL.coldStart);
      iso.warm = true;
      if (span) trace.close(span);
    } else if (!iso.warm) await planet.clock.join(iso.ready);
    iso.last = planet.now;
    return iso;
  }

  async #start(iso, worker, version) {
    const { config, files } = version;
    const main = config.main ?? 'src/index.js';
    if (files[main] == null) throw new CodeError(`The entry point "${main}" from wrangler.jsonc is not there.`, 'wrangler.jsonc');
    iso.env = this.#env(worker, version);
    const Postgres = [...this.databases.values()][0];
    const modules = {
      'cloudflare:workers': { ...BASES, env: iso.env, waitUntil: (p) => this.planet.clock.owner?.after.push(p) },
      'cloudflare:workflows': { NonRetryableError },
      'cloudflare:email': { EmailMessage: class EmailMessage { constructor(from, to, raw) { Object.assign(this, { from, to, raw }); } } },
      ...(Postgres && { pg: { Client: Postgres.client(), default: { Client: Postgres.client() } } }),
      ...this.resources.packages,
    };
    iso.module = await load(files, main, this.#globals(), modules);
  }

  #env(worker, version) {
    const { planet } = this;
    const c = version.config;
    const env = { ...(c.vars ?? {}), ...version.secrets };
    for (const b of c.kv_namespaces ?? []) env[b.binding] = this.kvOf(b.store ?? b.binding).binding();
    for (const b of c.r2_buckets ?? []) env[b.binding] = this.r2Of(b.bucket_name ?? b.binding).binding();
    for (const b of c.d1_databases ?? []) env[b.binding] = this.d1Of(b.database_name ?? b.binding).binding();
    for (const b of c.vectorize ?? []) env[b.binding] = this.vectorsOf(b.index_name).binding();
    for (const b of c.queues?.producers ?? []) env[b.binding] = this.queueOf(b.queue).binding(b);
    for (const b of c.ratelimits ?? []) env[b.name] = limiter(planet, b);
    for (const b of c.send_email ?? []) env[b.name] = mailbox(planet);
    for (const b of c.analytics_engine_datasets ?? []) env[b.binding] = metrics(planet, b.dataset ?? b.binding);
    for (const b of c.hyperdrive ?? []) {
      const pg = this.postgresOf(b.binding);
      env[b.binding] = { connectionString: pg.connectionString(true) };
    }
    for (const b of c.workflows ?? []) {
      if (!this.workflows.has(b.name)) this.workflows.set(b.name, new Workflow(planet, { name: b.name, className: b.class_name, worker, runtime: this }));
      env[b.binding] = this.workflows.get(b.name).binding();
    }
    for (const b of c.durable_objects?.bindings ?? []) {
      const home = b.script_name ? this.workers.get(b.script_name) : worker;
      const key = `${home.name}/${b.class_name}`;
      if (!this.objects.has(key)) this.objects.set(key, new ObjectNamespace(planet, { worker: home, className: b.class_name, runtime: this }));
      env[b.name] = this.objects.get(key).binding();
    }
    for (const b of c.services ?? []) env[b.binding] = this.#service(b);
    for (const b of c.federated_credentials ?? []) env[b.binding] = this.#federated(b);
    if (c.ai) env[c.ai.binding] = this.ai.binding();
    if (c.assets?.binding) env[c.assets.binding] = version.assets.binding();
    if (c.version_metadata) env[c.version_metadata.binding] = { id: version.id, tag: version.tag ?? `v${version.n}`, timestamp: new Date(planet.start + version.born).toISOString() };
    for (const name of Object.keys(this.resources.databases ?? {})) env.DATABASE_URL ??= this.postgresOf(name).connectionString(false);
    return env;
  }

  /**
   * A way to call a big cloud or a language model without any key. Cloudflare
   * proves who the Worker is, and adds a short-lived pass outside of the code.
   */
  #federated({ binding, provider }) {
    const own = { anthropic: /^api\.anthropic\.com$/, openai: /^api\.openai\.com$/, aws: /\.amazonaws\.com$/, gcp: /\.googleapis\.com$/ }[provider];
    if (!own) throw new CodeError(`"provider" of ${binding} can be "aws", "gcp", "anthropic" or "openai". For all others there is "oidc_tokens".`, 'wrangler.jsonc');
    return {
      fetch: (input, init) => {
        const request = new Request(input, init);
        const { hostname } = new URL(request.url);
        if (!own.test(hostname)) throw new Error(`${binding} only works for ${provider}. ${hostname} is somebody else.`);
        request.headers.set('authorization', 'Bearer a pass for one hour, added outside of your code');
        return this.internet(request);
      },
    };
  }

  /** Another Worker, called directly: same machine, no network, no second request to pay for. */
  #service({ service, entrypoint }) {
    const target = () => {
      const w = this.workers.get(service);
      if (!w) throw new Error(`There is no Worker called "${service}".`);
      return w;
    };
    return new Proxy({}, {
      get: (_, method) => {
        if (method === 'then' || typeof method === 'symbol') return undefined;
        if (method === 'fetch') {
          return async (input, init) => {
            const from = this.planet.clock.owner;
            await from.pay();
            const r = await this.fetch(target(), new Request(input, init), { at: from.at, trace: from.trace, inside: true });
            return arrived(r.response, String(input.url ?? input));
          };
        }
        return async (...args) => {
          const from = this.planet.clock.owner;
          await from.pay();
          const w = target();
          const iso = await this.isolate(w, from.at, from.trace);
          const own = new Invocation(this.planet, { trace: from.trace, at: from.at, worker: w, limit: this.cpuLimit(w) });
          const Entry = iso.module[entrypoint ?? 'default'];
          const span = from.trace.open('worker', `${service}.${method}()`, { at: from.at.id });
          try {
            const out = await this.planet.clock.call(own, async () => structuredClone(await new Entry(this.context(own), iso.env)[method](...structuredClone(args))));
            await own.pay();
            return out;
          } finally {
            from.trace.close(span);
            this.finish(own);
          }
        };
      },
    });
  }

  context(own) {
    return {
      props: {},
      exports: {},
      access: own.access,
      waitUntil: (p) => void own.after.push(Promise.resolve(p).catch((e) => {
        own.trace.log('error', `Uncaught (in waitUntil) ${e}`);
      })),
      passThroughOnException: () => void (own.passThrough = true),
      cache: { purge: async (o) => this.purge?.(o) },
    };
  }

  /** Everything global that a Worker can see. */
  #globals() {
    const { planet } = this;
    const { clock } = planet;
    const timers = new Map();
    let n = 0;
    const later = (fn, ms, args, every) => {
      const id = ++n;
      const owner = clock.owner;
      if (!owner) throw new Error(TOO_EARLY);
      const tick = () => {
        if (every) timers.set(id, clock.at(planet.now + Math.max(1, ms), tick));
        fn(...args);
      };
      timers.set(id, clock.at(planet.now + Math.max(0, ms ?? 0), tick, owner));
      return id;
    };
    const clear = (id) => {
      const e = timers.get(id);
      if (e) e.off = true;
      timers.delete(id);
    };
    const write = (level) => (...parts) => {
      const text = parts.map((p) => (typeof p === 'string' ? p : p instanceof Error ? String(p) : JSON.stringify(p) ?? String(p))).join(' ');
      clock.owner?.trace?.log(level, tidy(text));
    };
    const subtle = new Proxy({}, {
      get: (_, name) => name === 'timingSafeEqual' ? (a, b) => {
        // Only in Workers: looks at every byte, also after the first difference.
        const [x, y] = [a, b].map((v) => (ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint8Array(v)));
        if (x.length !== y.length) throw new TypeError('Input buffers must have the same byte length.');
        let different = 0;
        for (let i = 0; i < x.length; i++) different |= x[i] ^ y[i];
        return different === 0;
      } : (...args) => {
        const size = args.at(-1)?.byteLength ?? 0;
        const slow = name === 'deriveBits' || name === 'deriveKey';
        if (slow && args[0]?.iterations > 100_000) throw new DOMException(`Pbkdf2 failed: iteration counts above 100000 are not supported (requested ${args[0].iterations}).`, 'NotSupportedError');
        clock.owner?.use?.(slow ? (args[0]?.iterations ?? 1000) / 2500 : 0.02 + (size / 1e6) * MODEL.hashPerMB);
        return clock.track(name === 'deriveBits' || name === 'importKey' ? remembered(name, args) : globalThis.crypto.subtle[name](...args));
      },
    });
    return {
      $turn: planet.turn,
      $eval: noCode,
      Function: new Proxy(Function, { construct: noCode, apply: noCode }),
      HTMLRewriter,
      Date: planet.Date,
      Math: Object.create(Math, { random: { value: () => planet.dice() } }),
      Request, Response,
      fetch: async (input, init) => {
        if (!clock.owner) throw new Error(TOO_EARLY);
        return this.internet(new Request(input, init), init?.cf ?? input?.cf);
      },
      caches: this.caches,
      crypto: { subtle, randomUUID: () => planet.uuid(), getRandomValues: (a) => {
        for (let i = 0; i < a.length; i++) a[i] = Math.floor(planet.dice() * 2 ** 32);
        return a;
      } },
      console: { log: write('log'), info: write('log'), debug: write('log'), warn: write('warn'), error: write('error') },
      setTimeout: (fn, ms, ...args) => later(fn, ms, args),
      clearTimeout: clear,
      setInterval: (fn, ms, ...args) => later(fn, ms, args, true),
      clearInterval: clear,
      AbortSignal: {
        timeout: (ms) => {
          const c = new AbortController();
          later(() => c.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms, []);
          return c.signal;
        },
        any: (list) => AbortSignal.any(list),
        abort: (why) => AbortSignal.abort(why),
      },
      scheduler: { wait: (ms) => planet.sleep(ms) },
      performance: { now: () => planet.now, timeOrigin: planet.start },
      WebSocketPair: pairOf(planet),
      WebSocketRequestResponsePair: class { constructor(request, response) { Object.assign(this, { request, response }); } },
      navigator: { userAgent: 'Cloudflare-Workers' },
    };
  }

  // ---------------------------------------------------------------- running ---

  /** Where should this Worker run? Usually where the visitor arrived. */
  site(version, at) {
    const p = version.config.placement;
    if (!p) return at;
    if (p.region) return nearest(place(CLOUDS[p.region] ?? REGIONS[p.region] ?? p.region), this.planet.colos);
    if (p.mode === 'smart') {
      // Next to the thing it talks to most. Cloudflare finds that out by watching.
      const c = version.config;
      const db = c.d1_databases?.[0] && this.d1Of(c.d1_databases[0].database_name);
      const target = db?.home ?? (c.hyperdrive?.[0] && this.postgresOf(c.hyperdrive[0].binding).at) ?? [...this.databases.values()][0]?.at ?? this.planet.home;
      return nearest(target, this.planet.colos);
    }
    return at;
  }

  /** One request, answered by a Worker. Never throws: mistakes become error pages. */
  async fetch(worker, request, { at, trace, inside = false, key } = {}) {
    const { planet } = this;
    const version = this.choose(worker, key ?? request.headers.get('cloudflare-workers-version-key'));
    if (!inside) planet.meter('workers.requests');
    const own = new Invocation(planet, { trace, at, worker, limit: this.cpuLimit(worker) });
    own.access = request.access; // who Cloudflare Access says is asking
    const span = trace.open('worker', worker.name, { at: at.id, version: version.n });
    let iso;
    try {
      iso = await this.isolate(worker, at, trace, version);
      iso.running++;
      own.use(MODEL.workerCpu);
      await own.pay();
      const response = await planet.clock.call(own, () => run(iso.module, 'fetch', knocked(request), iso.env, this.context(own)));
      if (own.outOfTime) throw Object.assign(new Error('Too much.'), { code: 1102 });
      if (!(response instanceof Response)) {
        throw new TypeError(`Incorrect type for Promise: the Promise did not resolve to 'Response'. ${response === undefined ? 'Your function returned nothing. Is a `return` missing?' : `It returned ${typeof response === 'string' ? 'a text' : 'something else'}. Wrap it: \`new Response(…)\`${typeof response === 'string' ? '' : ' or `Response.json(…)`'}.`}`);
      }
      await own.pay();
      if (own.cpu > own.limit) throw Object.assign(new Error('Worker exceeded CPU time limit.'), { code: 1102 });
      const first = planet.now;
      if (response.payload?.stream) {
        await planet.clock.call({ trace }, () => textOf(response.payload));
        response.streamed = planet.now - first;
      }
      span.cpu = own.cpu;
      trace.close(span);
      own.socket = Boolean(response.webSocket);
      this.#afterwards(own, iso);
      return { response, own, version };
    } catch (e) {
      const code = own.outOfTime || e.code === 1102 ? 1102 : 1101;
      if (own.outOfTime) await own.burn(); // it was busy until somebody stopped it
      const line = e.line ?? whereIn(e, version.config.main);
      const message = e instanceof CodeError ? e.message : code === 1102 ? `Worker exceeded CPU time limit of ${own.limit} ms.` : String(e.message ?? e);
      trace.log('error', code === 1102 ? message : `Uncaught ${e?.name ?? 'Error'}: ${message}`, { line });
      trace.error = { code, message, line, file: e.file ?? version.config.main };
      span.cpu = Math.min(own.cpu, own.limit);
      trace.close(span, { failed: message });
      if (iso) this.#afterwards(own, iso);
      return { response: page(code, code === 1102 ? 503 : 500, 'the Worker'), own, version, failed: true };
    }
  }

  /** What was left for later goes on, but not forever. */
  async #afterwards(own, iso) {
    const { planet } = this;
    iso.running--;
    iso.last = planet.now;
    if (own.after.length) {
      const span = own.trace.open('after', 'work after the answer', { at: own.at.id });
      const limit = planet.fact('workers.waituntil').v;
      const stop = planet.clock.at(planet.now + limit, () => {
        own.dead = true;
        own.trace.close(span, { failed: 'cancelled after 30 seconds' });
        own.trace.log('warn', 'waitUntil() tasks did not complete within the allowed time after invocation end and have been cancelled.');
        planet.event('cancelled', { worker: own.worker.name });
      }, null);
      await Promise.all(own.after);
      if (!own.dead) {
        stop.off = true;
        own.trace.close(span);
      }
    }
    // Whatever was started and not waited for ends here, in the middle of its work.
    if (!own.socket) own.dead = true;
    this.finish(own);
  }

  finish(own) {
    if (own.finished) return;
    own.finished = true;
    this.planet.meter('workers.cpu', Math.min(own.cpu, own.limit));
  }

  /** A clock somewhere calls the Worker: a cron trigger. */
  async scheduled(worker, cron, trace, at) {
    const { planet } = this;
    const time = planet.date;
    planet.meter('workers.requests');
    const own = new Invocation(planet, { trace, at, worker, limit: this.cpuLimit(worker) });
    try {
      const iso = await this.isolate(worker, at, trace);
      own.use(MODEL.workerCpu);
      await own.pay();
      await planet.clock.call(own, () => run(iso.module, 'scheduled', { cron, scheduledTime: time, type: 'scheduled', noRetry() {} }, iso.env, this.context(own)));
      await own.pay();
      await Promise.all(own.after);
    } catch (e) {
      trace.error = { message: e.message, line: whereIn(e) };
      trace.log('error', `Uncaught ${e}`);
    }
    trace.end = planet.now;
    this.finish(own);
  }
}

/**
 * Stirring a password takes long, which is its purpose. On the planet it takes
 * long every time. On your computer, the same password is stirred only once.
 */
const raws = new WeakMap();
const stirred = new Map();
const hex = (b) => [...new Uint8Array(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function remembered(name, args) {
  const { subtle } = globalThis.crypto;
  if (name === 'importKey') {
    const key = await subtle.importKey(...args);
    if (args[0] === 'raw' && /pbkdf2/i.test(args[2]?.name ?? args[2])) raws.set(key, hex(args[1]));
    return key;
  }
  const [how, key, length] = args;
  if (!raws.has(key)) return subtle.deriveBits(...args);
  const id = [raws.get(key), hex(how.salt), how.iterations, how.hash?.name ?? how.hash, length].join('/');
  if (!stirred.has(id)) stirred.set(id, subtle.deriveBits(...args));
  return (await stirred.get(id)).slice(0);
}

/** Call a handler, whether the Worker exports an object or a class. */
function run(module, kind, input, env, ctx) {
  const entry = module.default;
  if (typeof entry === 'function') return new entry(ctx, env)[kind](input);
  if (typeof entry?.[kind] !== 'function') throw new Error(`Handler does not export a ${kind}() function.`);
  return entry[kind](input, env, ctx);
}

class Base {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
}
const BASES = {
  DurableObject: class DurableObject extends Base {},
  WorkerEntrypoint: class WorkerEntrypoint extends Base {},
  WorkflowEntrypoint: class WorkflowEntrypoint extends Base {},
  RpcTarget: class RpcTarget {},
};

/** Where the big clouds keep their machines, roughly. */
const CLOUDS = {
  'aws:us-east-1': 'IAD', 'aws:us-west-2': 'SEA', 'aws:eu-central-1': 'FRA', 'aws:eu-west-1': 'LHR', 'aws:sa-east-1': 'GRU', 'aws:ap-northeast-1': 'NRT', 'aws:ap-southeast-1': 'SIN',
  'gcp:us-east4': 'IAD', 'gcp:europe-west3': 'FRA', 'gcp:southamerica-west1': 'SCL', 'azure:westeurope': 'AMS', 'azure:chilecentral': 'SCL',
};

/** The page that Cloudflare shows when something is wrong. */
export function page(code, status, who) {
  return new Response(`error code: ${code}`, { status, headers: { 'content-type': 'text/plain; charset=UTF-8', 'x-error-from': who } });
}
