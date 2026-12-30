// Security: a night in which you build the walls yourself, a map of what holds what,
// a page about each threat, and a page to take home.

import { h, icon, store } from './dom.js';
import { inline } from './md.js';
import { threats, threat, mine, threatsFile, wallsFrom, listOf, LAYERS, HAVE, GROUPS, OWASP, WALLS } from '../content/threats.js';
import { fact, link, source } from '../../facts/facts.js';
import { lesson as about } from '../content/curriculum.js';
import { loadLesson, filesAt, patch } from '../lesson.js';
import { diffText } from '../diff.js';
import { listing } from './editor.js';
import { stage } from './stage.js';
import { perform } from './runner.js';

const YOURS = new Set(['code', 'keep']);
export const securityPage = (at) => (threat(at) ? exhibit(threat(at)) : overview());

const one = (n, word, words = `${word}s`) => `${n} ${n === 1 ? word : words}`;
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const patched = (files, answer) => Object.fromEntries(Object.entries(answer).map(([path, changes]) => [path, patch(files[path], changes)]));
const lines = (before, after) => Object.entries(after).filter(([p, t]) => t !== before[p]).map(([p, t]) => listing('changes.diff', diffText(before[p], t), { label: p }));

function overview() {
  return h('.wrap.wide.security',
    h('header.head', h('h1', 'Security'),
      h('p.lead', 'The one who knocks today is often a program that reads your answer and thinks about it. It is patient, it knows every old trick, and it costs almost nothing. You cannot stop it from knocking. You can decide where its way ends.')),
    range(), map());
}

// ------------------------------------------------------------- the range ---
function range() {
  const right = stage();
  const on = new Set();
  let turn = 0;
  let last = null;
  const verdict = h('p.verdict', { role: 'status' });
  const made = h('.made');
  const switches = WALLS.map((w) => h('button.switch', { type: 'button', role: 'switch', class: w.layer === 'code' ? 'yours' : '', 'aria-checked': 'false', onclick: () => set(on.has(w.id) ? [...on].filter((x) => x !== w.id) : [...on, w.id], w) },
    h('span.knob-dot', { 'aria-hidden': 'true' }), h('span', h('strong', w.say), h('small', w.where))));
  const all = h('button.btn', { type: 'button', onclick: () => set(on.size === WALLS.length ? [] : WALLS.map((w) => w.id), null) });

  async function set(ids, w) {
    const mineNow = ++turn;
    on.clear();
    ids.forEach((id) => on.add(id));
    last = w && on.has(w.id) ? w : null;
    switches.forEach((b, i) => b.setAttribute('aria-checked', String(on.has(WALLS[i].id))));
    all.textContent = on.size === WALLS.length ? 'Take them all down' : 'Build all eight';
    const siege = await loadLesson('siege');
    const step = siege.steps[1];
    const base = await filesAt(siege, 1);
    if (mineNow !== turn) return;
    if (!right.ready) {
      right.reset({ ...step, views: ['roads', 'notebook'], seconds: 6, idle: 'The night begins.' });
      right.ready = true;
    }
    made.replaceChildren(...(last ? [h('p', 'This is all of it:'), ...lines(base, patched(base, wallsFrom(step.answer, [last.id])))] : []));
    right.busy(true);
    const files = { ...base, ...patched(base, wallsFrom(step.answer, [...on])) };
    const result = await perform({ kind: 'step', lesson: 'siege', step: 1, files });
    if (mineNow !== turn || result.cancelled) return;
    right.busy(false);
    if (!result.ok) return void (verdict.textContent = result.mistake.message);
    right.show(result, { still: Boolean(w === null && !on.size && turn > 1) });
    const open = result.report.extra.roads.filter((r) => r.at === 'inside').length;
    const hole = result.report.extra.roads.some((r) => r.hole);
    const said = open ? `${words[open].replace(/^./, (c) => c.toUpperCase())} ${open === 1 ? 'road is' : 'roads are'} still open. ${last ? 'This wall holds one road, and knows nothing about the others.' : ''}`
      : hole ? 'All roads are closed, but one of them only because the firewall knows the sentence. **Tomorrow it is said in other words.**'
        : 'Nothing is left for it, and all forty people had a normal evening. **Three of these walls are settings, and five are sentences in your own program.** Nobody can sell you those five.';
    verdict.className = `verdict ${open || hole ? '' : 'met'}`;
    verdict.replaceChildren(...(open || hole ? [] : [icon('check')]), h('span', { html: inline(said) }));
  }
  set([], null);
  return h('section.range', { 'aria-labelledby': 'range' },
    h('.left',
      h('h2', { id: 'range' }, 'One night, eight walls'),
      h('.prose', h('p', 'A small site for a comet. It works, all its tests are green, and Cloudflare stands in front of it. Tonight 40 people want tickets, and one stranger wants everything. Build a wall, and the whole night happens again.')),
      h('.switches', { role: 'group', 'aria-label': 'The walls' }, switches), all, verdict, made,
      h('p.actions', h('a.btn.plain', { href: '#siege' }, icon('play'), 'Find and write them yourself, in the lesson'))),
    right.el);
}

