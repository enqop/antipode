import { h, icon } from './dom.js';
import { homePage } from './home.js';
import { lessonsPage } from './lessons.js';
import { lessonPage } from './lesson.js';
import { lesson, lessons } from '../content/curriculum.js';
import { tips } from './tips.js';

const main = document.getElementById('main');
const PAGES = {
  home: ['Antipode', homePage],
  lessons: ['Lessons', lessonsPage],
  atlas: ['Atlas', async () => (await import('./atlas.js')).atlasPage()],
  errors: ['Errors', async () => (await import('./errors.js')).errorsPage()],
  playground: ['Playground', async () => (await import('./playground.js')).playgroundPage()],
  security: ['Security', async () => (await import('./security.js')).securityPage()],
  mentor: ['Mentor', async () => (await import('./mentor.js')).mentorPage()],
  facts: ['Facts', async () => (await import('./facts.js')).factsPage()],
};
// #atlas-r2 is the page called atlas, opened at R2. The same for #errors-522.
const WITHIN = {
  atlas: async (at) => (await import('./atlas.js')).atlasPage(at),
  errors: async (at) => (await import('./errors.js')).errorsPage(at),
  security: async (at) => (await import('./security.js')).securityPage(at),
  playground: async (at) => (await import('./playground.js')).playgroundPage(at),
};
const MENU = ['lessons', 'atlas', 'errors', 'security', 'playground', 'mentor'];

function top() {
  const theme = () => document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const button = h('button.icon', { type: 'button', 'aria-label': 'Switch between light and dark', onclick: () => {
    const t = theme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem('antipode.theme', t);
    } catch {
      // Then only for now.
    }
    paint();
  } });
  const paint = () => button.replaceChildren(icon(theme() === 'dark' ? 'sun' : 'moon'));
  paint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  document.getElementById('top').replaceChildren(h('.wrap.wide',
    h('a.brand', { href: '#home' }, h('img', { src: 'assets/icon.svg', alt: '', width: 30, height: 30 }), 'Antipode'),
    h('nav', { 'aria-label': 'Main' }, MENU.map((id) => h('a', { href: `#${id}`, 'data-id': id }, PAGES[id][0]))),
    button));
  document.getElementById('foot').replaceChildren(h('.wrap.wide',
    h('p', 'Antipode is an independent project. It is not made or endorsed by Cloudflare.'),
    h('p', h('a', { href: '#facts' }, 'Where the numbers come from'))));
}

let turn = 0;
async function show() {
  const mine = ++turn;
  const id = location.hash.slice(1) || 'home';
  const [, room, at] = /^(atlas|errors|security|playground)-(.+)$/.exec(id) ?? [];
  const page = lesson(id) ? [lesson(id).title, () => lessonPage(id), 'lessons'] : room ? [PAGES[room][0], () => WITHIN[room](at), room] : PAGES[id];
  let el;
  try {
    el = page ? await page[1]() : lost();
  } catch (e) {
    console.error(e);
    el = h('.wrap', h('.idle', h('div', h('p', 'This page could not be opened.'), h('p.small', e.message), h('p', h('a', { href: '#lessons' }, 'Back to the lessons')))));
  }
  if (mine !== turn) return;
  document.title = page && id !== 'home' ? `${page[0]} · Antipode` : 'Antipode';
  main.replaceChildren(el);
  for (const a of document.querySelectorAll('.top nav a')) {
    if (a.dataset.id === (page?.[2] ?? id)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (!at) scrollTo({ top: 0, behavior: 'instant' });
  if (turn > 1) main.focus({ preventScroll: true });
}
const lost = () => h('.wrap', h('.idle', h('div', h('p', 'There is nothing at this address.'), h('p', h('a', { href: '#lessons' }, `Here are all ${lessons.length} lessons.`)))));

top();
tips();
addEventListener('hashchange', show);
// Tabs also listen to the arrow keys, as people who use a screen reader expect.
addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  const list = step && e.target.closest?.('[role="tab"]')?.parentElement;
  if (!list) return;
  const all = [...list.children];
  const to = (all.indexOf(e.target) + step + all.length) % all.length;
  e.preventDefault();
  all[to].click();
  list.children[to].focus();
});
show();
