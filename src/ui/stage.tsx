// The right half of a lesson: views of the last run, a clock, and the numbers.

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/components/lib/cn';
import { Scrubber } from '@/components/ui/scrubber';
import { Stat } from '@/components/ui/stat';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowDown, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { calm, time } from './dom.js';
import { Prose } from './parts';
import { levels, timeline } from './replay.js';
import { stop } from './runner.js';
import { MOVING, VIEWS } from './views/index.js';
import { wallClock } from './views/lanes.js';

/** `old`: what is to be seen belongs to the run before, because the last one did not come to an end. */
interface Run { id: number; result: any; still: boolean; loud?: boolean; done?: () => void }
interface Options { views?: string[]; seconds?: number; most?: number; idle?: string; wall?: string; [more: string]: any }
export interface StageState { options: Options; run: Run | null; busy: boolean; old?: boolean }

let count = 0;
/** What is on the stage, and three ways to change it. */
export function useStage(options: Options) {
  const [state, set] = useState<StageState>({ options, run: null, busy: false });
  const [act] = useState(() => ({
    busy: (busy: boolean) => set((s) => ({ ...s, busy })),
    /** The run did not come to an end. What is still to be seen is from before. */
    fail: () => set((s) => ({ ...s, busy: false, old: true })),
    /** Other things to look at, or other words while nothing has happened. */
    options: (more: Options) => set((s) => ({ ...s, options: { ...s.options, ...more } })),
    /** A run is over: show it. `done` is called when the replay has reached the end. `loud`: somebody asked for it. */
    show: (result: any, { still = false, loud = false, done }: { still?: boolean; loud?: boolean; done?: () => void } = {}) => set((s) => ({ ...s, busy: false, old: false, run: { id: ++count, result, still, loud, done } })),
  }));
  return { state, ...act };
}

