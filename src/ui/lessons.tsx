import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ArrowRight, Activity, BrickWallShield, Check, Clock, CodeXml, Copy, Database, Mountain, Sparkles, VenetianMask, type LucideIcon } from 'lucide-react';
import { cn } from '@/components/lib/cn';
import { useEffect, useRef, useState } from 'react';
import { lesson as about, lessons, parts } from '../content/curriculum.js';
import { chapters } from '../content/diagrams.js';
import { calls } from '../content/shift.js';
import { loadLesson } from '../lesson.js';
import { mixed } from '../mix.js';
import { Sketch } from './diagram';
import { Answer, Flat, Question, useLoaded, Why } from './parts';
import { progress } from './progress.js';

export function LessonsPage({ at }: { at?: string }) {
  const [, again] = useState(0);
  useEffect(() => {
    if (!at) return;
    const to = document.getElementById(`part-${at}`);
    to?.scrollIntoView({ block: 'start' });
    to?.focus({ preventScroll: true });
  }, [at]);
  const [due] = useState(() => progress.due().slice(0, 5)); // more than five at once is an exam
  const done = progress.done();
  const next = progress.next();
  const hours = Math.round(lessons.reduce((n, l) => n + l.minutes, 0) / 60);
  const begun = next && progress.part(next.id) > 0;
  return (
    <div className="page py-10 lg:py-14">
      <div className="mb-10 grid grid-cols-1 items-start gap-x-14 gap-y-6 lg:grid-cols-2">
        <div>
          <PageHeader title="Lessons" className="mb-0 pb-0"
            description={done === lessons.length ? 'You have done all of them. What you know fades with time, so come back now and then.' : `${lessons.length} lessons in ${parts.length} chapters, about ${hours} hours together. The first one needs no knowledge at all. If you know the beginning, start where it gets interesting. Nothing is locked.`} />
          {done > 0 && <div className="mt-6 max-w-104"><Done of={lessons} label={`${done} of ${lessons.length} lessons done`} /></div>}
        </div>
        {next && (
          <Card className="gap-0 p-5 lg:p-6">
            <p className="type-small text-muted-foreground">{begun ? 'You were here' : done ? 'Your next lesson' : 'Start here'}</p>
            <h2 className="type-heading mt-1">{next.title}</h2>
            <p className="mt-1.5 text-muted-foreground">{next.line}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"><ButtonLink href={`#${next.id}`}>{begun ? 'Go on' : done ? 'Begin' : 'Start with the first one'}<ArrowRight /></ButtonLink><span className="type-small text-muted-foreground">{next.minutes} minutes</span></div>
          </Card>
        )}
      </div>
      {due.length > 0 && <Fading due={due} />}
      <Card className="mb-10 flex-row flex-wrap items-center justify-between gap-x-8 gap-y-4 p-5 lg:p-6">
        <div className="min-w-0 flex-1 basis-80"><h2 className="type-heading">The night shift</h2><p className="measure mt-1 text-muted-foreground">{calls.length} people call and say what they see. Nobody tells you which lesson it belongs to. That is how it is in real life, and it is the best test of what you know.</p></div>
        <ButtonLink variant="outline" href="#shift">{progress.calls() ? `${progress.calls()} of ${calls.length} solved` : 'Take a call'}<ArrowRight /></ButtonLink>
      </Card>
      <nav aria-label="Chapters" className="mb-12"><ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {parts.map((p, i) => {
          const mine = lessons.filter((l) => l.part === p.id);
          const ready = mine.filter((l) => progress.part(l.id) === 1).length;
          const { icon: Icon, tone } = SIGNS[p.id]!;
          return (
            <li key={p.id}>
              <a href={`#part-${p.id}`} className="stop surface pressable h-full flex-row! items-center! gap-4! p-4! hover:bg-accent">
                <span aria-hidden="true" className={cn('tile', tone)}><Icon /></span>
                <span className="about"><strong className="type-label">{i + 1}. {p.title}</strong><span className={cn('type-small', ready ? 'text-success-text' : 'text-muted-foreground')}>{ready ? `${ready} of ${mine.length} lessons done` : `${mine.length} lessons, ${mine.reduce((n, l) => n + l.minutes, 0)} minutes`}</span></span>
              </a>
            </li>
          );
        })}
      </ol></nav>
      {parts.map((p, i) => {
        const mine = lessons.filter((l) => l.part === p.id);
        return (
          <section key={p.id} aria-labelledby={`part-${p.id}`} className="grid grid-cols-1 items-start gap-x-12 gap-y-5 border-separator border-t py-10 md:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
            <div className="max-w-104 md:sticky md:top-22"><Sketch of={(chapters as any)[p.id]} title={p.title} /></div>
            <div>
              <p className="type-small text-muted-foreground">Chapter {i + 1} of {parts.length}</p>
              <h2 id={`part-${p.id}`} tabIndex={-1} className="type-heading mt-0.5 scroll-mt-28">{p.title}</h2>
              <p className="measure mt-1.5 text-muted-foreground">{p.say}</p>
              {mine.some((l) => progress.part(l.id)) && <div className="mt-4 max-w-80"><Done of={mine} label={`${mine.filter((l) => progress.part(l.id) === 1).length} of ${mine.length} done`} /></div>}
              <ol className="-mx-3 mt-5">{mine.map((l) => <Row key={l.id} l={l} />)}</ol>
            </div>
          </section>
        );
      })}
      <Forget done={() => again((n) => n + 1)} />
    </div>
  );
}

