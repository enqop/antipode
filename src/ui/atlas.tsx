// Everything that Cloudflare offers, in the order in which a request meets it.

import { Accordion } from '@/components/ui/accordion';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Play, Search } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { alike, atlas, find, products } from '../content/atlas.js';
import { diagrams } from '../content/diagrams.js';
import { lesson } from '../content/curriculum.js';
import { Diagram } from './diagram';
import { Say } from './parts';

const TRY = ['S3', 'Kafka', 'captcha', 'VPN', 'wordpress', 'postgres', 'send email', 'feature flags'];

/** Where the groups stand. The first row is the way of one request, from left to right. */
const WAY = [['way-in', 'Finding you'], ['guard', 'The guards'], ['rules', 'Small changes'], ['fast', 'Copies'], ['code', 'Your code']];
const BEHIND = [['store', 'Memory'], ['mind', 'Models'], ['live', 'Video']];
const BESIDE = [['run', 'Keeping it running'], ['people', 'Your own team'], ['network', 'Whole networks'], ['everybody', 'For everybody']];

const goTo = (id: string) => {
  const to = document.getElementById(`atlas-${id}`);
  to?.scrollIntoView({ block: 'start' });
  to?.querySelector('h2')?.focus({ preventScroll: true });
};

export function AtlasPage({ at }: { at?: string }) {
  const [text, search] = useState('');
  const want = text.trim();
  const found: any[] = want ? find(want) : [];
  useEffect(() => {
    if (at) requestAnimationFrame(() => document.getElementById(`atlas-${at}`)?.scrollIntoView({ block: atlas.some((g) => g.id === at) ? 'start' : 'center' }));
  }, []);
  return (
    <div className="page py-10 lg:py-14">
      <PageHeader title="Atlas" description={`${products.length} things that Cloudflare offers, each in plain words. Nobody needs all of them. Most sites need five.`} />
      <div className="mb-8 flex max-w-2xl flex-col gap-3">
        <Field label="What are you looking for?"><Input type="search" leading={<Search />} value={text} onValueChange={search} placeholder="A name, a need, or what you use today" autoComplete="off" spellCheck={false} /></Field>
        <div className="flex flex-wrap gap-2">{TRY.map((t) => <Button key={t} size="sm" variant="secondary" onClick={() => search(t)}>{t}</Button>)}</div>
        <p role="status" className="text-muted-foreground empty:hidden">{!want ? '' : found.length ? `${found.length} ${found.length === 1 ? 'fits' : 'fit'}, the best first.` : 'Nothing fits. Try one word that says what you want to do.'}</p>
      </div>
      <Map go={(id) => (search(''), requestAnimationFrame(() => goTo(id)))} />
      {want ? found.length > 0 && <Entries key={want} list={found.slice(0, 24)} open={found[0].id} /> : (
        <>
          {atlas.map((g) => (
            <section key={g.id} id={`atlas-${g.id}`} aria-labelledby={`shelf-${g.id}`} className="scroll-mt-20 pt-10 pb-4">
              <h2 id={`shelf-${g.id}`} tabIndex={-1} className="type-heading">{g.title}</h2>
              <p className="measure mt-1.5 mb-5 text-muted-foreground">{g.say}</p>
              <Entries list={g.products} open={at} />
            </section>
          ))}
          <Twins />
        </>
      )}
    </div>
  );
}

function Entries({ list, open }: { list: any[]; open?: string }) {
  return (
    <Accordion className="entries" defaultValue={open ? [open] : []} items={list.map((p) => ({
      value: p.id,
      title: (
        <span id={`atlas-${p.id}`} className="grid flex-1 grid-cols-1 items-baseline gap-x-7 gap-y-0.5 md:grid-cols-[15.5rem_minmax(0,1fr)]">
          <span className="type-subheading">{p.name}{p.note && <small className="type-caption block font-sans text-muted-foreground">{p.note}</small>}</span>
          <span className="measure font-normal"><Say>{p.is}</Say></span>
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

const Arrow = () => <svg className="arrow" viewBox="0 0 22 12" aria-hidden="true"><path d="M1 6h18M14.5 1.5 20 6l-5.5 4.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** A cut through the planet: the visitor on the left, your own things on the right. */
function Map({ go }: { go: (id: string) => void }) {
  const place = ([id, short]: string[]) => (
    <a key={id} className={`place pressable p-${id}`} href={`#atlas-${id}`} onClick={(e) => (e.preventDefault(), go(id))}><strong>{short}</strong><span>{atlas.find((g) => g.id === id)!.products.length}</span></a>
  );
  return (
    <nav className="cut" aria-label="Where these things stand">
      <div className="lane">
        <span className="end">A visitor</span><Arrow />
        {WAY.map((p) => <Fragment key={p[0]}>{place(p)}<Arrow /></Fragment>)}
        <div className="behind">{BEHIND.map(place)}</div><Arrow /><span className="end">Your server, if you have one</span>
      </div>
      <div className="lane beside">{BESIDE.map(place)}</div>
    </nav>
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
