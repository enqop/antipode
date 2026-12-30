import { ButtonLink, Card, cn, RollingNumber, ToggleGroup } from '@enqop/livery';
import { useEffect, useRef, useState } from 'react';
import { CHECKED, facts } from '../../facts/facts.js';
import { lessons, parts } from '../content/curriculum.js';
import { world } from '../content/diagrams.js';
import { cities, colos, km, LAST_MILE, MOUNTAIN, nearest, roundTrip } from '../sim/geo.js';
import { Diagram } from './diagram';
import { calm, onMode } from './dom.js';
import { PlanetMap } from './planet.js';
import { progress } from './progress.js';
import { ridges } from './ridges.js';
import { perform } from './runner.js';
import { Stage, useStage } from './stage';

const BAND = 'page py-14 lg:py-22';
export const HomePage = () => <><Poster /><Everything /><Demo /><Rooms /><Honest /></>;

// --------------------------------------------------------------- the poster ---

const wait = (from: any, through: boolean) => 3 * (roundTrip(from, through ? nearest(from) : MOUNTAIN) + LAST_MILE);

function Poster() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ through: false, flights: [] as any[] });
  const [through, set] = useState(false);
  const [hint, say] = useState('Press anywhere on the planet to open the observatory’s site from there.');
  const average = Math.round(cities.reduce((n: number, c: any) => n + wait(c, through), 0) / cities.length);
  const launch = useRef<(from: any, mine?: boolean) => void>(() => {});

  launch.current = (from, mine) => {
    const to = through ? nearest(from) : MOUNTAIN;
    const ms = wait(from, through);
    now.current.flights.push({ from, to, ms, start: performance.now(), length: 500 + ms * 3.2, mine });
    if (!mine) return;
    const far = `${Math.round(km(from, to)).toLocaleString('en')} km away`;
    say(`${from.name ?? 'From that spot'}: ${Math.round(ms)} ms. ${through ? `The nearest data center is in ${to.name}, ${far}.` : `The mountain is ${far}, and the question has to go there three times.`}`);
  };

  useEffect(() => {
    const map: any = new PlanetMap(canvas.current!, { plates: 3 });
    let frame = 0;
    let next = 0;
    let last = 0;
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      if (!map.ctx || !map.box) return;
      const { through, flights } = now.current;
      map.setTime(Date.now());
      map.begin();
      const c = map.c;
      if (through) for (const p of colos) (map.dot(p, 4, c.sea), map.dot(p, 2.5, c.near));
      map.dome(MOUNTAIN, Math.max(5, map.box.w / 130), { label: map.box.w > 520 ? 'the observatory' : '' });
      if (!calm() && t > next && t - last > 90) {
        launch.current(cities[Math.floor(Math.random() * cities.length)]);
        next = t + 260 + Math.random() * 380;
        last = t;
      }
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        const k = (t - f.start) / f.length;
        if (k >= 1.25) {
          flights.splice(i, 1);
          continue;
        }
        const color = through ? c.near : c.far;
        map.dot(f.from, f.mine ? 5 : 3, color, { ring: true, alpha: 1 - k * 0.6 });
        if (f.mine) map.line(f.from, f.to, color, { alpha: 0.35 * (1.25 - k) });
        // Three round trips: connect, agree on a secret, ask.
        const p = Math.min(2.999, k * 3) % 1;
        if (k < 1) map.comet(f.from, f.to, p < 0.5 ? p * 2 : 2 - p * 2, color, { size: f.mine ? 3.6 : 2.4, tail: p < 0.5 ? 0.3 : 0 });
        if (f.mine && k > 0.9) {
          const [x, y] = map.xy(f.from.lon, f.from.lat);
          map.label(`${Math.round(f.ms)} ms`, x, y - 8, { bold: true, size: 14, color });
        }
      }
    };
    const fit = new ResizeObserver(() => map.resize());
    fit.observe(canvas.current!);
    const deaf = onMode(() => (map.base = null));
    const press = (e: MouseEvent) => {
      const box = canvas.current!.getBoundingClientRect();
      const p = map.lonlat(e.clientX - box.left, e.clientY - box.top);
      if (!p) return;
      launch.current(cities.find((c: any) => km(c, p) < 700) ?? { ...p, id: `${p.lon.toFixed(1)},${p.lat.toFixed(1)}`, name: null }, true);
    };
    canvas.current!.addEventListener('click', press);
    let gone = false;
    map.ready().then(() => {
      if (gone) return;
      map.resize();
      frame = requestAnimationFrame(draw);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      fit.disconnect();
      deaf();
    };
  }, []);

  return (
    <section className="poster">
      <div className="globe"><canvas ref={canvas} role="img" aria-label="A map of the world. Press a place to ask the observatory for a page from there." /></div>
      <Card className="mx-auto w-fit max-w-[calc(100%-1rem)] p-1.5 shadow-overlay sm:-mt-10">
        <div className="flex items-center justify-between gap-3">
          <ToggleGroup label="How visitors reach the site" value={through ? 'near' : 'far'} onValueChange={(v) => {
            now.current = { through: v === 'near', flights: [] };
            set(v === 'near');
          }} items={[{ value: 'far', label: 'Straight there' }, { value: 'near', label: 'Through Cloudflare' }]} />
          <output className="type-subheading whitespace-nowrap pe-4"><RollingNumber value={average} /> ms<span className="type-small max-sm:sr-only font-sans text-muted-foreground"> on average</span></output>
        </div>
        <p className="type-small w-0 min-w-full px-3 pt-2 pb-1.5 text-muted-foreground min-h-[3.4em]">{hint}</p>
      </Card>
      <div ref={(el) => void el?.replaceChildren(ridges())} />
      <div className="words"><div className="page">
        <h1 className="type-display">Antipode</h1>
        <p className="type-lead mt-4 max-w-[38ch]">Learn Cloudflare by running a small observatory on a simulated planet. You write the code. The planet shows you what it does.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink size="lg" href="#request">Start with the first night</ButtonLink>
          <ButtonLink size="lg" variant="outline" href="#lessons">See all lessons</ButtonLink>
        </div>
      </div></div>
    </section>
  );
}

