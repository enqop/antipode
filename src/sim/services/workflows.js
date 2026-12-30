// Workflows: a program that may take days and survives everything in between.
//
// The trick is a notebook. Every step writes down its result. When the program
// has to start again, because it slept or because a machine died, it runs from
// the first line, and every step that is already in the notebook returns what
// was written there instead of doing the work again. Code between the steps is
// not in the notebook. It runs again each time.

import { MODEL } from '../numbers.js';
import { nearest, HOMES } from '../geo.js';
import { Invocation, Trace } from '../trace.js';

/** Waiting longer than this, the program leaves memory and is started again later. */
const NAP = 10_000;

export class NonRetryableError extends Error {
  constructor(message, name = 'NonRetryableError') {
    super(message);
    this.name = name;
  }
}

export function duration(d) {
  if (typeof d === 'number') return d;
  const m = /^\s*([\d.]+)\s*(second|minute|hour|day|week|month|year)s?\s*$/.exec(d);
  if (!m) throw new Error(`Invalid duration "${d}". Use a number of milliseconds or words like "10 seconds".`);
  return m[1] * { second: 1e3, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6, year: 31536e6 }[m[2]];
}

export class Workflow {
  instances = new Map();
  constructor(planet, { name, className, worker, runtime }) {
    Object.assign(this, { planet, name, className, worker, runtime });
  }

  binding() {
    const { planet } = this;
    const create = async ({ id = planet.uuid(), params = {} } = {}) => {
      if (this.instances.has(id)) throw new Error('(instance.already_exists) Instance already exists');
      const inv = planet.clock.owner;
      return inv.trip('workflow', `start ${this.name}`, nearest(inv.at, HOMES), async () => {
        await planet.sleep(MODEL.stepWork);
        const run = new Run(this, id, structuredClone(params), nearest(inv.at, HOMES));
        this.instances.set(id, run);
        return run.handle();
      }, { store: this.name });
    };
    return {
      create,
      createBatch: (list) => Promise.all(list.map(create)),
      get: async (id) => {
        const run = this.instances.get(id);
        if (!run) throw new Error('(instance.not_found) Instance not found');
        return run.handle();
      },
    };
  }

  /** The building loses power. Programs in memory are gone, notebooks are not. */
  crash() {
    for (const run of this.instances.values()) run.crash();
  }
}

class Run {
  status = 'queued';
  notebook = new Map();
  pending = new Map(); // step → { tries, notBefore }
  inbox = [];
  starts = 0;
  output = null;
  error = null;

  constructor(flow, id, params, at) {
    Object.assign(this, { flow, planet: flow.planet, id, params, at });
    this.trace = new Trace(this.planet, 'workflow', { at: at.id, label: `${flow.name} ${id.slice(0, 12)}`, workflow: flow.name, instance: id });
    this.planet.meter('workflows.instances');
    this.#later(0);
  }

  handle() {
    return {
      id: this.id,
      status: async () => {
        await this.planet.clock.owner?.trip('workflow', 'status', this.at, async () => {});
        return { status: this.status, output: this.output, error: this.error };
      },
      sendEvent: async ({ type, payload }) => {
        this.inbox.push({ type, payload: structuredClone(payload), timestamp: new Date(this.planet.date) });
        if (this.status === 'waiting') this.#later(0);
      },
      terminate: async () => this.#end('terminated'),
      pause: async () => void ((this.status = 'paused'), (this.own.dead = true)),
      resume: async () => this.#later(0),
      restart: async () => (this.notebook.clear(), this.pending.clear(), this.#later(0)),
    };
  }

  #later(ms) {
    if (this.alarm) this.alarm.off = true;
    if (this.own) this.own.dead = true;
    this.alarm = this.planet.clock.at(this.planet.now + ms, () => this.#go(), null);
  }

  crash() {
    if (!['running', 'waiting'].includes(this.status) || this.own?.dead) return;
    this.trace.mark('crash', 'the machine it was running on died');
    for (const s of this.trace.spans) if (s.end == null) this.trace.close(s, { failed: 'interrupted' });
    this.#later(3000);
  }

  #end(status) {
    this.status = status;
    this.trace.end = this.planet.now;
    if (this.own) this.own.dead = true;
    this.planet.event('workflow.end', { workflow: this.flow.name, id: this.id, status });
  }

