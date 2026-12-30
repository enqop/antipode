// Everything that Cloudflare offers, in the order in which a request meets it.

import { h, svg, icon } from './dom.js';
import { inline } from './md.js';
import { atlas, alike, products, product, find } from '../content/atlas.js';
import { lesson } from '../content/curriculum.js';

const TRY = ['S3', 'Kafka', 'captcha', 'VPN', 'wordpress', 'postgres', 'send email', 'feature flags'];

/** Where the groups stand. The first row is the way of one request, from left to right. */
const WAY = [['way-in', 'Finding you'], ['guard', 'The guards'], ['rules', 'Small changes'], ['fast', 'Copies'], ['code', 'Your code']];
const BEHIND = [['store', 'Memory'], ['mind', 'Models'], ['live', 'Video']];
const BESIDE = [['run', 'Keeping it running'], ['people', 'Your own team'], ['network', 'Whole networks'], ['everybody', 'For everybody']];

export function atlasPage(at) {
  const list = h('.shelves');
  const count = h('p.quiet', { role: 'status' });
  const field = h('input', { type: 'search', id: 'atlas-find', placeholder: 'A name, a need, or what you use today', autocomplete: 'off', spellcheck: 'false' });
  const show = () => {
    const text = field.value.trim();
    if (!text) {
      count.textContent = '';
      list.replaceChildren(...atlas.map(shelf), twins());
      return;
    }
    const found = find(text);
    count.textContent = found.length ? `${found.length} ${found.length === 1 ? 'fits' : 'fit'}, the best first.` : 'Nothing fits. Try one word that says what you want to do.';
    list.replaceChildren(h('section.shelf', h('.list', found.slice(0, 24).map((p, i) => entry(p, i === 0)))));
  };
  field.addEventListener('input', show);
  show();
  const el = h('.wrap.atlas',
    h('header.head', h('h1', 'Atlas'),
      h('p.lead', `${products.length} things that Cloudflare offers, each in plain words. Nobody needs all of them. Most sites need five.`),
      h('.finder', h('label', { for: 'atlas-find' }, 'What are you looking for?'), field,
        h('.chips', TRY.map((t) => h('button.chip', { type: 'button', onclick: () => ((field.value = t), show()) }, t)))),
      count),
    map(), list);
  if (at) {
    queueMicrotask(() => {
      const d = el.querySelector(`#atlas-${CSS.escape(at)}`);
      if (!d) return;
      if (d.tagName === 'DETAILS') d.open = true;
      requestAnimationFrame(() => d.scrollIntoView({ block: 'center' }));
    });
  }
  return el;

  /** A cut through the planet: the visitor on the left, your own things on the right. */
  function map() {
    const place = ([id, short]) => h('a.place', { href: `#atlas-${id}`, class: `p-${id}`, onclick: (e) => {
      e.preventDefault();
      if (field.value) ((field.value = ''), show());
      const to = document.getElementById(`atlas-${id}`);
      to.scrollIntoView({ block: 'start' });
      to.querySelector('h2').focus({ preventScroll: true });
    } }, h('strong', short), h('span', many(id)));
    return h('nav.cut', { 'aria-label': 'Where these things stand' },
      h('.lane', h('span.end', 'A visitor'), arrow(), WAY.map((p) => [place(p), arrow()]), h('.behind', BEHIND.map(place)), arrow(), h('span.end', 'Your server, if you have one')),
      h('.lane.beside', BESIDE.map(place)));
  }
}
const many = (id) => `${atlas.find((g) => g.id === id).products.length}`;
const arrow = () => svg('svg', { class: 'arrow', viewBox: '0 0 22 12', 'aria-hidden': 'true' }, svg('path', { d: 'M1 6h18M14.5 1.5 20 6l-5.5 4.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

const shelf = (g) => h('section.shelf', { id: `atlas-${g.id}`, 'aria-labelledby': `shelf-${g.id}` },
  h('header', h('h2', { id: `shelf-${g.id}`, tabindex: '-1' }, g.title), h('p.quiet', g.say)),
  h('.list', g.products.map((p) => entry(p))));

function entry(p, open) {
  const l = p.lesson && lesson(p.lesson);
  const near = alike.filter(([a, b]) => a === p.name || b === p.name);
  return h('details.entry', { id: `atlas-${p.id}`, open: Boolean(open) },
    h('summary', h('span.name', p.name, p.note ? h('small', p.note) : null), h('span.is', { html: inline(p.is) })),
    h('.inside',
      h('dl',
        h('div', h('dt.yes', 'Reach for it'), h('dd', { html: inline(p.want) })),
        h('div', h('dt.no', 'Leave it alone'), h('dd', { html: inline(p.not) })),
        p.like ? h('div', h('dt', 'You may know'), h('dd', p.like, '.')) : null,
        near.map(([a, b, ask, first, second]) => h('div', h('dt', `Or ${a === p.name ? b : a}?`), h('dd', ask, ' ', first, ' ', second)))),
      h('p.go', l ? h('a.btn', { href: `#${l.id}` }, icon('play'), `See it work: ${l.title}`) : null,
        h('a.btn.plain', { href: `https://developers.cloudflare.com${p.docs}`, target: '_blank', rel: 'noopener' }, 'Cloudflare’s documentation'))));
}

const twins = () => h('section.shelf', { id: 'atlas-twins', 'aria-labelledby': 'shelf-twins' },
  h('header', h('h2', { id: 'shelf-twins', tabindex: '-1' }, 'Two that look alike'), h('p.quiet', 'One question is usually enough to choose.')),
  h('.twins', alike.map(([a, b, ask, first, second]) => h('article', h('h3', `${a} or ${b}?`), h('p.ask', ask), h('p', first), h('p', second)))));
