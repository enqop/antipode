// A diagram: parts with names, arrows with words, and the steps in their order.
// The parts are real buttons that explain themselves. Only the arrows are drawn.

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/components/lib/cn';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import * as I from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { read } from '../content/diagrams.js';
import { calm } from './dom.js';
import { OneOf } from './parts';

const ICONS: Record<string, I.LucideIcon> = {
  visitor: I.User, friend: I.User, crowd: I.Users, you: I.UserRound, team: I.Users, bank: I.Banknote, stranger: I.VenetianMask, army: I.Bug, fake: I.Drama,
  resolver: I.BookUser, dns: I.BookOpen, edge: I.Building2, edge2: I.Building2, upper: I.Building, cache: I.Copy, waf: I.BrickWallShield, limit: I.Gauge, ddos: I.Shield,
  turnstile: I.ScanFace, access: I.IdCard, login: I.LogIn, tunnel: I.Cable, balancer: I.Split, gateway: I.DoorOpen, assets: I.Files, kv: I.KeySquare, r2: I.Archive,
  d1: I.Database, replica: I.DatabaseBackup, index: I.ListTree, object: I.Box, storage: I.HardDrive, hyperdrive: I.Zap, queue: I.ListOrdered, dead: I.Inbox, workflow: I.Workflow,
  log: I.ScrollText, cron: I.AlarmClock, ai: I.Sparkles, model2: I.Sparkle, vectors: I.Compass, logs: I.ScrollText, alarm: I.BellRing, api: I.SlidersHorizontal, audit: I.History,
  preview: I.FlaskConical, mailguard: I.MailCheck, worker: I.CodeXml, worker2: I.CodeXml, consumer: I.CodeXml, check: I.UserCheck, tool: I.Wrench, old: I.CodeXml, fresh: I.PackagePlus,
  file: I.FileCode, terraform: I.Blocks, build: I.Hammer, page: I.PanelTop, server: I.Server, server2: I.Server, database: I.Database, mail: I.Mail, service: I.Hourglass,
  registry: I.Package, data: I.Lock, inbox: I.MailOpen, outside: I.Globe,
};
const TONES: Record<string, string> = { people: 'People', cloudflare: 'Cloudflare', code: 'Your code', far: 'Somewhere else', bad: 'An attacker' };

type P = [number, number];
type Curve = [P, P, P, P];
interface Drawn { curve: Curve; words: P; stopped: boolean; steps: number[]; mid: P; tail: P; angle: number; side: 'up' | 'down' | 'left' | 'right'; room: number; slanted: boolean }

const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The first part of a curve, up to t. */
function cut([a, b, c, d]: Curve, t: number): Curve {
  const [ab, bc, cd] = [mix(a, b, t), mix(b, c, t), mix(c, d, t)];
  const [abc, bcd] = [mix(ab, bc, t), mix(bc, cd, t)];
  return [a, ab, abc, mix(abc, bcd, t)];
}
const on = (c: Curve, t: number) => cut(c, t)[3];
const path = ([a, b, c, d]: Curve) => `M${a}C${b} ${c} ${d}`;

