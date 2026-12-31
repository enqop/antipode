// The map of everything that Cloudflare offers: the way of one request, and what stands beside it.
// Each stop leads to its products. Four requests can be followed, and each of them takes another way.

import { cn } from '@/components/lib/cn';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import * as I from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { atlas } from '../content/atlas.js';
import { calm } from './dom.js';
import { OneOf } from './parts';
import { progress } from './progress.js';

/** Icon and color of a group, and the products that most people know it by. */
export const GROUPS: Record<string, { icon: I.LucideIcon; tone: string; best: string[] }> = {
  'way-in': { icon: I.Globe, tone: 'near', best: ['DNS', 'SSL/TLS', 'Registrar'] },
  guard: { icon: I.BrickWallShield, tone: 'near', best: ['WAF', 'DDoS Protection', 'Turnstile'] },
  rules: { icon: I.SlidersHorizontal, tone: 'near', best: ['Redirect Rules', 'Transform Rules', 'Snippets'] },
  code: { icon: I.CodeXml, tone: 'code', best: ['Workers', 'Workflows', 'Queues'] },
  fast: { icon: I.Copy, tone: 'near', best: ['Cache / CDN', 'Tiered Cache', 'Images'] },
  store: { icon: I.Database, tone: 'near', best: ['D1', 'R2', 'KV', 'Durable Objects'] },
  mind: { icon: I.Sparkles, tone: 'near', best: ['Workers AI', 'AI Gateway', 'AI Search'] },
  live: { icon: I.Video, tone: 'near', best: ['Stream', 'RealtimeKit'] },
  run: { icon: I.Activity, tone: 'plain', best: ['Observability', 'Wrangler', 'Terraform'] },
  people: { icon: I.IdCard, tone: 'plain', best: ['Access', 'Tunnel', 'Gateway'] },
  network: { icon: I.Network, tone: 'plain', best: ['Magic Transit', 'Cloudflare WAN'] },
  everybody: { icon: I.Users, tone: 'plain', best: ['1.1.1.1', 'WARP', 'Radar'] },
};
/** In this order a request meets them. A Worker runs before the cache: developers.cloudflare.com/workers/reference/how-the-cache-works */
const WAY = ['way-in', 'guard', 'rules', 'code', 'fast'];
const REACH = ['store', 'mind', 'live'];
const BESIDE = ['run', 'people', 'network', 'everybody'];
export const ORDER = [...WAY.slice(0, 4), ...REACH, 'fast', ...BESIDE];

/** Requests to follow. Each step: where it is, and what happens there. A step with an x is where it ends. */
const ROUTES: { name: string; who?: string; steps: [string, string][] }[] = [
  { name: 'A photo', steps: [
    ['visitor', 'Somebody opens /photos/moon.jpg.'],
    ['way-in', 'DNS says where to go, and the connection is encrypted.'],
    ['guard', 'Nothing suspicious. The request may pass.'],
    ['rules', 'No rule wants to change it.'],
    ['code', 'No Worker is set for this address, so the request passes by.'],
    ['fast', 'The cache has a copy, in the same city as the visitor.'],
    ['visitor', 'The photo arrives, and your server has not heard of it.'],
  ] },
  { name: 'A page from your code', steps: [
    ['visitor', 'Somebody opens /tonight.'],
    ['way-in', 'DNS says where to go, and the connection is encrypted.'],
    ['guard', 'Nothing suspicious. The request may pass.'],
    ['rules', 'A rule adds a header. No code is needed for that.'],
    ['code', 'Your Worker starts.'],
    ['store', 'It asks D1, a database, for the stars of tonight.'],
    ['code', 'It makes the page from the rows.'],
    ['visitor', 'The page arrives. You did not need a server of your own.'],
  ] },
  { name: 'A page from your server', steps: [
    ['visitor', 'Somebody opens /about.'],
    ['way-in', 'DNS says where to go, and the connection is encrypted.'],
    ['guard', 'Nothing suspicious. The request may pass.'],
    ['rules', 'No rule wants to change it.'],
    ['code', 'No Worker is set for this address, so the request passes by.'],
    ['fast', 'There is no copy here yet.'],
    ['server', 'So the request makes the long trip, and your server answers.'],
    ['fast', 'If your server allows it, a copy stays here for the next visitor.'],
    ['visitor', 'The page arrives. The next one in this city will be faster.'],
  ] },
  { name: 'An attack', who: 'A stranger', steps: [
    ['visitor', 'A program sends a trick that is hidden in a search.'],
    ['way-in', 'It gets the same address as everybody else.'],
    ['guard x', 'The firewall knows the trick and says no. Nothing behind it has noticed.'],
  ] },
];

