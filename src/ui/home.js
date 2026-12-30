import { h, svg, calm } from './dom.js';
import { PlanetMap } from './planet.js';
import { cities, colos, MOUNTAIN, nearest, roundTrip, LAST_MILE, km } from '../sim/geo.js';
import { parts, lessons } from '../content/curriculum.js';
import { progress } from './progress.js';
import { constellation, pairs } from './sky.js';
import { stage } from './stage.js';
import { perform } from './runner.js';
import { CHECKED, facts } from '../../facts/facts.js';

export const homePage = () => h('.home', poster(), demo(), sky(), rooms(), honest());

/** A real step of a real lesson, small enough to understand without having read anything. */
function demo() {
  const right = stage();
  const said = h('p.quiet', { 'aria-live': 'polite' });
  let path = null;
  const WORDS = {
    '/photo?id=carina': 'Cloudflare does not know what this is. It could be different for everybody. So it asks the mountain, every single time, and the cable is full.',
    '/photos/carina.jpg': 'The name ends in .jpg. Cloudflare takes that as a file that is the same for everybody, and keeps a copy in every city that has asked.',
  };
  const buttons = Object.keys(WORDS).map((p) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => set(p) }, p));
  const set = async (p, still) => {
    path = p;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === p)));
    said.textContent = WORDS[p];
    right.busy(true);
    const result = await perform({ kind: 'step', lesson: 'cache', step: 1, knobs: { path: p } });
    right.busy(false);
    if (result.ok && path === p) right.show(result, { still });
  };
  right.reset({ views: ['planet', 'journey'], seconds: 7 });
  const el = h('section.demo', h('.wrap.wide', h('.words',
    h('h2', 'Change one thing. See what the planet does.'),
    h('p', 'A photo of the Carina Nebula is suddenly famous. Forty people want to see it at the same moment, and there is one cable up to the mountain. Both addresses lead to the same photo.'),
    h('.seg', { role: 'group', 'aria-label': 'The address of the photo' }, buttons), said,
    h('p', 'Every lesson works like this. You feel a problem, you fix it in real code, you see what it costs, and then you try to break it. ', h('a', { href: '#cache' }, 'This one is from “The photo everyone wants”.'))), right.el));
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    watch.disconnect();
    if (!path) set('/photo?id=carina');
  }, { threshold: 0.25 }).observe(el);
  return el;
}

/** Eight constellations: the way from the first question to a site that runs for real. */
function sky() {
  const next = progress.next();
  const begun = lessons.some((l) => progress.part(l.id));
  return h('section.heaven', pairs(h('.wrap.wide',
    h('h2', 'From “what is a server?” to the night when everything happens at once'),
    h('p.lead', `${lessons.length} lessons in ${parts.length === 9 ? 'nine' : parts.length} constellations. Each is about seven minutes long, and each belongs to the same story: a small observatory in the desert that the whole world wants to visit.`),
    h('ol.constellations', parts.map((p) => h('li', constellation(p), h('h3', p.title), h('p', p.say)))),
    h('p', h('a.btn', { href: begun && next ? `#${next.id}` : '#lessons' }, begun && next ? `Go on with “${next.title}”` : 'See the lessons')))));
}

const rooms = () => h('section.rooms', h('.wrap', h('h2', 'When you do not need a lesson'), h('dl',
  [['atlas', 'Atlas', 'Everything that Cloudflare offers, in plain words: what it is, when you would want it, what it replaces, and when to leave it alone.'],
    ['errors', 'Errors', 'You see “522” on your screen, and people are waiting. Cause it here on purpose, watch what happens, and see how it is repaired.'],
    ['security', 'Security', 'One night, one stranger with a language model, eight walls. And what can happen to a site today: 28 things, and who stops each of them.'],
    ['playground', 'Playground', 'An empty planet, a Worker, and every tool from the lessons. Build your own night, and send somebody the link.'],
    ['mentor', 'Mentor', 'Claude Code as somebody to ask: it puts your own project on the planet, breaks it, repairs it, and tells you what it costs.']]
    .map(([id, name, say]) => h('div', h('dt', h('a', { href: `#${id}` }, name)), h('dd', say))))));

