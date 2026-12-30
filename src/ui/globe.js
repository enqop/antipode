// The planet of the first page: a globe of dots that turns to whoever opens the site, with the way of each question above it.

import { arc, cities, colos, LAST_MILE, MOUNTAIN, nearest, roundTrip, sun } from '../sim/geo.js';
import { calm, isDark } from './dom.js';
import { loadLand } from './planet.js';

const rad = Math.PI / 180;
const DOTS = 30_000; // on the whole sphere. About a third of them are land
export const SLOWER = 8; // than in reality, so that an eye can follow

/** Three round trips: connect, agree on a secret, ask. */
export const wait = (from, through) => 3 * (roundTrip(from, through ? nearest(from) : MOUNTAIN) + LAST_MILE);

const vec = ({ lat, lon }) => [Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)];
const turned = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** The dots that are land. The browser draws the map once, small and out of sight, and says where it has painted. */
function dots(shapes) {
  const [w, h] = [1440, 720];
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  g.beginPath();
  for (const ring of shapes) {
    // A country on both sides of the date line is drawn in one piece, three times, and the map cuts off what is too much.
    let before = null;
    const whole = ring.map(([lon, lat]) => {
      while (before !== null && lon - before > 180) lon -= 360;
      while (before !== null && lon - before < -180) lon += 360;
      return [(before = lon), lat];
    });
    for (const shift of [-360, 0, 360]) whole.forEach(([lon, lat], i) => g[i ? 'lineTo' : 'moveTo'](((lon + shift + 180) / 360) * w, ((90 - lat) / 180) * h));
  }
  g.fill('evenodd');
  const { data } = g.getImageData(0, 0, w, h);
  const out = [];
  for (let i = 0; i < DOTS; i++) {
    const y = 1 - (2 * (i + 0.5)) / DOTS;
    const lat = Math.asin(y) / rad;
    const lon = turned(i * 137.50776);
    if (lat > -62 && data[(Math.min(h - 1, Math.floor(((90 - lat) / 180) * h)) * w + Math.min(w - 1, Math.floor(((lon + 180) / 360) * w))) * 4 + 3] > 127) out.push(vec({ lat, lon }));
  }
  return out;
}

