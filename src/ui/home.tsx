import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/components/lib/cn';
import { ToggleGroup } from '@/components/ui/toggle-group';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CHECKED, facts } from '../../facts/facts.js';
import { lessons, parts } from '../content/curriculum.js';
import { products } from '../content/atlas.js';
import { errors } from '../content/errors.js';
import { world } from '../content/diagrams.js';
import { calls } from '../content/shift.js';
import { cities, km } from '../sim/geo.js';
import { Diagram } from './diagram';
import { calm, onMode } from './dom.js';
import { Globe, SLOWER, wait } from './globe.js';
import { progress } from './progress.js';
import { perform } from './runner.js';
import { Stage, useStage } from './stage';

const BAND = 'page py-14 lg:py-22';
export const HomePage = () => <><Planet /><Demo /><Everything /><Rooms /><Honest /></>;

// --------------------------------------------------------------- the planet ---

const WHO = ['berlin', 'newyork', 'lagos', 'tokyo', 'london', 'sydney', 'mumbai', 'singapore', 'sanfrancisco', 'nairobi'].map((id) => cities.find((c: any) => c.id === id));
const LONGEST = wait(cities.reduce((a: any, b: any) => (wait(b, false) > wait(a, false) ? b : a)), false);
const REST = 3600; // so long the result stays before the next visitor comes