/** Begin again from zero. It cannot be taken back, so it asks. */
function Forget({ done }: { done: () => void }) {
  const [state, set] = useState<'' | 'asks' | 'gone'>('');
  const ask = useRef<HTMLButtonElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => (state === 'asks' ? ask.current : state === 'gone' ? said.current : null)?.focus(), [state]);
  if (!Object.keys(progress.all()).length && state !== 'gone') return null;
  return (
    <section aria-label="Your progress" className="border-separator border-t py-8">
      {state === 'gone' ? <p ref={said} tabIndex={-1} className="text-muted-foreground">Your progress is erased. Everything is new again.</p>
        : state === 'asks' ? (
          <Alert tone="warning" className="max-w-3xl" title="Erase your progress in all lessons and calls?" action={<>
            <Button ref={ask} size="sm" variant="outline" onClick={() => set('')}>Keep it</Button>
            <Button size="sm" variant="destructive" onClick={() => (progress.forget(), set('gone'), done())}>Erase it</Button>
          </>}>What is done, your answers and the code that you wrote in the steps will be gone. This cannot be taken back. The playground keeps its files.</Alert>
        ) : <p className="text-muted-foreground">Your progress is kept in this browser and nowhere else. <Button variant="link" onClick={() => set('asks')}>Erase it and begin again</Button></p>}
    </section>
  );
}

/** Each chapter has a sign, in the color of what it is about. */
const SIGNS: Record<string, { icon: LucideIcon; tone: string }> = {
  far: { icon: Mountain, tone: 'far' }, near: { icon: Copy, tone: 'near' }, code: { icon: CodeXml, tone: 'code' },
  state: { icon: Database, tone: 'near' }, later: { icon: Clock, tone: 'near' }, guard: { icon: BrickWallShield, tone: 'near' },
  mind: { icon: Sparkles, tone: 'near' }, stranger: { icon: VenetianMask, tone: 'bad' }, run: { icon: Activity, tone: 'plain' },
};

const Done = ({ of, label }: { of: any[]; label: string }) => (
  <div role="img" aria-label={label}>
    <p className="type-small text-muted-foreground">{label}</p>
    <div className="gauge mt-1.5"><div className="gauge-fill h-full" style={{ width: `${(of.reduce((n, l) => n + progress.part(l.id), 0) / of.length) * 100}%` }} /></div>
  </div>
);

function Row({ l }: { l: any }) {
  const part = progress.part(l.id);
  return (
    <li>
      <a href={`#${l.id}`} className="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5 rounded-field px-3 py-2.5 hover:bg-accent">
        <span className="type-subheading underline-offset-4 group-hover:underline">{l.title}</span>
        {part === 1 ? <Badge tone="success"><Check />done</Badge> : part ? <Badge tone="warning">begun</Badge> : <span className="type-small whitespace-nowrap text-muted-foreground">{l.minutes} min</span>}
        <span className="text-muted-foreground">{l.line}</span>
      </a>
    </li>
  );
}