  async #go() {
    const { planet, flow, trace } = this;
    const { runtime, worker, className } = flow;
    this.status = 'running';
    this.starts++;
    if (this.starts > 1) trace.mark('restart', 'runs again from the first line');
    const own = (this.own = new Invocation(planet, { trace, at: this.at, worker, limit: runtime.cpuLimit(worker) }));
    try {
      const { module, env } = await runtime.isolate(worker, this.at, trace);
      const Class = module[className];
      if (!Class) throw new Error(`The Worker does not export a class called "${className}".`);
      own.use(MODEL.workerCpu);
      await own.pay();
      const event = { payload: structuredClone(this.params), timestamp: new Date(planet.start + trace.start), instanceId: this.id, workflowName: flow.name };
      const output = await planet.clock.call(own, () => new Class(runtime.context(own), env).run(event, this.#steps(own)));
      await own.pay();
      if (own.dead) return;
      this.output = output === undefined ? null : structuredClone(output);
      this.#end('complete');
    } catch (e) {
      if (own.dead) return;
      this.error = { name: e.name, message: e.message };
      trace.error = { message: e.message };
      trace.log('error', `Uncaught ${e}`);
      this.#end('errored');
    } finally {
      runtime.finish(own);
    }
  }

  #steps(own) {
    const { planet, trace } = this;
    const seen = new Map();
    let busy = 0;
    const key = (name) => {
      const n = (seen.get(name) ?? 0) + 1;
      seen.set(name, n);
      return `${name}-${n}`;
    };
    /** Wait. If it takes long and nothing else is going on, leave memory. */
    const wait = (until) => {
      const ms = until - planet.now;
      if (ms <= 0) return null;
      this.status = 'waiting';
      if (ms < NAP || busy > 0) return planet.sleep(ms).then(() => (own.dead ? new Promise(() => {}) : (this.status = 'running')));
      this.#later(ms);
      return new Promise(() => {});
    };
    const note = async (k, value) => {
      await planet.sleep(MODEL.stepWork);
      if (own.dead) return new Promise(() => {});
      this.notebook.set(k, { value: value === undefined ? undefined : structuredClone(value) });
    };

    return {
      do: async (name, options, fn) => {
        if (typeof options === 'function') [options, fn] = [{}, options];
        const k = key(name);
        if (this.notebook.has(k)) return structuredClone(this.notebook.get(k).value);
        const { limit = 5, delay = 10_000, backoff = 'exponential' } = options.retries ?? {};
        const p = this.pending.get(k) ?? { tries: 0, notBefore: 0 };
        this.pending.set(k, p);
        for (;;) {
          await wait(p.notBefore);
          p.tries++;
          await own.pay();
          const span = trace.open('step', name, { at: this.at.id, attempt: p.tries });
          busy++;
          let clock;
          const limitOfTime = new Promise((_, no) => {
            const ms = duration(options.timeout ?? '10 minutes');
            clock = planet.clock.at(planet.now + ms, () => no(new Error(`Execution timed out after ${ms}ms`)), own);
          });
          try {
            const value = await Promise.race([fn({ attempt: p.tries, step: { name, count: 1 } }), limitOfTime]);
            clock.off = true;
            await own.pay();
            await note(k, value);
            busy--;
            planet.meter('workflows.steps');
            trace.close(span);
            return value;
          } catch (e) {
            clock.off = true;
            busy--;
            if (own.dead) return new Promise(() => {});
            trace.close(span, { failed: e.message });
            trace.log('warn', `Step "${name}" failed, try ${p.tries}: ${e.message}`);
            if (e.name === 'NonRetryableError' || p.tries > limit) throw e;
            const base = typeof delay === 'function' ? duration(delay({ ctx: { attempt: p.tries }, error: e })) : duration(delay);
            p.notBefore = planet.now + base * (backoff === 'exponential' ? 2 ** (p.tries - 1) : backoff === 'linear' ? p.tries : 1);
          }
        }
      },
      sleep: async (name, d) => {
        const k = key(name);
        if (!this.pending.has(k)) this.pending.set(k, { notBefore: planet.now + duration(d) });
        const { notBefore } = this.pending.get(k);
        if (!this.notebook.has(k)) {
          trace.spans.push({ kind: 'sleep', name, start: planet.now, end: notBefore, at: this.at.id });
          this.notebook.set(k, {});
        }
        await wait(notBefore);
      },
      sleepUntil: async (name, date) => {
        const k = key(name);
        const until = Number(date) - planet.start;
        if (!this.notebook.has(k)) {
          trace.spans.push({ kind: 'sleep', name, start: planet.now, end: Math.max(planet.now, until), at: this.at.id });
          this.notebook.set(k, {});
        }
        await wait(until);
      },
      waitForEvent: async (name, { type, timeout = '24 hours' }) => {
        const k = key(name);
        if (this.notebook.has(k)) return structuredClone(this.notebook.get(k).value);
        const p = this.pending.get(k) ?? { from: planet.now, until: planet.now + duration(timeout) };
        this.pending.set(k, p);
        const i = this.inbox.findIndex((e) => e.type === type);
        if (i >= 0) {
          const [event] = this.inbox.splice(i, 1);
          trace.spans.push({ kind: 'sleep', name, start: p.from, end: planet.now, at: this.at.id });
          await note(k, event);
          return event;
        }
        if (planet.now >= p.until) throw new Error(`Execution timed out after ${timeout} waiting for event "${type}"`);
        this.status = 'waiting';
        this.#later(p.until - planet.now);
        return new Promise(() => {});
      },
    };
  }
}