/** Where everything stands, for a width in pixels. Too narrow: the picture turns, and runs from top to bottom. */
function layout(d: any, way: any, width: number, small: boolean) {
  const turned = !small && width / d.cols < 178 && d.rows < d.cols;
  const cols = turned ? d.rows : d.cols;
  const rows = turned ? d.cols : d.rows;
  const spot = (p: any): P => (turned ? [p.y, p.x] : [p.x, p.y]);
  const blocked = (a: any, b: any) => d.parts.some((p: any) => p !== a && p !== b && ((a.y === b.y && p.y === a.y && (p.x - a.x) * (p.x - b.x) < 0) || (a.x === b.x && p.x === a.x && (p.y - a.y) * (p.y - b.y) < 0)));
  const bows = d.ways.flatMap((w: any) => w.steps).filter((s: any) => s.from && blocked(d.at[s.from], d.at[s.to]));
  const bowed = (row: number) => bows.some((s: any) => { const [a, b] = [spot(d.at[s.from]), spot(d.at[s.to])]; return a[1] === b[1] && a[1] === row; });
  const last = rows - 1;
  const under = (row: number) => row === last && row > 0; // the lowest row has its arcs below
  const busy = !small && rows === 1 && way.steps.length > 4 && d.parts.length === 2; // several words above and below one arrow
  const top = busy ? 48 : !small && bowed(0) && !under(0) ? 88 : small ? 4 : 20;
  const bottom = busy ? 48 : last && bowed(last) ? 84 : small ? 4 : 16;
  const left = bows.some((s: any) => { const [a, b] = [spot(d.at[s.from]), spot(d.at[s.to])]; return a[0] === b[0] && !a[0]; }) && cols > 1 ? 40 : 0;
  const full = Math.max(width, cols * 104 + left); // a phone can push the picture to the side
  const w = Math.min(full, cols * (cols < 3 ? 400 : 330)) - left;
  const px = w / cols;
  const nw = Math.max(76, Math.min(150, px * (small ? 0.56 : turned ? 0.66 : 0.52)));
  const nh = small ? 74 : 88;
  const most = Math.max(1, ...way.steps.filter((s: any) => s.from).map((s: any) => way.steps.filter((o: any) => o.from === s.from && o.to === s.to).length));
  const py = nh + (small ? 46 : cols === 1 ? 52 + 23 * most : 74); // room for the arrow and all of its numbers
  const height = top + rows * nh + (rows - 1) * (py - nh) + bottom;
  const middle = (p: any): P => { const [x, y] = spot(p); return [(full - w - left) / 2 + left + (x + 0.5) * px, top + y * py + nh / 2]; };
  const [hw, hh] = [nw / 2, nh / 2];

  const moves = way.steps.filter((s: any) => s.from).map((s: any) => [d.at[s.from], d.at[s.to]]);
  const slants = (p: any) => moves.some(([a, b]: any) => (a === p || b === p) && a.x !== b.x && a.y !== b.y);
  /** In a sketch, a slanted arrow runs between the rows, like a straight one. Does one of them go to the right of this straight one? */
  const bends = (a: any, b: any) => small && moves.some(([c, e]: any) => c.x !== e.x && Math.min(c.x, e.x) === a.x && (c.y === a.y ? e.y === b.y : c.y === b.y && e.y === a.y));
  /** Do two arrows run side by side in this row, between these columns? */
  const pair = (row: number, x1: number, x2: number) => moves.some(([a, b]: any) => a.y === row && b.y === row && Math.min(a.x, b.x) === Math.min(x1, x2) && b.x < a.x);

  const groups = new Map<string, any>();
  way.steps.forEach((s: any, i: number) => {
    if (!s.from) return;
    const key = `${s.from} ${s.to} ${s.stopped}`;
    if (!groups.has(key)) groups.set(key, { ...s, steps: [] });
    groups.get(key).steps.push(i);
  });
  const arrows: Drawn[] = [...groups.values()].map((g) => {
    const [pa, pb] = [d.at[g.from], d.at[g.to]];
    const [a, b] = [middle(pa), middle(pb)];
    const off = way.steps.some((s: any) => s.from === g.to && s.to === g.from) ? 12 : 0;
    const [dx, dy] = [Math.sign(Math.round(b[0] - a[0])), Math.sign(Math.round(b[1] - a[1]))];
    let whole: Curve;
    let t = 0.5;
    let side: Drawn['side'];
    let room: number;
    if (!dy && blocked(pa, pb)) {
      const down = under(spot(pa)[1]) ? -1 : 1;
      const [high, inset] = off && dx < 0 ? [30, 16] : [62, 0];
      const up = high * down;
      const [p, q]: P[] = [[a[0] + dx * inset, a[1] - down * (hh + 4)], [b[0] - dx * inset, b[1] - down * (hh + 8)]];
      whole = [p, [p[0], p[1] - up], [q[0], q[1] - up], q];
      side = (off && dx < 0) !== (down < 0) ? 'down' : 'up';
      room = Math.abs(q[0] - p[0]) - 60;
    } else if (!dx && blocked(pa, pb)) {
      const out = cols === 1 ? 64 : Math.min(56, (px - nw) / 2 + 26);
      const to = off && dy < 0 ? 1 : -1; // the way back is on the other side
      const [p, q]: P[] = [[a[0] + to * (hw + 4), a[1]], [b[0] + to * (hw + 8), b[1]]];
      whole = [p, [p[0] + to * out, p[1]], [q[0] + to * out, q[1]], q];
      side = to > 0 ? 'right' : 'left';
      room = cols === 1 ? px / 2 - hw - out - 24 : px - nw - out - 12;
    } else if (!dy) {
      const y = a[1] - dx * off;
      const [p, q]: P[] = [[a[0] + dx * (hw + 4), y], [b[0] - dx * (hw + 8), y]];
      whole = [p, mix(p, q, 1 / 3), mix(p, q, 2 / 3), q];
      side = off && dx < 0 ? 'down' : 'up';
      room = Math.abs(q[0] - p[0]) - 6;
    } else if (!dx) {
      const x = a[0] + dy * off;
      const [p, q]: P[] = [[x, a[1] + dy * (hh + 4)], [x, b[1] - dy * (hh + 8)]];
      whole = [p, mix(p, q, 1 / 3), mix(p, q, 2 / 3), q];
      const bend = bends(pa, pb);
      side = (off ? dy < 0 : bend) ? 'left' : 'right';
      room = (side === 'right' && Math.round((a[0] - left) / px + 0.5) >= cols) || side === 'left' || bend ? px / 2 - (bend ? 28 : 16) - off : !small && (slants(pa) || slants(pb)) ? px / 2 - (px < 260 ? 70 : 44) - off : px * (small ? 0.72 : 0.6);
    } else if (turned || small) {
      const [p, q]: P[] = [[a[0] + dy * off, a[1] + dy * (hh + 4)], [b[0] + dy * off, b[1] - dy * (hh + 8)]];
      const m = (p[1] + q[1]) / 2;
      whole = [p, [p[0], m], [q[0], m], q];
      side = dx > 0 ? 'right' : 'left';
      room = px / 2 - 30;
    } else {
      const [p, q]: P[] = [[a[0] + dx * (hw + 4), a[1] - dx * off], [b[0] - dx * (hw + 8), b[1] - dx * off]];
      const upper = dx > 0;
      const m = (p[0] + q[0]) / 2 + (off ? (upper === dx * dy < 0 ? -14 : 14) : 0);
      whole = [p, [m, p[1]], [m, q[1]], q];
      const wide = Math.abs(pa.x - pb.x) > 1;
      t = off ? 0.5 : Math.abs(pa.y - pb.y) > 1 ? 0.66 : 0.5;
      side = off ? (upper ? 'up' : 'down') : wide || pair(Math.min(pa.y, pb.y), pa.x, pb.x) ? 'down' : 'up';
      room = px - nw - 6;
    }
    const slanted = dx !== 0 && dy !== 0;
    const curve = g.stopped ? cut(whole, slanted ? 0.8 : 0.7) : whole;
    const [, , c, e] = curve;
    return { curve, stopped: g.stopped, steps: g.steps, mid: on(whole, g.stopped ? (slanted ? 0.46 : 0.26) : t), words: on(whole, g.stopped && slanted ? 0.46 : t), tail: e, angle: (Math.atan2(e[1] - c[1], e[0] - c[0]) * 180) / Math.PI, side, room, slanted };
  });
  return { height, full, quiet: !small && cols > 1 && px < 200, nw, nh, middle, arrows };
}