/** Questions from lessons that were done long ago. One answer is enough. */
function Fading({ due }: { due: any[] }) {
  const [i, next] = useState(0);
  const [gone, miss] = useState<any[]>([]);
  const l = due[i];
  return (
    <Card className="mb-10 bg-wash">
      <CardContent aria-live="polite" className="flex flex-col items-start gap-4">
        {l ? <Star key={l.id} l={l} title={due.length === 1 ? 'Do you still know this?' : `${due.length} questions from earlier`} missed={() => miss([...gone, l])}>
          {(said) => said && <Button variant="outline" onClick={() => next(i + 1)}>{i === due.length - 1 ? 'Done' : 'Next question'}</Button>}
        </Star>
          : gone.length ? <><h2 className="type-heading">{gone.length === due.length ? 'This has faded' : `${due.length - gone.length} of ${due.length} are still there`}</h2><p>These come back tomorrow: {gone.map((x, n) => <span key={x.id}>{n > 0 && ', '}<a className="link" href={`#${x.id}`}>{x.title}</a></span>)}. Two minutes in the lesson are enough to bring them back.</p></>
            : <><h2 className="type-heading">You still know it</h2><p>The next questions will take longer to come.</p></>}
      </CardContent>
    </Card>
  );
}

const LONG = 43_200_000; // half a day: what was read an hour ago is not remembered, it is only still there

/** One question from an earlier lesson: at the beginning one that is needed now, at the end one that is due. */
export function Before({ id, after }: { id: string; after?: boolean }) {
  const [l] = useState(() => {
    if (after) return progress.due().find((x: any) => x.id !== id);
    return about(id)!.needs.map((n: string) => about(n)).find((n: any) => {
      const p = progress.of(n.id);
      return p.finished && (p.missed != null || Date.now() - (p.seen ?? p.finished) > LONG);
    });
  });
  if (!l) return null;
  return (
    <Card className="bg-wash">
      <CardContent className="flex flex-col items-start gap-3"><Star l={l} as="h3" title={after ? 'One from earlier, before you go on' : 'You will need this today'} /></CardContent>
    </Card>
  );
}

function Star({ l, title, as: H = 'h2', missed, children }: { l: any; title: string; as?: 'h2' | 'h3'; missed?: () => void; children?: (said: boolean) => React.ReactNode }) {
  const [{ level = 0, missed: last }] = useState(() => progress.of(l.id));
  const [chosen, choose] = useState<number>();
  const asked = useLoaded(async () => {
    const { recall } = await loadLesson(l.id);
    const n = recall[last] ? last : level % recall.length;
    return { q: recall[n], n };
  }, [l.id]);
  if (!asked) return null;
  const { q, n: which } = asked;
  return (
    <>
      <H className={H === 'h2' ? 'type-heading' : 'type-subheading'}>{title}</H>
      <p className="text-muted-foreground">It is from <a className="link" href={`#${l.id}`}>{about(l.id)!.title}</a>.</p>
      <div className="w-full max-w-2xl">
        <Recall q={q} chosen={chosen} choose={(n) => {
          choose(n);
          if (n === q.answer) return progress.save(l.id, { seen: Date.now(), level: level + 1, missed: null });
          progress.miss(l.id, which);
          missed?.();
        }} />
      </div>
      {children?.(chosen !== undefined)}
    </>
  );
}

/** A question that can be answered once. */
export function Recall({ q, chosen, choose }: { q: any; chosen?: number; choose: (n: number) => void }) {
  const said = chosen !== undefined;
  return (
    <Question ask={<Flat>{q.q}</Flat>}>
      {mixed(q.options, q.q).map((n) => [q.options[n], n] as const).map(([o, n]) => (
        <Answer key={n} pressed={said ? n === chosen : undefined} mark={!said ? 'open' : n === q.answer ? 'right' : n === chosen ? 'wrong' : 'rest'} onClick={() => said || choose(n)}><Flat>{o}</Flat></Answer>
      ))}
      <Why first={chosen === q.answer ? 'Yes.' : 'No.'}>{said ? q.why : undefined}</Why>
      {said && chosen !== q.answer && <p className="type-small text-muted-foreground">This question comes back tomorrow, on the page with all lessons. So there is no second try today.</p>}
    </Question>
  );
}