// --------------------------------------------------------------- the map ---
const cell = (t, l) => {
  const [n] = t.walls[l.id] ?? [0];
  const end = LAYERS.findIndex((x) => t.walls[x.id]?.[0] === 2);
  const i = LAYERS.indexOf(l);
  return h('td', { class: [n === 2 ? 'stops' : n ? 'helps' : '', end < 0 || i < end ? 'way' : i === end ? 'end' : '', YOURS.has(l.id) ? 'yours' : ''].filter((x) => x && x !== 'way').concat(end < 0 || i < end ? 'goes' : []).join(' '), 'data-layer': l.id },
    h('i', { 'aria-hidden': 'true' }), h('span.sr', n === 2 ? 'stops it' : n ? 'helps' : 'does nothing'));
};

function map() {
  const have = new Set(store.get('have', []));
  let layer = null;
  const count = h('p.sum', { role: 'status' });
  const table = h('.matrix');
  const page = h('.takehome');
  const chips = HAVE.map((x) => h('button.chip', { type: 'button', 'aria-pressed': String(have.has(x.id)), onclick: (e) => {
    if (have.has(x.id)) have.delete(x.id);
    else have.add(x.id);
    e.currentTarget.setAttribute('aria-pressed', String(have.has(x.id)));
    store.set('have', [...have]);
    draw();
  } }, x.say));
  const layers = LAYERS.map((l) => h('button.chip', { type: 'button', 'aria-pressed': 'false', class: YOURS.has(l.id) ? 'yours' : '', onclick: () => {
    layer = layer === l.id ? null : l.id;
    layers.forEach((b, i) => b.setAttribute('aria-pressed', String(LAYERS[i].id === layer)));
    draw();
  } }, l.name));

  function draw() {
    const list = have.size ? mine([...have]) : threats;
    const l = LAYERS.find((x) => x.id === layer);
    table.replaceChildren(h('table', { 'data-layer': layer ?? '' },
      h('caption.sr', 'Threats, and the layers that stop them or help against them'),
      h('thead', h('tr', h('th', { scope: 'col' }, h('span.sr', 'What can happen')), LAYERS.map((x) => h('th', { scope: 'col', class: x.id === layer ? 'on' : '' }, h('span', x.short))))),
      GROUPS.map(([id, title, say]) => {
        const rows = list.filter((t) => t.group === id);
        return rows.length ? h('tbody', h('tr.group', h('th', { colspan: 9, scope: 'colgroup' }, h('strong', title), h('span', say))),
          rows.map((t) => h('tr', { class: layer && !t.walls[layer] ? 'past' : '' }, h('th', { scope: 'row' }, h('a', { href: `#security-${t.id}` }, h('strong', t.name), h('small', t.short))), LAYERS.map((x) => cell(t, x))))) : null;
      })));
    for (const td of table.querySelectorAll('td')) td.classList.toggle('on', td.dataset.layer === layer);
    const alone = list.filter((t) => !Object.entries(t.walls).some(([id, [n]]) => n === 2 && !YOURS.has(id)));
    const head = have.size ? `${list.length} of ${threats.length} concern you. ` : '';
    count.innerHTML = l
      ? inline(`${head}**${l.name}.** ${l.say} ${l.plan}. It stops ${list.filter((t) => t.walls[l.id]?.[0] === 2).length} of these ${list.length}, and helps against ${list.filter((t) => t.walls[l.id]?.[0] === 1).length} more.`)
      : inline(`${head}Against **${alone.length} of these ${list.length}**, no setting is enough. They end only at your program, or because there is nothing to take.`);
    const text = threatsFile([...have]);
    const copy = h('button.btn', { type: 'button', onclick: async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.lastChild.textContent = 'Copied';
      } catch {
        copy.lastChild.textContent = 'Please select it and copy it yourself';
      }
    } }, icon('copy'), 'Copy the page');
    page.replaceChildren(h('.left',
      h('h2', 'A page for your own project'),
      h('.prose', h('p', { html: inline('Put it into your repository as `THREATS.md`. It is for you, for the next person, and for every model that writes code with you: they can only keep to what is written down.') }),
        h('p', { html: inline(have.size ? `It has the ${list.length} points for what you have chosen above.` : 'Choose above what your project has. Then this page only has what concerns you.') }),
        h('p', { html: inline('In Claude Code, `/threat-model` goes through it with you, point by point, and looks into your files. It comes [with this repository](#mentor).') })),
      h('p.actions', copy)), listing('THREATS.md', text));
  }
  draw();
  return h('section.holds', { 'aria-labelledby': 'holds' },
    h('h2', { id: 'holds' }, 'What holds what'),
    h('.prose', h('p', `${threats.length} things that happen to real sites. Each one comes from the left and goes on until something stops it. No column stops everything, and that is the most important thing on this page.`)),
    h('.key', { 'aria-hidden': 'true' }, h('span', h('i.stops'), 'stops it'), h('span', h('i.helps'), 'makes it slower or rarer'), h('span', h('i.goes'), 'does not notice it')),
    h('fieldset', h('legend', 'What do you have?'), h('.chips', chips)),
    h('fieldset', h('legend', 'Pick one wall. What does it hold?'), h('.chips', layers)),
    count, table, page);
}

