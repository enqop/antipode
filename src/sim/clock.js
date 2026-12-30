// Time in the simulation is a number that only moves when nothing is left to do
// at the current moment. A thousand requests over a simulated minute take a
// fraction of a real second, and the same run always gives the same result.
//
// Workers are ordinary async code. When one awaits something that takes time
// (a read from KV, a request to the mountain) the clock puts its continuation
// in a queue. The loop below takes the earliest one, moves time forward, lets
// the code run until it waits again, and repeats.
//
// Because exactly one continuation runs at a time, we also always know whose
// code is running. `clock.owner` is that: the request, object or job that
// everything happening right now belongs to. It travels along on its own.

/** Runs after every promise that can settle has settled. */
const settle =
  typeof setImmediate === 'function'
    ? () => new Promise((r) => setImmediate(r))
    : (() => {
        const channel = new MessageChannel();
        const waiting = [];
        channel.port1.onmessage = () => waiting.shift()();
        return () =>
          new Promise((r) => {
            waiting.push(r);
            channel.port2.postMessage(0);
          });
      })();

export class Clock {
  now = 0;
  owner = null;
  /** Called before and after every turn, so that processor time can be counted. */
  enter = null;
  leave = null;
  #heap = [];
  #seq = 0;
  #real = 0;

  /** Run `fn` at simulated time `t`, on behalf of whoever is running now. */
  at(t, fn, owner = this.owner) {
    const e = { t: Math.max(t, this.now), n: this.#seq++, fn, owner, off: false };
    const h = this.#heap;
    let i = h.push(e) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (before(h[p], h[i])) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
    return e;
  }

  #pop() {
    const h = this.#heap;
    const top = h[0];
    const last = h.pop();
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= h.length) break;
        if (c + 1 < h.length && before(h[c + 1], h[c])) c++;
        if (before(h[i], h[c])) break;
        [h[c], h[i]] = [h[i], h[c]];
        i = c;
      }
    }
    return top;
  }

  sleep(ms) {
    return new Promise((r) => this.at(this.now + ms, r));
  }

  /**
   * Work that finishes in real time, not simulated time, such as hashing with
   * WebCrypto. Simulated time stands still until it is done.
   */
  async track(promise) {
    const owner = this.owner;
    this.#real++;
    try {
      return await promise;
    } finally {
      this.#real--;
      this.owner = owner;
    }
  }

  /** Wait for something that others are doing, then go on as yourself. */
  join(promise) {
    const me = this.owner;
    return new Promise((ok, no) => {
      const back = (f) => (v) => this.at(this.now, () => f(v), me);
      promise.then(back(ok), back(no));
    });
  }

  /**
   * Run `fn` as somebody else's work and carry on as yourself when it is done.
   * This is how one Worker calls another without the two getting mixed up.
   */
  call(owner, fn) {
    return this.join(new Promise((ok, no) => this.at(this.now, () => Promise.resolve().then(fn).then(ok, no), owner)));
  }

  async run(until = Infinity, budget = 400_000) {
    await this.#settled();
    let steps = 0;
    while (this.#heap.length) {
      if (this.#heap[0].t > until) break;
      const e = this.#pop();
      // What belonged to a program that was stopped never happens.
      if (e.off || e.owner?.dead) continue;
      if (++steps > budget) throw new Error('This run never ends: something keeps starting more work.');
      this.now = e.t;
      this.owner = e.owner;
      this.enter?.(e.owner);
      e.fn();
      await this.#settled();
      this.leave?.(e.owner);
    }
    if (until !== Infinity) this.now = Math.max(this.now, until);
    this.owner = null;
    return steps;
  }

  async #settled() {
    do await settle();
    while (this.#real);
  }
}

const before = (a, b) => a.t < b.t || (a.t === b.t && a.n < b.n);

/** Random numbers that are the same every time. */
export function dice(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
