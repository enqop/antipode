import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ArrowRight, Activity, BrickWallShield, Check, Clock, CodeXml, Copy, Database, Mountain, Sparkles, VenetianMask, type LucideIcon } from 'lucide-react';
import { cn } from '@/components/lib/cn';
import { useState } from 'react';
import { lesson as about, lessons, parts } from '../content/curriculum.js';
import { chapters } from '../content/diagrams.js';
import { loadLesson } from '../lesson.js';
import { Sketch } from './diagram';
import { Answer, Flat, Question, useLoaded, Why } from './parts';
import { progress } from './progress.js';

export function LessonsPage() {
  const [due] = useState(() => progress.due());
  const done = lessons.filter((l) => progress.of(l.id).finished).length;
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
      <nav aria-label="Chapters" className="mb-12"><ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {parts.map((p, i) => {
          const mine = lessons.filter((l) => l.part === p.id);
          const ready = mine.filter((l) => progress.part(l.id) === 1).length;
          const { icon: Icon, tone } = SIGNS[p.id]!;
          return (
            <li key={p.id}>
              <a href={`#part-${p.id}`} onClick={(e) => (e.preventDefault(), document.getElementById(`part-${p.id}`)?.scrollIntoView({ block: 'start' }), document.getElementById(`part-${p.id}`)?.focus({ preventScroll: true }))} className="stop surface pressable h-full flex-row! items-center! gap-4! p-4! hover:bg-accent">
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
    </div>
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
  const l = due[i];
  return (
    <Card className="mb-10 bg-wash">
      <CardContent aria-live="polite" className="flex flex-col items-start gap-4">
        {l ? <Star key={l.id} l={l} title={due.length === 1 ? 'Do you still know this?' : `${due.length} questions from earlier`} last={i === due.length - 1} next={() => next(i + 1)} />
          : <><h2 className="type-heading">You still know it</h2><p>The next questions will take longer to come.</p></>}
      </CardContent>
    </Card>
  );
}

function Star({ l, title, last, next }: { l: any; title: string; last: boolean; next: () => void }) {
  const [level] = useState(() => progress.of(l.id).level ?? 0);
  const [chosen, choose] = useState<number>();
  const q = useLoaded(async () => (await loadLesson(l.id)).recall.at(level % 2), [l.id]);
  if (!q) return null;
  const said = chosen !== undefined;
  return (
    <>
      <h2 className="type-heading">{title}</h2>
      <p className="text-muted-foreground">It is from <a className="link" href={`#${l.id}`}>{about(l.id)!.title}</a>. Do you still know it?</p>
      <div className="w-full max-w-2xl">
        <Recall q={q} chosen={chosen} choose={(n) => {
          choose(n);
          progress.save(l.id, n === q.answer ? { seen: Date.now(), level: level + 1 } : { seen: Date.now(), level: 0 });
        }} />
      </div>
      {said && <Button variant="outline" onClick={next}>{last ? 'Done' : 'Next question'}</Button>}
    </>
  );
}

/** A question that can be answered once. */
export function Recall({ q, chosen, choose }: { q: any; chosen?: number; choose: (n: number) => void }) {
  const said = chosen !== undefined;
  return (
    <Question ask={<Flat>{q.q}</Flat>}>
      {q.options.map((o: string, n: number) => (
        <Answer key={n} pressed={said ? n === chosen : undefined} mark={!said ? 'open' : n === q.answer ? 'right' : n === chosen ? 'wrong' : 'rest'} onClick={() => said || choose(n)}><Flat>{o}</Flat></Answer>
      ))}
      <Why first={chosen === q.answer ? 'Yes.' : 'No.'}>{said ? q.why : undefined}</Why>
    </Question>
  );
}