// ----------------------------------------------------------------- the rest ---

const WORDS: Record<string, string> = {
  '/photo?id=carina': 'Cloudflare does not know what this is. It could be different for everybody. So it asks the mountain, every single time, and the cable is full.',
  '/photos/carina.jpg': 'The name ends in .jpg. Cloudflare takes that as a file that is the same for everybody, and keeps a copy in every city that has asked.',
};

/** A real step of a real lesson, small enough to understand without having read anything. */
function Demo() {
  const stage = useStage({ views: ['planet', 'journey'], seconds: 7 });
  const [path, choose] = useState<string>();
  const el = useRef<HTMLElement>(null);
  const turn = useRef(0);
  const set = async (p: string) => {
    const mine = ++turn.current;
    choose(p);
    stage.busy(true);
    const result = await perform({ kind: 'step', lesson: 'cache', step: 1, knobs: { path: p } });
    if (mine === turn.current && result.ok) stage.show(result);
  };
  useEffect(() => {
    const watch = new IntersectionObserver((seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      watch.disconnect();
      if (!turn.current) set('/photo?id=carina');
    }, { threshold: 0.25 });
    watch.observe(el.current!);
    return () => (watch.disconnect(), void (turn.current = -1e9));
  }, []);
  return (
    <section ref={el} className={cn(BAND, 'grid grid-cols-1 items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]')}>
      <div className="flex flex-col items-start gap-5">
        <h2 className="type-title">Change one thing. See what the planet does.</h2>
        <p>A photo of the Carina Nebula is suddenly famous. Forty people want to see it at the same moment, and there is one cable up to the mountain. Both addresses lead to the same photo.</p>
        <ToggleGroup label="The address of the photo" value={path ?? ''} onValueChange={set} items={Object.keys(WORDS).map((value) => ({ value, label: value }))} className="font-mono max-[26rem]:flex-col max-[26rem]:rounded-field max-[26rem]:[&>button]:w-full" />
        <p aria-live="polite" className="text-muted-foreground lg:min-h-[6.2em]">{path && WORDS[path]}</p>
        <p>Every lesson works like this. You feel a problem, you fix it in real code, you see what it costs, and then you try to break it. <a className="link" href="#cache">This one is from “The photo everyone wants”.</a></p>
      </div>
      <Stage of={stage.state} />
    </section>
  );
}

