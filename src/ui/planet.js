// The planet as a lens: the whole Earth in an ellipse (Mollweide's projection,
// where a square centimeter is the same number of square kilometers everywhere),
// engraved with horizontal lines, with the night drawn in the three steps that
// astronomers wait through every evening: civil, nautical, astronomical twilight.

import { arc, sun, place } from '../sim/geo.js';

const rad = Math.PI / 180;
const CENTER = -20; // the longitude in the middle, so that Chile is not at the edge

/** Mollweide's angle for every half degree of latitude. */
const THETA = Array.from({ length: 361 }, (_, i) => {
  const lat = (i / 2 - 90) * rad;
  if (Math.abs(Math.abs(lat) - Math.PI / 2) < 1e-9) return lat;
  let t = lat;
  for (let k = 0; k < 40; k++) t -= (2 * t + Math.sin(2 * t) - Math.PI * Math.sin(lat)) / (2 + 2 * Math.cos(2 * t));
  return t;
});
const theta = (lat) => {
  const i = (Math.max(-90, Math.min(90, lat)) + 90) * 2;
  const a = Math.floor(i);
  return a >= 360 ? THETA[360] : THETA[a] + (THETA[a + 1] - THETA[a]) * (i - a);
};

let land;
export const loadLand = () => (land ??= fetch(new URL('../../assets/land.json', import.meta.url)).then((r) => r.json()));

export class PlanetMap {
  /** `box` is where the ellipse goes: { x, y, w } in CSS pixels; its height is half its width. */
  constructor(canvas, { center = CENTER, plates = 2, camera } = {}) {
    this.camera = camera; // { lon, lat, zoom } to look at one part of the world
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.center = center;
    this.plates = plates;
    this.shapes = [];
    this.when = Date.now();
  }

  async ready() {
    this.shapes = await loadLand();
    return this;
  }

  colors() {
    // A color can be one thing by day and another by night. The browser picks when it is somebody's color, so it is ours for a moment.
    const { style } = this.canvas;
    const v = (n) => {
      style.color = `var(${n})`;
      return getComputedStyle(this.canvas).color;
    };
    return (this.c = {
      sea: v('--map-sea'), land: v('--map-land'), night: v('--map-night'), rim: v('--map-rim'), plate: v('--map-plate'), plate2: v('--map-plate-2'),
      far: v('--far'), near: v('--near'), code: v('--code'), ink: v('--ink'), paper: v('--card'), dot: v('--map-dot'), label: v('--map-label'), halo: v('--map-sea'), good: v('--good'), bad: v('--ember'),
    });
  }

  /** Fit the canvas to its element. Returns false if it has no size yet. */
  resize(box) {
    const { canvas } = this;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    const dpr = Math.min(2.5, globalThis.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    const lift = this.plates * 0.035;
    this.box = box ?? (() => {
      const width = Math.min(w - 8, ((h - 8) * 2) / (1 + lift * 2));
      return { x: (w - width) / 2, y: 4, w: width };
    })();
    if (this.camera) {
      const { lon, lat, zoom } = this.camera;
      this.box = { x: 0, y: 0, w: this.box.w * zoom };
      const [x, y] = this.xy(lon, lat);
      this.box.x = w / 2 - x;
      this.box.y = h / 2 - y;
    }
    this.base = null;
    return true;
  }

  xy(lon, lat) {
    const { x, y, w } = this.box;
    const l = ((((lon - this.center + 180) % 360) + 360) % 360) - 180;
    return this.#at(l, lat, x, y, w);
  }
  #at(l, lat, x, y, w) {
    const t = theta(lat);
    return [x + w / 2 + (l / 180) * (w / 2) * Math.cos(t), y + w / 4 - (w / 4) * Math.sin(t)];
  }
  /** The place under a point, or null outside the ellipse. */
  lonlat(px, py) {
    const { x, y, w } = this.box;
    const s = (y + w / 4 - py) / (w / 4);
    if (Math.abs(s) >= 1) return null;
    const t = Math.asin(s);
    const l = ((px - x - w / 2) / ((w / 2) * Math.cos(t))) * 180;
    if (Math.abs(l) > 180) return null;
    return { lon: ((((l + this.center + 180) % 360) + 360) % 360) - 180, lat: Math.asin((2 * t + Math.sin(2 * t)) / Math.PI) / rad };
  }

