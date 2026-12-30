// One lesson, one step at a time: words and controls on the left, the planet on
// the right. The address says which step: #cache/2.

import { Accordion } from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/components/lib/cn';
import { Slider } from '@/components/ui/slider';
import { SortableList } from '@/components/ui/sortable-list';
import { Steps } from '@/components/ui/steps';
import { ArrowLeft, ArrowRight, Check, ListOrdered, Play, Plus, Target, X, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { diagrams } from '../content/diagrams.js';
import { lesson as about, lessons, partOf } from '../content/curriculum.js';
import { filesAt, knobsOf, loadLesson, turnKnobs } from '../lesson.js';
import { AskLine } from './ask';
import { CodeEditor, useFiles } from './code-editor';
import { Diagram } from './diagram';
import { Recall } from './lessons';
import { Answer, Flat, Listing, meteor, Numbers, OneOf, Outcome, Prose, Question, Say, useLoaded, Why, type Mark, type Verdict } from './parts';
import { progress } from './progress.js';
import { perform } from './runner.js';
import { Stage, useStage } from './stage';

const GRID = 'grid grid-cols-1 items-start gap-x-10 gap-y-6 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]';

export function LessonPage({ at: id, step }: { at: string; step?: number }) {
  const info = about(id)!;
  const lesson: any = useLoaded(() => loadLesson(id), [id]);
  const last = lesson?.steps.length ?? 0; // the page after the last step
  const [begin] = useState(() => {
    const p = progress.of(id);
    return p.finished ? 0 : p.reached ?? 0;
  });
  const at = Math.min(step ?? begin, last);
  const shown = useRef<number>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);

  if (lesson && shown.current !== at) {
    const p = progress.of(id);
    progress.save(id, { reached: Math.max(p.reached ?? 0, at), steps: last, ...(at === last && !p.finished ? { finished: Date.now(), seen: Date.now(), level: 0 } : {}) });
  }
  useEffect(() => {
    if (!lesson) return;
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
                  icon={i !== at && (progress.of(id).finished || i <= (progress.of(id).reached ?? -1)) ? <Check /> : <span className="w-4 text-center tabular-nums">{i + 1}</span>}>{name}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      {at === last ? <Ending lesson={lesson} heading={heading} back={to(at - 1)} /> : <Step key={at} lesson={lesson} i={at} heading={heading} to={to} />}
    </div>
  );
}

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

function Step({ lesson, i, heading, to }: { lesson: any; i: number; heading: React.RefObject<HTMLHeadingElement | null>; to: (n: number) => string }) {
  const { id } = lesson;
  const s = lesson.steps[i];
  const alive = useRef(true);
  const tries = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const base = useRef<Record<string, string>>({});
  const [ready, begin] = useState(false);
  const desk = useFiles({});
  const knobs = useRef<any>(knobsOf(s));
  const [turned, turn] = useState(knobs.current);
  const [guess, setGuess] = useState<number | undefined>(() => (s.guess ? progress.of(id).guess?.[i] : undefined));
  const [told, tell] = useState<{ right: number; why?: string } | null>(null);
  const [verdict, say] = useState<Verdict | null>(null);
  const [hinted, hint] = useState(0);
  const [solved, solve] = useState(false);
  const stage = useStage({ ...s, idle: s.guess ? 'First say what you think will happen.' : s.idle });

  const paths: string[] = s.show ?? Object.keys(desk.files);
  const code = ready && s.show !== null && paths.length > 0 && Object.keys(desk.files).length > 0;
  const edits = Boolean(s.goal && !s.locked && code);
  const keep = (path: string, text: string) => {
    const p = progress.of(id);
    progress.save(id, { work: { ...p.work, [i]: { ...p.work?.[i], [path]: text } } });
  };

  /** `quick`: nobody has pressed the button. `still`: show only the end. */
  async function run({ quick = false, still = false } = {}) {
    if (!s.scene) return;
    stage.busy(true);
    desk.fail(null);
    say(null);
    const result = await perform({ kind: 'step', lesson: id, step: i, files: desk.now, knobs: knobs.current });
    if (!alive.current || result.cancelled) return;
    stage.busy(false);
    if (!result.ok) {
      if (code || Object.keys(desk.now).length) desk.fail(result.mistake);
      else say({ mistake: result.mistake.message });
      if (result.mistake.stack) console.error(result.mistake.stack);
      return;
    }
    if (!quick) tries.current++;
    const silent = quick && !tries.current;
    stage.show(result, {
      still,
      done: () => {
        if (s.guess) tell({ right: result.right, why: result.why });
        if (result.goal?.met) {
          say({ met: true, say: s.goal.met ?? 'That works. The goal is reached.', and: s.because });
          progress.save(id, { solved: { ...progress.of(id).solved, [i]: true } });
          meteor();
        } else if (result.goal) say(silent ? null : { say: result.goal.why });
        if (s.break) say(result.broken ? { met: true, say: s.break.because } : silent ? null : { say: 'It still holds. Try something else.' });
      },
    });
  }

  useEffect(() => {
    alive.current = true;
    filesAt(lesson, i).then((files) => {
      if (!alive.current) return;
      base.current = files;
      desk.put({ ...files, ...progress.of(id).work?.[i] });
      begin(true);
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
    if (k.file) desk.replace(turnKnobs(s, desk.now, knobs.current), paths);
    clearTimeout(wait.current);
    wait.current = setTimeout(() => run({ quick: true, still: k.still }), k.options ? 0 : 220);
    tries.current++;
  };
  const show = async () => {
    const right = await filesAt(lesson, i, true);
    const files = s.best ? turnKnobs(s, right, { ...knobs.current, ...s.best }) : right;
    desk.replace(files, paths);
    for (const p of Object.keys(files)) if (files[p] !== base.current[p]) keep(p, files[p]);
    // Some solutions also need a switch.
    turn((knobs.current = { ...knobs.current, ...s.best }));
    solve(true);
    run();
  };
  const again = () => {
    const { [i]: _, ...rest } = progress.of(id).work ?? {};
    progress.save(id, { work: rest });
    desk.replace(base.current, paths, { mark: false });
    run({ quick: true });
  };

  const markOf = (n: number): Mark => (told ? (n === told.right ? 'right' : n === guess ? 'wrong' : 'open') : n === guess ? 'picked' : 'open');
  const choice = s.choose && <Judge {...s.choose} />;
  const met = verdict?.met;
  return (
    <>
    {i === 0 && <div className="mb-8"><Diagram of={(diagrams as any)[id]} title="How it works" /></div>}
    <div className={cn(GRID, !s.scene && 'lg:grid-cols-[minmax(0,47.5rem)]')}>
      <article className="enter flex min-w-0 flex-col gap-5 lg:col-start-1">
        <h2 ref={heading} tabIndex={-1} className="type-heading">{s.title}</h2>
        <Prose>{s.text}</Prose>
        {s.guess && (
          <Question ask={<Say>{s.guess.ask}</Say>}>
            {s.guess.options.map((o: string, n: number) => (
              <Answer key={n} pressed={n === guess} mark={markOf(n)} onClick={() => {
                progress.save(id, { guess: { ...progress.of(id).guess, [i]: n } });
                setGuess(n);
                tell(null);
                run();
              }}><Flat>{o}</Flat></Answer>
            ))}
            <Why first={guess === undefined ? undefined : guess === told?.right ? 'Yes.' : 'Not quite.'}>{told?.why}</Why>
            {!told && guess === undefined && <Button variant="link" size="sm" className="self-start" onClick={() => run()}>Show me without guessing</Button>}
          </Question>
        )}
        {!s.show && choice}
        {s.sort && <Sorting {...s.sort} />}
        {s.knobs && (
          <Card><CardContent className="flex flex-col gap-4 py-4 first:pt-4">
            {s.knobs.map((k: any) => <Knob key={k.id} k={k} value={turned[k.id]} change={(v) => set(k, v)} />)}
          </CardContent></Card>
        )}
        {s.break && <Alert tone="warning" icon={<Zap />} title="Prove this wrong"><Say>{s.break.claim}</Say></Alert>}
        {s.goal && <Alert icon={<Target />} title="Your goal"><Say>{s.goal.say}</Say></Alert>}
        {code && <CodeEditor desk={desk} show={paths} open={edits ? s.open ?? paths : []} onEdit={(p, t) => (desk.edit(p, t), keep(p, t))} onRun={() => run()} />}
        {/* A question about a file comes after the file. */}
        {s.show && choice}
        {(s.goal || (s.scene && !s.guess && !s.knobs)) && (
          <>
            <div className="flex flex-wrap items-center gap-2" data-actions>
              <Button variant={edits && !met ? 'default' : 'outline'} onClick={() => run()}><Play />{s.run ?? (edits ? 'Deploy to the planet' : 'Play it again')}</Button>
              {edits && <Button variant="ghost" onClick={again}>Start over</Button>}
              {!met && (hinted < (s.hints?.length ?? 0) ? <Button variant="ghost" onClick={() => hint(hinted + 1)}>Give me a hint</Button>
                : (s.answer || s.best) && !solved ? <Button variant="ghost" onClick={show}>Show me the solution</Button> : null)}
            </div>
            <div role="status" className="flex flex-col gap-2 empty:hidden">
              {s.hints?.slice(0, hinted).map((h: string, n: number) => <Alert key={n} title={`Hint ${n + 1}`} role={undefined} className="bg-muted"><Say>{h}</Say></Alert>)}
              {solved && <p>{s.answer ? 'This is one way to do it. The changed lines are marked. Read them before you go on.' : 'This is one way to do it.'}</p>}
            </div>
          </>
        )}
        <Outcome of={verdict} />
        {s.more && <Accordion items={[{ title: s.more.title, content: <div className="flex flex-col gap-4 text-foreground"><Prose>{s.more.text}</Prose>{s.more.code && <Listing path={s.more.file ?? ''} title={s.more.file ?? null} code={s.more.code} />}</div> }]} />}
      </article>
      {s.scene && <Stage of={stage.state} className="lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2" />}
      <Turn back={i ? to(i - 1) : undefined} next={to(i + 1)} quiet={edits && !met} className="lg:col-start-1" />
    </div>
    </>
  );
}

/** A question of judgement. Every answer gets a reason, also the good one. */
function Judge({ ask, options, note }: { ask: string; options: any[]; note?: string }) {
  const [seen, see] = useState<Set<number>>(new Set());
  return (
    <Question ask={<Say>{ask}</Say>}>
      {options.map((o, n) => (
        <div key={n} className="flex flex-col gap-2">
          <Answer pressed={seen.has(n)} mark={!seen.has(n) ? 'open' : o.good === true ? 'right' : o.good ? 'almost' : 'wrong'} onClick={() => see(new Set(seen).add(n))}><Flat>{o.say}</Flat></Answer>
          <Why>{seen.has(n) ? o.why : undefined}</Why>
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
              <Plus /><span><span className="sr-only">Add to the list: </span>{p.say} {p.note && <small className="whitespace-nowrap text-muted-foreground">{p.note}</small>}</span>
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
  const answer = (i: number, n: number) => {
    const all = { ...answers, [i]: n };
    set(all);
    if (!recall.every((q, k) => all[k] === q.answer)) return;
    const p = progress.of(lesson.id);
    if (Date.now() - (p.seen ?? 0) > 43_200_000) progress.save(lesson.id, { seen: Date.now(), level: (p.level ?? 0) + 1 });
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
      <Diagram as="h3" of={(diagrams as any)[lesson.id]} title="How it works" />
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
        {e.use && Part({ title: 'Reach for it when', children: list(e.use) })}
        {e.not && Part({ title: 'Look elsewhere when', children: list(e.not) })}
      </div>
      {e.numbers && Part({ title: 'Numbers worth knowing', children: <Numbers of={e.numbers} /> })}
      {e.real && Part({ title: e.real.title ?? 'On your own account', children: <><Prose>{e.real.say}</Prose>{e.real.files?.map(([name, text]: string[]) => <Listing key={name} path={name} code={text} />)}<Prose>{e.real.after}</Prose></> })}
      {recall.length > 0 && Part({ title: 'Do you remember?', children: <div className="flex flex-col gap-8">{recall.map((q, i) => <Recall key={i} q={q} chosen={answers[i]} choose={(n) => answer(i, n)} />)}</div> })}
      {e.connects && Part({ title: 'How it connects', children: <Prose>{e.connects}</Prose> })}
      {e.ask && Part({ title: 'Ask Claude Code', children: <AskLine text={e.ask} /> })}
      <Turn back={back} next={next ? `#${next.id}` : '#lessons'} label={next ? `Next: ${next.title}` : 'All lessons'} />
    </div>
  );
}
