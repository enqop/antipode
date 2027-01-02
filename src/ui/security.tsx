// Security: a night in which you build the walls yourself, a map of what holds what,
// a page about each threat, and a page to take home.

import { ActionButton } from '@/components/ui/action-button';
import { Button, ButtonLink } from '@/components/ui/button';
import { CheckboxGroup } from '@/components/ui/checkbox';
import { Fieldset } from '@/components/ui/field';
import { cn } from '@/components/lib/cn';
import { PageHeader } from '@/components/ui/page-header';
import { Switch } from '@/components/ui/switch';
import { ArrowLeft, ArrowRight, Copy, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fact } from '../../facts/facts.js';
import { lesson as about } from '../content/curriculum.js';
import { GROUPS, HAVE, LAYERS, listOf, mine, OWASP, threat, threats, threatsFile, WALLS, wallsFrom } from '../content/threats.js';
import { diffText } from '../diff.js';
import { filesAt, loadLesson, patch } from '../lesson.js';
import { store } from './dom.js';
import { Listing, OneOf, Outcome, Prose, Say, Source, type Verdict } from './parts';
import { perform } from './runner.js';
import { Stage, useStage } from './stage';

type Files = Record<string, string>;
const YOURS = new Set(['code', 'keep']);
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const WRAP = 'h-auto min-h-(--control-height) shrink whitespace-normal py-1.5';
const patched = (files: Files, answer: any): Files => Object.fromEntries(Object.entries(answer).map(([path, changes]) => [path, patch(files[path], changes)]));

/** Every line that a wall is made of. */
const Changes = ({ of }: { of: [Files, Files] | null }) => of && Object.entries(of[1]).filter(([p, t]) => t !== of[0][p]).map(([p, t]) => <Listing key={p} path="changes.diff" title={p} code={diffText(of[0][p], t)} />);

export const SecurityPage = ({ at }: { at?: string }) => {
  const t = at && threat(at);
  return t ? <Threat t={t} /> : (
    <div className="page py-10 lg:py-14">
      <PageHeader title="Security" description="The one who knocks today is often a program that reads your answer and thinks about it. It is patient, it knows every old trick, and it costs almost nothing. You cannot stop it from knocking. You can decide where its way ends." />
      <Range />
      <Holds />
    </div>
  );
};

// ------------------------------------------------------------- the range ---

function Range() {
  const [on, put] = useState<string[]>([]);
  const [made, make] = useState<[Files, Files] | null>(null);
  const [verdict, say] = useState<Verdict | null>(null);
  const stage = useStage({ views: ['roads', 'notebook'], seconds: 6, idle: 'The night begins.' });
  const turn = useRef(0);

  async function set(ids: string[], wall?: string) {
    const now = ++turn.current;
    put(ids);
    const siege: any = await loadLesson('siege');
    const { answer, ...step } = siege.steps[1];
    const base: Files = await filesAt(siege, 1);
    if (now !== turn.current) return;
    const last = wall && ids.includes(wall) ? wall : null;
    make(last ? [base, patched(base, wallsFrom(answer, [last]))] : null);
    stage.options({ ...step, views: ['roads', 'notebook'], seconds: 6 });
    stage.busy(true);
    const result = await perform({ kind: 'step', lesson: 'siege', step: 1, files: { ...base, ...patched(base, wallsFrom(answer, ids)) } });
    if (now !== turn.current || result.cancelled) return;
    stage.busy(false);
    if (!result.ok) return say({ mistake: result.mistake.message });
    stage.show(result, { still: !wall && !ids.length && now > 1, loud: now > 1 });
    const roads: any[] = result.report.extra.roads;
    const open = roads.filter((r) => r.at === 'inside').length;
    say(open ? { say: `${WORDS[open]} ${open === 1 ? 'road is' : 'roads are'} still open. ${last ? 'This wall holds one road, and knows nothing about the others.' : ''}` }
      : roads.some((r) => r.hole) ? { say: 'All roads are closed, but one of them only because the firewall knows the sentence. **Tomorrow it is said in other words.**' }
        : { met: true, say: 'Nothing is left for it, and all forty people had a normal evening. **Three of these walls are settings, and five are sentences in your own program.** Nobody can sell you those five.' });
  }
  useEffect(() => {
    set([]);
    return () => void (turn.current = -1e9);
  }, []);
  const every = on.length === WALLS.length;
  return (
    <section aria-labelledby="range" className="grid grid-cols-1 items-start gap-x-10 gap-y-7 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <div className="flex min-w-0 flex-col gap-5">
        <h2 id="range" className="type-heading">One night, eight walls</h2>
        <Prose>A small site for a comet. It works, all its tests are green, and Cloudflare stands in front of it. Tonight 40 people want tickets, and one stranger wants everything. Build a wall, and the whole night happens again.</Prose>
        <div role="group" aria-label="The walls" className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
          {WALLS.map((w: any) => <Switch key={w.id} label={w.say} description={w.where} checked={on.includes(w.id)} onCheckedChange={(v) => set(v ? [...on, w.id] : on.filter((x) => x !== w.id), w.id)} />)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => set(every ? [] : WALLS.map((w: any) => w.id))}>{every ? 'Take them all down' : 'Build all eight'}</Button>
          <ButtonLink variant="ghost" href="#siege" className={WRAP}><Play />Write them yourself, in the lesson</ButtonLink>
        </div>
        <Outcome of={verdict} />
        {made && <div className="enter flex flex-col gap-3"><p>This is all of it:</p><Changes of={made} /></div>}
      </div>
      <Stage of={stage.state} className="lg:sticky lg:top-20" />
    </section>
  );
}