/** The same question on both ways at once. The numbers and bars move with the picture, so they are written directly. */
function Planet() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const [race, set] = useState<any>({ from: WHO[0], mine: false });
  const [going, go] = useState(() => !calm());
  const now = useRef({ race, going, start: 0 });
  now.current.race = race;
  now.current.going = going;
  const [far, near] = [wait(race.from, false), wait(race.from, true)];
  const name = race.from.name ?? 'this spot';
  const next = progress.next();
  const begun = next && lessons.some((l) => progress.part(l.id));
  const open = calls.length - progress.calls();
  const [to, label] = begun ? [`#${next.id}`, `Go on with “${next.title}”`] : next ? ['#request', 'Start lesson 1'] : open ? ['#shift', 'Take a call of the night shift'] : ['#security', 'Look at the night with eight walls'];

  useEffect(() => {
    const globe: any = new Globe(canvas.current!);
    const el = canvas.current!;
    let frame = 0;
    let shown: any;
    let seen = true;
    const draw = (t: number) => {
      frame = seen ? requestAnimationFrame(draw) : 0;
      const it = now.current;
      if (shown !== it.race) {
        shown = it.race;
        it.start = t + (calm() ? -1e6 : 700); // first it turns, then somebody presses Enter
        globe.face(shown.from);
      }
      const real = Math.max(0, t - it.start) / SLOWER;
      globe.draw(t, { from: shown.from, name: shown.from.name ?? 'You', t: real });
      for (const row of lanes.current?.querySelectorAll<HTMLElement>('[data-ms]') ?? []) {
        const ms = Math.min(real, Number(row.dataset.ms));
        row.querySelector<HTMLElement>('.run')!.style.scale = `${ms / LONGEST} 1`;
        row.querySelector('output')!.textContent = `${Math.round(ms)}`;
        row.classList.toggle('there', real >= Number(row.dataset.ms));
      }
      if (it.going && real * SLOWER > wait(shown.from, false) * SLOWER + REST) {
        set({ from: WHO[(WHO.indexOf(shown.from) + 1) % WHO.length], mine: false });
        shown = it.race;
      }
    };
    const fit = new ResizeObserver(() => globe.resize());
    fit.observe(el);
    const watch = new IntersectionObserver(([x]) => {
      seen = x!.isIntersecting;
      if (seen && !frame && globe.land.length) frame = requestAnimationFrame(draw);
    });
    watch.observe(el);
    const deaf = onMode(() => (globe.c = null));

    let from: { x: number; y: number; far: number } | null = null;
    const spot = (e: PointerEvent) => [e.offsetX, e.offsetY] as const;
    const down = (e: PointerEvent) => {
      const [x, y] = spot(e);
      from = { x, y, far: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const [x, y] = spot(e);
      from.far += Math.abs(x - from.x) + Math.abs(y - from.y);
      if (from.far > 6) globe.grab(x - from.x, y - from.y);
      Object.assign(from, { x, y });
    };
    const up = (e: PointerEvent) => {
      const click = from && from.far <= 6;
      from = null;
      const p = click && globe.at(...spot(e));
      if (p) set({ from: cities.find((c: any) => km(c, p) < 500) ?? { ...p, id: `${p.lon.toFixed(1)},${p.lat.toFixed(1)}`, name: null }, mine: true });
    };
    const lost = () => void (from = null);
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    addEventListener('pointerup', lost);
    addEventListener('pointercancel', lost);
    let gone = false;
    globe.ready().then(() => {
      if (gone) return;
      globe.resize();
      if (!frame) frame = requestAnimationFrame(draw);
    });
    return () => {
      gone = true;
      seen = false;
      cancelAnimationFrame(frame);
      fit.disconnect();
      watch.disconnect();
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', lost);
      removeEventListener('pointercancel', lost);
      deaf();
    };
  }, []);

  const Lane = ({ ms, to, kind }: { ms: number; to: string; kind: string }) => (
    <div data-ms={ms} className={`lane ${kind}`}>
      <span className="type-small">{to}</span>
      <span className="road" aria-hidden="true"><i className="run" /></span>
      <span className="type-figure text-end tabular-nums" aria-hidden="true"><output aria-live="off">0</output><small className="type-small ms-1 text-muted-foreground">ms</small></span>
      <span className="sr-only">{Math.round(ms)} ms</span>
    </div>
  );
  return (
    <section className="planet">
      <div className="page grid items-center lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="relative z-1 pt-10 lg:py-8">
          <h1 className="type-display">Learn Cloudflare on a planet you can break</h1>
          <p className="type-lead mt-5 max-w-[44ch] text-muted-foreground">You run a small observatory in Chile, and the whole world opens its site. You write the code. The planet shows you who waits, what it costs, and who gets in.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink size="lg" href={to} className="h-auto min-h-[calc(var(--control-height)*1.2)] shrink whitespace-normal py-2">{label}<ArrowRight /></ButtonLink>
            <ButtonLink size="lg" variant="outline" href="#lessons">See all {lessons.length} lessons</ButtonLink>
          </div>
          <Welcome next={begun ? next : undefined} />
        </div>
        <div className="ball"><canvas ref={canvas} role="img" aria-label="A globe. Two lines lead from a visitor: a long one to the observatory in Chile, and a short one to the nearest data center." /></div>
      </div>
      <div className="page relative z-1">
        <Card ref={lanes} className="race grid items-center gap-x-10 gap-y-4 p-5 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="type-subheading">Somebody in {name} opens the site</p>
              <p className="type-small mt-1 text-muted-foreground">{Math.round(far / near)} times faster when a copy of the page is already nearby. Press the globe to open it from somewhere else.</p>
            </div>
            {!calm() && <IconButton label={going ? 'Pause' : 'Go on'} icon={going ? <Pause /> : <Play />} onClick={() => go(!going)} />}
          </div>
          <div className="grid gap-2.5">
            <Lane kind="far" to="From the server in Chile" ms={far} />
            <Lane kind="near" to="From a copy nearby, at Cloudflare" ms={near} />
          </div>
        </Card>
      </div>
    </section>
  );
}