const honest = () => h('section.honest', h('.wrap',
  h('h2', 'What is real here, and what is not'),
  h('.pair',
    h('div', h('h3', 'Real'), h('ul',
      h('li', 'The code. What you write is JavaScript for Cloudflare Workers, and it runs, here in your browser.'),
      h('li', 'The settings. The `wrangler.jsonc` and the Terraform files work on a real account.'.replaceAll('`', '')),
      h('li', 'The rules, limits and prices. ', h('a', { href: '#facts' }, `All ${Object.keys(facts).length} numbers`), ` lead to the page of Cloudflare’s documentation that says so. Last compared on ${new Date(`${CHECKED}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`))),
    h('div', h('h3', 'Made up'), h('ul',
      h('li', 'The planet. Distances are right, but the network between them is a model. Real networks are less regular, and more surprising.'),
      h('li', 'The time. A night takes a few seconds, and the same night always goes the same way.'),
      h('li', 'The language model. It follows simple rules, so that lessons about it are not a matter of luck.'))))));

export function poster() {
  const canvas = h('canvas', { 'aria-label': 'A map of the world. Press a place to ask the observatory for a page from there.', role: 'img' });
  const out = h('output', { 'aria-live': 'polite' });
  const hint = h('p.hint', 'Press anywhere on the planet to open the observatory’s site from there.');
  let through = false;
  const buttons = [['Straight there', false], ['Through Cloudflare', true]].map(([text, v]) =>
    h('button', { type: 'button', 'aria-pressed': String(v === through), onclick: () => set(v) }, text));

  const flights = [];
  let averages = { direct: [], near: [] };
  const wait = (from) => 3 * (roundTrip(from, through ? nearest(from) : MOUNTAIN) + LAST_MILE);
  const show = () => {
    const all = cities.map(wait);
    const avg = all.reduce((a, b) => a + b, 0) / all.length;
    out.replaceChildren(String(Math.round(avg)), h('small', ' ms', h('span.wide', ' on average')));
  };
  const set = (v) => {
    through = v;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String((i === 1) === v)));
    flights.length = 0;
    show();
  };

  const el = h('section.poster',
    h('.lens', canvas),
    h('.reading', h('.line', h('.seg', { role: 'group', 'aria-label': 'How visitors reach the site' }, buttons), out), hint),
    ridges(),
    h('.words', h('.wrap',
      h('h1', 'Lenticular'),
      h('p.lead', 'Learn Cloudflare by running a small observatory on a simulated planet. You write the code. The planet shows you what it does.'),
      h('.row', h('a.btn.hot', { href: '#request' }, 'Start with the first night'), h('a.btn', { href: '#lessons' }, 'See all lessons')))));

  const map = new PlanetMap(canvas, { plates: 3 });
  let running = true;
  let next = 0;
  let last = 0;

  const launch = (from, mine) => {
    const to = through ? nearest(from) : MOUNTAIN;
    const ms = wait(from);
    flights.push({ from, to, ms, start: performance.now(), length: 500 + ms * 3.2, mine });
    if (mine) {
      const where = from.name ?? 'From that spot';
      hint.textContent = through
        ? `${where}: ${Math.round(ms)} ms. The nearest data center is in ${to.name}, ${Math.round(km(from, to)).toLocaleString('en')} km away.`
        : `${where}: ${Math.round(ms)} ms. The mountain is ${Math.round(km(from, to)).toLocaleString('en')} km away, and the question has to go there three times.`;
    }
  };

  const draw = (now) => {
    if (!running) return;
    if (!el.isConnected) return void (running = false);
    if (map.ctx && map.box) {
      map.setTime(Date.now());
      map.begin();
      const c = map.c;
      if (through) for (const p of colos) (map.dot(p, 4, c.sea), map.dot(p, 2.5, c.near));
      map.dome(MOUNTAIN, Math.max(5, map.box.w / 130), { label: map.box.w > 520 ? 'the observatory' : '' });
      if (!calm() && now > next && now - last > 90) {
        launch(cities[Math.floor(Math.random() * cities.length)]);
        next = now + 260 + Math.random() * 380;
        last = now;
      }
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        const k = (now - f.start) / f.length;
        if (k >= 1.25) {
          flights.splice(i, 1);
          continue;
        }
        const color = through ? c.near : c.far;
        map.dot(f.from, f.mine ? 5 : 3, color, { ring: true, alpha: 1 - k * 0.6 });
        if (f.mine) map.line(f.from, f.to, color, { alpha: 0.35 * (1.25 - k) });
        // Three round trips: connect, agree on a secret, ask.
        const leg = Math.min(2.999, k * 3);
        const p = leg % 1;
        if (k < 1) map.comet(f.from, f.to, p < 0.5 ? p * 2 : 2 - p * 2, color, { size: f.mine ? 3.6 : 2.4, tail: p < 0.5 ? 0.3 : 0 });
        if (f.mine && k > 0.9) {
          const [x, y] = map.xy(f.from.lon, f.from.lat);
          map.label(`${Math.round(f.ms)} ms`, x, y - 8, { bold: true, size: 14, color });
        }
      }
    }
    requestAnimationFrame(draw);
  };

  canvas.addEventListener('click', (e) => {
    const box = canvas.getBoundingClientRect();
    const p = map.lonlat(e.clientX - box.left, e.clientY - box.top);
    if (!p) return;
    const city = cities.find((c) => km(c, p) < 700);
    launch(city ?? { ...p, id: `${p.lon.toFixed(1)},${p.lat.toFixed(1)}`, name: null }, true);
  });
  new ResizeObserver(() => map.resize()).observe(canvas);
  const theme = new MutationObserver(() => (map.base = null));
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  map.ready().then(() => {
    map.resize();
    show();
    requestAnimationFrame(draw);
  });
  return el;
}

/** Three ridges and a dome, cut like paper. */
function ridges() {
  return svg('svg', { class: 'ridges', viewBox: '0 0 1200 540', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' },
    svg('path', { d: 'M0 210 90 172 170 196 280 120 352 158 430 134 540 190 640 150 742 176 850 98 930 140 1010 112 1100 168 1200 130V540H0z', fill: 'var(--ridge-1)' }),
    svg('path', { d: 'M0 290 120 238 220 268 330 206 450 262 560 236 690 280 800 214 880 168 948 160 1010 166 1080 214 1200 262V540H0z', fill: 'var(--ridge-2)' }),
    // the observatory on the second ridge
    svg('g', { transform: 'translate(944 162)' },
      svg('path', { d: 'M-34 2h68v-22h-68z', fill: 'var(--ridge-3)' }),
      svg('path', { d: 'M-31-20a31 31 0 0 1 62 0z', fill: '#F7F6FB' }),
      svg('path', { d: 'M4-20-1-50a31 31 0 0 1 14 2l3 28z', fill: 'var(--ridge-3)' }),
      svg('path', { d: 'M-5-6h10v8H-5z', fill: 'var(--sky-6)' })),
    svg('path', { d: 'M0 372 160 320 300 350 470 306 640 356 800 318 960 352 1090 316 1200 344V540H0z', fill: 'var(--ridge-3)' }));
}
