// Where the numbers come from, and what is not real here.

import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { elsewhere, READ } from '../../facts/elsewhere.js';
import { byChapter, CHECKED, elsewhereChapters, facts } from '../../facts/facts.js';
import { honest } from '../content/honest.js';
import { Say, Source } from './parts';

const day = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** The words on their page, without the signs that only a computer needs. */
const words = (q: string) => q.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<br ?\/?>/g, ', ').replace(/[`*]/g, '').replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ' · ').replace(/<\/?[A-Za-z][^>]*>/g, '').replace(/\s+/g, ' ').replace(/ ,/g, ',').replace(/\[\^\d+\]|[[\]]/g, '').trim();

const ROW = 'grid grid-cols-1 gap-x-10 gap-y-2 border-separator border-t py-6 md:grid-cols-[13rem_minmax(0,1fr)]';

export function FactsPage() {
  const [text, search] = useState('');
  const want = plain(text.trim()).split(/\s+/).filter(Boolean);
  const fits = ([id, f]: [string, any]) => want.every((w) => plain(`${id} ${f.say} ${f.q ?? ''} ${f.who ?? ''}`).includes(w));
  const parts = (all: any, titles?: any): [string, [string, any][]][] => byChapter(all, titles).map(([title, l]: any) => [title, l.filter(fits)]).filter(([, l]: any) => l.length) as any;
  const lists = [
    ['From Cloudflare’s documentation', `Below each one are the words on their page. A program looks for these words, and says so if they are gone. The last time: ${day(CHECKED)}.`, parts(facts)],
    ['From others', `Reports, papers and blogs about attacks. No program can check these for us. We have read them on ${day(READ)}.`, parts(elsewhere, elsewhereChapters)],
  ] as const;
  const n = lists.flatMap(([, , l]) => l).reduce((a, [, l]) => a + l.length, 0);
  return (
    <div className="page py-10 lg:py-14">
      <PageHeader title="Where the numbers come from"
        description={`${Object.keys(facts).length} prices, limits and rules about Cloudflare, and ${Object.keys(elsewhere).length} things that others have seen. The simulator calculates with the same list that you read here. When a number changes, it changes in one file, and the lessons follow.`} />
      <div className="flex max-w-2xl flex-col gap-3">
        <p><a className="link touch-target" href="#facts" onClick={(e) => {
          e.preventDefault();
          const to = document.getElementById('honest')!;
          to.scrollIntoView();
          to.focus({ preventScroll: true });
        }}>What is not real here</a></p>
        <Field label="Look for a number"><Input type="search" leading={<Search />} value={text} onValueChange={search} placeholder="For example: free, cache, 10 GB" autoComplete="off" spellCheck={false} /></Field>
        <p role="status" className="text-muted-foreground empty:hidden">{want.length ? (n ? `${n} fit.` : 'Nothing fits.') : ''}</p>
      </div>
      {lists.map(([title, say, chapters]) => chapters.length > 0 && (
        <section key={title} className="mt-12">
          <h2 className="type-heading">{title}</h2>
          <p className="measure mt-1.5 mb-5 text-muted-foreground">{say}</p>
          {chapters.map(([name, l]) => (
            <section key={name} className={ROW}>
              <h3 className="type-subheading">{name}</h3>
              <ul className="flex max-w-[72ch] flex-col gap-4">{l.map(([id, f]) => <li key={id}><p>{f.say} <Source f={f} /></p><p className="type-small mt-0.5 text-muted-foreground wrap-anywhere">{f.q ? `“${words(f.q)}”` : `${f.who}, ${f.when}`}</p></li>)}</ul>
            </section>
          ))}
        </section>
      ))}
      <section aria-labelledby="honest" className="mt-14">
        <h2 id="honest" tabIndex={-1} className="type-heading">What is not real here</h2>
        <p className="measure mt-1.5 mb-5">The planet runs in your browser. It takes your real Worker code and your real settings, and plays Cloudflare around them. That is good for understanding, and it is not a measurement. Where it differs:</p>
        <dl>{honest.map(([what, how]: string[]) => <div key={what} className={ROW}><dt className="type-subheading">{what}</dt><dd className="max-w-[72ch]"><Say>{how}</Say></dd></div>)}</dl>
      </section>
    </div>
  );
}
