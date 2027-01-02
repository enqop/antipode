// The museum of errors: cause it, look at it, repair it.

import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty } from '@/components/ui/empty';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/components/lib/cn';
import { PageHeader } from '@/components/ui/page-header';
import { ArrowLeft, ArrowRight, BookOpen, Building2, Cable, Check, CodeXml, PanelTop, Play, Search, Server, X, type LucideIcon } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { lesson } from '../content/curriculum.js';
import { error, errors, letter, look } from '../content/errors.js';
import { Listing, OneOf, Outcome, Say } from './parts';
import { perform } from './runner.js';
import { Stage, useStage } from './stage';

const PLACES: Record<string, [string, string]> = {
  you: ['The browser', 'M4 5h16v14H4zM4 9h16M6.5 7h.01M9 7h.01'],
  dns: ['The phone book', 'M6 4h11a1.5 1.5 0 0 1 1.5 1.5V20H7.5A1.5 1.5 0 0 1 6 18.5zM6 17.5A1.5 1.5 0 0 1 7.5 16h11M10 8h5M10 11h5'],
  edge: ['Cloudflare', 'M3 19h18M5 19v-6h4v6M9 19V7h6v12M15 19v-8h4v8M12 7V4M11 10.5h2M11 14h2'],
  worker: ['Your Worker', 'M9 5c-2 0-3 1-3 3v2c0 1-.6 2-2 2 1.400 0 2 1 2 2v2c0 2 1 3 3 3M15 5c2 0 3 1 3 3v2c0 1 .6 2 2 2-1.400 0-2 1-2 2v2c0 2-1 3-3 3'],
  tunnel: ['The tunnel', 'M3 19h18M5 19v-5a7 7 0 0 1 14 0v5M9 19v-5a3 3 0 0 1 6 0v5'],
  server: ['Your server', 'M2.500 20 9 9l3 4M8 20h13.500L15.500 11.500M12 13a4 4 0 0 1 7.500-1M15 9l2.500-3'],
};

