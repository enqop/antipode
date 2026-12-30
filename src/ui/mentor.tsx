// Claude Code with this repository: three conversations to watch, how to begin,
// what to say, and why there are so few rules in it.

import { Button } from '@/components/ui/button';
import { cn } from '@/components/lib/cn';
import { PageHeader } from '@/components/ui/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DraftingCompass, GraduationCap, Hammer, type LucideIcon, Newspaper, PencilLine, Play, Rocket, RotateCcw, SearchCode, ShieldCheck, Siren } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { REPOSITORY, skills, spoken } from '../content/skills.js';
import { talks } from '../content/talks.js';
import { diffText } from '../diff.js';
import { Line, useOwn, Where } from './ask';
import { calm } from './dom.js';
import { Answer, Listing, OneOf, Prose, Question, Say } from './parts';
import { perform } from './runner.js';

// -------------------------------------------------------- the conversations ---

/** What a run looks like from far away. All runs of one conversation have the same scale. */
function Picture({ p, most }: { p: any; most: number }) {
  if (p.bars) return <dl className="weigh">{p.bars.map(([name, n, say]: any) => <div key={name}><dt>{name}</dt><dd><i style={{ '--w': `${Math.max(1, (n / most) * 100)}%` } as React.CSSProperties} /><span>{say}</span></dd></div>)}</dl>;
  let have = 0;
  return <div className="queue" role="img" aria-label={p.say}>{p.dots.map((yes: boolean, i: number) => <i key={i} className={!yes ? 'no' : ++have > p.fit ? 'over' : 'yes'} />)}</div>;
}

/** What has been said until now. `picture` is null while the planet is still turning. */
interface Said { move: any; words?: string; picture?: any; mistake?: string }

function Talk({ t }: { t: any }) {
  const [said, say] = useState<Said[]>([]);
  const [next, offer] = useState<string | null>(null);
  const [guess, choose] = useState<number>();
  const at = useRef({ i: 0, alive: true, now: null as any, before: null as any, most: 0 });

  /** Go on until it is their turn again. */
  async function on() {
    const a = at.current;
    offer(null);
    while (a.i < t.moves.length) {
      const m = t.moves[a.i++];
      if (m.run) {
        say((l) => [...l, { move: m, picture: null }]);
        const r = await perform({ kind: 'scene', module: 'content/playground.js', name: 'play', args: { files: { ...t.files, ...m.in } } });
        if (!a.alive || r.cancelled) return;
        if (!r.ok) return say((l) => [...l.slice(0, -1), { move: m, mistake: r.mistake.message }]);
        a.before = a.now;
        a.now = r.report;
        const p = t.picture(a.now);
        a.most ||= Math.max(...(p.bars ?? []).map(([, n]: any) => n));
        say((l) => [...l.slice(0, -1), { move: m, picture: p }]);
        continue;
      }
      const words = m.you ? undefined : m.say(a.now, a.before);
      say((l) => [...l, { move: m, words }]);
      if (m.you) continue;
      if (m.guess) return;
      if (a.i < t.moves.length && (m.change || t.moves[a.i].you)) return offer(t.moves[a.i].run ? 'Let it run again' : 'Ask further');
    }
    offer('again');
  }
  const again = () => {
    at.current = { ...at.current, i: 0, now: null, before: null, most: 0 };
    say([]);
    choose(undefined);
    on();
  };
  useEffect(() => {
    at.current = { i: 0, alive: true, now: null, before: null, most: 0 };
    on();
    const mine = at.current;
    return () => void (mine.alive = false);
  }, []);

  let last = '';
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <ol aria-live="polite" className="flex flex-col gap-7">
        {said.map(({ move: m, words, picture, mistake }, n) => {
          if (m.run) {
            last = 'the planet';
            return (
              <li key={n} className="enter flex flex-col gap-3">
                <p className="w-fit max-w-full rounded-field bg-sunk px-3.5 py-2 type-small font-mono text-success-text wrap-anywhere">{m.run}</p>
                {picture ? <Picture p={picture} most={at.current.most} /> : <p role="status" className="text-muted-foreground">{mistake ?? 'It runs …'}</p>}
              </li>
            );
          }
          const name = m.you ? 'You' : 'Claude';
          const same = last === name;
          last = name;
          return (
            <li key={n} className="enter flex flex-col gap-2">
              <p className={cn('type-subheading', m.you && 'text-muted-foreground', same && 'sr-only')}>{name}</p>
              {m.you ? <p className="type-lead"><strong className="font-mono text-link">/{t.skill} </strong>{m.you}</p> : <Prose className="type-lead">{words}</Prose>}
              {m.change && Object.entries<string>(m.change).map(([path, text]) => <Listing key={path} path="changes.diff" title={path} code={diffText(t.files[path], text)} />)}
              {m.guess && (
                <Question hide ask="Your guess">
                  {m.guess.options.map((o: string, k: number) => (
                    <Answer key={k} pressed={guess === undefined ? undefined : k === guess} disabled={guess !== undefined} onClick={() => (choose(k), on())}
                      mark={guess === undefined ? 'open' : k === m.guess.right ? 'right' : k === guess ? 'wrong' : 'rest'}>{o}</Answer>
                  ))}
                </Question>
              )}
            </li>
          );
        })}
      </ol>
      {next && <Button variant="outline" className="self-start" onClick={next === 'again' ? again : on}>{next === 'again' ? <><RotateCcw />From the beginning</> : <><Play />{next}</>}</Button>}
    </div>
  );
}