/** On a phone: only the parts that this way needs, in as few rows and columns as they take. */
function compact(d: any, way: any) {
  const busy = new Set(way.steps.flatMap((s: any) => (s.stay ? [s.stay] : [s.from, s.to])));
  const kept = d.parts.filter((p: any) => busy.has(p.key));
  const [xs, ys] = ['x', 'y'].map((k) => [...new Set<number>(kept.map((p: any) => p[k]))].sort((a, b) => a - b));
  const parts = kept.map((p: any) => ({ ...p, x: xs.indexOf(p.x), y: ys.indexOf(p.y) }));
  return { ...d, parts, ways: [way], at: Object.fromEntries(parts.map((p: any) => [p.key, p])), cols: xs.length, rows: ys.length };
}

const PLACE: Record<Drawn['side'], (p: P, room: number) => CSSProperties> = {
  up: ([x, y], room) => ({ left: x, top: y - 13, maxWidth: room, translate: '-50% -100%', textAlign: 'center' }),
  down: ([x, y], room) => ({ left: x, top: y + 13, maxWidth: room, translate: '-50% 0', textAlign: 'center' }),
  right: ([x, y], room) => ({ left: x + 15, top: y, maxWidth: Math.min(room, 180), translate: '0 -50%' }),
  left: ([x, y], room) => ({ left: x - 15, top: y, maxWidth: Math.min(room, 180), translate: '-100% -50%', textAlign: 'right' }),
};

