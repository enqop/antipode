// The night shift: somebody calls and says what they see. First the cause, then the repair.

import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { ArrowRight, Check, Phone } from 'lucide-react';
import { useRef, useState } from 'react';
import { lesson as about } from '../content/curriculum.js';
import { asCall, call, calls } from '../content/shift.js';
import { loadLesson } from '../lesson.js';
import { Step } from './lesson';
import { useLoaded } from './parts';
import { progress } from './progress.js';

const source = (c: any) => about(c.from.split('/')[0])!;
/** What somebody has learned comes first. After that, the night goes on in its order. */
const nextCall = (not?: string) => {
  const open = calls.filter((c) => c.id !== not && !progress.call(c.id));
  return open.find((c) => progress.of(source(c).id).finished) ?? open[0];
};

export const ShiftPage = ({ at }: { at?: string }) => (at && call(at) ? <Call c={call(at)} /> : <Board />);

function Board() {
  const solved = progress.calls();
  const next = nextCall();
  return (
    <div className="page py-10 lg:py-14">
      <div className="mb-10 flex flex-col items-start gap-6">
        <PageHeader title="The night shift" className="mb-0 pb-0" description="You sit next to the telephone. People say what they see, and not which product it is about, because they do not know. Look at what has happened, say what is wrong, and then repair it in the code. If a call is new to you, it is no exam: every answer has a reason, and afterwards you see which lesson it belongs to." />
        {next ? <ButtonLink href={`#shift-${next.id}`}><Phone />{solved ? 'Take the next call' : 'Take the first call'}</ButtonLink> : <p className="type-lead">The sun rises, and nobody calls any more. All {calls.length} are solved.</p>}
      </div>
      <p className="type-small mb-2 text-muted-foreground">{solved} of {calls.length} solved</p>
      <ol className="-mx-3 grid gap-x-10 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-6">
        {calls.map((c) => (
          <li key={c.id}>
            <a href={`#shift-${c.id}`} className="group grid min-h-11 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4 rounded-field px-3 py-3 hover:bg-accent">
              <span className="font-mono text-muted-foreground tabular-nums">{c.at}</span>
              <span className="type-subheading underline-offset-4 group-hover:underline">{c.title}</span>
              {progress.call(c.id) ? <Badge tone="success"><Check />solved</Badge> : <span />}
              <span className="col-start-2 text-muted-foreground">{c.who}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Call({ c }: { c: any }) {
  const [id, n] = c.from.split('/');
  const heading = useRef<HTMLHeadingElement>(null);
  const [solved, solve] = useState(() => progress.call(c.id));
  const lesson: any = useLoaded(async () => {
    const of = await loadLesson(id);
    return { ...of, steps: of.steps.map((s: any, i: number) => (i === Number(n) ? asCall(of, c) : s)) };
  }, [c.id]);
  if (!lesson) return <div className="page min-h-dvh" />;
  const next = nextCall(c.id);
  return (
    <div className="page">
      <header className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-4">
        <div>
          <p className="type-small"><a className="text-muted-foreground hover:underline" href="#shift">The night shift</a></p>
          <h1 className="type-subheading">{c.at}, the telephone rings</h1>
        </div>
      </header>
      <Step lesson={lesson} i={Number(n)} heading={heading} memory={`shift-${c.id}`} solvedIt={() => solve(true)} end={
        <nav aria-label="Next call" className="flex flex-col gap-4 border-separator border-t pt-5 lg:col-start-1">
          {solved && <p>This belongs to <a className="link" href={`#${id}`}>{source(c).title}</a>. {progress.of(id).finished ? 'You have done this lesson.' : 'The lesson shows where it comes from, and how to break it again.'}</p>}
          <div className="flex justify-between gap-3">
            <ButtonLink variant="ghost" href="#shift">All calls</ButtonLink>
            {next && <ButtonLink variant={solved ? 'default' : 'outline'} href={`#shift-${next.id}`}>{solved ? 'Next call' : 'Another call'}<ArrowRight /></ButtonLink>}
          </div>
        </nav>} />
    </div>
  );
}
