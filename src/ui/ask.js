// Something to say to Claude Code. In this repository a skill is called /mentor.
// Installed as a plugin, in a project of your own, it is /antipode-lessons:mentor.

import { h, icon, store } from './dom.js';
import { spoken } from '../content/skills.js';

const drawn = new Set();

/** Where do they work? The answer is the same on all pages, and is remembered. */
export function where() {
  const own = () => store.get('own', false);
  const buttons = [['In this repository', false], ['In my own project', true]].map(([label, v]) => h('button', { type: 'button', 'aria-pressed': String(own() === v), onclick: () => {
    store.set('own', v);
    for (const f of [...drawn]) if (f() === false) drawn.delete(f);
  } }, label));
  const paint = () => {
    if (!buttons[0].isConnected) return false;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(own() === Boolean(i))));
  };
  drawn.add(paint);
  return h('.seg', { role: 'group', 'aria-label': 'Where do you use Claude Code?' }, buttons);
}

/** Draw something again each time the place changes. `f` gets true for “my own project”. */
export function placed(f) {
  const el = h('.placed');
  const paint = (first) => {
    if (first !== true && !el.isConnected) return false;
    el.replaceChildren(...[f(store.get('own', false))].flat().filter(Boolean));
  };
  paint(true);
  drawn.add(paint);
  return el;
}

/** One sentence, and a button that copies it. */
export function line(text) {
  const button = h('button.icon', { type: 'button', 'aria-label': `Copy: ${text}`, onclick: async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.replaceChildren(icon('check'));
      setTimeout(() => button.replaceChildren(icon('copy')), 1600);
    } catch {
      getSelection().selectAllChildren(words);
    }
  } }, icon('copy'));
  const [, skill, rest] = /^(\/[\w:-]+)?([\s\S]*)$/.exec(text);
  const words = h('p', skill ? h('strong', skill) : null, rest);
  return h('.tosay', words, button);
}

export const ask = (text) => [placed((own) => line(spoken(text, own))), h('p.quiet.small', where(), h('a', { href: '#mentor' }, 'How does this work?'))];