/** `quiet`: somebody else says aloud what came of it. */
export function Stage({ of: { options, run, busy, old }, className, quiet }: { of: StageState; className?: string; quiet?: boolean }) {
  const late = useLate(busy);
  const faded = old && !busy;
  const views: string[] = run?.result.views ?? options.views ?? ['planet'];
  const [chosen, choose] = useState<string>();
  const current = chosen && views.includes(chosen) ? chosen : views[0];
  const view = useRef<any>(null);
  const [ended, end] = useState<{ id: number; read: any[]; before: any[] | null; after?: string } | null>(null);

  const over = useCallback(() => {
    if (!run) return;
    end((e) => ({ id: run.id, read: run.result.read ?? [], before: e?.read ?? null, after: run.result.after }));
    run.done?.();
  }, [run]);

  const section = useRef<HTMLElement>(null);
  const picture = run ? <Picture key={`${run.id} ${current}`} name={current} run={run} options={{ ...options, views }} view={view} /> : null;
  return (
    <section ref={section} aria-label="What happened" aria-busy={busy || undefined} data-stage className={cn('flex min-w-0 scroll-mt-20 flex-col gap-5', className)}>
      <Card>
        {run && (faded || late) && <p className="border-separator border-b px-4 py-2.5 type-small text-muted-foreground">{late ? 'Running …' : 'This is the run before. The last one did not come to an end.'}</p>}
        {!run ? <p className="grid min-h-72 place-items-center p-8 text-center text-muted-foreground">{late ? 'Running …' : faded ? 'It did not run, so there is nothing to see yet.' : options.idle ?? 'The planet is waiting.'}</p> : views.length > 1 ? (
          <Tabs value={current} onValueChange={choose} className="gap-0">
            <TabsList label="Ways to look at it" className="border-separator border-b p-1.5">{views.map((v) => <TabsTrigger key={v} value={v}>{VIEWS[v][0]}</TabsTrigger>)}</TabsList>
            <TabsContent value={current} className={cn('pane', `v-${current}`, busy && 'opacity-55', faded && 'opacity-35')}>{picture}</TabsContent>
          </Tabs>
        ) : <div className={cn('pane', `v-${current}`, busy && 'opacity-55', faded && 'opacity-35')}>{picture}</div>}
        {run && <Player key={run.id} run={run} options={options} view={view} over={over} current={current} hidden={!MOVING.has(current)} />}
      </Card>
      {ended && ended.read.length > 0 && (
        <div aria-live={quiet || run?.result.goal ? undefined : 'polite'} className={cn(faded && 'opacity-55', 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-x-6 gap-y-5 px-2')}>
          {ended.read.map(([label, value, note]) => {
            const was = ended.before?.find((b) => b[0] === label)?.[1];
            const long = String(value).length > 9 || !/^[\d$€]/.test(String(value)); // only numbers roll
            return <Stat key={label} label={label} value={long ? <span className="type-subheading whitespace-normal leading-snug">{String(value)}</span> : String(value)}
              note={[note, was !== undefined && String(was) !== String(value) && `was ${was}`].filter(Boolean).join(', ') || undefined} />;
          })}
        </div>
      )}
      {ended?.after && !faded && <div aria-live={quiet ? undefined : 'polite'} className="px-2"><Prose>{ended.after}</Prose></div>}
      {run?.loud && !busy && !faded && (ended?.id !== run.id || ended!.read.length > 0) && <Peek key={run.id} of={section} read={ended?.id === run.id ? ended!.read : undefined} />}
    </section>
  );
}

/** True when something takes so long that one wants to know. Most runs are over before that. */
export function useLate(busy: boolean, after = 500) {
  const [late, set] = useState(false);
  useEffect(() => {
    if (!busy) return set(false);
    const t = setTimeout(() => set(true), after);
    return () => clearTimeout(t);
  }, [busy]);
  return late && busy;
}

/** The button that starts a run, and stops it when it takes long. It is one and the same button, so nobody loses their place. */
export function RunButton({ busy, onRun, children, ...rest }: { busy: boolean; onRun: () => void } & Omit<React.ComponentProps<typeof Button>, 'onClick'>) {
  const late = useLate(busy, 900);
  return <Button {...rest} {...(late && { variant: 'outline' as const })} onClick={() => (late ? stop() : onRun())}>{late ? <><Square />Stop</> : children}</Button>;
}

/** On a phone the switch and what it does are far apart. While the stage is further down, its numbers stand at the bottom of the screen. */
function Peek({ of, read }: { of: React.RefObject<HTMLElement | null>; read?: any[] }) {
  const [below, set] = useState(false);
  useEffect(() => {
    const look = () => set((of.current?.getBoundingClientRect().top ?? 0) > innerHeight - 90);
    look();
    addEventListener('scroll', look, { passive: true });
    addEventListener('resize', look);
    return () => (removeEventListener('scroll', look), removeEventListener('resize', look));
  }, []);
  if (!below) return null;
  return (
    <div className="enter surface fixed inset-x-3 bottom-3 z-30 flex items-center justify-between gap-4 px-4 py-2.5 lg:hidden">
      <p className="type-small min-w-0">{!read ? 'It runs, further down.' : read.slice(0, 2).map(([label, value]) => <span key={label} className="block truncate"><span className="text-muted-foreground">{label}: </span><strong className="font-medium">{String(value)}</strong></span>)}</p>
      <Button size="sm" variant="outline" onClick={() => of.current?.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth', block: 'start' })}><ArrowDown />See it</Button>
    </div>
  );
}

/** One view. It draws with its own hands into an element, because it draws sixty times a second. */
function Picture({ name, run, options, view }: { name: string; run: Run; options: Options; view: React.RefObject<any> }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = document.createElement('div');
    el.className = 'view';
    host.current!.replaceChildren(el);
    const mine = (view.current = VIEWS[name][1](el, run.result.report, { ...options, focus: run.result.focus, tells: run.result.tells }));
    return () => {
      mine.close?.();
      if (view.current === mine) view.current = null;
    };
  }, []);
  return <div ref={host} />;
}

/** Play, pause, drag. Quiet people see the end at once and can press play. */
function Player({ run, options, view, over, current, hidden }: { run: Run; options: Options; view: React.RefObject<any>; over: () => void; current: string; hidden: boolean }) {
  const { report } = run.result;
  const [line, heights, say] = useMemo(() => {
    const line = timeline(report, { seconds: options.seconds, most: options.most });
    return [line, levels(report, line), options.wall ? wallClock(report, options.wall) : null] as const;
  }, []);
  const still = run.still || calm() || !line.length || hidden; // nobody waits for a replay that is not to be seen
  const [f, move] = useState(still ? 1 : 0);
  const [playing, play] = useState(!still);
  const told = useRef(false);
  const ms = line.at(f);

  useLayoutEffect(() => view.current?.draw(f >= 1 ? Infinity : ms, ms), [f, current]);
  useEffect(() => {
    if (f < 1 || told.current) return;
    told.current = true;
    over();
  }, [f]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(64, now - last);
      last = now;
      move((f) => Math.min(1, f + dt / line.length));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => void (f >= 1 && play(false)), [f]);

  if (!line.length || hidden) return null;
  const clock = say?.(ms) ?? (time(ms) || '0 ms');
  return (
    <div className="flex items-center gap-3 border-separator border-t py-1 ps-2 pe-4">
      <IconButton label={playing ? 'Pause' : f >= 1 ? 'Play again' : 'Play'} icon={playing ? <Pause /> : f >= 1 ? <RotateCcw /> : <Play />}
        onClick={() => (playing ? play(false) : (f >= 1 && move(0), play(true)))} />
      <Scrubber label="Moment" value={Math.round(f * 1000)} max={1000} step={5} levels={heights} format={() => clock} onValueChange={(v) => (play(false), move(v / 1000))} className="h-12" />
      <span aria-hidden="true" className="min-w-[7ch] shrink-0 whitespace-nowrap text-end type-small font-mono text-muted-foreground">{clock}</span>
    </div>
  );
}
