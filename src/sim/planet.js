// The planet: one clock, one source of chance, one meter for the bill, and the
// place where everything that exists can find everything else.

import { Clock, dice } from './clock.js';
import { MODEL } from './numbers.js';
import { place, nearest, colos as COLOS, MOUNTAIN } from './geo.js';
import { sqlite } from './sqlite.js';
import { OutOfTime } from './trace.js';
import { fact } from '../../facts/facts.js';

/** Nothing gets more than this many turns of a loop, whatever its limit says. */
const ENDLESS = 60_000_000;

export class Planet {
  traces = [];
  /** Things that belong to no visit: a value reaching a city, an object being made. */
  events = [];
  usage = {};
  turns = { n: 0, max: ENDLESS };

  static async create(options = {}) {
    const planet = new Planet(options);
    planet.openDatabase = await sqlite(planet.Date, dice(planet.seed + 17));
    return planet;
  }

  constructor({ seed = 1, start = '2027-08-01T22:00:00Z', plan = 'paid', colos, zone = {} } = {}) {
    this.seed = seed;
    this.start = Date.parse(start);
    this.plan = plan;
    this.zonePlan = zone.plan ?? 'free';
    this.clock = new Clock();
    this.dice = dice(seed);
    this.colos = colos ? colos.map(place) : COLOS;
    this.home = MOUNTAIN;
    this.clock.enter = (owner) => {
      this.turns.n = 0;
      this.turns.max = Math.min(ENDLESS, owner?.left ?? ENDLESS);
    };
    this.clock.leave = (owner) => this.countTurns(owner);

    const planet = this;
    this.Date = class SimulatedDate extends Date {
      constructor(...args) {
        if (args.length) super(...args);
        else super(planet.date);
      }
      static now() {
        return planet.date;
      }
      // A date that has travelled between two programs is a date as well.
      static [Symbol.hasInstance](v) {
        return v instanceof Date;
      }
    };
  }

  get now() {
    return this.clock.now;
  }
  /** The date on the planet, as Date.now() gives it. */
  get date() {
    return Math.floor(this.start + this.clock.now);
  }
  sleep(ms) {
    return this.clock.sleep(ms);
  }
  nearest(p) {
    return nearest(p, this.colos);
  }

  /** Called by the loops in a Worker's code, once every turn. */
  turn = () => {
    if (++this.turns.n > this.turns.max) {
      const who = this.clock.owner;
      if (who) who.outOfTime = true;
      throw new OutOfTime(who ? who.limit : null);
    }
    return true;
  };
  countTurns(owner) {
    if (this.turns.n && owner?.use) {
      owner.use(this.turns.n * MODEL.loop);
      this.turns.max -= this.turns.n;
    }
    this.turns.n = 0;
  }

  meter(what, n = 1) {
    this.usage[what] = (this.usage[what] ?? 0) + n;
  }
  event(kind, more) {
    this.events.push({ kind, at: this.now, ...more });
  }
  fact(id) {
    return fact(id);
  }

  id(prefix = '') {
    let s = '';
    for (let i = 0; i < 4; i++) s += Math.floor(this.dice() * 0x100000000).toString(16).padStart(8, '0');
    return prefix + s;
  }
  uuid() {
    const s = this.id();
    return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20)}`;
  }
}
