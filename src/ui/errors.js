// The museum of errors: cause it, look at it, repair it.

import { h, svg, icon } from './dom.js';
import { inline } from './md.js';
import { errors, error } from '../content/errors.js';
import { lesson } from '../content/curriculum.js';
import { listing } from './editor.js';
import { stage } from './stage.js';
import { perform } from './runner.js';

const PLACES = {
  you: ['The browser', 'M4 5h16v14H4zM4 9h16M6.5 7h.01M9 7h.01'],
  dns: ['The phone book', 'M6 4h11a1.5 1.5 0 0 1 1.5 1.5V20H7.5A1.5 1.5 0 0 1 6 18.5zM6 17.5A1.5 1.5 0 0 1 7.5 16h11M10 8h5M10 11h5'],
  edge: ['Cloudflare', 'M3 19h18M5 19v-6h4v6M9 19V7h6v12M15 19v-8h4v8M12 7V4M11 10.5h2M11 14h2'],
  worker: ['Your Worker', 'M9 5c-2 0-3 1-3 3v2c0 1-.6 2-2 2 1.400 0 2 1 2 2v2c0 2 1 3 3 3M15 5c2 0 3 1 3 3v2c0 1 .6 2 2 2-1.400 0-2 1-2 2v2c0 2-1 3-3 3'],
  tunnel: ['The tunnel', 'M3 19h18M5 19v-5a7 7 0 0 1 14 0v5M9 19v-5a3 3 0 0 1 6 0v5'],
  server: ['Your server', 'M2.500 20 9 9l3 4M8 20h13.500L15.500 11.500M12 13a4 4 0 0 1 7.500-1M15 9l2.500-3'],
};

/** You, Cloudflare, your server: and where the chain is broken. */
function chain(e, fixed) {
  const i = e.breaks === 'road' ? e.chain.length - 1.5 : e.chain.indexOf(e.breaks);
  const parts = [];
  e.chain.forEach((id, n) => {
    if (n) {
      const cut = !fixed && i === n - 0.5;
      const past = !fixed && n > i;
      parts.push(h('span', { class: `link ${cut ? 'gap' : past ? 'past' : ''}`, 'aria-hidden': 'true' }, cut ? icon('close') : null));
    }
    const bad = !fixed && i === n;
    const past = !fixed && n > i;
    parts.push(h('span', { class: `post ${bad ? 'bad' : past ? 'past' : ''}` },
      h('span.ring', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: PLACES[id][1], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })), h('span.mark', { 'aria-hidden': 'true' }, bad ? icon('close') : past ? null : icon('check'))),
      h('span.what', PLACES[id][0])));
  });
  const say = fixed ? 'Everything is connected.' : i % 1 ? `The way between ${PLACES[e.chain[i - 0.5]][0]} and ${PLACES[e.chain[i + 0.5]][0]} is broken.` : `The trouble is here: ${PLACES[e.breaks][0]}.`;
  return h('.chain', { role: 'img', 'aria-label': say }, parts);
}

const ROOMS = [
  ['Before anybody has called', 'Nothing in your logs, because nobody arrived.', ['name']],
  ['Cloudflare says no', 'Your visitor arrived, and one of your own settings sent them away.', ['403', '1015', '1027']],
  ['Your Worker', 'The question reached your code, and your code is the problem.', ['1101', '1102']],
  ['The way to your server', 'Cloudflare is fine and your server may be fine. They do not find together.', ['522', '525', '526', '1016', '1033', 'loop']],
  ['Your server', 'Cloudflare delivers bad news. It did not make it.', ['521', '520', '524', '502']],
  ['No number at all', 'The page opens. It is only the wrong one.', ['old', 'stranger']],
];
const ORDER = ROOMS.flatMap(([, , ids]) => ids);

export const errorsPage = (at) => (error(at) ? exhibit(error(at)) : wall());

const wall = () => h('.wrap.museum',
  h('header.head', h('h1', 'Errors'),
    h('p.lead', `${errors.length} things that go wrong on real sites, usually at night. Here you can cause each of them on purpose, look at it from all sides, and repair it. The first question is always the same: where does the chain break?`)),
  ROOMS.map(([title, say, ids]) => h('section.room', h('div', h('h2', title), h('p.quiet', say)), h('ul.wall', ids.map(error).map((e) =>
    h('li', h('a.card', { href: `#errors-${e.id}` }, h('strong', { class: e.code.length > 5 ? 'long' : '' }, e.code), h('span.name', e.name), h('span.short', e.short))))))));

function exhibit(e) {
  const right = stage();
  let fixed = false;
  let turn = 0;
  const picture = h('div');
  const what = h('div');
  const status = h('p.verdict', { role: 'status' });
  const buttons = [['Broken', false], ['Repaired', true]].map(([label, v]) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => set(v) }, label));
  const set = async (v, still) => {
    fixed = v;
    const mine = ++turn;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(Boolean(i) === v)));
    const [name, text] = v ? e.now : e.was;
    picture.replaceChildren(chain(e, v));
    what.replaceChildren(listing(name, text));
    screen.hidden = v;
    right.busy(true);
    const result = await perform({ kind: 'scene', module: 'content/errors.js', name: 'cause', args: { id: e.id, fixed: v } });
    if (mine !== turn || result.cancelled) return;
    right.busy(false);
    if (result.ok) right.show(result, { still });
    else status.textContent = result.mistake.message;
  };
  const screen = h('.screen', { 'aria-label': 'What the visitor sees' }, h('span.dots', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('p', e.sees));
  const i = ORDER.indexOf(e.id);
  const l = e.lesson && lesson(e.lesson);
  const go = (n, label, name) => h('a.btn.plain', { href: `#errors-${ORDER[(i + n + ORDER.length) % ORDER.length]}` }, name === 'back' ? icon('back') : null, label, name === 'next' ? icon('next') : null);
  right.reset({ views: e.views, seconds: 6, idle: 'One moment.' });
  set(false);
  return h('.wrap.wide',
    h('.lessonhead', h('p.where', h('a', { href: '#errors' }, 'All errors'))),
    h('.lesson.exhibit',
      h('.left',
        h('header', h('p.code', { class: e.code.length > 5 ? 'long' : '' }, e.code), h('h1', e.name)),
        screen,
        h('.seg', { role: 'group', 'aria-label': 'Look at it' }, buttons),
        picture,
        h('.prose', h('p', { html: inline(e.means) })),
        h('div.config', what, status),
        h('section', h('h2', 'Find out if it is this'), h('ol.finds', e.find.map(([say, run]) => h('li', h('p', { html: inline(say) }), run ? listing('', run, { label: null }) : null)))),
        h('section', h('h2', 'Repair it'), h('.prose', h('p', { html: inline(e.repair) }))),
        h('section', h('h2', 'So that it does not come back'), h('.prose', h('p', { html: inline(e.never) }), e.cousins ? h('p', h('strong', 'Its relatives: '), h('span', { html: inline(e.cousins) })) : null)),
        h('p.actions', l ? h('a.btn', { href: `#${l.id}` }, icon('play'), `The lesson about it: ${l.title}`) : null, h('a.btn.plain', { href: `https://developers.cloudflare.com${e.docs}`, target: '_blank', rel: 'noopener' }, 'Cloudflare’s documentation')),
        h('.turn', go(-1, error(ORDER[(i - 1 + ORDER.length) % ORDER.length]).code, 'back'), go(1, error(ORDER[(i + 1) % ORDER.length]).code, 'next'))),
      right.el));
}