// ------------------------------------------------------------ one threat ---
function exhibit(t) {
  const i = threats.indexOf(t);
  const go = (n, name) => {
    const to = threats[(i + n + threats.length) % threats.length];
    return h('a.btn.plain', { href: `#security-${to.id}` }, name === 'back' ? icon('back') : null, to.name, name === 'next' ? icon('next') : null);
  };
  const view = t.see ? scene(t) : null;
  const own = about(t.lessons[0]);
  const section = (title, ...inside) => h('section', h('h2', title), inside);
  return h('.wrap.wide',
    h('.lessonhead', h('p.where', h('a', { href: '#security' }, 'Security'), h('span', ` · ${GROUPS.find(([id]) => id === t.group)[1]}`))),
    h('.lesson.exhibit.threat', { class: view ? '' : 'alone' },
      h('.left',
        h('header', h('h1', t.name), h('p.lead', t.short)),
        h('.prose', h('p', { html: inline(t.what) })),
        view?.controls,
        section('What is new about it', h('.prose', h('p', { html: inline(t.now) }))),
        section('How you notice it', h('ul.signs', t.signs.map((s) => {
          const [log, say] = s.includes('    ') ? s.split(/ {4,}(?=[^/]*$)/) : [null, s];
          return h('li', log ? h('code', log) : null, say);
        }))),
        section('What stands in its way', h('ol.stand', LAYERS.filter((l) => t.walls[l.id]).map((l) => {
          const [n, say] = t.walls[l.id];
          return h('li', { class: `${n === 2 ? 'stops' : 'helps'} ${YOURS.has(l.id) ? 'yours' : ''}` }, h('i', { 'aria-hidden': 'true' }), h('div', h('p', h('strong', l.name), ' ', h('small', n === 2 ? 'stops it' : 'helps')), h('p', { html: inline(say) }), h('p.plan', l.plan)));
        }))),
        section('What to do', h('.prose', h('p', { html: inline(t.do) })), t.code ? listing(...t.code) : null),
        t.from.length ? section('Who has seen it', h('ul.numbers', t.from.map((n) => {
          const f = fact(n);
          return h('li', f.say, ' ', h('a.source', { href: link(f), target: '_blank', rel: 'noopener', 'aria-label': source(f).say }, source(f).word));
        }))) : null,
        t.owasp.length ? section('What others call it', h('ul.lists', t.owasp.map((id) => {
          const [name, url] = listOf(id);
          return h('li', h('a', { href: url, target: '_blank', rel: 'noopener' }, h('b', id), ' ', OWASP[id]), h('small', `OWASP ${name}`));
        }))) : null,
        h('p.actions', h('a.btn', { href: `#${own.id}` }, icon('play'), `The lesson about it: ${own.title}`), t.lessons.slice(1).map((id) => h('a.btn.plain', { href: `#${id}` }, about(id).title))),
        h('.turn', go(-1, 'back'), go(1, 'next'))),
      view?.right.el));
}

