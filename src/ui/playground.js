// The playground: an empty planet, your files, and a night written in plain sentences.

import { h, icon, store } from './dom.js';
import { inline } from './md.js';
import { beginnings, additions, commands, pack, unpack } from '../content/playground.js';
import { SENTENCES } from '../sim/night.js';
import { editor, listing } from './editor.js';
import { stage } from './stage.js';
import { perform } from './runner.js';

const NIGHT = 'night.txt';
const order = (files) => [NIGHT, ...Object.keys(files).filter((f) => f !== NIGHT)];

export async function playgroundPage(at) {
  const known = beginnings.find((b) => b.id === at);
  let files = null;
  let sent = false; // somebody else wrote this
  let lost = null;
  if (at && !known) {
    try {
      files = await unpack(at);
      sent = true;
    } catch {
      lost = 'This link is damaged, so nothing could be opened. Maybe a part of it was cut off?';
    }
  }
  const saved = store.get('playground');
  let from = known?.id ?? (sent ? null : saved?.from ?? beginnings[0].id);
  files ??= known ? { ...known.files } : { ...(saved?.files ?? beginnings[0].files) };

  const right = stage();
  let code = null;
  let turn = 0;
  const desk = h('div.desk');
  const status = h('p.verdict', { role: 'status' });
  const more = h('.more');
  const link = h('.share', { hidden: true });
  const own = h('div');
  const chips = beginnings.map((b) => h('button.chip', { type: 'button', 'aria-pressed': 'false', title: b.say, onclick: () => begin(b) }, b.name));
  const mark = () => chips.forEach((c, i) => c.setAttribute('aria-pressed', String(beginnings[i].id === from)));
  const keep = () => store.set('playground', { from, files });

  const write = (open = NIGHT) => {
    const show = order(files);
    code = editor({ files, show: [open, ...show.filter((f) => f !== open)].sort((a, b) => show.indexOf(a) - show.indexOf(b)), onchange: () => (keep(), link.hidden || (link.hidden = true)), onrun: run });
    desk.replaceChildren(code.el);
    if (open !== NIGHT) code.look(open);
    more.replaceChildren(...additions.filter((a) => !a.has(files)).map((a) => h('button.btn.plain.small', { type: 'button', title: a.say, onclick: () => {
      const made = a.add(files);
      files = { ...files, ...made };
      keep();
      write(Object.keys(made)[0]);
    } }, icon('plus'), a.name)));
    own.replaceChildren(...commands(files).map(([say, run]) => h('div', h('p', { html: inline(say) }), listing('', run, { label: null }))));
  };

  async function begin(b) {
    from = b.id;
    files = { ...b.files };
    sent = false;
    lost = null;
    link.hidden = true;
    keep();
    mark();
    write();
    run();
  }

  async function run() {
    const mine = ++turn;
    status.replaceChildren();
    code.trouble(null);
    right.busy(true);
    const result = await perform({ kind: 'scene', module: 'content/playground.js', name: 'play', args: { files } });
    if (mine !== turn || result.cancelled) return;
    right.busy(false);
    if (result.ok) right.show(result);
    else code.trouble(result.mistake);
  }

  async function share() {
    const field = h('input', { type: 'text', readonly: true, id: 'link', value: `${location.href.split('#')[0]}#playground-${await pack(files)}`, onfocus: (e) => e.target.select() });
    const copy = h('button.btn.small', { type: 'button', onclick: async () => {
      field.select();
      try {
        await navigator.clipboard.writeText(field.value);
        copy.textContent = 'Copied';
      } catch {
        copy.textContent = 'Press Ctrl C';
      }
    } }, 'Copy');
    link.replaceChildren(h('label', { for: 'link' }, 'This link holds all the files. Nothing is stored anywhere else.'), h('.pair', field, copy));
    link.hidden = false;
    field.focus();
  }

  const say = (sentence) => {
    const text = `${files[NIGHT].replace(/\s*$/, '')}\n${sentence}\n`;
    code.replace({ [NIGHT]: text });
    keep();
    status.replaceChildren(h('span', `Added as the last line of ${NIGHT}.`));
  };

  right.reset({ views: ['planet'], seconds: 9, idle: sent ? 'Read the files first. Nothing runs before you press the button.' : 'Press Run, and the night begins.' });
  mark();
  write();
  if (!sent && !lost) setTimeout(run);

  return h('.wrap.wide.ground',
    h('header.head', h('h1', 'Playground'), h('p.lead', 'A planet of your own. Write down who comes and what goes wrong, change the code, and watch. Nothing here can break, and nothing costs money.')),
    sent ? h('p.note', h('strong', 'Somebody sent you this night. '), 'Read it first, like every program that comes from somebody else. Then press Run. It can only touch the planet on this page.') : null,
    lost ? h('p.note', lost) : null,
    h('.begin', { role: 'group', 'aria-label': 'Beginnings' }, h('span', 'Begin with'), chips),
    h('.lesson',
      h('.left',
        desk,
        h('.actions', h('button.btn.main', { type: 'button', onclick: run }, icon('play'), 'Run'), more, window === window.top ? h('button.btn.plain.small', { type: 'button', onclick: share }, 'Share') : null),
        link, status,
        h('details.say', { open: innerWidth > 1000 }, h('summary', 'What can happen in a night'),
          h('p.quiet', `Every line of ${NIGHT} is one sentence. Press one to add it.`),
          h('ul', SENTENCES.map(([s, what]) => h('li', h('button', { type: 'button', onclick: () => say(s) }, h('code', s), h('span', what)))))),
        h('details.say', h('summary', 'The same on your own account'), h('p.quiet', 'These files are real. In an empty folder on your computer, with Node.js installed:'), own)),
      right.el));
}
