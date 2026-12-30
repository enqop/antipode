import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Check } from 'lucide-react';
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
  return (
    <div className="page py-10 lg:py-14">
      <PageHeader title="Lessons"
        description={done === lessons.length ? 'You have done all of them. What you know fades with time, so come back now and then.' : done ? `${done} of ${lessons.length} lessons are done.` : `${lessons.length} lessons, about ${hours} hours together. The first one needs no knowledge at all. If you know the beginning, start where it gets interesting. Nothing is locked.`} />
      {next && <ButtonLink className="mt-1 mb-10" href={`#${next.id}`}>{progress.part(next.id) ? `Go on with “${next.title}”` : done ? `Next: ${next.title}` : 'Start with the first one'}</ButtonLink>}
      {due.length > 0 && <Fading due={due} />}
      {parts.map((p) => (
        <section key={p.id} aria-labelledby={`part-${p.id}`} className="grid grid-cols-1 items-start gap-x-12 gap-y-5 border-separator border-t py-10 md:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
          <div className="max-w-104 md:sticky md:top-22"><Sketch of={(chapters as any)[p.id]} title={p.title} /></div>
          <div>
            <h2 id={`part-${p.id}`} className="type-heading">{p.title}</h2>
            <p className="measure mt-1.5 text-muted-foreground">{p.say}</p>
            <ol className="-mx-3 mt-5">{lessons.filter((l) => l.part === p.id).map((l) => <Row key={l.id} l={l} />)}</ol>
          </div>
        </section>
      ))}
    </div>
  );
}

function Row({ l }: { l: any }) {
  const part = progress.part(l.id);
  return (
    <li>
      <a href={`#${l.id}`} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5 rounded-field px-3 py-2.5 hover:bg-accent">
        <span className="type-subheading">{l.title}</span>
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
