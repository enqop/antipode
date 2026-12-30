// Queues: leave a message now, let somebody deal with it later.
//
// A message stays until a consumer says it is done. If the consumer fails, or
// if nobody can be sure that it finished, the message is delivered again.

import { MODEL } from '../numbers.js';
import { nearest, HOMES } from '../geo.js';
import { Invocation, Trace } from '../trace.js';

export class Queue {
  waiting = [];
  running = 0;
  done = [];
  constructor(planet, name, { twice = [] } = {}) {
    this.planet = planet;
    /** Which messages arrive a second time although all went well. Rare on Cloudflare, and never announced. */
    this.twice = new Set(twice);
    this.sent = 0;
    this.name = name;
    this.home = nearest(planet.home, HOMES);
    this.settings = { max_batch_size: 10, max_batch_timeout: 5, max_retries: 3, retry_delay: 0, max_concurrency: 250 };
  }

  /** The one Worker that reads this queue. */
  connect(consumer, settings = {}, deadLetters = null) {
    this.consumer = consumer;
    Object.assign(this.settings, settings);
    this.deadLetters = deadLetters;
  }

  binding({ delivery_delay = 0 } = {}) {
    const { planet } = this;
    const send = (list) => {
      const inv = planet.clock.owner;
      for (const m of list) {
        const size = JSON.stringify(m.body)?.length ?? 0;
        if (size > 128_000) throw new Error(`Queue send failed: message length of ${size} bytes exceeds limit of 128000`);
        planet.meter('queues.ops', Math.ceil((size + 100) / 64_000));
      }
      return inv.trip('queue', `send to ${this.name}`, nearest(inv.at, HOMES), async (span) => {
        await planet.sleep(MODEL.queueWork);
        span.count = list.length;
        for (const m of list) this.#add({ id: planet.id(), n: this.sent++, body: m.body, at: planet.now, attempts: 0 }, (m.delaySeconds ?? delivery_delay) * 1000);
      }, { store: this.name, write: true });
    };
    return {
      send: (body, options = {}) => send([{ body: structuredClone(body), ...options }]),
      sendBatch: (list, options = {}) => send([...list].map((m) => ({ ...options, ...m, body: structuredClone(m.body) }))),
      metrics: async () => ({ backlogCount: this.waiting.length }),
    };
  }

  #add(message, delay = 0) {
    const { planet } = this;
    if (delay > 0) return void planet.clock.at(planet.now + delay, () => this.#add(message), null);
    message.ready = planet.now;
    this.waiting.push(message);
    planet.event('queue.depth', { queue: this.name, n: this.waiting.length });
    this.#look();
  }

  /** A batch leaves when it is full, or when its first message has waited long enough. */
  #look() {
    const { planet, settings } = this;
    if (!this.consumer || !this.waiting.length || this.running >= settings.max_concurrency) return;
    if (this.waiting.length >= settings.max_batch_size) {
      // Nobody's work: the sender may be gone before the batch is through.
      if (!this.leaving) {
        this.leaving = true;
        planet.clock.at(planet.now, () => {
          this.leaving = false;
          if (this.waiting.length) this.#deliver();
        }, null);
      }
      return;
    }
    if (this.timer && !this.timer.off) return;
    this.timer = planet.clock.at(this.waiting[0].ready + settings.max_batch_timeout * 1000, () => {
      this.timer = null;
      if (this.waiting.length) this.#deliver();
    }, null);
  }

  async #deliver() {
    const { planet, settings, consumer } = this;
    const { runtime, worker } = consumer;
    if (this.timer) (this.timer.off = true), (this.timer = null);
    const messages = this.waiting.splice(0, settings.max_batch_size);
    this.running++;
    planet.event('queue.depth', { queue: this.name, n: this.waiting.length });
    if (this.waiting.length) planet.clock.at(planet.now, () => this.#look(), null);

    const trace = new Trace(planet, 'queue', { at: this.home.id, label: `${messages.length} ${messages.length === 1 ? 'message' : 'messages'} from ${this.name}`, queue: this.name });
    const own = new Invocation(planet, { trace, at: this.home, worker, limit: runtime.cpuLimit(worker) });
    const fate = new Map(); // message → 'ack' | { retry: seconds }
    const facade = messages.map((m) => {
      m.attempts++;
      planet.meter('queues.ops');
      return {
        id: m.id, body: m.body, attempts: m.attempts, timestamp: new Date(planet.start + m.at),
        ack: () => void (fate.has(m) || fate.set(m, 'ack')),
        retry: ({ delaySeconds = settings.retry_delay } = {}) => void (fate.has(m) || fate.set(m, { retry: delaySeconds })),
      };
    });
    const batch = {
      queue: this.name,
      messages: facade,
      ackAll: () => facade.forEach((m) => m.ack()),
      retryAll: (o) => facade.forEach((m) => m.retry(o)),
    };

    let failed = null;
    try {
      const { module, env } = await runtime.isolate(worker, this.home, trace);
      const handler = module.default?.queue;
      if (!handler) throw new Error('Handler does not export a queue() function.');
      own.use(MODEL.workerCpu);
      await own.pay();
      await planet.clock.call(own, () => handler.call(module.default, batch, env, runtime.context(own)));
      await own.pay();
      await Promise.all(own.after);
    } catch (e) {
      failed = e;
      trace.error = { message: e.message };
      trace.log('error', `Uncaught ${e}`);
    }
    runtime.finish(own);
    trace.end = planet.now;
    trace.ok = !failed;
    this.running--;

    for (const m of messages) {
      const f = fate.get(m) ?? (failed ? { retry: settings.retry_delay } : 'ack');
      if (f === 'ack') {
        planet.meter('queues.ops'); // the delete
        if (this.twice.delete(m.n)) this.#add({ ...m, attempts: 0 }, 2000);
        this.done.push({ body: m.body, attempts: m.attempts, at: planet.now, waited: planet.now - m.at });
      } else if (m.attempts > settings.max_retries) {
        planet.event('queue.gaveup', { queue: this.name, to: this.deadLetters?.name ?? null, body: m.body });
        if (this.deadLetters) {
          planet.meter('queues.ops');
          this.deadLetters.#add({ ...m, attempts: 0 });
        }
      } else this.#add(m, f.retry * 1000);
    }
    this.#look();
  }
}