/** Where the number of a step stands: on its arrow, or beside it when the arrow is too short to be seen behind it. */
function badge(a: Drawn, k: number): CSSProperties {
  const flat = Math.abs(a.angle) < 45 || Math.abs(a.angle) > 135;
  const by = (k - (a.steps.length - 1) / 2) * 23;
  const [from, , , to] = a.curve;
  if (a.stopped && Math.hypot(to[0] - from[0], to[1] - from[1]) < 75) return flat ? { left: a.mid[0] + by, top: a.mid[1] + 17 } : { left: a.mid[0] - 17, top: a.mid[1] + 6 + by };
  if (flat && (a.side === 'up' || a.side === 'down') && a.room < 23 * a.steps.length + 26) return { left: a.mid[0], top: a.mid[1] + (a.side === 'up' ? -1 : 1) * (16 + k * 23) };
  return flat ? { left: a.mid[0] + by, top: a.mid[1] } : { left: a.mid[0], top: a.mid[1] + by };
}

/** Do these words fit beside an arrow, on two lines at most (three beside one that runs down)? A letter is about 7 pixels wide. */
function fits(text: string, a: Drawn) {
  const room = a.side === 'left' || a.side === 'right' ? Math.min(a.room, 180) : a.room;
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const w = word.length * 7;
    if (w > room - 6) return false;
    if (used && used + 4 + w > room - 6) (lines++, used = w);
    else used += (used ? 4 : 0) + w;
  }
  return lines <= (a.side === 'up' || a.side === 'down' || a.slanted ? 2 : 3);
}