  #ellipse(c, dy = 0, squeeze = 1) {
    const { x, y, w } = this.box;
    c.beginPath();
    c.ellipse(x + w / 2, y + w / 4 + dy, (w / 2) * squeeze, (w / 4) * (squeeze === 1 ? 1 : squeeze * 0.97), 0, 0, Math.PI * 2);
  }

  /** What does not change between frames, drawn once. */
  #drawBase() {
    const { canvas, dpr, box } = this;
    const c = this.colors();
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const g = layer.getContext('2d');
    g.scale(dpr, dpr);

    // The plates of the cloud, one under the other.
    for (let i = this.plates; i > 0; i--) {
      this.#ellipse(g, box.w * 0.034 * i, 1 - i * 0.045);
      g.fillStyle = i % 2 ? c.plate : c.plate2;
      g.fill();
    }

    this.#ellipse(g);
    g.fillStyle = c.sea;
    g.fill();
    g.save();
    this.#ellipse(g);
    g.clip();

    // Land as an engraver would cut it: lines along the parallels.
    g.beginPath();
    for (const ring of this.shapes) this.#trace(g, ring);
    g.save();
    g.clip('evenodd');
    const step = Math.max(2.4, Math.min(7, box.w / 230));
    g.fillStyle = c.land;
    for (let y = Math.max(box.y, -step); y < Math.min(box.y + box.w / 2, this.h); y += step) g.fillRect(box.x, y, box.w, step * 0.62);
    g.restore();

    this.#drawNight(g, c);
    g.restore();
    this.#ellipse(g);
    g.strokeStyle = c.rim;
    g.lineWidth = 1.25;
    g.stroke();
    this.base = layer;
  }

  #trace(g, ring) {
    let last = null;
    const pts = ring.map(([lon, lat]) => {
      let l = lon - this.center;
      if (last === null) l = ((((l + 180) % 360) + 360) % 360) - 180;
      else {
        while (l - last > 180) l -= 360;
        while (l - last < -180) l += 360;
      }
      last = l;
      return [l, lat];
    });
    const min = Math.min(...pts.map((p) => p[0]));
    const max = Math.max(...pts.map((p) => p[0]));
    const { x, y, w } = this.box;
    for (const shift of [0, 360, -360]) {
      if (min + shift > 180 || max + shift < -180) continue;
      pts.forEach(([l, lat], i) => {
        const [px, py] = this.#at(l + shift, lat, x, y, w);
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
      g.closePath();
    }
  }

  /** Night falls in steps. Each step is one flat tone. */
  #drawNight(g, c) {
    const { box } = this;
    const s = sun(this.when);
    const mid = ((((s.lon + 180 - this.center + 180) % 360) + 360) % 360) - 180; // midnight
    g.fillStyle = c.night;
    const row = 1.5;
    for (const altitude of [-0.8, -6, -12, -18]) {
      g.globalAlpha = 0.17;
      g.beginPath();
      for (let py = Math.max(box.y, 0); py < Math.min(box.y + box.w / 2, this.h); py += row) {
        const t = Math.asin(Math.max(-1, Math.min(1, (box.y + box.w / 4 - py) / (box.w / 4))));
        const lat = Math.asin((2 * t + Math.sin(2 * t)) / Math.PI);
        const k = (Math.sin(altitude * rad) - Math.sin(lat) * Math.sin(s.lat * rad)) / (Math.cos(lat) * Math.cos(s.lat * rad) || 1e-9);
        const half = k <= -1 ? 0 : k >= 1 ? 180 : 180 - Math.acos(k) / rad;
        if (!half) continue;
        const r = (box.w / 2) * Math.cos(t);
        const X = (l) => box.x + box.w / 2 + (l / 180) * r;
        const put = (a, b) => g.rect(X(a), py, X(b) - X(a), row + 0.4);
        const [a, b] = [mid - half, mid + half];
        put(Math.max(-180, a), Math.min(180, b));
        if (a < -180) put(a + 360, 180);
        if (b > 180) put(-180, b - 360);
      }
      g.fill();
    }
    g.globalAlpha = 1;
  }

  setTime(ms) {
    // Redraw the night only when it has moved by about a quarter of a degree.
    if (Math.abs(ms - this.when) < 60_000) return;
    this.when = ms;
    this.base = null;
  }

  begin() {
    if (!this.base) this.#drawBase();
    const { ctx, canvas, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.words = []; // where something is written already
    return ctx;
  }

  /** Points along the way between two places, in pixels, broken where the map ends. */
  path(a, b) {
    const key = `${a.id ?? a.lon},${b.id ?? b.lon}`;
    this.paths ??= new Map();
    if (this.pathsFor !== this.box.w) (this.paths.clear(), (this.pathsFor = this.box.w));
    if (!this.paths.has(key)) {
      this.paths.set(key, arc(a, b, 40).map(([lon, lat]) => this.xy(lon, lat)));
    }
    return this.paths.get(key);
  }

  /** A comet somewhere on its way: `f` from 0 to 1. */
  comet(a, b, f, color, { size = 3, tail = 0.35, alpha = 1 } = {}) {
    const { ctx } = this;
    const pts = this.path(a, b);
    const last = pts.length - 1;
    const at = (q) => {
      const i = Math.max(0, Math.min(last, q * last));
      const k = Math.min(last - 1, Math.floor(i));
      const [p, n] = [pts[k], pts[k + 1]];
      if (Math.abs(n[0] - p[0]) > this.box.w / 3) return i - k < 0.5 ? p : n;
      return [p[0] + (n[0] - p[0]) * (i - k), p[1] + (n[1] - p[1]) * (i - k)];
    };
    const [hx, hy] = at(f);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    const n = 14;
    let [px, py] = [hx, hy];
    for (let i = 1; i <= n; i++) {
      const q = f - (tail * i) / n;
      if (q < 0) break;
      const [x, y] = at(q);
      if (Math.abs(x - px) < this.box.w / 3) {
        ctx.globalAlpha = alpha * (1 - i / n) * 0.75;
        ctx.strokeStyle = color;
        ctx.lineWidth = size * 1.3 * (1 - i / n) + 0.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      [px, py] = [x, y];
    }
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(hx, hy, size, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** The whole way as a thin line. */
  line(a, b, color, { width = 1.2, alpha = 0.5, dash = [] } = {}) {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let last = null;
    for (const [x, y] of this.path(a, b)) {
      if (last === null || Math.abs(x - last) > this.box.w / 3) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      last = x;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** The mountain gets a dome, because that is where the server lives. */
  dome(p, size = 7, { color = this.c.far, label } = {}) {
    const { ctx } = this;
    const [x, y] = this.xy(p.lon, p.lat);
    ctx.fillStyle = color;
    ctx.strokeStyle = this.c.sea;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, size, Math.PI, 0);
    ctx.rect(x - size, y, size * 2, size * 0.7);
    ctx.stroke();
    ctx.fill();
    ctx.strokeStyle = this.c.sea;
    ctx.lineWidth = Math.max(1, size / 5);
    ctx.beginPath();
    ctx.moveTo(x + size * 0.15, y);
    ctx.lineTo(x + size * 0.45, y - size * 0.9);
    ctx.stroke();
    if (label) this.label(label, x, y + size * 0.7 + 3, { below: true });
  }

  dot(p, r, color, { ring = false, alpha = 1 } = {}) {
    const { ctx } = this;
    const [x, y] = this.xy(p.lon, p.lat);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    if (ring) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  cross(p, r, color) {
    const { ctx } = this;
    const [x, y] = this.xy(p.lon, p.lat);
    for (const [width, ink] of [[4.5, this.c.sea], [2, color]]) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r, y + r);
      ctx.moveTo(x + r, y - r);
      ctx.lineTo(x - r, y + r);
      ctx.stroke();
    }
  }

  label(text, x, y, { below = false, color = this.c.label, size = 12, bold = false, align = 'center', polite = false } = {}) {
    const { ctx } = this;
    ctx.font = `${bold ? 700 : 500} ${size}px ${getComputedStyle(this.canvas).fontFamily}`;
    ctx.textAlign = align;
    ctx.textBaseline = below ? 'top' : 'bottom';
    const half = ctx.measureText(text).width / 2;
    const px = align === 'center' ? Math.max(half + 4, Math.min(this.w - half - 4, x)) : x;
    const left = align === 'center' ? px - half : align === 'right' ? px - half * 2 : px;
    const own = [left - 2, below ? y : y - size, left + half * 2 + 2, below ? y + size : y];
    // A number that nobody could read is not worth writing over another one.
    if (polite && this.words.some((b) => own[0] < b[2] && own[2] > b[0] && own[1] < b[3] && own[3] > b[1])) return;
    this.words.push(own);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.c.halo;
    ctx.lineWidth = 3.5;
    ctx.strokeText(text, px, y);
    ctx.fillStyle = color;
    ctx.fillText(text, px, y);
  }
}

export { place };