/** You, Cloudflare, your server: and where the chain is broken. */
function Chain({ e, fixed }: { e: any; fixed: boolean }) {
  const i = fixed ? Infinity : e.breaks === 'road' ? e.chain.length - 1.5 : e.chain.indexOf(e.breaks);
  const say = fixed ? 'Everything is connected.' : i % 1 ? `The way between ${PLACES[e.chain[i - 0.5]][0]} and ${PLACES[e.chain[i + 0.5]][0]} is broken.` : `The trouble is here: ${PLACES[e.breaks][0]}.`;
  return (
    <div className="chain" role="img" aria-label={say}>
      {e.chain.map((id: string, n: number) => (
        <Fragment key={id}>
          {n > 0 && <span className={cn('wire', i === n - 0.5 ? 'gap' : n > i && 'past')}>{i === n - 0.5 && <X />}</span>}
          <span className={cn('post', i === n ? 'bad' : n > i && 'past')}>
            <span className="ring">
              <svg viewBox="0 0 24 24"><path d={PLACES[id][1]} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /></svg>
              {n <= i && <span className="mark">{i === n ? <X /> : <Check />}</span>}
            </span>
            <span>{PLACES[id][0]}</span>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

const ROOMS: [string, string, string[], LucideIcon, string][] = [
  ['Before anybody has called', 'Nothing in your logs, because nobody arrived.', ['name'], BookOpen, 'near'],
  ['Cloudflare says no', 'Your visitor arrived, and one of your own settings sent them away.', ['403', '1015', '1027'], Building2, 'near'],
  ['Your Worker', 'The question reached your code, and your code is the problem.', ['1101', '1102'], CodeXml, 'code'],
  ['The way to your server', 'Cloudflare is fine and your server may be fine. They do not find together.', ['522', '525', '526', '1016', '1033', 'loop'], Cable, 'plain'],
  ['Your server', 'Cloudflare delivers bad news. It did not make it.', ['521', '520', '524', '502'], Server, 'far'],
  ['No number at all', 'The page opens. It is only the wrong one.', ['old', 'stranger'], PanelTop, 'plain'],
];
const ORDER = ROOMS.flatMap(([, , ids]) => ids);


export const ErrorsPage = ({ at }: { at?: string }) => (at && error(at) ? <Exhibit e={error(at)} /> : <Wall first={at} />);

const Tag = ({ e }: { e: any }) => (
  <li><a href={`#errors-${e.id}`} className="pressable block h-full rounded-surface">
    <Card className="h-full gap-1 p-5 hover:bg-[color-mix(in_oklab,var(--card)_95%,var(--foreground))]">
      <Code>{e.code}</Code>
      <strong className="type-subheading">{e.name}</strong>
      <span className="text-muted-foreground">{e.short}</span>
    </Card>
  </a></li>
);
const WALL = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-4';

/** A number without an exhibit: what it means, what to do, and what is close to it. */
const Other = ({ o }: { o: any }) => (
  <Card className="gap-3 p-5 lg:p-6">
    <p><Code>{o.codes.join(', ')}</Code></p>
    <h2 className="type-heading">{o.name}</h2>
    <p className="measure"><Say>{o.means}</Say></p>
    <p className="measure"><strong>What to do: </strong><Say>{o.do}</Say></p>
    <div className="flex flex-wrap gap-2">
      {o.near.map((id: string) => error(id)!).map((e: any) => <ButtonLink key={e.id} variant="outline" href={`#errors-${e.id}`} className="h-auto min-h-(--control-height) shrink whitespace-normal py-1.5">Close to it: {e.code}, {e.name}</ButtonLink>)}
      <ButtonLink variant="ghost" href={`https://developers.cloudflare.com${o.docs}`} target="_blank" rel="noopener">Cloudflare’s documentation</ButtonLink>
    </div>
  </Card>
);

function Wall({ first = '' }: { first?: string }) {
  const [text, search] = useState(first);
  const { number, found, others } = look(text);
  const want = text.trim();
  return (
    <div className="page py-10 lg:py-14">
      <div className="mb-8 grid grid-cols-1 items-start gap-x-14 gap-y-2 lg:grid-cols-2">
        <PageHeader title="Errors" description={`${errors.length} things that go wrong on real sites, usually at night. Cause each of them here on purpose, look at it from all sides, and repair it.`} />
        <div className="flex flex-col gap-3 lg:pt-2">
          <Field label="What is on your screen?"><Input type="search" leading={<Search />} value={text} onValueChange={search} placeholder="A number such as 522, or a few words" autoComplete="off" spellCheck={false} /></Field>
          <p role="status" className="text-muted-foreground empty:hidden">{!want ? '' : found.length + others.length ? `${found.length + others.length} ${found.length + others.length === 1 ? 'result' : 'results'}` : number ? `There is nothing about ${number} here.` : 'Nothing fits.'}</p>
        </div>
      </div>
      {!want ? <Places /> : found.length + others.length ? (
        <div className="flex flex-col gap-4">
          <h2 className="sr-only">Results</h2>
          {others.map((o: any) => <Other key={o.codes[0]} o={o} />)}
          {found.length > 0 && <ul className={WALL}>{found.map((e: any) => <Tag key={e.id} e={e} />)}</ul>}
        </div>
      ) : <Empty title="Nothing here about this one" description="Try only the number, or one word from the page." action={<a className="link touch-target" href="https://developers.cloudflare.com/support/troubleshooting/http-status-codes/" target="_blank" rel="noopener">All numbers in Cloudflare’s documentation</a>} />}
    </div>
  );
}

const Places = () => (
  <>
    <Card className="mb-6 gap-5 p-5 lg:p-6">
      <div><h2 className="type-heading">Where does it break?</h2><p className="mt-1 text-muted-foreground">A request goes from left to right, and each number belongs to one place on its way. Press the place.</p></div>
      <nav aria-label="Where it breaks"><ol className="line">
        {ROOMS.map(([title, , ids, Icon, tone], i) => (
          <li key={title}><a className="stop" href={`#break-${i}`} onClick={(e) => (e.preventDefault(), document.getElementById(`break-${i}`)?.scrollIntoView({ block: 'start' }), document.getElementById(`break-${i}`)?.focus({ preventScroll: true }))}>
            <span aria-hidden="true" className={cn('tile', tone)}><Icon /></span>
            <span className="about"><strong className="type-label">{title}</strong><span className="type-small text-ember">{ids.map((id) => error(id)!.code).filter((c) => /^\d+$/.test(c)).join(', ') || `${ids.length} without a number`}</span></span>
          </a></li>
        ))}
      </ol></nav>
    </Card>
    {ROOMS.map(([title, say, ids, Icon, tone], i) => (
      <section key={title} className="grid grid-cols-1 gap-x-10 gap-y-5 border-separator border-t py-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex gap-4 lg:flex-col lg:gap-3"><span aria-hidden="true" className={cn('tile', tone)}><Icon /></span><div><h2 id={`break-${i}`} tabIndex={-1} className="type-heading scroll-mt-28">{title}</h2><p className="mt-1.5 text-muted-foreground">{say}</p></div></div>
        <ul className={WALL}>{ids.map((id) => <Tag key={id} e={error(id)!} />)}</ul>
      </section>
    ))}
  </>
);
const Code = ({ children, large }: { children: string; large?: boolean }) => children.length > 5
  ? <span className={cn('font-mono font-bold text-ember wrap-anywhere', large ? 'text-lg' : 'py-3')}>{children}</span>
  : <span className={cn('text-ember', large ? 'type-display' : 'type-title')}>{children}</span>;

const H = 'type-subheading mb-2';
/** Somebody pastes the whole address. */
const clean = (s: string) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/[^\p{L}\p{N}.:-]/gu, '');
function Exhibit({ e }: { e: any }) {
  const stage = useStage({ views: e.views, seconds: 6, idle: 'One moment.' });
  const [fixed, fix] = useState(false);
  const [mistake, fail] = useState<string>();
  const turn = useRef(0);
  const set = async (v: boolean) => {
    fix(v);
    fail(undefined);
    const mine = ++turn.current;
    stage.busy(true);
    const result = await perform({ kind: 'scene', module: 'content/errors.js', name: 'cause', args: { id: e.id, fixed: v } });
    if (mine !== turn.current || result.cancelled) return;
    stage.busy(false);
    if (result.ok) stage.show(result);
    else fail(result.mistake.message);
  };
  useEffect(() => {
    set(false);
    return () => void (turn.current = -1e9);
  }, []);
  const [name, text] = fixed ? e.now : e.was;
  const l = e.lesson && lesson(e.lesson);
  // With their own name in it, a command can be copied as it is.
  const [domain, name_] = useState('');
  const [ip, number] = useState('');
  const yours = { domain: clean(domain) || 'quieto.example', ip: ip.trim() || '203.0.113.7' };
  const own = (s: string) => s.replaceAll('quieto.example', yours.domain).replaceAll('203.0.113.7', yours.ip);
  const mail = letter(e.id, yours);
  const i = ORDER.indexOf(e.id);
  const [before, after] = [-1, 1].map((n) => ORDER[(i + n + ORDER.length) % ORDER.length]);
  return (
    <div className="page grid grid-cols-1 items-start gap-x-10 gap-y-7 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <div className="flex min-w-0 flex-col items-start gap-5 *:max-w-full">
        <header>
          <p className="type-small mb-5"><a className="link touch-target" href="#errors">All errors</a></p>
          <p><Code large>{e.code}</Code></p>
          <h1 className="type-title">{e.name}</h1>
        </header>
        <OneOf label="Look at it" items={[{ value: false, label: 'Broken' }, { value: true, label: 'Repaired' }]} value={fixed} onChange={set} />
        {!fixed && <Card role="group" aria-label="What the visitor sees" className="screen w-full"><span className="dots" aria-hidden="true"><i /><i /><i /></span><p>{e.sees}</p></Card>}
        <div className="w-full"><Chain e={e} fixed={fixed} /></div>
        <p className="measure"><Say>{e.means}</Say></p>
        <Listing path={name} code={text} />
        <Outcome of={mistake ? { mistake } : null} />
      </div>
      <Stage of={stage.state} className="lg:sticky lg:top-20 lg:row-span-2" />
      <div className="flex min-w-0 flex-col gap-7">
        <section><h2 className={H}>Find out if it is this</h2>
          {e.find.some(([, run]: string[]) => run?.includes('quieto.example')) && <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <Field label="Your domain" optional description="Then the commands fit."><Input value={domain} onValueChange={name_} placeholder="quieto.example" autoCapitalize="none" autoComplete="off" spellCheck={false} /></Field>
            {(mail || e.find.some(([, run]: string[]) => run?.includes('203.0.113.7'))) && <Field label="The address of your server" optional description="It stays in this browser."><Input value={ip} onValueChange={number} placeholder="203.0.113.7" autoComplete="off" spellCheck={false} /></Field>}
          </div>}
          <ol className="flex list-decimal flex-col gap-4 ps-5">{e.find.map(([say, run]: string[]) => <li key={say}><p><Say>{say}</Say></p>{run && <Listing className="mt-2.5" path="" title={null} code={own(run)} />}</li>)}</ol>
        </section>
        <section><h2 className={H}>Repair it</h2><p className="measure"><Say>{e.repair}</Say></p></section>
        {mail && <section><h2 className={H}>Does somebody else run your server?</h2><p className="measure mb-2.5">Send them this. It is what a hoster asks for anyway.</p><Listing className="[&_code]:w-full [&_code]:min-w-0 [&_code]:whitespace-pre-wrap [&_code]:wrap-anywhere" path="letter.txt" title={null} code={mail} /></section>}
        <section><h2 className={H}>So that it does not come back</h2><p className="measure"><Say>{e.never}</Say></p>{e.cousins && <p className="measure mt-3"><strong>Its relatives: </strong><Say>{e.cousins}</Say></p>}</section>
        <div className="flex flex-wrap gap-2">
          {l && <ButtonLink href={`#${l.id}`} className="h-auto min-h-(--control-height) shrink whitespace-normal py-1.5"><Play />The lesson about it: {l.title}</ButtonLink>}
          <ButtonLink variant="ghost" href={`https://developers.cloudflare.com${e.docs}`} target="_blank" rel="noopener">Cloudflare’s documentation</ButtonLink>
        </div>
        <nav aria-label="Other errors" className="flex justify-between gap-3 border-separator border-t pt-5">
          <ButtonLink variant="ghost" href={`#errors-${before}`}><ArrowLeft />{error(before)!.code}</ButtonLink>
          <ButtonLink variant="ghost" href={`#errors-${after}`}>{error(after)!.code}<ArrowRight /></ButtonLink>
        </nav>
      </div>
    </div>
  );
}
