import { h } from './dom.js';
import { parts, lessons } from '../content/curriculum.js';
import { progress } from './progress.js';
export function lessonsPage() {
  return h('.wrap', h('h1', 'Lessons'), parts.map((p) => h('section', h('h2', p.title), h('p', p.say), h('ul', lessons.filter((l) => l.part === p.id).map((l) => h('li', h('a', { href: `#${l.id}` }, l.title), ' ', l.line, ' ', String(progress.part(l.id))))))));
}