const up = (s: string) => s.replace(/^(?!https?\b|npm |fetch|get\(|put\(|workers\.)[a-z]/, (c) => c.toUpperCase());

/** Only the picture. `at` is the step that is shown, counted from 0. Without it, all of them are. */
export function Picture({ d: whole, way, at, small = false, label }: { d: any; way: any; at?: number | null; small?: boolean; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [width, measure] = useState(0);
  useLayoutEffect(() => {
    const el = host.current!;
    measure(el.clientWidth);
    const watch = new ResizeObserver(() => measure(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const d = useMemo(() => (!small && width && width / whole.cols < 150 ? compact(whole, way) : whole), [whole, way, width, small]);
  const l = useMemo(() => (width ? layout(d, way, width, small) : null), [d, way, width, small]);
  const now = at == null ? null : way.steps[at];
  const said = l && now?.label && (l.quiet || !l.arrows.some((a) => a.steps.includes(at!) && fits(now.label, a))) ? up(now.label) : ''; // no room on the arrow: it stands below the picture
  const tight = l && !small && (l.quiet || way.steps.some((s: any, n: number) => s.label && !l.arrows.some((a) => a.steps.includes(n) && fits(s.label, a))));
  const busy = new Set(way.steps.flatMap((s: any) => (s.stay ? [s.stay] : [s.from, s.to])));
  return (
    <div className="min-w-0">
    <div ref={host} role="group" aria-label={label} className={cn('diagram', small && 'small')} style={{ height: l?.height ?? 300 }}>
      {l && (
        <>
          <svg width={l.full} height={l.height} aria-hidden="true">
            {l.arrows.map((a, i) => {
              const live = at != null && a.steps.includes(at);
              return (
                <g key={i} className={cn('arrow', a.stopped && 'stopped', live && 'live', at != null && !live && 'dim')}>
                  <path d={path(a.curve)} />
                  {!a.stopped && <polygon points="1,0 -8,-5 -8,5" transform={`translate(${a.tail}) rotate(${a.angle})`} />}
                </g>
              );
            })}
          </svg>
          {l.arrows.map((a, i) => {
            const live = at != null && a.steps.includes(at);
            const dim = at != null && !live;
            // Several steps on one arrow: each has its own line, with its number, so that nobody reads them as one sentence.
            const said = a.steps.filter((n) => way.steps[n].label);
            // Without the room for that, only the numbers are there, and the words of the step that is shown.
            const several = new Set(said.map((n) => way.steps[n].label)).size > 1;
            const lines = several && !small && said.every((n) => way.steps[n].label.length * 7 + 30 < a.room);
            const words = lines
              ? said.map((n) => <span key={n} className={cn('line', n === at && 'live', live && n !== at && 'dim')}><b className={cn(n === at && 'live')}>{n + 1}</b>{up(way.steps[n].label)}</span>)
              : several && !live ? '' : up(way.steps[live ? at! : said[0] ?? a.steps[0]].label);
            return (
              <div key={i} aria-hidden="true" className={cn('mark', live && 'live', dim && 'dim')}>
                {live && !a.stopped && <i className="runner" style={{ offsetPath: `path("${path(a.curve)}")` }} />}
                {!small && (lines ? a.steps.filter((n) => !said.includes(n)) : a.steps).map((n, k) => <b key={n} className={cn(n === at && 'live')} style={{ ...badge(a, k) }}>{n + 1}</b>)}
                {a.stopped && <em style={{ left: a.tail[0], top: a.tail[1] }}><I.X /></em>}
                {words && !l.quiet && (lines || small ? a.room >= 44 : fits(String(words), a)) && <span style={small ? { ...PLACE[a.side](a.words, a.room), ...(a.side === 'up' ? { top: a.mid[1] - 4 } : a.side === 'right' ? { left: a.mid[0] + 7 } : a.side === 'left' ? { left: a.mid[0] - 7 } : {}) } : PLACE[a.side](a.words, a.room)}>{words}</span>}
              </div>
            );
          })}
          {d.parts.map((p: any) => {
            const [x, y] = l.middle(p);
            const Icon = ICONS[p.kind] ?? I.Square;
            const stays = way.steps.map((s: any, n: number) => (s.stay === p.key ? n : -1)).filter((n: number) => n >= 0);
            const live = now && (now.stay ? now.stay === p.key : now.from === p.key || now.to === p.key);
            return (
              <Popover key={p.key}>
                <PopoverTrigger render={
                  <Button variant="outline" style={{ left: x - l.nw / 2, top: y - l.nh / 2, width: l.nw, height: l.nh }}
                    className={cn('part', p.tone, live && 'live', !busy.has(p.key) && 'unused')}><Icon /><span>{p.name}</span></Button>
                } />
                <PopoverContent title={p.name}><p className="type-caption text-muted-foreground">{TONES[p.tone]}</p><p className="mt-1.5">{p.say}</p></PopoverContent>
                {!small && stays.map((n: number) => <b key={n} aria-hidden="true" className={cn('stay', n === at && 'live')} style={{ left: x + l.nw / 2 - 4, top: y - l.nh / 2 + 4 }}>{n + 1}</b>)}
              </Popover>
            );
          })}
        </>
      )}
    </div>
    {tight && <p aria-hidden="true" className="diagram-said type-label">{said && <><b className="live">{at! + 1}</b>{said}</>}</p>}
    </div>
  );
}

/** What the colors mean, for the parts that are here. */
const Legend = ({ d }: { d: any }) => (
  <ul className="diagram-legend type-small text-muted-foreground">
    {Object.entries(TONES).filter(([tone]) => d.parts.some((p: any) => p.tone === tone)).map(([tone, name]) => <li key={tone}><i className={tone} />{name}</li>)}
  </ul>
);

/** The whole thing: the ways to choose from, the picture, and the steps in words. */
export function Diagram({ of, title, names, as: As = 'h2', way: chosen, onWay, children }: { of: any; title: string; names?: Record<string, string>; as?: 'h2' | 'h3' | 'h4'; way?: number; onWay?: (n: number) => void; children?: React.ReactNode }) {
  const d = useMemo(() => read(of), [of]);
  const [own, choose] = useState(0);
  const n = chosen ?? own;
  const way = d.ways[n];
  const [at, go] = useState<number | null>(null);
  const [playing, play] = useState(false);
  const id = useId();
  const pick = (i: number) => (onWay?.(i), choose(i), go(null), play(false));
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => (at != null && at + 1 >= way.steps.length ? (play(false), go(null)) : go(at == null ? 0 : at + 1)), at == null ? 0 : 1500 + (way.steps[at].say.length + way.steps[at].label.length) * 28);
    return () => clearTimeout(t);
  }, [playing, at, way]);
  // Whoever does not want things to move goes from step to step alone, and everybody hears where it is.
  const alone = calm();
  const step = () => (alone ? go(at == null ? 0 : at + 1 >= way.steps.length ? null : at + 1) : play(!playing));
  const now = at == null ? null : way.steps[at];
  const beside = d.cols <= 2;
  return (
    <Card className="min-w-0" aria-labelledby={id} role="region">
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex items-center gap-1"><As id={id} className="type-subheading">{title}</As>
            <IconButton label={playing ? 'Pause' : alone && at != null ? 'Next step' : 'Show it step by step'} icon={playing ? <I.Pause /> : <I.Play />} onClick={step} />
            <p role="status" className="sr-only">{now && `Step ${at! + 1} of ${way.steps.length}. ${now.stay ? d.at[now.stay].name : `From ${d.at[now.from].name} to ${d.at[now.to].name}${now.stopped ? ', stopped' : ''}`}: ${up(now.label)}. ${now.say}`}</p></div>
            {d.ways.length > 1 && <OneOf label="Which way?" items={d.ways.map((w: any, i: number) => ({ value: i, label: names?.[w.name] ?? w.name }))} value={n} onChange={pick} />}
        </div>
        <div className="@container"><div className={cn('grid grid-cols-1 items-center gap-x-10 gap-y-6', beside && '@4xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
          <Picture d={d} way={way} at={at} label={`${title}: the parts`} />
          <ol className={cn('grid grid-cols-1 gap-1', '@2xl:grid-cols-2', beside ? '@4xl:grid-cols-1' : '@5xl:grid-cols-3')}>
            {way.steps.map((s: any, i: number) => (
              <li key={`${n} ${i}`}>
                {s.group && <p className={cn('type-small px-3 pb-1 text-muted-foreground', i > 0 && 'pt-3')}>{s.group}</p>}
                <Button variant="ghost" aria-pressed={i === at} onClick={() => (play(false), go(i === at ? null : i))}
                  className={cn('diagram-step h-auto min-h-11 w-full items-start justify-start gap-3 whitespace-normal rounded-field px-3 py-2 text-start font-normal', i === at && 'bg-accent')}>
                  <b aria-hidden="true" className={cn(i === at && 'live', s.stopped && 'stopped')}>{i + 1}</b>
                  <span className="min-w-0">
                    <span className="sr-only">{s.stay ? d.at[s.stay].name : `From ${d.at[s.from].name} to ${d.at[s.to].name}${s.stopped ? ', stopped' : ''}`}: </span>
                    {s.label && <strong className="block">{up(s.label)}</strong>}
                    {s.say && <span className="text-muted-foreground">{s.say}</span>}
                  </span>
                </Button>
              </li>
            ))}
          </ol>
        </div></div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2"><Legend d={d} />{children ?? <p className="type-small text-muted-foreground">Press a part to learn what it is.</p>}</div>
      </CardContent>
    </Card>
  );
}

/** A small one that says what a chapter is about. */
export function Sketch({ of, title }: { of: any; title: string }) {
  const d = useMemo(() => read(of), [of]);
  return <Card className="p-4"><Picture small d={d} way={d.ways[0]} label={`${title}: the parts`} /></Card>;
}