/** One map of everything, and nine ways through it: the chapters. */
function Everything() {
  const next = progress.next();
  const begun = next && lessons.some((l) => progress.part(l.id));
  const [way, go] = useState(0);
  const p = parts[way];
  const first = lessons.find((l) => l.part === p.id)!;
  return (
    <section className="border-separator border-y bg-card"><div className={BAND}>
      <h2 className="type-title max-w-[28ch]">How it all connects</h2>
      <p className="type-lead measure mt-4 mb-8 text-muted-foreground">One request can meet all of these. {lessons.length} lessons in nine chapters go through the map, from “what is a server?” to the night when everything happens at once.</p>
      <Diagram as="h3" of={world} title={p.title} names={Object.fromEntries(parts.map((x, i) => [x.id, `${i + 1}. ${x.title}`]))} way={way} onWay={go}>
        <ButtonLink variant="link" href={`#${first.id}`}>The first lesson about it: {first.title}</ButtonLink>
      </Diagram>
      <div className="mt-8"><ButtonLink variant="outline" href={begun ? `#${next.id}` : '#lessons'}>{begun ? `Go on with “${next.title}”` : 'See all lessons'}</ButtonLink></div>
    </div></section>
  );
}

const ROOMS = [
  ['atlas', 'Atlas', 'Everything that Cloudflare offers, in plain words: what it is, when you would want it, what it replaces, and when to leave it alone.'],
  ['errors', 'Errors', 'You see “522” on your screen, and people are waiting. Cause it here on purpose, watch what happens, and see how it is repaired.'],
  ['security', 'Security', 'One night, one stranger with a language model, eight walls. And what can happen to a site today: 28 things, and who stops each of them.'],
  ['playground', 'Playground', 'An empty planet, a Worker, and every tool from the lessons. Build your own night, and send somebody the link.'],
  ['mentor', 'Mentor', 'Claude Code as somebody to ask: it puts your own project on the planet, breaks it, repairs it, and tells you what it costs.'],
];
const Rooms = () => (
  <section className={cn(BAND, 'pb-0 lg:pb-0')}>
    <h2 className="type-title">When you do not need a lesson</h2>
    <ul className="mt-8">
      {ROOMS.map(([id, name, say]) => (
        <li key={id} className="grid grid-cols-1 items-baseline gap-x-8 gap-y-1 border-separator border-t py-5 sm:grid-cols-[minmax(9rem,1fr)_3fr]">
          <a className="type-heading link w-fit" href={`#${id}`}>{name}</a><p className="measure">{say}</p>
        </li>
      ))}
    </ul>
  </section>
);

const Honest = () => (
  <section className={BAND}>
    <h2 className="type-title">What is real here, and what is not</h2>
    <div className="mt-7 grid grid-cols-1 gap-10 md:grid-cols-2">
      <div>
        <h3 className="type-subheading mb-3">Real</h3>
        <ul className="bullets">
          <li>The code. What you write is JavaScript for Cloudflare Workers, and it runs, here in your browser.</li>
          <li>The settings. The wrangler.jsonc and the Terraform files work on a real account.</li>
          <li>The rules, limits and prices. <a href="#facts">All {Object.keys(facts).length} numbers</a> lead to the page of Cloudflare’s documentation that says so. Last compared on {new Date(`${CHECKED}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</li>
        </ul>
      </div>
      <div>
        <h3 className="type-subheading mb-3">Made up</h3>
        <ul className="bullets">
          <li>The planet. Distances are right, but the network between them is a model. Real networks are less regular, and more surprising.</li>
          <li>The time. A night takes a few seconds, and the same night always goes the same way.</li>
          <li>The language model. It follows simple rules, so that lessons about it are not a matter of luck.</li>
        </ul>
      </div>
    </div>
  </section>
);
