// Durable Objects: a small program with a name and its own memory, of which
// there is exactly one in the world.
//
// Because there is one, everybody who asks for "tonight" reaches the same place.
// Because it does one thing at a time, two people cannot take the same hour.
// Both of these are why it exists, and both are why it can become a bottleneck.

import { told } from '../sqlite.js';
import { MODEL } from '../numbers.js';
import { nearest, place, REGIONS, HOMES } from '../geo.js';
import { Request, Response, arrived, knocked } from '../http.js';
import { Invocation, Trace } from '../trace.js';

const PATIENCE = 10_000;

export class ObjectNamespace {
  objects = new Map();
  constructor(planet, { worker, className, runtime }) {
    Object.assign(this, { planet, worker, className, runtime });
  }

  #find(id, hint, near) {
    if (!this.objects.has(id.key)) {
      const at = hint ? place(REGIONS[hint]) : nearest(near, HOMES);
      this.objects.set(id.key, new DurableThing(this, id, at));
      this.planet.event('do.create', { class: this.className, name: id.name ?? id.key.slice(0, 8), colo: at.id, near: near.id });
    }
    return this.objects.get(id.key);
  }

  binding(region) {
    const { planet } = this;
    const id = (key, name) => ({ key, name, toString: () => key, equals: (o) => o?.key === key });
    const named = (name) => id([...`${this.className}/${name}`].reduce((h, c) => (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0, 5381).toString(16).padStart(8, '0').repeat(8), String(name));
    const get = (i, { locationHint } = {}) => this.#stub(i, region ?? locationHint);
    return {
      idFromName: named,
      idFromString: (s) => [...this.objects.values()].find((o) => o.id.key === s)?.id ?? id(s),
      newUniqueId: () => id(planet.id() + planet.id()),
      get,
      getByName: (name, o) => get(named(name), o),
      jurisdiction: () => this.binding('weur'),
    };
  }

  /** What a Worker holds in its hand: something that sends every call to the one object. */
  #stub(id, hint) {
    const { planet } = this;
    const call = (label, fn) => {
      const from = planet.clock.owner;
      return this.#find(id, hint, from.at).ask(from, label, fn);
    };
    const name = id.name ?? id.key.slice(0, 8);
    return new Proxy({}, {
      get: (_, method) => {
        if (method === 'then' || typeof method === 'symbol') return undefined;
        if (method === 'id') return id;
        if (method === 'name') return id.name;
        if (method === 'fetch') {
          return (input, init) => call(`${this.className} "${name}" fetch`, async (o, object) => {
            if (typeof o.fetch !== 'function') throw new TypeError('Handler does not export a fetch() function.');
            const r = await o.fetch(knocked(new Request(input, init)));
            if (!(r instanceof Response)) throw new TypeError('Incorrect type for Promise: the Promise did not resolve to \'Response\'.');
            if (r.webSocket) r.webSocket.wire.object = object;
            return arrived(r, String(input.url ?? input));
          });
        }
        return (...args) => {
          const sent = structuredClone(args);
          return call(`${this.className} "${name}" ${method}()`, async (o) => {
            if (typeof o[method] !== 'function') throw new TypeError(`The RPC receiver does not implement the method "${method}".`);
            return structuredClone(await o[method](...sent));
          });
        };
      },
    });
  }
}

class DurableThing {
  instance = null;
  desk = { free: 0 };
  written = 0; // when the last write is safe
  busy = 0;
  lastEvent = 0;
  awakeSince = null;
  staying = new Set(); // connections that keep it awake
  sleeping = new Set(); // connections it can sleep through
  gate = null;

  constructor(space, id, at) {
    Object.assign(this, { space, planet: space.planet, id, at });
    this.memory = new Map();
    this.storage = this.#storage();
  }

