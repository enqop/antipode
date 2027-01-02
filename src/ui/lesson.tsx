// One lesson, one step at a time: words and controls on the left, the planet on
// the right. The address says which step: #cache/2.

import { Accordion } from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/components/lib/cn';
import { Slider } from '@/components/ui/slider';
import { SortableList } from '@/components/ui/sortable-list';
import { Steps } from '@/components/ui/steps';
import { ArrowLeft, ArrowRight, Check, ListOrdered, Play, Plus, Target, Undo2, X, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { diagrams } from '../content/diagrams.js';
import { can, lesson as about, lessons, partOf } from '../content/curriculum.js';
import { filesAt, knobsOf, loadLesson, turnKnobs } from '../lesson.js';
import { mixed } from '../mix.js';
import { AskLine } from './ask';
import { CodeEditor, useFiles } from './code-editor';
import { Diagram } from './diagram';
import { Before, Recall } from './lessons';
import { Answer, Flat, Listing, meteor, Numbers, OneOf, Outcome, Prose, Question, Say, useLoaded, Why, type Mark, type Verdict } from './parts';
import { progress } from './progress.js';
import { perform } from './runner.js';
import { RunButton, Stage, useStage } from './stage';

const GRID = 'grid grid-cols-1 items-start gap-x-10 gap-y-6 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:grid-rows-[auto_1fr]';

export function LessonPage({ at: id, step }: { at: string; step?: number }) {
  const info = about(id)!;
  const lesson: any = useLoaded(() => loadLesson(id), [id]);
  const last = lesson?.steps.length ?? 0; // the page after the last step
  const [begin] = useState(() => {
    const p = progress.of(id);
    return p.finished ? 0 : p.at ?? p.reached ?? 0;
  });
  const at = Math.min(step ?? begin, last);
  const shown = useRef<number>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);

  if (lesson && shown.current !== at) {
    const p = progress.of(id);
    const visited = [...new Set([...progress.visited(id), at])];
    progress.save(id, { reached: Math.max(p.reached ?? 0, at), visited, steps: last, at, opened: Date.now() });
    // Whoever only looks at the last page has not done the lesson.
    if (at === last && !p.finished && visited.length > last) progress.finish(id);
  }
  useEffect(() => {
    if (!lesson) return;
    document.title = `${at === last ? 'What to keep' : lesson.steps[at].title} · ${info.title} · Antipode`;
    if (shown.current !== undefined && shown.current !== at) {
      scrollTo({ top: 0, behavior: 'instant' });
      heading.current?.focus({ preventScroll: true });
    }
    shown.current = at;
  }, [lesson, at]);

  if (!lesson) return <div className="page min-h-dvh" />;
  const names: string[] = [...lesson.steps.map((s: any) => s.title), 'What to keep'];
  const to = (n: number) => `#${id}/${n}`;
  return (
    <div className="page">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-4">
        <div>
          <p className="type-small"><a className="text-muted-foreground hover:underline" href="#lessons">{partOf(id)!.title}</a></p>
          <h1 className="type-subheading">{info.title}</h1>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-96">
          <Steps variant="bar" label="Steps of this lesson" className="flex-1" current={at} items={names.map((label, i) => ({ label, href: to(i) }))} />
          <DropdownMenu>
            <DropdownMenuTrigger render={<IconButton label="All steps" icon={<ListOrdered />} />} />
            <DropdownMenuContent align="end">
              {names.map((name, i) => (
                <DropdownMenuItem key={i} aria-current={i === at ? 'step' : undefined} className={cn(i === at && 'font-medium')} onClick={() => (location.hash = to(i))}
                  icon={i !== at && progress.visited(id).includes(i) ? <Check /> : <span className="w-4 text-center tabular-nums">{i + 1}</span>}>{name}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      {at === last ? <Ending lesson={lesson} heading={heading} back={to(at - 1)} /> : <Step key={at} lesson={lesson} i={at} heading={heading} to={to} />}
    </div>
  );
}

/** What somebody can do afterwards, and which products it is about. */
const Aim = ({ id, className }: { id: string; className?: string }) => (
  <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-2', className)}>
    <p className="measure"><strong className="font-medium">After this you can</strong> {(can as any)[id]}</p>
    {about(id)!.products.length > 0 && <span className="flex flex-wrap gap-1.5">{about(id)!.products.map((p: string) => <Badge key={p}>{p}</Badge>)}</span>}
  </div>
);

const nextTo = (id: string) => lessons[lessons.findIndex((l) => l.id === id) + 1];

/** Back and on. While something waits to be deployed, going on is not the main thing. */
function Turn({ back, next, label = 'Next', quiet, className }: { back?: string; next: string; label?: string; quiet?: boolean; className?: string }) {
  return (
    <nav aria-label="Back and next" className={cn('flex justify-between gap-3 border-separator border-t pt-5', className)}>
      {back ? <ButtonLink variant="ghost" href={back}><ArrowLeft />Back</ButtonLink> : <span />}
      <ButtonLink variant={quiet ? 'outline' : 'default'} href={next} className="h-auto min-h-(--control-height) shrink whitespace-normal py-1.5">{label}<ArrowRight /></ButtonLink>
    </nav>
  );
}

/** `turn` replaces the way back and on, `memory` is the name under which the work is kept: the night shift uses the steps of lessons. */
export function Step({ lesson, i, heading, to, end, memory = lesson.id, solvedIt }: { lesson: any; i: number; heading: React.RefObject<HTMLHeadingElement | null>; to?: (n: number) => string; end?: React.ReactNode; memory?: string; solvedIt?: () => void }) {
  const { id } = lesson;
  const s = lesson.steps[i];
  const alive = useRef(true);
  const tries = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const base = useRef<Record<string, string>>({});
  const [ready, begin] = useState(false);
  const desk = useFiles({});
  const knobs = useRef<any>({ ...knobsOf(s), ...progress.of(memory).knobs?.[i] });
  const [turned, turn] = useState(knobs.current);
  const [guess, setGuess] = useState<number | undefined>(() => (s.guess ? progress.of(memory).guess?.[i] : undefined));
  const [told, tell] = useState<{ right: number; why?: string } | null>(null);
  const [verdict, say] = useState<Verdict | null>(null);
  const [hinted, hint] = useState(0);
  const [solved, solve] = useState(false);
  const [asked, watch] = useState(false);
  const [open, unlock] = useState(() => !s.gate || Boolean(progress.of(memory).solved?.[i]));
  const [lost, lose] = useState<{ files: Record<string, string>; knobs: any } | null>(null);
  const word = useRef<HTMLDivElement>(null);
  const [change, compare] = useState<string>();
  /** What a screen reader says. One place for the whole step, so that nothing is said twice and nothing is lost. */
  const [heard, hear] = useState('');
  const figures = useRef<any[]>([]);
  const result_ = useRef<HTMLDivElement>(null);
  // Nobody should wait ten seconds to hear if a guess was right.
  const stage = useStage({ ...s, idle: s.guess ? 'First say what you think will happen.' : s.idle, ...(s.guess ? { most: 4 } : {}) });

  const paths: string[] = (!open && s.before) || (s.show ?? Object.keys(desk.files));
  const code = ready && s.show !== null && paths.length > 0 && Object.keys(desk.files).length > 0;
  const edits = Boolean(s.goal && !s.locked && code && open);
  const keep = (path: string, text: string) => {
    const p = progress.of(memory);
    progress.save(memory, { work: { ...p.work, [i]: { ...p.work?.[i], [path]: text } } });
  };
  const keepKnobs = () => progress.save(memory, { knobs: { ...progress.of(memory).knobs, [i]: knobs.current } });

  /** `quick`: nobody has pressed the button. `still`: show only the end. */
  async function run({ quick = false, still = false } = {}) {
    if (!s.scene) return;
    stage.busy(true);
    desk.fail(null);
    // The page keeps its height while the night goes on, so that nothing jumps under a finger.
    if (result_.current) result_.current.style.minHeight = quick && !tries.current ? '' : `${result_.current.offsetHeight}px`;
    say(null);
    compare(undefined);
    if (!quick) hear(edits ? 'Deploying. The night begins.' : 'The night begins.');
    const result = await perform({ kind: 'step', lesson: id, step: i, files: desk.now, knobs: knobs.current });
    if (!alive.current || result.cancelled) return;
    stage.busy(false);
    if (!result.ok) {
      stage.fail();
      if (result_.current) result_.current.style.minHeight = '';
      hear('');
      if (code || Object.keys(desk.now).length) desk.fail(result.mistake);
      else say({ mistake: result.mistake.message });
      if (result.mistake.stack) console.error(result.mistake.stack);
      return;
    }
    if (!quick) tries.current++;
    // The remark below the picture often names the cure.
    if (s.gate && !result.goal?.met) result.after = undefined;
    const silent = quick && !tries.current;
    // Kept at once: whoever leaves during the replay has solved it all the same.
    if (result.goal?.met && !silent) {
      progress.save(memory, { solved: { ...progress.of(memory).solved, [i]: true } });
      solvedIt?.();
    }
    // A visit that failed knows its line. Point at it.
    if (code && !silent && !result.goal?.met) desk.point(result.report);
    stage.show(result, {
      still, loud: !silent,
      done: () => {
        const read: any[] = result.read ?? [];
        if (result_.current) result_.current.style.minHeight = '';
        if (edits && !silent) compare(changes(figures.current, read));
        figures.current = read;
        const word = result.goal ? (result.goal.met ? s.goal.met ?? 'The goal is reached.' : result.goal.why) : s.break ? (result.broken ? s.break.because : 'It still holds.') : result.after;
        if (!silent || s.knobs) hear(plainly([result.goal && (result.goal.met ? 'Goal reached.' : 'Not yet.'), word, ...read.map(([a, b]) => `${a}: ${b}.`)].filter(Boolean).join(' ')));
        if (s.guess) tell({ right: result.right, why: result.why });
        if (result.goal?.met) {
          say({ met: true, say: s.goal.met ?? 'That works. The goal is reached.', and: s.because });
          if (!silent) meteor();
        } else if (result.goal) say(silent && !s.knobs ? null : { say: result.goal.why });
        if (s.break) say(result.broken ? { met: true, say: s.break.because } : silent ? null : { say: 'It still holds. Try something else.' });
      },
    });
  }

  useEffect(() => {
    alive.current = true;
    filesAt(lesson, i).then((files) => {
      if (!alive.current) return;
      base.current = files;
      desk.put({ ...files, ...progress.of(memory).work?.[i] });
      begin(true);
      if (s.goal && s.auto === false && progress.of(memory).solved?.[i]) say({ met: true, say: 'You have solved this one.', and: s.because });
      if (s.scene && s.auto !== false && !s.guess) run({ quick: true });
      else if (s.scene && s.auto !== false && guess !== undefined) run({ quick: true, still: true });
    });
    return () => {
      alive.current = false;
      clearTimeout(wait.current);
    };
  }, []);

  const set = (k: any, v: any) => {
    turn((knobs.current = { ...knobs.current, [k.id]: v }));
    keepKnobs();
    if (k.file) desk.replace(turnKnobs(s, desk.now, knobs.current), paths);
    clearTimeout(wait.current);
    wait.current = setTimeout(() => run({ quick: true, still: k.still }), k.options ? 0 : 220);
    tries.current++;
  };
  const show = async () => {
    lose({ files: desk.now, knobs: knobs.current });
    const right = await filesAt(lesson, i, true);
    const files = s.best ? turnKnobs(s, right, { ...knobs.current, ...s.best }) : right;
    desk.replace(files, paths);
    for (const p of Object.keys(files)) if (files[p] !== base.current[p]) keep(p, files[p]);
    // Some solutions also need a switch.
    turn((knobs.current = { ...knobs.current, ...s.best }));
    keepKnobs();
    solve(true);
    run();
    // The button is gone now. Go on where the answer is.
    requestAnimationFrame(() => word.current?.focus());
  };
  const again = () => {
    lose({ files: desk.now, knobs: knobs.current });
    const without = (of: any) => Object.fromEntries(Object.entries(of ?? {}).filter(([n]) => n !== String(i)));
    const p = progress.of(memory);
    progress.save(memory, { work: without(p.work), knobs: without(p.knobs) });
    turn((knobs.current = knobsOf(s)));
    solve(false);
    hint(0);
    tries.current = 0;
    desk.replace(base.current, paths, { mark: false });
    run({ quick: true });
  };
  const back = () => {
    if (!lost) return;
    for (const [p, t] of Object.entries(lost.files)) if (t !== base.current[p]) keep(p, t);
    turn((knobs.current = lost.knobs));
    keepKnobs();
    desk.replace(lost.files, paths, { mark: false });
    lose(null);
    solve(false);
    run();
    // This button is gone, too.
    editor.current?.querySelector('textarea')?.focus({ preventScroll: true });
  };

  const markOf = (n: number): Mark => (told ? (n === told.right ? 'right' : n === guess ? 'wrong' : 'open') : n === guess ? 'picked' : 'open');
  const choice = s.choose && <Judge {...s.choose} found={() => unlock(true)} />;
  const met = verdict?.met;
  const editor = useRef<HTMLDivElement>(null);
  const deploy = (more?: object) => (
    <RunButton {...more} busy={stage.state.busy} variant={edits && !met ? 'default' : 'outline'} onRun={() => run()}><Play />{s.run ?? (edits ? 'Deploy to the planet' : 'Play it again')}</RunButton>
  );
  return (
    <>
    <div role="status" className="sr-only">{heard}</div>
    <div className={cn(GRID, !s.scene && 'lg:grid-cols-[minmax(0,47.5rem)]')}>
      <article className="enter flex min-w-0 flex-col gap-5 lg:col-start-1">
        {i === 0 && to && <><Aim id={id} className="border-separator border-b pb-5" /><Before id={id} /></>}
        <h2 ref={heading} tabIndex={-1} className="type-heading">{s.title}</h2>
        <Prose>{s.text}</Prose>
        {s.guess && (
          <Question ask={<Say>{s.guess.ask}</Say>}>
            {s.guess.options.map((o: string, n: number) => (
              <Answer key={n} pressed={n === guess} mark={markOf(n)} onClick={() => {
                progress.save(memory, { guess: { ...progress.of(memory).guess, [i]: n } });
                setGuess(n);
                tell(null);
                watch(true);
                run();
              }}><Flat>{o}</Flat></Answer>
            ))}
            <div ref={word} tabIndex={-1}>
              <Why first={guess === undefined ? undefined : guess === told?.right ? 'Yes.' : 'Not quite.'}>{told?.why ?? (asked ? 'Watch what happens.' : undefined)}</Why>
            </div>
            {!told && guess === undefined && !asked && <Button variant="link" size="sm" className="self-start" onClick={() => (watch(true), run(), word.current?.focus())}>Show me without guessing</Button>}
          </Question>
        )}
        {(!s.show || s.gate) && choice}
        {s.sort && <Sorting {...s.sort} />}
        {s.knobs && open && (
          <Card><CardContent className="flex flex-col gap-4 py-4 first:pt-4">
            {s.knobs.map((k: any) => <Knob key={k.id} k={k} value={turned[k.id]} change={(v) => set(k, v)} />)}
          </CardContent></Card>
        )}
        {s.break && <Alert tone="warning" icon={<Zap />} title="Prove this wrong"><Say>{s.break.claim}</Say></Alert>}
        {s.goal && open && <Alert icon={<Target />} title="Your goal"><Say>{s.goal.say}</Say></Alert>}
        {code && <div ref={editor} className="contents"><CodeEditor desk={desk} show={paths} open={edits ? s.open ?? paths : []} onEdit={(p, t) => (desk.edit(p, t), keep(p, t), lose(null))} onRun={() => run()} action={edits ? deploy({ size: 'sm' }) : undefined} /></div>}
        {/* A question about a file comes after the file. */}
        {s.show && !s.gate && choice}
        {open && (s.goal || (s.scene && !s.guess && !s.knobs)) && (
          <>
            <div className="flex flex-wrap items-center gap-2" data-actions>
              {!edits && deploy()}
              {edits && <Button variant="ghost" onClick={again}>Start over</Button>}
              {edits && lost && <Button variant="ghost" onClick={back}><Undo2 />Bring my code back</Button>}
              {!met && (hinted < (s.hints?.length ?? 0) ? <Button variant="ghost" onClick={() => hint(hinted + 1)}>Give me a hint</Button>
                : (s.answer || s.best) && !solved ? <Button variant="ghost" onClick={show}>Show me the solution</Button> : null)}
            </div>
            <div ref={s.guess ? undefined : word} tabIndex={-1} role="status" aria-atomic="false" className="flex flex-col gap-2 empty:hidden">
              {s.hints?.slice(0, hinted).map((h: string, n: number) => <Alert key={n} title={`Hint ${n + 1}`} role={undefined} className="bg-muted"><Say>{h}</Say></Alert>)}
              {solved && <p>{s.answer ? 'This is one way to do it. The changed lines are marked. Which of them would you take out to get the old problem back?' : 'This is one way to do it.'}</p>}
            </div>
          </>
        )}
        <div ref={result_} className="flex flex-col gap-3 empty:hidden">
          {change && <p className="type-small text-muted-foreground"><strong className="font-medium text-foreground">Since the run before. </strong>{change}</p>}
          {open && verdict && <Outcome quiet of={verdict} />}
        </div>
        {s.more && <Accordion items={[{ title: s.more.title, content: <div className="flex flex-col gap-4 text-foreground"><Prose>{s.more.text}</Prose>{s.more.code && <Listing path={s.more.file ?? ''} title={s.more.file ?? null} code={s.more.code} />}</div> }]} />}
      </article>
      {s.scene && <Stage quiet of={stage.state} className="lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2" />}
      {end ?? (to && <Turn back={i ? to(i - 1) : undefined} next={to(i + 1)} label={s.goal && !met ? 'Skip this for now' : 'Next'} quiet={Boolean((s.goal && !met) || (s.guess && !told))} className="lg:col-start-1" />)}
    </div>
    </>
  );
}

/** What is different now, in one line: the numbers before and after. */
function changes(before: any[], now: any[]) {
  const all = now.flatMap(([label, value]) => {
    const was = before.find(([l]) => l === label)?.[1];
    return was === undefined || String(was) === String(value) ? [] : [`${label}: ${was} before, ${value} now.`];
  });
  return !before.length ? undefined : all.length ? all.slice(0, 3).join(' ') : 'The numbers are the same as before.';
}
/** Text from a lesson without its marks. */
const plainly = (s: string) => s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/ ?\[\^[\w.-]+\]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '');

/** A question of judgement. Every answer gets a reason, also the good one. */
function Judge({ ask, options, note, found }: { ask: string; options: any[]; note?: string; found?: () => void }) {
  const [seen, see] = useState<Set<number>>(new Set());
  return (
    <Question ask={<Say>{ask}</Say>}>
      {mixed(options, ask).map((n) => [options[n], n] as const).map(([o, n]) => (
        <div key={n} className="flex flex-col gap-2">
          <Answer pressed={seen.has(n)} mark={!seen.has(n) ? 'open' : o.good === true ? 'right' : o.good ? 'almost' : 'wrong'} onClick={() => (see(new Set(seen).add(n)), o.good === true && found?.())}><Flat>{o.say}</Flat></Answer>
          <Why first={o.good === true ? 'Yes.' : o.good ? 'That works, too.' : 'Not the best answer.'}>{seen.has(n) ? o.why : undefined}</Why>
        </div>
      ))}
      {note && <p className="type-small text-muted-foreground"><Say>{note}</Say></p>}
    </Question>
  );
}

/** Eight things, four shelves. Every choice gets a reason, also the wrong ones. */
function Sorting({ bins, items }: { bins: [string, string][]; items: any[] }) {
  const [put, set] = useState<Record<number, string>>({});
  const fits = (item: any, bin?: string) => (bin === item.best ? 'right' : bin && item.also?.[bin] ? 'almost' : bin ? 'wrong' : undefined);
  const done = items.filter((item, i) => ['right', 'almost'].includes(fits(item, put[i]) ?? '')).length;
  return (
    <div className="flex flex-col gap-4">
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-4">
        {items.map((item, i) => {
          const bin = put[i];
          const how = fits(item, bin);
          return (
            <li key={i}><Card className="h-full"><CardContent className="flex flex-col gap-3">
              <p className="type-label"><Say>{item.say}</Say></p>
              <OneOf label={item.say.replace(/[*`[\]]/g, '')} items={bins.map(([value, label]) => ({ value, label }))} value={bin} onChange={(v) => set({ ...put, [i]: v })} />
              <Verdictline how={how}>{bin && (item.also?.[bin] ?? item.why[bin])}</Verdictline>
            </CardContent></Card></li>
          );
        })}
      </ol>
      <p role="status" className="type-small text-muted-foreground">{done} of {items.length} found their place.</p>
    </div>
  );
}
const SAID = { right: ['Yes.', 'text-success-text'], almost: ['That works, too.', ''], wrong: ['Not the best place.', 'text-ember'] };
const Verdictline = ({ how, children }: { how?: 'right' | 'almost' | 'wrong'; children?: string }) => (
  <div role="status" className="empty:hidden">{how && <p className="enter"><strong className={SAID[how][1]}>{SAID[how][0]} </strong><Say>{children}</Say></p>}</div>
);

function Knob({ k, value, change }: { k: any; value: any; change: (v: any) => void }) {
  if (k.pool) return <Ordered k={k} value={value} change={change} />;
  if (k.options) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span aria-hidden="true" className="type-label">{k.label}</span>
        <OneOf label={k.label} items={k.options.map((o: any) => ({ value: o.value ?? o, label: o.label ?? String(o) }))} value={value} onChange={change} />
      </div>
    );
  }
  // Steps may be uneven: 1, 10, 60, 3600.
  const scale: number[] | undefined = k.values;
  const write = (v: number) => `${v.toLocaleString('en')}${k.unit ? ` ${k.unit}` : ''}`;
  return scale
    ? <Slider label={k.label} min={0} max={scale.length - 1} value={scale.indexOf(value)} format={(n) => write(scale[n])} onValueChange={(n) => change(scale[n])} />
    : <Slider label={k.label} min={k.min} max={k.max} step={k.step ?? 1} value={value} format={write} onValueChange={change} />;
}

/** A list whose order matters: take something from below, move it up or down, or put it back. */
function Ordered({ k, value, change }: { k: any; value: string[]; change: (v: string[]) => void }) {
  const [said, say] = useState('');
  const pool = useRef<HTMLDivElement>(null);
  const of = (id: string) => k.pool.find((p: any) => p.id === id);
  const set = (next: string[], text: string) => {
    change(next);
    say(text);
    pool.current?.focus();
  };
  const rest = k.pool.filter((p: any) => !value.includes(p.id));
  return (
    <div ref={pool} tabIndex={-1} role="group" aria-label={k.label} className="flex flex-col gap-3">
      <p className="type-label">{k.label}</p>
      {value.length ? (
        <SortableList label={k.label} className="[&_.truncate]:whitespace-normal" onItemsChange={(list) => change(list.map((x) => x.id))}
          items={value.map((id, n) => ({
            id, label: of(id).say, icon: <span className="type-label w-5 text-center tabular-nums">{n + 1}</span>,
            note: (
              <span className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
                {of(id).note}
                <IconButton size="sm" tooltip={false} label={`Take away: ${of(id).say}`} icon={<X />} onClick={() => set(value.filter((x) => x !== id), `${of(id).say} is not on the list any more.`)} />
              </span>
            ),
          }))} />
      ) : <p className="text-muted-foreground">The list is empty. Everybody goes on sleeping.</p>}
      {rest.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {rest.map((p: any) => (
            <Button key={p.id} variant="secondary" className="h-auto min-h-(--control-height) shrink whitespace-normal py-1.5 text-start" onClick={() => set([...value, p.id], `${p.say} is now number ${value.length + 1}.`)}>
              <Plus /><span><span className="sr-only">Add to the list: </span>{p.say} {p.note && <small className="whitespace-nowrap">{p.note}</small>}</span>
            </Button>
          ))}
        </div>
      )}
      <p role="status" className="sr-only">{said}</p>
    </div>
  );
}

/** The last page: what is worth remembering, and a few questions. */
function Ending({ lesson, heading, back }: { lesson: any; heading: React.RefObject<HTMLHeadingElement | null>; back: string }) {
  const e = lesson.ends;
  const recall: any[] = lesson.recall ?? [];
  const [answers, set] = useState<Record<number, number>>({});
  const next = nextTo(lesson.id);
  const [passed, pass] = useState(() => Boolean(progress.of(lesson.id).finished));
  const seen = progress.visited(lesson.id);
  const number = lessons.findIndex((l) => l.id === lesson.id) + 1;
  const goals = lesson.steps.flatMap((s: any, n: number) => (s.goal ? [n] : []));
  const open = goals.filter((n: number) => !progress.of(lesson.id).solved?.[n]);
  const answer = (i: number, n: number) => {
    const all = { ...answers, [i]: n };
    set(all);
    const p = progress.of(lesson.id);
    // What was wrong comes back tomorrow.
    if (n !== recall[i].answer) return progress.miss(lesson.id, i);
    if (!recall.every((q, k) => all[k] === q.answer)) return;
    if (!p.finished) return progress.finish(lesson.id), pass(true), meteor();
    if (Date.now() - (p.seen ?? 0) > 43_200_000) progress.save(lesson.id, { seen: Date.now(), level: (p.level ?? 0) + 1, missed: null });
    meteor();
  };
  const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="flex flex-col gap-4"><h3 className="type-subheading">{title}</h3>{children}</section>;
  const list = (items: string[]) => <ul className="bullets">{items.map((x, i) => <li key={i}><Say>{x}</Say></li>)}</ul>;
  return (
    <div className="flex flex-col gap-9 pb-14 [&>*:not([role=region])]:max-w-190">
      <div className="flex flex-col gap-4">
        <h2 ref={heading} tabIndex={-1} className="type-heading">What to keep</h2>
        <Prose className="type-lead">{e.keep}</Prose>
      </div>
      {!passed ? (
        <Alert icon={<ListOrdered />} title={`You have seen ${seen.filter((n) => n < lesson.steps.length).length} of ${lesson.steps.length} steps`} action={<Button size="sm" variant="outline" onClick={() => (progress.finish(lesson.id), pass(true), heading.current?.focus({ preventScroll: true }))}>I know this already</Button>}>This lesson is not marked as done yet. Answer the questions below, or go back to the steps that you have not seen.</Alert>
      ) : (
        <Alert tone="success" title={`Lesson ${number} is done. ${progress.done()} of ${lessons.length}`} action={<ButtonLink size="sm" variant="outline" href={next ? `#${next.id}` : '#shift'}>{next ? `Next: ${next.title}` : 'To the night shift'}<ArrowRight /></ButtonLink>}>{recall.length > 0 ? 'The questions below show if it stays with you.' : null}</Alert>
      )}
      {passed && open.length > 0 && (
        <p className="text-muted-foreground">{goals.length - open.length} of {goals.length} goals reached. Still open: {open.map((n: number, k: number) => <span key={n}>{k > 0 && ', '}<a className="link" href={`#${lesson.id}/${n}`}>{lesson.steps[n].title}</a></span>)}.</p>
      )}
      <Diagram as="h3" of={(diagrams as any)[lesson.id]} title="How it works" />
      {recall.length > 0 && Part({ title: 'Do you remember?', children: <div className="flex flex-col gap-8">{recall.map((q, i) => <Recall key={i} q={q} chosen={answers[i]} choose={(n) => answer(i, n)} />)}</div> })}
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
        {e.use && Part({ title: 'Use it when', children: list(e.use) })}
        {e.not && Part({ title: 'Skip it when', children: list(e.not) })}
      </div>
      {e.numbers && Part({ title: 'Numbers worth knowing', children: <Numbers of={e.numbers} /> })}
      {e.connects && Part({ title: 'How it connects', children: <Prose>{e.connects}</Prose> })}
      {e.real && Part({ title: e.real.title ?? 'On your own account', children: <><Prose>{e.real.say}</Prose>{e.real.files?.map(([name, text]: string[]) => <Listing key={name} path={name} code={text} />)}<Prose>{e.real.after}</Prose></> })}
      {e.ask && Part({ title: 'Ask Claude Code', children: <AskLine text={e.ask} /> })}
      <Before id={lesson.id} after />
      <Turn back={back} next={next ? `#${next.id}` : '#lessons'} label={next ? `Next: ${next.title}` : 'All lessons'} />
    </div>
  );
}