function Talks() {
  const [t, open] = useState<any>(null);
  const el = useRef<HTMLElement>(null);
  // The first one begins when somebody looks at it.
  useEffect(() => {
    if (calm()) return open(talks[0]);
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      watch.disconnect();
      open((t: any) => t ?? talks[0]);
    }, { threshold: 0.2 });
    watch.observe(el.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <section ref={el} aria-labelledby="talks" className="border-separator border-y bg-card"><div className="page grid min-h-96 grid-cols-1 items-start gap-x-14 gap-y-8 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
      <div className="flex flex-col gap-5 lg:sticky lg:top-24">
      <h2 id="talks" className="type-title">It does not guess. It tries.</h2>
      <p className="text-muted-foreground">Three conversations. The words are written in advance, as an example. The numbers are not: the planet works them out in your browser, now.</p>
      <OneOf label="Which conversation?" items={talks.map((t: any) => ({ value: t, label: t.tab }))} value={t} onChange={open} />
      </div>
      {t && <Talk key={t.tab} t={t} />}
    </div></section>
  );
}

// ---------------------------------------------------------------- the rest ---

const BEGIN = {
  here: ['The repository has everything: the lessons, the planet, and the skills.', `git clone https://github.com/${REPOSITORY}\ncd antipode\nclaude`],
  own: ['The skills come as a plugin, and bring the planet along. Then they work in any folder. In Claude Code, type:', `/plugin marketplace add ${REPOSITORY}\n/plugin install antipode-lessons@antipode`],
};

/** What people usually write for a model, and what is written here. */
const INSTEAD: [string, string][] = [
  ['First do this, then this, then this', 'What the person should have in the end, and how one recognises that it is good. The way there is different each time.'],
  ['NEVER and ALWAYS, in capital letters', 'The reason. Whoever knows it also decides well where no rule was written.'],
  ['A second model that approves every step', 'Tests that fail, and a question to you before anything on your real account changes.'],
  ['Everything about Cloudflare, copied', 'What goes wrong again and again, and where today’s page is. A copy is old next month.'],
  ['Twenty small tools', 'One command line that explains itself. People can use it, too.'],
  ['A team of agents for everything', 'Three helpers, for the rare moments when it is an advantage to **not** know the conversation.'],
];

const SIGNS: Record<string, LucideIcon> = { mentor: GraduationCap, architect: DraftingCompass, 'break-it': Hammer, 'in-my-code': SearchCode, 'threat-model': ShieldCheck, ship: Rocket, 'on-call': Siren, 'whats-new': Newspaper, 'new-lesson': PencilLine };
const Sign = ({ id }: { id: string }) => {
  const Icon = SIGNS[id] ?? GraduationCap;
  return <span aria-hidden="true" className="tile plain"><Icon /></span>;
};

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="page flex flex-col gap-5 py-9"><h2 className="type-heading">{title}</h2>{children}</section>;