// --------------------------------------------------------------- the map ---

function Cell({ t, i, on }: { t: any; i: number; on: boolean }) {
  const l = LAYERS[i];
  const [n] = t.walls[l.id] ?? [0];
  const end = LAYERS.findIndex((x: any) => t.walls[x.id]?.[0] === 2);
  return (
    <td className={cn(n === 2 ? 'stops' : n && 'helps', end < 0 || i < end ? 'goes' : i === end && 'end', YOURS.has(l.id) && 'yours', on && 'on')}>
      <i aria-hidden="true" /><span className="sr-only">{n === 2 ? 'stops it' : n ? 'helps' : 'does nothing'}</span>
    </td>
  );
}

function Holds() {
  const [have, own] = useState<string[]>(() => store.get('have', []));
  const [layer, pick] = useState<string>('');
  const list: any[] = have.length ? mine(have) : threats;
  const l: any = LAYERS.find((x: any) => x.id === layer);
  const alone = list.filter((t) => !Object.entries<any>(t.walls).some(([id, [n]]) => n === 2 && !YOURS.has(id)));
  const holds = (n: number) => list.filter((t) => t.walls[l.id]?.[0] === n).length;
  const text = threatsFile(have);
  return (
    <section aria-labelledby="holds" className="flex min-w-0 flex-col gap-6 border-separator border-t pt-12">
      <h2 id="holds" className="type-heading">What holds what</h2>
      <Prose>{`${threats.length} things that happen to real sites. Each one comes from the left and goes on until something stops it. No column stops everything, and that is the most important thing on this page.`}</Prose>
      <CheckboxGroup label="What do you have?" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-x-8 [&>div:first-child]:col-span-full" items={HAVE.map((x: any) => ({ value: x.id, label: x.say }))} value={have} onValueChange={(v) => (own(v), store.set('have', v))} />
      <Fieldset legend="Pick one wall. What does it hold?">
        <OneOf label="One wall" className="w-fit" items={[{ value: '', label: 'All' }, ...LAYERS.map((x: any) => ({ value: x.id, label: x.name }))]} value={layer} onChange={pick} />
      </Fieldset>
      <p role="status" className="measure sm:min-h-[4.8em]">
        {have.length > 0 && `${list.length} of ${threats.length} concern you. `}
        <Say>{l ? `**${l.name}.** ${l.say} ${l.plan}. It stops ${holds(2)} of these ${list.length}, and helps against ${holds(1)} more.`
          : `Against **${alone.length} of these ${list.length}**, no setting is enough. They end only at your program, or because there is nothing to take.`}</Say>
      </p>
      <div className="key type-small text-muted-foreground" aria-hidden="true"><span><i className="stops" />stops it</span><span><i className="helps" />makes it slower or rarer</span><span><i className="goes" />does not notice it</span></div>
      <div className="matrix">
        <table>
          <caption className="sr-only">Threats, and the layers that stop them or help against them</caption>
          <thead><tr><th scope="col"><span className="sr-only">What can happen</span></th>{LAYERS.map((x: any) => <th key={x.id} scope="col" className={cn(x.id === layer && 'on')}><span>{x.short}</span></th>)}</tr></thead>
          {GROUPS.map(([id, title, say]: string[]) => {
            const rows = list.filter((t) => t.group === id);
            return rows.length > 0 && (
              <tbody key={id}>
                <tr className="group"><th colSpan={9} scope="colgroup"><strong>{title}</strong><span>{say}</span></th></tr>
                {rows.map((t) => (
                  <tr key={t.id} className={cn(layer && !t.walls[layer] && 'past')}>
                    <th scope="row"><a href={`#security-${t.id}`}><strong>{t.name}</strong><small>{t.short}</small></a></th>
                    {LAYERS.map((x: any, i: number) => <Cell key={x.id} t={t} i={i} on={x.id === layer} />)}
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
      <div className="mt-8 grid grid-cols-1 items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="flex flex-col items-start gap-5">
          <h2 className="type-heading">A page for your own project</h2>
          <Prose>{`Put it into your repository as \`THREATS.md\`. It is for you, for the next person, and for every model that writes code with you: they can only keep to what is written down.

${have.length ? `It has the ${list.length} points for what you have chosen above.` : 'Choose above what your project has. Then this page only has what concerns you.'}

In Claude Code, \`/threat-model\` goes through it with you, point by point, and looks into your files. It comes [with this repository](#mentor).`}</Prose>
          <ActionButton variant="outline" done="Copied" failed="Select it and copy it yourself" onAction={() => navigator.clipboard.writeText(text)}><Copy />Copy the page</ActionButton>
        </div>
        <Listing path="THREATS.md" code={text} className="max-h-[38rem] overflow-auto" />
      </div>
    </section>
  );
}

// ------------------------------------------------------------ one threat ---

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="flex flex-col gap-3"><h2 className="type-subheading">{title}</h2>{children}</section>;

function Threat({ t }: { t: any }) {
  const i = threats.indexOf(t);
  const [before, after] = [-1, 1].map((n) => threats[(i + n + threats.length) % threats.length]);
  const own = about(t.lessons[0])!;
  const scene = useScene(t.see);
  return (
    <div className={cn('page grid grid-cols-1 items-start gap-x-10 gap-y-7 py-6', t.see ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]' : 'lg:grid-cols-[minmax(0,47.5rem)]')}>
      <div className="flex min-w-0 flex-col gap-6">
        <header>
          <p className="type-small mb-5 text-muted-foreground"><a className="link touch-target" href="#security">Security</a> · {GROUPS.find(([id]: string[]) => id === t.group)![1]}</p>
          <h1 className="type-title">{t.name}</h1>
          <p className="type-lead mt-3">{t.short}</p>
        </header>
        <Prose>{t.what}</Prose>
        {scene.controls}
      </div>
      {t.see && <Stage of={scene.state} className="lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1" />}
      <div className="flex min-w-0 flex-col gap-9 lg:col-start-1">
        <Part title="What is new about it"><Prose>{t.now}</Prose></Part>
        <Part title="How you notice it">
          <ul className="flex flex-col gap-1.5">{t.signs.map((s: string) => {
            const [log, say] = s.includes('    ') ? s.split(/ {4,}(?=[^/]*$)/) : [null, s];
            return <li key={s} className="rounded-field bg-sunk px-4 py-2.5">{log && <code className="block font-mono type-small whitespace-pre-wrap wrap-anywhere">{log}</code>}{say}</li>;
          })}</ul>
        </Part>
        <Part title="What stands in its way">
          <ol className="stand">{LAYERS.filter((l: any) => t.walls[l.id]).map((l: any) => {
            const [n, say] = t.walls[l.id];
            return <li key={l.id} className={cn(n === 2 ? 'stops' : 'helps', YOURS.has(l.id) && 'yours')}><i aria-hidden="true" /><div><p><strong>{l.name}</strong> <small className="text-muted-foreground">{n === 2 ? 'stops it' : 'helps'}</small></p><p><Say>{say}</Say></p><p className="type-small text-muted-foreground">{l.plan}</p></div></li>;
          })}</ol>
        </Part>
        <Part title="What to do"><Prose>{t.do}</Prose>{t.code && <Listing path={t.code[0]} code={t.code[1]} {...(t.code[2]?.label !== undefined ? { title: t.code[2].label } : {})} />}</Part>
        {t.from.length > 0 && <Part title="Who has seen it"><ul className="flex flex-col gap-2.5">{t.from.map((n: string) => <li key={n}>{fact(n).say} <Source f={fact(n)} /></li>)}</ul></Part>}
        {t.owasp.length > 0 && <Part title="What others call it"><ul className="flex flex-col gap-2.5">{t.owasp.map((id: string) => {
          const [name, url] = listOf(id);
          return <li key={id}><a className="link touch-target" href={url} target="_blank" rel="noopener"><b>{id}</b> {OWASP[id]}</a><small className="type-small block text-muted-foreground">OWASP {name}</small></li>;
        })}</ul></Part>}
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`#${own.id}`} className={WRAP}><Play />The lesson about it: {own.title}</ButtonLink>
          {t.lessons.slice(1).map((id: string) => <ButtonLink key={id} variant="ghost" href={`#${id}`} className={WRAP}>{about(id)!.title}</ButtonLink>)}
        </div>
        <nav aria-label="Other threats" className="flex justify-between gap-3 border-separator border-t pt-5">
          <ButtonLink variant="ghost" href={`#security-${before.id}`} className={WRAP}><ArrowLeft />{before.name}</ButtonLink>
          <ButtonLink variant="ghost" href={`#security-${after.id}`} className={cn(WRAP, 'text-end')}>{after.name}<ArrowRight /></ButtonLink>
        </nav>
      </div>
    </div>
  );
}

/** The same night without the wall, and with it. */
function useScene(see: any) {
  const [closed, close] = useState(false);
  const [both, offer] = useState(false);
  const [made, make] = useState<[Files, Files] | null>(null);
  const [verdict, say] = useState<Verdict | null>(null);
  const stage = useStage({ idle: 'One moment.' });
  const turn = useRef(0);

  async function set(closed: boolean) {
    const now = ++turn.current;
    close(closed);
    const lesson: any = await loadLesson(see.lesson);
    const s = lesson.steps[see.step];
    const base: Files = await filesAt(lesson, see.step);
    if (now !== turn.current) return;
    const answer = see.wall ? wallsFrom(s.answer, [see.wall]) : s.answer;
    const knobs = see.knobs ?? (see.best ? s.best : null);
    offer(Boolean(answer || knobs));
    const after = closed && answer ? patched(base, answer) : null;
    make(after && [base, after]);
    stage.options({ ...s, views: see.views ?? s.views, only: see.wall, evening: see.wall ? null : s.evening, seconds: Math.min(s.seconds ?? 7, 7), idle: 'One moment.' });
    stage.busy(true);
    const result = await perform({ kind: 'step', lesson: see.lesson, step: see.step, files: after ? { ...base, ...after } : undefined, knobs: closed && knobs ? knobs : undefined });
    if (now !== turn.current || result.cancelled) return;
    stage.busy(false);
    if (!result.ok) return say({ mistake: result.mistake.message });
    if (see.wall) result.read = [];
    stage.show(result);
    say({
      met: closed && Boolean(see.wall || result.goal?.met),
      say: see.wall ? (closed ? 'This road ends here. The other seven roads of that night do not care about this wall.' : '') : result.goal ? (result.goal.met ? s.goal.met : result.goal.why) : see.say ?? '',
    });
  }
  useEffect(() => {
    if (see) set(false);
    return () => void (turn.current = -1e9);
  }, []);
  return {
    state: stage.state,
    controls: see && (
      <div className="flex flex-col items-start gap-4 *:max-w-full">
        {both && <OneOf label="Look at it" items={(see.names ?? ['Without the wall', 'With it']).map((label: string, n: number) => ({ value: n === 1, label }))} value={closed} onChange={set} />}
        <Outcome of={verdict} />
        {made && <div className="flex w-full flex-col gap-3"><Changes of={made} /></div>}
      </div>
    ),
  };
}
