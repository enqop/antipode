// Where the numbers come from, and what is not real here.

import { h } from './dom.js';
import { inline } from './md.js';
import { elsewhere, READ } from '../../facts/elsewhere.js';
import { facts, byChapter, elsewhereChapters, link, source, CHECKED } from '../../facts/facts.js';
import { honest } from '../content/honest.js';

const day = (s) => new Date(`${s}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** The words on their page, without the signs that only a computer needs. */
const words = (q) => q.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<br ?\/?>/g, ', ').replace(/[`*]/g, '').replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ' · ').replace(/<\/?[A-Za-z][^>]*>/g, '').replace(/\s+/g, ' ').replace(/ ,/g, ',').replace(/\[\^\d+\]|[[\]]/g, '').trim();

export function factsPage() {
  const list = h('.ledger');
  const count = h('p.quiet', { role: 'status' });
  const field = h('input', { type: 'search', id: 'facts-find', placeholder: 'For example: free, cache, 10 GB', autocomplete: 'off', spellcheck: 'false' });
  const total = Object.keys(facts).length;

  function draw() {
    const want = plain(field.value.trim()).split(/\s+/).filter(Boolean);
    const fits = ([id, f]) => want.every((w) => plain(`${id} ${f.say} ${f.q ?? ''} ${f.who ?? ''}`).includes(w));
    const parts = (all, titles) => byChapter(all, titles).map(([title, l]) => [title, l.filter(fits)]).filter(([, l]) => l.length);
    const ours = parts(facts);
    const theirs = parts(elsewhere, elsewhereChapters);
    const n = [...ours, ...theirs].reduce((a, [, l]) => a + l.length, 0);
    count.textContent = want.length ? (n ? `${n} fit.` : 'Nothing fits.') : '';
    list.replaceChildren(
      ...(ours.length ? [h('h2', 'From Cloudflare’s documentation'), h('p.quiet', `Below each one are the words on their page. A program looks for these words, and says so if they are gone. The last time: ${day(CHECKED)}.`), ...ours.map(chapter)] : []),
      ...(theirs.length ? [h('h2', 'From others'), h('p.quiet', `Reports, papers and blogs about attacks. No program can check these for us. We have read them on ${day(READ)}.`), ...theirs.map(chapter)] : []));
  }
  const chapter = ([title, l]) => h('section', h('h3', title), h('ul', l.map(([, f]) => h('li', h('p', f.say, ' ', h('a.source', { href: link(f), target: '_blank', rel: 'noopener', 'aria-label': source(f).say }, source(f).word)), h('p.words', f.q ? `“${words(f.q)}”` : `${f.who}, ${f.when}`)))));

  field.addEventListener('input', draw);
  draw();
  return h('.wrap.factspage',
    h('header.head', h('h1', 'Where the numbers come from'),
      h('p.lead', `${total} prices, limits and rules about Cloudflare, and ${Object.keys(elsewhere).length} things that others have seen. The simulator calculates with the same list that you read here. When a number changes, it changes in one file, and the lessons follow.`),
      h('p', h('a', { href: '#facts-honest', onclick: (e) => {
        e.preventDefault();
        document.getElementById('honest').scrollIntoView();
        document.getElementById('honest').focus({ preventScroll: true });
      } }, 'What is not real here')),
      h('.finder', h('label', { for: 'facts-find' }, 'Look for a number'), field), count),
    list,
    h('section.unreal', { 'aria-labelledby': 'honest' },
      h('h2', { id: 'honest', tabindex: '-1' }, 'What is not real here'),
      h('.prose', h('p', 'The planet runs in your browser. It takes your real Worker code and your real settings, and plays Cloudflare around them. That is good for understanding, and it is not a measurement. Where it differs:')),
      h('dl', honest.map(([what, how]) => h('div', h('dt', what), h('dd', { html: inline(how) }))))));
}