/** For somebody who was here before: where they were, and what wants to be asked again. */
function Welcome({ next }: { next?: any }) {
  const [due] = useState(() => progress.due().length);
  const done = progress.done();
  if (!next && !done) return null;
  const p = next && progress.of(next.id);
  const step = next && Math.min((p.at ?? p.reached ?? 0) + 1, p.steps ?? 1);
  return (
    <div className="mt-6 max-w-[44ch] border-separator border-t pt-4">
      <p className="type-label">Welcome back</p>
      <p className="mt-1 text-muted-foreground">
        {done > 0 && <>{done} of {lessons.length} lessons are done. </>}
        {next && <>You were at <a className="link" href={`#${next.id}/${step - 1}`}>step {step} of {p.steps ?? 1}</a>. </>}
        {due > 0 && <><a className="link" href="#lessons">{due === 1 ? 'One question' : `${due} questions`} from earlier</a> {due === 1 ? 'waits' : 'wait'} for you.</>}
      </p>
    </div>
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
        <p>A photo of the Carina Nebula is suddenly famous. Forty people want to see it at the same moment, and there is one cable up to the mountain. Both addresses lead to the same photo. <strong>Press the other one.</strong></p>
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
  const [way, go] = useState(0);
  const p = parts[way];
  const first = lessons.find((l) => l.part === p.id)!;
  return (
    <section className="border-separator border-y bg-card"><div className={BAND}>
      <h2 className="type-title max-w-[28ch]">How it all connects</h2>
      <p className="type-lead measure mt-4 mb-8 text-muted-foreground">One request can meet all of these. {lessons.length} lessons in nine chapters go through the map, from “what is a server?” to the night when everything happens at once.</p>
      <Diagram as="h3" of={world} title={p.title} names={Object.fromEntries(parts.map((x, i) => [x.id, `${i + 1}. ${x.title}`]))} way={way} onWay={go}>
        <ButtonLink variant="link" href={`#${first.id}`} className="h-auto min-w-0 shrink whitespace-normal text-start">The first lesson about it: {first.title}</ButtonLink>
      </Diagram>
    </div></section>
  );
}

const NIGHT = `10 people from everywhere open /
at 1s, Kenji from Tokyo opens /stars
at 10s, D1 breaks
at 20s, everything is purged`;

/** A room is a card with a piece of what is inside. */
const Room = ({ id, name, say, children }: { id: string; name: string; say: string; children: React.ReactNode }) => (
  <li>
    <a href={`#${id}`} className="pressable group block h-full rounded-surface">
      <Card className="h-full gap-0 overflow-hidden p-0">
        <div aria-hidden="true" className="room">{children}</div>
        <div className="border-separator border-t p-5">
          <h3 className="type-heading flex items-center justify-between gap-3">{name}<ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1" /></h3>
          <p className="mt-1.5 text-muted-foreground">{say}</p>
        </div>
      </Card>
    </a>
  </li>
);
const Rooms = () => (
  <section className={cn(BAND, 'pb-0 lg:pb-0')}>
    <h2 className="type-title">More than lessons</h2>
    <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Room id="shift" name="The night shift" say={`${calls.length} people call and say what they see. Nobody tells you which product it is about. Find the cause, repair it, prove it.`}>
        <div className="talk"><p>{calls[0]!.says}</p><p>{calls[0]!.desk}</p></div>
      </Room>
      <Room id="atlas" name="Atlas" say={`${products.length} things that Cloudflare offers, in plain words: what it is, what it replaces, and when to leave it alone.`}>
        <div className="names">{products.slice(0, 44).map((x: any) => <span key={x.name}>{x.name}</span>)}</div>
      </Room>
      <Room id="errors" name="Errors" say="You see “522” on your screen, and people are waiting. Cause it here on purpose, and see how it is repaired.">
        <div className="codes">{errors.filter((e: any) => /^\d+$/.test(e.code)).slice(0, 12).map((e: any) => <span key={e.id} className={e.id === '522' ? 'on' : ''}>{e.code}</span>)}</div>
      </Room>
      <Room id="security" name="Security" say="One night, one stranger with a language model, eight walls. Build them, and see how far it gets.">
        <div className="walls-in">{[8, 3, 5, 2].map((n, i) => <div key={i}>{Array.from({ length: 8 }, (_, k) => <b key={k} className={k === n - 1 ? 'holds' : ''} />)}<i style={{ width: `calc(${n} * 12.5% - 6%)` }} /></div>)}</div>
      </Room>
      <Room id="playground" name="Playground" say="An empty planet and every tool. One sentence a line, and the night happens. Send somebody the link.">
        <pre className="night">{NIGHT}</pre>
      </Room>
      <Room id="mentor" name="Mentor" say="Claude Code as somebody to ask: it puts your own project on the planet, breaks it and repairs it.">
        <div className="talk"><p>My page is fast in Berlin. A friend in Sydney says that it is slow. Why?</p><p>Let us look. I have put your Worker on the planet, and somebody in Sydney opens it now.</p></div>
      </Room>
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
