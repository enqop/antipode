// Everything that Cloudflare offers, in the order in which a request meets it.

import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Check, GraduationCap, Search, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { alike, atlas, find, products } from '../content/atlas.js';
import { diagrams } from '../content/diagrams.js';
import { lesson } from '../content/curriculum.js';
import { look } from '../content/errors.js';
import { Diagram } from './diagram';
import { Say } from './parts';
import { progress } from './progress.js';
import { GROUPS, ORDER, RequestMap } from './request-map';

const TRY = ['S3', 'Kafka', 'captcha', 'VPN', 'wordpress', 'postgres', 'send email', 'feature flags'];

const goTo = (id: string) => {
  const to = document.getElementById(`atlas-${id}`);
  to?.scrollIntoView({ block: 'start' });
  to?.querySelector('h2')?.focus({ preventScroll: true });
};

export function AtlasPage({ at }: { at?: string }) {
  const [text, search] = useState('');
  const want = text.trim();
  const found: any[] = want ? find(want) : [];
  const number = /^(?:error\s*)?(\d{3,4})$/i.exec(want)?.[1];
  const known = number && (look(number).found.length || look(number).others.length);
  const lost = at && !want && !atlas.some((g) => g.id === at) && at !== 'twins' && !products.some((p) => p.id === at);
  useEffect(() => {
    if (at) requestAnimationFrame(() => document.getElementById(`atlas-${at}`)?.scrollIntoView({ block: atlas.some((g) => g.id === at) ? 'start' : 'center' }));
  }, []);
  return (
    <div className="page py-10 lg:py-14">
      <div className="mb-8 grid grid-cols-1 items-start gap-x-14 gap-y-2 lg:grid-cols-2">
      <PageHeader title="Atlas" description={`${products.length} things that Cloudflare offers, each in plain words. Nobody needs all of them. Most sites need five.`} />
      <div className="flex flex-col gap-3 lg:pt-2">
        <Field label="What are you looking for?"><Input type="search" leading={<Search />} value={text} onValueChange={search} placeholder="A name, a need, or what you use today" autoComplete="off" spellCheck={false} /></Field>
        <div className="flex flex-wrap gap-2">{TRY.map((t) => <Button key={t} size="sm" variant="secondary" onClick={() => search(t)}>{t}</Button>)}</div>
        <p role="status" className="text-muted-foreground empty:hidden">{lost ? 'There is no such thing in the atlas any more. Search for it, or look around.' : !want ? '' : known ? <>This is the number of an error. <a className="link" href={`#errors-${number}`}>What {number} means</a></> : found.length ? `${found.length} ${found.length === 1 ? 'fits' : 'fit'}, the best first.` : 'Nothing fits. Try one word that says what you want to do.'}</p>
      </div>
      </div>
      {!want && <RequestMap go={goTo} />}
      {want ? found.length > 0 && <><h2 className="sr-only">Results</h2><Entries key={want} list={found.slice(0, 24)} open={found[0].id} /></> : (
        <>
          {ORDER.map((id) => atlas.find((g) => g.id === id)!).map((g) => (
            <section key={g.id} id={`atlas-${g.id}`} aria-labelledby={`shelf-${g.id}`} className="scroll-mt-20 pt-10 pb-4">
              <div className="mb-5 flex items-start gap-4">
                <Tile id={g.id} />
                <div className="min-w-0 flex-1">
                  <h2 id={`shelf-${g.id}`} tabIndex={-1} className="type-heading">{g.title}</h2>
                  <p className="measure mt-1 text-muted-foreground">{g.say}</p>
                </div>
                <span className="type-small mt-1.5 text-muted-foreground max-sm:hidden">{g.products.length} products</span>
              </div>
              <Entries list={g.products} open={at} />
            </section>
          ))}
          <Twins />
        </>
      )}
    </div>
  );
}

const Tile = ({ id }: { id: string }) => {
  const { icon: Icon, tone } = GROUPS[id]!;
  return <span aria-hidden="true" className={`tile ${tone}`}><Icon /></span>;
};

/** A product with a lesson can be tried here. */
const Try = ({ id }: { id: string }) => (progress.part(id) === 1 ? <Badge tone="success"><Check />Lesson done</Badge> : <Badge><GraduationCap />Has a lesson</Badge>);

function Entries({ list, open }: { list: any[]; open?: string }) {
  return (
    <Accordion className="entries" defaultValue={open ? [open] : []} items={list.map((p) => ({
      value: p.id,
      title: (
        <span id={`atlas-${p.id}`} className="grid flex-1 grid-cols-1 items-baseline gap-x-7 gap-y-0.5 md:grid-cols-[15.5rem_minmax(0,1fr)_auto]">
          <span className="type-subheading">{p.name}{p.note && <small className="type-caption block font-sans text-muted-foreground">{p.note}</small>}</span>
          <span className="measure font-normal"><Say>{p.is}</Say></span>
          {p.lesson && <span className="mt-1.5 md:mt-0"><Try id={p.lesson} /></span>}
        </span>
      ),
      content: <Inside p={p} />,
    }))} />
  );
}

function Inside({ p }: { p: any }) {
  const l = p.lesson && lesson(p.lesson);
  const facts: [string, React.ReactNode, string?][] = [
    ['Use it when', <Say>{p.want}</Say>, 'text-success-text'],
    ['Skip it when', <Say>{p.not}</Say>, 'text-ember'],
    ...(p.like ? [['Similar to', `${p.like}.`] as [string, string]] : []),
    ...alike.filter(([a, b]) => a === p.name || b === p.name).map(([a, b, ask, first, second]) => [`Or ${a === p.name ? b : a}?`, `${ask} ${first} ${second}`] as [string, string]),
  ];
  return (
    <div className="flex flex-col gap-6 pt-1 pb-2 text-foreground">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-x-8 gap-y-5">{facts.map(([dt, dd, tone]) => <div key={dt} className="measure"><dt className={`type-label mb-0.5 ${tone ?? ''}`}>{dt}</dt><dd>{dd}</dd></div>)}</dl>
      {l && <Diagram as="h3" of={(diagrams as any)[l.id]} title="How it works" />}
      <div className="flex flex-wrap gap-2">
        {l && <ButtonLink variant="outline" href={`#${l.id}`} className="h-auto min-h-(--control-height) shrink whitespace-normal py-1.5"><Play />See it work: {l.title}</ButtonLink>}
        <ButtonLink variant="ghost" href={`https://developers.cloudflare.com${p.docs}`} target="_blank" rel="noopener">Cloudflare’s documentation</ButtonLink>
      </div>
    </div>
  );
}

const Twins = () => (
  <section id="atlas-twins" aria-labelledby="shelf-twins" className="scroll-mt-20 pt-10">
    <h2 id="shelf-twins" tabIndex={-1} className="type-heading">Two that look alike</h2>
    <p className="mt-1.5 text-muted-foreground">One question is usually enough to choose.</p>
    <div className="mt-7 grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-x-9 gap-y-8">
      {alike.map(([a, b, ask, first, second]) => (
        <article key={a + b} className="border-separator border-t pt-4"><h3 className="type-subheading">{a} or {b}?</h3><p className="type-label mt-1.5 mb-2">{ask}</p><p>{first}</p><p className="mt-2">{second}</p></article>
      ))}
    </div>
  </section>
);