export function MentorPage() {
  const own = useOwn();
  const [say, code] = BEGIN[own ? 'own' : 'here'];
  return (
    <div className="pb-10">
      <div className="page pt-10 lg:pt-14"><PageHeader title="Somebody to ask" description="This repository makes Claude Code a mentor for Cloudflare, an architect, and somebody who breaks what you have built before others do. It can put your project on the simulated planet, let a thousand people in, switch the database off, and look at what happens." /></div>
      <Talks />
      <section className="page grid grid-cols-1 items-start gap-x-14 gap-y-6 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]"><div className="flex flex-col gap-4"><h2 className="type-heading">How to begin</h2>
        <Prose>{'You need [Claude Code](https://code.claude.com/docs/en/overview) and Node.js 22 or newer. You do not need an account at Cloudflare.'}</Prose>
        </div><div className="flex min-w-0 flex-col gap-4"><Where />
        <p>{say}</p>
        <Listing path="terminal" title={null} code={code} />
      </div></section>
      <Part title="What you can say">
        <p className="measure">You can also just ask. Then Claude chooses by itself. Only “ship” waits until you call it by its name.</p>
        <dl>
          {skills.map((s: any) => (
            <div key={s.id} className="grid grid-cols-1 gap-x-10 gap-y-2 border-separator border-t py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] lg:gap-x-14">
              <dt className="flex items-center gap-4 self-start"><Sign id={s.id} /><span className="type-subheading">{s.name}</span></dt>
              <dd className="flex min-w-0 flex-col gap-3"><p><Say>{s.gives}</Say></p><Line text={spoken(`/${s.id} ${s.say}`, own)} /></dd>
            </div>
          ))}
        </dl>
      </Part>
      <Part title="Why there are so few rules in it">
        <Prose>{'A good colleague does not need a checklist for thinking. They need to know what it is for, what is special here, and what must not happen. The people who make Claude have [written down](https://claude.dev/blog/unhobbling-agent-harnesses) that the same is true for models by now: many instructions that once helped are in the way today. So this is what we have left out, and what stands there instead.'}</Prose>
        <Table label="What is left out, and what is there instead" className="max-w-4xl max-sm:[&_:is(tr,td)]:block max-sm:[&_thead]:sr-only">
          <TableHeader><TableRow><TableHead>You would expect</TableHead><TableHead>What is there</TableHead></TableRow></TableHeader>
          <TableBody>{INSTEAD.map(([no, yes]) => <TableRow key={no}><TableCell className="align-top text-muted-foreground sm:w-2/5 max-sm:border-b-0 max-sm:pb-0">{no}</TableCell><TableCell className="align-top max-sm:first:ps-4 max-sm:ps-5"><Say>{yes}</Say></TableCell></TableRow>)}</TableBody>
        </Table>
        <Prose>{`All of it is text that you can read and change: [the skills](https://github.com/${REPOSITORY}/tree/main/.claude/skills), and [more about the reasons](https://github.com/${REPOSITORY}/blob/main/docs/mentor.md).`}</Prose>
      </Part>
      <div className="page grid grid-cols-1 gap-10 py-9 md:grid-cols-2">
        <section><h2 className="type-heading mb-4">Where it stops</h2><ul className="bullets">
          <li>Before it deploys, deletes, rolls back or writes into a real database, Claude Code asks you. This is a setting in the repository, not a request to the model. In a project of your own, your own settings count.</li>
          <li>It tries attacks on the planet only. There is no way to point the stranger at a real address.</li>
          <li>Files with secrets stay closed. The planet invents its own.</li>
        </ul></section>
        <section><h2 className="type-heading mb-4">What leaves your computer</h2><ul className="bullets">
          <li>The planet sends nothing anywhere. It has no account, no counter, and no server.</li>
          <li>What you say to Claude Code goes to Anthropic, as always.</li>
          <li>Questions about the documentation go to Cloudflare’s own server for that. You can switch it off.</li>
        </ul></section>
      </div>
      <Part title="It also works without Claude">
        <p className="measure">The command line is for people first. In the folder of any Worker project:</p>
        <Listing path="terminal" title={null} className="max-w-4xl" code={'antipode run . --say "200 people from Europe open /" --say "at 5s, D1 breaks"\nantipode stranger . --form /login --field "/search?q="\nantipode price workers.requests=30M d1.read=2B r2.gb=500\nantipode find 1101'} />
        <Prose>{'In this repository, write `node bin/antipode.mjs` in place of `antipode`, or call `npm link` once.'}</Prose>
      </Part>
    </div>
  );
}
