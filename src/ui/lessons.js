import { h, icon } from './dom.js';
import { inline } from './md.js';
import { loadLesson } from '../lesson.js';
import { parts, lessons, lesson as about } from '../content/curriculum.js';
import { progress } from './progress.js';
import { constellation, pairs } from './sky.js';

export function lessonsPage() {
  const done = lessons.filter((l) => progress.of(l.id).finished).length;
  const next = progress.next();
  const minutes = lessons.reduce((n, l) => n + l.minutes, 0);
  const due = progress.due();
  return pairs(h('.wrap.lessons',
    h('header.head', h('h1', 'Lessons'),
      h('p.lead', done === lessons.length ? 'Every star is lit. They fade with time, so come back now and then.' : done ? `${done} of ${lessons.length} stars are lit.` : `${lessons.length} lessons, about ${Math.round(minutes / 60)} hours together. The first one needs no knowledge at all. If you know the beginning, start where it gets interesting. Nothing is locked.`),
      next ? h('p', h('a.btn.main', { href: `#${next.id}` }, progress.part(next.id) ? `Go on with “${next.title}”` : done ? `Next: ${next.title}` : 'Start with the first one', icon('next'))) : null),
    due.length ? fading(due) : null,
    parts.map((p) => h('section.part', { 'aria-labelledby': `part-${p.id}` },
      h('.tile', constellation(p)),
      h('div', h('h2', { id: `part-${p.id}` }, p.title), h('p.quiet', p.say),
        h('ol.way', lessons.filter((l) => l.part === p.id).map(row)))))));
}

function row(l) {
  const part = progress.part(l.id);
  return h('li', { class: part === 1 ? 'done' : part ? 'begun' : '' }, h('a', { href: `#${l.id}`, 'data-id': l.id },
    h('span.name', l.title), h('span.line', l.line),
    h('span.much', part === 1 ? [icon('check'), 'done'] : part ? 'begun' : `${l.minutes} min`)));
}

/** Questions from lessons that were done long ago. One answer lights the star again. */
function fading(due) {
  const box = h('section.fading', { 'aria-live': 'polite' });
  const list = [...due];
  const total = list.length;
  const ask = async () => {
    const l = list.shift();
    if (!l) return box.replaceChildren(h('h2', 'All bright again'), h('p', 'You still know it. These stars will now fade more slowly.'));
    const q = (await loadLesson(l.id)).recall.at((progress.of(l.id).level ?? 0) % 2);
    const why = h('p.why', { hidden: true });
    const go = h('button.btn', { type: 'button', hidden: true, onclick: ask }, list.length ? 'Next star' : 'Done');
    const buttons = q.options.map((o, n) => h('button.option', { type: 'button', onclick: () => {
      if (!why.hidden) return;
      const right = n === q.answer;
      progress.save(l.id, right ? { seen: Date.now(), level: (progress.of(l.id).level ?? 0) + 1 } : { seen: Date.now(), level: 0 });
      buttons.forEach((b, k) => b.classList.add(k === q.answer ? 'right' : k === n ? 'wrong' : 'rest'));
      why.hidden = go.hidden = false;
      why.innerHTML = `<strong>${right ? 'Yes. ' : 'No. '}</strong>${inline(q.why)}`;
    } }, h('span', { html: inline(o) })));
    box.replaceChildren(h('h2', total === 1 ? 'A star is fading' : `${total} stars are fading`), h('p.quiet', 'It is from ', h('a', { href: `#${l.id}` }, about(l.id).title), '. Do you still know it?'), h('fieldset.guess', h('legend', q.q), buttons, why), go);
  };
  ask();
  return box;
}