type P = [number, number];
interface Spots { at: Record<string, P>; upright: boolean; gutter: number; bus: number; w: number; h: number }

/** From one stop to another, along the line. */
function leg(s: Spots, from: string, to: string): string {
  const [a, b] = [s.at[from]!, s.at[to]!];
  const down = REACH.includes(to) || REACH.includes(from);
  if (!down) return s.upright ? `M${a}V${b[1]}` : `M${a}H${b[0]}`;
  const [top, low] = REACH.includes(to) ? [a, b] : [b, a];
  const way: P[] = s.upright ? [top, [top[0], low[1]], low] : [top, [s.gutter, top[1]], [s.gutter, s.bus], [low[0], s.bus], low];
  return `M${(REACH.includes(to) ? way : way.reverse()).join('L')}`;
}

export function RequestMap({ go }: { go: (id: string) => void }) {
  const field = useRef<HTMLDivElement>(null);
  const [spots, measure] = useState<Spots | null>(null);
  const [n, choose] = useState(0);
  const route = ROUTES[n]!;
  const last = route.steps.length - 1;
  const [at, move] = useState(() => (calm() ? last : 0));
  const [playing, play] = useState(false);
  const begun = useRef(calm());

  useLayoutEffect(() => {
    const el = field.current!;
    const look = () => {
      const box = el.getBoundingClientRect();
      const at = Object.fromEntries([...el.querySelectorAll<HTMLElement>('[data-stop]')].map((e) => {
        const r = e.getBoundingClientRect();
        return [e.dataset.stop!, [Math.round(r.left - box.left + r.width / 2), Math.round(r.top - box.top + r.height / 2)] as P];
      }));
      const upright = Math.abs(at.visitor![0] - at.guard![0]) < 4;
      measure({ at, upright, gutter: at.code![0] - 38, bus: at.store![1] - 38, w: box.width, h: box.height });
    };
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // The first request starts when somebody can see it.
  useEffect(() => {
    if (begun.current) return;
    const watch = new IntersectionObserver(([x]) => {
      if (!x!.isIntersecting || begun.current) return;
      begun.current = true;
      play(true);
    }, { threshold: 0.5 });
    watch.observe(field.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    if (at >= last) return play(false);
    const t = setTimeout(() => move(at + 1), at ? 900 + route.steps[at]![1].length * 26 : 1100);
    return () => clearTimeout(t);
  }, [playing, at, last]);

  const pick = (i: number) => (choose(i), (begun.current = true), calm() ? move(ROUTES[i]!.steps.length - 1) : (move(0), play(true)));
  const stop = (i: number) => route.steps[i]![0].split(' ')[0]!;
  const here = stop(at);
  const stopped = route.steps[at]![0].endsWith(' x');
  const been = new Set(route.steps.slice(0, at + 1).map((_, i) => stop(i)));
  const over = at === last;
  const state = (id: string) => cn(been.has(id) && 'been', here === id && 'here', here === id && stopped && 'no');
  const Stranger = route.who ? I.VenetianMask : I.User;

  return (
    <Card role="region" aria-labelledby="way-title" className="mb-4 gap-5 p-5 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="way-title" className="type-heading">The way of a request</h2>
          <p className="mt-1 text-muted-foreground">Choose a request and follow it. Press a stop to see its products.</p>
        </div>
        <div className="flex items-center gap-2">
          <OneOf label="Which request?" items={ROUTES.map((r, i) => ({ value: i, label: r.name }))} value={n} onChange={pick} />
          <IconButton label={playing ? 'Pause' : over ? 'Play again' : 'Go on'} icon={playing ? <I.Pause /> : over ? <I.RotateCcw /> : <I.Play />} onClick={() => (playing ? play(false) : (over && move(0), play(true)))} />
        </div>
      </div>

      <nav aria-label="Everything that Cloudflare offers">
        <div ref={field} className="way">
          <div className="city" aria-hidden="true"><span>Cloudflare, in the city of the visitor</span></div>
          {spots && (
            <svg className="tracks" width={spots.w} height={spots.h} aria-hidden="true">
              <path d={leg(spots, 'visitor', 'server')} />
              {REACH.map((id) => <path key={id} d={leg(spots, 'code', id)} />)}
              {route.steps.slice(1, at + 1).map((_, i) => <path key={`${n} ${i}`} className={cn('gone', i + 1 === at && !over && 'now')} d={leg(spots, stop(i), stop(i + 1))} />)}
            </svg>
          )}
          <div className="stop end s-visitor"><span data-stop="visitor" className={cn('tile', route.who ? 'bad' : 'plain', state('visitor'))}><Stranger /></span><span className="type-label">{route.who ?? 'A visitor'}</span></div>
          {WAY.slice(0, 4).map((id) => <Stop key={id} id={id} go={go} state={state(id)} />)}
          <div className="reach">
            <p className="type-small text-muted-foreground">What your code can use</p>
            {REACH.map((id) => <Stop key={id} id={id} go={go} state={state(id)} />)}
          </div>
          <Stop id="fast" go={go} state={state('fast')} />
          <div className="stop end s-server"><span data-stop="server" className={cn('tile far', state('server'))}><I.Server /></span><span className="type-label">Your server</span><span className="type-small text-muted-foreground">if you have one</span></div>
          {spots && at > 0 && playing && <i key={`${n} ${at}`} className={cn('runner', stopped && 'no')} style={{ offsetPath: `path("${leg(spots, stop(at - 1), here)}")` }} />}
        </div>
        <p className={cn('way-told', over && 'over')} aria-live={playing ? 'off' : 'polite'}>
          <span className="type-small tabular-nums text-muted-foreground">{at + 1} of {last + 1}</span>
          <span>{route.steps[at]![1]}</span>
        </p>
        <div className="beside">
          <p className="type-small text-muted-foreground">Not on the way of a request, but part of Cloudflare</p>
          {BESIDE.map((id) => <Stop key={id} id={id} go={go} state="" />)}
        </div>
      </nav>
    </Card>
  );
}

/** The lessons about the products of a group, and how many of them are done. */
const learned = (id: string) => {
  const ids = [...new Set<string>(atlas.find((g) => g.id === id)!.products.map((p: any) => p.lesson).filter(Boolean))];
  return { all: ids.length, done: ids.filter((l) => progress.part(l) === 1).length };
};

function Stop({ id, go, state }: { id: string; go: (id: string) => void; state: string }) {
  const g = atlas.find((x) => x.id === id)!;
  const { icon: Icon, tone, best } = GROUPS[id]!;
  const { all, done } = learned(id);
  return (
    <a href={`#atlas-${id}`} className={`stop s-${id}`} onClick={(e) => (e.preventDefault(), go(id))}>
      <span data-stop={id} className={cn('tile', tone, state)}><Icon /></span>
      <span className="about">
        <strong className="type-label">{g.title}</strong>
        <span className="best type-small">{best.join(', ')}</span>
        <span className="count type-caption"><span>{g.products.length} products</span>{all > 0 && <span className={done ? 'text-success-text' : ''}>{done ? `${done} of ${all} lessons done` : `${all} ${all === 1 ? 'lesson' : 'lessons'}`}</span>}</span>
      </span>
    </a>
  );
}