export class Globe {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.look = { lon: -60, lat: -4 };
    this.to = { ...this.look };
    this.land = [];
    this.small = []; // other people, who only make it lively
    this.colos = colos.map(vec);
    this.home = vec(MOUNTAIN);
    this.ways = new Map();
  }

  async ready() {
    this.land = dots(await loadLand());
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width) return;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    Object.assign(this, { w: width, h: height, r: Math.min(width, height) * 0.43, x: width / 2, y: height / 2 });
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.c = null;
  }

  colors() {
    const { style } = this.canvas;
    const v = (n) => ((style.color = `var(--${n})`), getComputedStyle(this.canvas).color);
    this.c = Object.fromEntries(['ink', 'far', 'near', 'card', 'paper', 'muted', 'soft'].map((n) => [n, v(n)]));
    this.dark = isDark();
    this.font = getComputedStyle(this.canvas).fontFamily;
  }

  /** Turn so that a visitor and the mountain can both be seen. */
  face(from) {
    const way = arc(from, MOUNTAIN, 10);
    const [lon, lat] = way[Math.floor(way.length / 2)];
    this.to = { lon, lat: Math.max(-34, Math.min(34, lat * 0.6 - 16)) };
  }

  grab(dx, dy) {
    this.look.lon = turned(this.look.lon - (dx / this.r) * 60);
    this.look.lat = Math.max(-70, Math.min(70, this.look.lat + (dy / this.r) * 60));
    this.to = { ...this.look };
  }

  /** Where a vector is on the screen: x, y, and how much it looks at us. */
  see([a, b, c], up = 1) {
    const { sl, cl, sp, cp } = this.eye;
    const x = a * cl - c * sl;
    const z = a * sl + c * cl;
    return [this.x + x * this.r * up, this.y - (b * cp - z * sp) * this.r * up, (b * sp + z * cp) * up];
  }

  /** What is under the pointer. */
  at(px, py) {
    const [x, y] = [(px - this.x) / this.r, (this.y - py) / this.r];
    const d = 1 - x * x - y * y;
    if (d < 0) return null;
    const z = Math.sqrt(d);
    const { sp, cp } = this.eye;
    const b = y * cp + z * sp;
    return { lat: Math.asin(b) / rad, lon: turned(this.look.lon + Math.atan2(x, z * cp - y * sp) / rad) };
  }

  way(a, b) {
    const key = `${a.lat},${a.lon},${b.id}`;
    if (!this.ways.has(key)) {
      if (this.ways.size > 200) this.ways.clear();
      this.ways.set(key, arc(a, b, 56).map(([lon, lat]) => vec({ lon, lat })));
    }
    return this.ways.get(key);
  }

  /** A way above the ground. `k` is where the question is now, 0 to 1. */
  fly(a, b, color, k, { width = 1.6, base = 0.3, size = 3.4 } = {}) {
    const { g } = this;
    const list = this.way(a, b);
    const n = list.length - 1;
    const far = Math.acos(Math.max(-1, Math.min(1, list[0][0] * list[n][0] + list[0][1] * list[n][1] + list[0][2] * list[n][2]))) / Math.PI;
    const up = (t) => 1 + (0.015 + far * 0.42) * Math.sin(Math.PI * t);
    const hidden = ([x, y, z]) => z < 0 && Math.hypot(x - this.x, y - this.y) < this.r;
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    let last = this.see(list[0], up(0));
    for (let i = 1; i <= n; i++) {
      const p = this.see(list[i], up(i / n));
      if (!hidden(p) || !hidden(last)) {
        const near = k === undefined ? 0 : Math.max(0, 1 - Math.abs(i / n - k) * 7);
        g.globalAlpha = base + near * (1 - base);
        g.beginPath();
        g.moveTo(last[0], last[1]);
        g.lineTo(p[0], p[1]);
        g.stroke();
      }
      last = p;
    }
    g.globalAlpha = 1;
    if (k === undefined) return;
    const i = Math.min(n - 1, Math.floor(k * n));
    const f = k * n - i;
    const p = this.see(list[i].map((v, j) => v + (list[i + 1][j] - v) * f), up(k));
    if (!hidden(p)) this.spot(p, size, color);
  }

  spot([x, y], r, color, alpha = 1) {
    const { g } = this;
    g.fillStyle = color;
    g.globalAlpha = alpha * 0.22;
    g.beginPath();
    g.arc(x, y, r * 2.6, 0, 7);
    g.fill();
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.globalAlpha = 1;
  }

  word(text, [x, y, z], up = false) {
    if (z < 0) return;
    const { g } = this;
    g.font = `560 ${this.w < 460 ? 12 : 14}px ${this.font}`;
    const w = g.measureText(text).width;
    const left = Math.max(w / 2 + 14, Math.min(this.w - w / 2 - 14, x));
    const top = up ? y - 24 : y + 24;
    g.globalAlpha = 0.86;
    g.fillStyle = this.c.card;
    g.beginPath();
    g.roundRect(left - w / 2 - 7, top - 12, w + 14, 24, 6);
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = this.c.ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, left, top + 0.5);
  }

  /** `race`: { from, name, t }, with t in real milliseconds since somebody pressed Enter. */
  draw(now, race) {
    if (!this.w) return;
    if (!this.c) this.colors();
    const { g, c, r, x, y, look, dark } = this;
    const step = Math.min(60, now - (this.before ?? now));
    this.before = now;
    const ease = calm() ? 1 : 1 - Math.exp(-step / 650);
    look.lon = turned(look.lon + turned(this.to.lon - look.lon) * ease);
    look.lat += (this.to.lat - look.lat) * ease;
    this.eye = { sl: Math.sin(look.lon * rad), cl: Math.cos(look.lon * rad), sp: Math.sin(look.lat * rad), cp: Math.cos(look.lat * rad) };
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);

    // The air around it, and the ball: light from above, as everywhere in the theme.
    const air = g.createRadialGradient(x, y - r * 0.12, r * 0.86, x, y - r * 0.05, r * 1.16);
    air.addColorStop(0, c.ink);
    air.addColorStop(1, 'transparent');
    g.globalAlpha = dark ? 0.2 : 0.1;
    g.fillStyle = air;
    g.fillRect(0, 0, this.w, this.h);
    g.globalAlpha = 1;
    const ball = g.createRadialGradient(x - r * 0.25, y - r * 0.75, 0, x, y, r * 1.25);
    ball.addColorStop(0, dark ? c.muted : c.card);
    ball.addColorStop(0.55, c.card);
    ball.addColorStop(1, dark ? c.paper : c.muted);
    g.fillStyle = ball;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    const rim = g.createLinearGradient(0, y - r, 0, y + r);
    rim.addColorStop(0, c.ink);
    rim.addColorStop(0.75, 'transparent');
    g.strokeStyle = rim;
    g.lineWidth = 1.4;
    g.globalAlpha = dark ? 0.75 : 0.35;
    g.stroke();

    // The land, brighter where it is day now.
    const s = vec(sun(Date.now()));
    const tones = [[], [], [], [], [], []];
    for (const p of this.land) {
      const q = this.see(p);
      if (q[2] < 0.02) continue;
      const day = Math.max(0, Math.min(1, (p[0] * s[0] + p[1] * s[1] + p[2] * s[2]) * 2.4 + 0.35));
      tones[Math.min(5, Math.floor((0.3 + 0.7 * day) * (0.35 + 0.65 * Math.min(1, q[2] * 1.7)) * 6))].push(q);
    }
    const size = Math.max(1.3, r / 185);
    g.fillStyle = c.ink;
    tones.forEach((list, i) => {
      g.globalAlpha = (i + 1) / 6.6;
      g.beginPath();
      for (const [px, py, z] of list) g.rect(px - size / 2, py - size / 2, size, size * (0.5 + 0.5 * z));
      g.fill();
    });
    g.globalAlpha = 1;

    for (const p of this.colos) {
      const q = this.see(p);
      if (q[2] > 0) this.spot(q, Math.max(1.5, r / 170), c.near, 0.4 + 0.6 * q[2]);
    }

    if (!calm() && this.small.length < 9 && Math.random() < 0.09) this.small.push({ from: cities[Math.floor(Math.random() * cities.length)], start: now });
    this.small = this.small.filter((v) => now - v.start < 1500);
    for (const v of this.small) {
      const q = this.see(vec(v.from));
      const k = (now - v.start) / 1500;
      if (q[2] < 0) continue;
      g.strokeStyle = c.near;
      g.globalAlpha = (1 - k) * 0.8;
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(q[0], q[1], 3 + k * 15, 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    }

    if (race) {
      const { from, t } = race;
      const near = nearest(from);
      const run = (length) => {
        if (t >= length) return undefined;
        const p = ((t / length) * 3) % 1;
        return p < 0.5 ? p * 2 : 2 - p * 2;
      };
      this.fly(from, MOUNTAIN, c.far, run(wait(from, false)), { width: 2, base: 0.42, size: 4.4 });
      this.fly(from, near, c.near, run(wait(from, true)), { width: 2.4, base: 0.9, size: 4 });
      const me = this.see(vec(from));
      this.spot(me, 4.5, c.ink);
      const done = t - wait(from, true);
      if (done > 0 && done < 90 && !calm()) {
        g.strokeStyle = c.near;
        g.globalAlpha = 1 - done / 90;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(me[0], me[1], 6 + done / 1.6, 0, 7);
        g.stroke();
        g.globalAlpha = 1;
      }
      this.word(done > 0 ? `${race.name}: ${Math.round(wait(from, true))} ms` : race.name, me, me[1] < y);
    }
    const home = this.see(this.home);
    if (home[2] > 0) this.spot(home, Math.max(4.5, r / 60), c.far);
    this.word('the observatory', home);
  }
}
