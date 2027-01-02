// What happened, written down while it happens. The page draws its maps and
// timelines from these records after the run is over.

import { MODEL } from './numbers.js';
import { roundTrip } from './geo.js';

/** One thing that was going on: a visit, a batch from a queue, an alarm. */
export class Trace {
  constructor(planet, kind, more) {
    this.planet = planet;
    this.id = planet.traces.push(this) - 1;
    this.kind = kind;
    this.start = planet.now;
    this.end = null;
    this.spans = [];
    this.logs = [];
    Object.assign(this, more);
  }

  /** Begin a stretch of time with a name. */
  open(kind, name, more) {
    const span = { kind, name, start: this.planet.now, end: null, ...more };
    this.spans.push(span);
    return span;
  }
  close(span, more) {
    if (span.quit) return span; // nobody waited for this any more
    span.end = this.planet.now;
    if (more) Object.assign(span, more);
    return span;
  }
  /** Something that took no time worth drawing. */
  mark(kind, name, more) {
    return this.close(this.open(kind, name, more));
  }

  log(level, text, more) {
    this.logs.push({ at: this.planet.now, level, text, ...more });
  }

  toJSON() {
    const { planet, ...rest } = this;
    return rest;
  }
}

/** Thrown inside a Worker whose processor time is used up. */
export class OutOfTime extends Error {
  /** Without a number, it was not a visit but the top of the file, which runs before anybody comes. */
  constructor(ms) {
    super(ms === null ? 'Script startup exceeded CPU time limit. The code outside of all functions runs once, before the first visitor, and it has to end quickly. Is there a loop that never ends?' : `Worker exceeded CPU time limit${ms === undefined ? '' : ` of ${ms} ms`}.`);
    this.code = 1102;
  }
}

/** What a Worker reads when a service of Cloudflare has a bad night. */
const OUT = {
  d1: () => new Error('D1_ERROR: Network connection lost.'),
  kv: (name) => new Error(`${name.split(' ').slice(0, 2).join(' ').toUpperCase()} failed: 500 Internal Server Error`),
  r2: (name) => new Error(`${name.split(' ')[1]}: We encountered an internal error. Please try again. (10001)`),
  queue: () => new Error('Queue send failed: Internal Server Error'),
  do: () => Object.assign(new Error('Network connection lost.'), { retryable: true }),
  vector: () => new Error('VECTOR_QUERY_ERROR (code = 40000): Internal error'),
  workflow: () => new Error('internal error'),
};

/** One run of somebody's code: a request being answered, a batch, an alarm. */
export class Invocation {
  /** Processor time used so far. */
  cpu = 0;
  /** Part of it that simulated time has not caught up with yet. */
  #owed = 0;
  calls = 0;
  after = [];
  dead = false;

  constructor(planet, { trace, at, worker, limit = Infinity, desk = null, props = {} }) {
    Object.assign(this, { planet, trace, at, worker, limit, desk, props });
  }

  /** How many more turns of a loop it may take. */
  get left() {
    return Math.max(1, (this.limit - this.cpu) / MODEL.loop);
  }

  /** The processor worked for this many milliseconds. */
  use(ms) {
    this.cpu += ms;
    this.#owed += ms;
  }

  /** The processor worked until the limit, and the visitor waited for that. */
  async burn() {
    const ms = Math.min(this.limit, 30_000) - this.cpu;
    if (ms > 0 && Number.isFinite(ms)) this.use(ms);
    this.planet.turns.n = 0;
    await this.pay();
  }

  /** Let the time pass that the processor has been busy. */
  async pay() {
    const { planet } = this;
    planet.countTurns(this);
    if (this.dead) return new Promise(() => {});
    const ms = this.#owed;
    if (!ms) return;
    this.#owed = 0;
    let start = planet.now;
    if (this.desk) {
      // A Durable Object has one desk, and one thing at a time is on it.
      start = Math.max(start, this.desk.free);
      this.desk.free = start + ms;
    }
    this.trace.spans.push({ kind: 'cpu', name: 'your code', start, end: start + ms, at: this.at.id });
    await planet.sleep(start + ms - planet.now);
  }

  /**
   * Go to another place, do something there, and come back with the result.
   * Everything a Worker asks of the network goes through here.
   */
  async trip(kind, name, to, there, more) {
    await this.pay();
    const { planet, trace } = this;
    const span = trace.open(kind, name, { at: this.at.id, to: to.id, ...more });
    const way = roundTrip(this.at, to) / 2;
    await planet.sleep(way);
    try {
      if (planet.broken?.[kind] && OUT[kind]) throw OUT[kind](name);
      return await there(span);
    } catch (e) {
      span.failed = e.message;
      throw e;
    } finally {
      await planet.sleep(way);
      trace.close(span);
    }
  }
}