/** The stage of a threat: the same night without the wall, and with it. */
function scene(t) {
  const right = stage();
  const { see } = t;
  let turn = 0;
  const verdict = h('p.verdict', { role: 'status' });
  const change = h('.made');
  const buttons = (see.names ?? ['Without the wall', 'With it']).map((label, n) => [label, n === 1]).map(([label, v]) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => set(v) }, label));
  const both = h('.seg', { role: 'group', 'aria-label': 'Look at it', hidden: true }, buttons);

  async function set(closed) {
    const mineNow = ++turn;
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(Boolean(n) === closed)));
    const lesson = await loadLesson(see.lesson);
    const s = lesson.steps[see.step];
    const base = await filesAt(lesson, see.step);
    if (mineNow !== turn) return;
    const answer = see.wall ? wallsFrom(s.answer, [see.wall]) : s.answer;
    const knobs = see.knobs ?? (see.best ? s.best : null);
    both.hidden = !answer && !knobs;
    const after = closed && answer ? patched(base, answer) : null;
    if (!right.ready) {
      right.reset({ ...s, views: see.views ?? s.views, only: see.wall, evening: see.wall ? null : s.evening, seconds: Math.min(s.seconds ?? 7, 7), idle: 'One moment.' });
      right.ready = true;
    }
    change.replaceChildren(...(after ? lines(base, after) : []));
    right.busy(true);
    const result = await perform({ kind: 'step', lesson: see.lesson, step: see.step, files: after ? { ...base, ...after } : undefined, knobs: closed && knobs ? knobs : undefined });
    if (mineNow !== turn || result.cancelled) return;
    right.busy(false);
    if (!result.ok) return void (verdict.textContent = result.mistake.message);
    if (see.wall) result.read = [];
    right.show(result);
    const met = closed && (see.wall || result.goal?.met);
    const said = see.wall ? (closed ? 'This road ends here. The other seven roads of that night do not care about this wall.' : '') : result.goal ? (result.goal.met ? s.goal.met : result.goal.why) : see.say ?? '';
    verdict.className = `verdict ${met ? 'met' : ''}`;
    verdict.replaceChildren(...(said ? [met ? icon('check') : null, h('span', { html: inline(said) })].filter(Boolean) : []));
  }
  set(false);
  return { right, controls: h('.controls', both, verdict, change) };
}
