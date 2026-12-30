// WebSockets: a connection that stays open, so that either side can speak first.

/** One end of a connection. What it sends arrives at the other end after the trip. */
export class Socket {
  peer = null;
  readyState = 1;
  #accepted = false;
  #waiting = [];
  #listeners = { message: [], close: [], error: [], open: [] };
  #note = null;

  constructor(planet, wire) {
    this.planet = planet;
    this.wire = wire;
  }

  /** Who runs the listeners of this end: the Worker or object that accepted it. */
  accept() {
    this.#accepted = true;
    this.runner = this.planet.clock.owner?.object ?? null;
    this.runner?.stay(this);
    this.owner = this.planet.clock.owner;
    for (const e of this.#waiting.splice(0)) this.#fire(e);
  }
  addEventListener(type, fn) {
    this.#listeners[type]?.push(fn);
  }

  send(data) {
    if (this.readyState !== 1) throw new TypeError("Can't call WebSocket send() after close().");
    this.#toPeer({ type: 'message', data });
  }
  close(code = 1000, reason = '') {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.runner?.leave(this);
    this.#toPeer({ type: 'close', code, reason, wasClean: true });
  }

  #toPeer(event) {
    const { planet, wire, peer } = this;
    const start = planet.now;
    if (event.type === 'message') wire.count?.(this, event.data);
    planet.clock.at(start + wire.way, () => {
      if (peer.readyState === 3) return;
      wire.arrived?.(this, start, event);
      if (event.type === 'close') {
        peer.readyState = 3;
        peer.runner?.leave(peer);
      }
      peer.#receive(event);
    }, peer.owner ?? null);
  }

  #receive(event) {
    if (this.hibernates) return this.hibernates(this, event);
    if (!this.#accepted) return void this.#waiting.push(event);
    this.#fire(event);
  }
  #fire(event) {
    const run = () => {
      for (const fn of this.#listeners[event.type]) fn(event);
      this[`on${event.type}`]?.(event);
    };
    if (this.runner) this.runner.happens(`WebSocket ${event.type}`, run).catch(() => {});
    else run();
  }

  /** A few bytes that survive while the object behind this connection sleeps. */
  serializeAttachment(value) {
    this.#note = structuredClone(value);
  }
  deserializeAttachment() {
    return structuredClone(this.#note);
  }
}

export const pairOf = (planet) =>
  class WebSocketPair {
    constructor() {
      const wire = { way: 1 };
      this[0] = new Socket(planet, wire);
      this[1] = new Socket(planet, wire);
      this[0].peer = this[1];
      this[1].peer = this[0];
    }
    *[Symbol.iterator]() {
      yield this[0];
      yield this[1];
    }
  };