  /** Somebody elsewhere asks something. The trip there and back is theirs. */
  ask(from, label, fn) {
    const { planet } = this;
    planet.meter('do.requests');
    return from.trip('do', label, this.at, async (span) => {
      const arrived = planet.now;
      if (this.desk.free - arrived > PATIENCE) {
        throw Object.assign(new Error('Durable Object is overloaded. Requests queued for too long.'), { overloaded: true });
      }
      const own = this.#invocation(from.trace);
      const result = await this.#handle(own, fn, (started) => {
        span.waited = started - arrived;
        if (span.waited > 0.5) span.note = `waited ${Math.round(span.waited)} ms for its turn`;
      });
      return result;
    }, { object: `${this.space.className} ${this.id.name ?? this.id.key.slice(0, 8)}` });
  }

  /** Something happens to the object by itself: an alarm, a message on a connection. */
  async happens(label, fn, kind = 'object') {
    const trace = new Trace(this.planet, kind, { at: this.at.id, label: `${this.space.className} "${this.id.name ?? this.id.key.slice(0, 8)}": ${label}` });
    const span = trace.open('do', label, { at: this.at.id });
    try {
      return await this.#handle(this.#invocation(trace), fn);
    } catch (e) {
      trace.error = { message: e.message };
      trace.log('error', `Uncaught ${e}`);
      throw e;
    } finally {
      trace.close(span);
      trace.end = this.planet.now;
    }
  }

  #invocation(trace) {
    const own = new Invocation(this.planet, { trace, at: this.at, worker: this.space.worker, limit: this.space.runtime.cpuLimit(this.space.worker), desk: this.desk });
    own.object = this;
    own.hold = () => this.#safe();
    return own;
  }

  async #handle(own, fn, onStart) {
    const { planet } = this;
    this.#touch();
    this.busy++;
    try {
      own.use(MODEL.objectWork);
      await own.pay();
      const instance = await this.#wake(own);
      while (this.gate) await planet.clock.join(this.gate);
      onStart?.(planet.now);
      const result = await planet.clock.call(own, () => fn(instance, this));
      await own.pay();
      await this.#safe();
      return result;
    } finally {
      this.#touch();
      this.busy--;
      this.space.runtime.finish(own);
    }
  }

  /** Nothing leaves the object before what it wrote is safe on several disks. */
  async #safe() {
    if (this.written > this.planet.now) await this.planet.sleep(this.written - this.planet.now);
  }

  #touch() {
    const { planet } = this;
    // Time awake is what costs money. A sleeping object costs nothing.
    if (this.awakeSince != null) {
      const awake = this.busy > 0 || this.staying.size > 0;
      if (awake) planet.meter('do.seconds', (planet.now - this.awakeSince) / 1000);
    }
    this.awakeSince = planet.now;
    this.lastSeen = planet.now;
  }

  async #wake(own) {
    const { planet } = this;
    const idle = planet.now - this.lastEvent;
    this.lastEvent = planet.now;
    if (this.instance && idle > planet.fact('do.sleep').v && !this.staying.size && this.busy <= 1) {
      this.instance = null;
      planet.event('do.wake', { class: this.space.className, name: this.id.name, colo: this.at.id });
    }
    if (this.instance) return this.instance;
    const { runtime, worker, className } = this.space;
    const isolate = await runtime.isolate(worker, this.at, own.trace);
    const Class = isolate.module[className];
    if (!Class) throw new Error(`The Worker does not export a class called "${className}".`);
    this.ctx = this.#context(own);
    this.instance = await planet.clock.call(own, () => new Class(this.ctx, isolate.env));
    return this.instance;
  }

  stay(socket) {
    this.#touch();
    this.staying.add(socket);
  }
  leave(socket) {
    this.#touch();
    this.staying.delete(socket);
    this.sleeping.delete(socket);
  }

  #context() {
    const object = this;
    const { planet } = this;
    return {
      id: this.id,
      storage: this.storage,
      exports: {},
      waitUntil: (p) => void Promise.resolve(p).catch(() => {}),
      async blockConcurrencyWhile(fn) {
        let open;
        object.gate = new Promise((r) => (open = r));
        try {
          return await fn();
        } finally {
          object.gate = null;
          open();
        }
      },
      abort(reason) {
        object.instance = null;
        throw new Error(reason ?? 'Application called abort() to reset Durable Object.');
      },
      acceptWebSocket(socket, tags = []) {
        socket.tags = tags;
        socket.runner = object;
        object.sleeping.add(socket);
        socket.hibernates = (ws, event) => {
          if (event.type === 'message' && object.auto && event.data === object.auto.request) return ws.send(object.auto.response);
          return object.happens(`WebSocket ${event.type}`, (o) =>
            event.type === 'message' ? o.webSocketMessage?.(ws, event.data) : o.webSocketClose?.(ws, event.code, event.reason, true)).catch(() => {});
        };
      },
      getWebSockets: (tag) => [...object.sleeping].filter((s) => s.readyState === 1 && (!tag || s.tags.includes(tag))),
      getTags: (socket) => socket.tags,
      setWebSocketAutoResponse: (pair) => void (object.auto = pair),
    };
  }

  // ---------------------------------------------------------------- storage ---

  #storage() {
    const object = this;
    const { planet, memory } = this;
    const wrote = () => {
      object.written = planet.now + MODEL.objectSync;
    };
    let db;
    const open = () => (db ??= planet.openDatabase());

    const sync = {
      get: (key) => structuredClone(memory.get(key)),
      put(key, value) {
        planet.meter('do.written');
        memory.set(key, structuredClone(value));
        wrote();
      },
      delete(key) {
        wrote();
        return memory.delete(key);
      },
      *list(o) {
        yield* range(memory, o);
      },
    };

    const sql = {
      exec(query, ...params) {
        let r;
        try {
          r = open().ask(query, params);
        } catch (e) {
          throw new Error(told(e));
        }
        planet.meter('do.read', r.read);
        planet.meter('do.written', r.written);
        if (r.written) wrote();
        const rows = r.rows;
        let i = 0;
        const cursor = {
          columnNames: r.columns,
          rowsRead: r.read,
          rowsWritten: r.written,
          next: () => (i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }),
          toArray: () => rows.slice(i, (i = rows.length)),
          one() {
            if (rows.length !== 1) throw new Error(`Expected exactly one result from SQL query, but got ${rows.length === 0 ? 'no results' : 'multiple results'}.`);
            return rows[0];
          },
          *raw() {
            for (const row of rows) yield r.columns.map((c) => row[c]);
          },
          [Symbol.iterator]() {
            return this;
          },
        };
        return cursor;
      },
      get databaseSize() {
        return open().size;
      },
    };

    const storage = {
      sql,
      kv: sync,
      get: async (key) => (Array.isArray(key) ? new Map(key.filter((k) => memory.has(k)).map((k) => [k, sync.get(k)])) : sync.get(key)),
      async put(key, value) {
        if (typeof key === 'object') for (const [k, v] of Object.entries(key)) sync.put(k, v);
        else sync.put(key, value);
      },
      delete: async (key) => (Array.isArray(key) ? key.filter((k) => sync.delete(k)).length : sync.delete(key)),
      deleteAll: async () => {
        memory.clear();
        if (db) (db.close(), (db = null));
        wrote();
      },
      list: async (o) => new Map(range(memory, o)),
      transactionSync(fn) {
        const before = new Map(memory);
        open().run('savepoint quieto');
        try {
          const out = fn();
          db.run('release quieto');
          return out;
        } catch (e) {
          db.run('rollback to quieto');
          db.run('release quieto');
          memory.clear();
          for (const [k, v] of before) memory.set(k, v);
          throw e;
        }
      },
      transaction: async (fn) => fn(storage),
      sync: () => object.#safe(),
      getAlarm: async () => object.alarm?.time ?? null,
      deleteAlarm: async () => object.#setAlarm(null),
      setAlarm: async (time) => object.#setAlarm(Number(time)),
    };
    return storage;
  }

  #setAlarm(time, retry = 0) {
    const { planet } = this;
    if (this.alarm) this.alarm.event.off = true;
    this.alarm = null;
    if (time == null) return;
    const at = Math.max(planet.now, time - planet.start);
    const event = planet.clock.at(at, async () => {
      this.alarm = null;
      planet.meter('do.requests');
      try {
        await this.happens(retry ? `alarm, try ${retry + 1}` : 'alarm', (o) => {
          if (typeof o.alarm !== 'function') throw new Error('Your Durable Object class must have an alarm() handler in order to call setAlarm().');
          return o.alarm({ retryCount: retry, isRetry: retry > 0 });
        }, 'alarm');
      } catch {
        if (retry < 6 && !this.alarm) this.#setAlarm(planet.date + 2000 * 2 ** retry, retry + 1);
      }
    }, null);
    this.alarm = { time, event };
  }
}

function* range(memory, { prefix = '', start, startAfter, end, reverse = false, limit = Infinity } = {}) {
  let keys = [...memory.keys()].filter((k) => k.startsWith(prefix) && !(start && k < start) && !(startAfter && k <= startAfter) && !(end && k >= end)).sort();
  if (reverse) keys = keys.reverse();
  for (const k of keys.slice(0, limit)) yield [k, structuredClone(memory.get(k))];
}
