// One lesson, one step at a time: words and controls on the left, the planet on
// the right.

import { h, icon, calm } from './dom.js';
import { md, inline, flat } from './md.js';
import { loadLesson, filesAt, turnKnobs, knobsOf } from '../lesson.js';
import { perform } from './runner.js';
import { editor, listing } from './editor.js';
import { stage } from './stage.js';
import { ask } from './ask.js';
import { progress } from './progress.js';
import { lesson as about, partOf, lessons } from '../content/curriculum.js';
import { fact, link, source } from '../../facts/facts.js';

export async function lessonPage(id) {
  const info = about(id);
  const lesson = await loadLesson(id);
  const steps = lesson.steps;
  const last = steps.length; // the page after the last step
  const saved = progress.of(id);
  let at = saved.finished ? 0 : Math.min(saved.reached ?? 0, last);
  let token = 0;

  const stones = h('ol.stones');
  const words = h('article.step');
  const right = stage();
  const back = h('button.btn.plain', { type: 'button', onclick: () => go(at - 1) }, icon('back'), 'Back');
  const next = h('button.btn.main', { type: 'button', onclick: () => (at === last ? leave() : go(at + 1)) });
  const following = lessons[lessons.findIndex((l) => l.id === id) + 1];
  const leave = () => (location.hash = following ? following.id : 'lessons');
  const grid = h('.lesson', h('.left', words, h('.turn', back, next)), right.el);
  const el = h('.wrap.wide',
    h('.lessonhead', h('div', h('p.where', h('a', { href: '#lessons' }, partOf(id).title)), h('h1', info.title)), stones),
    grid);

  async function go(to, { focus = true } = {}) {
    at = Math.max(0, Math.min(last, to));
    const mine = ++token;
    const p = progress.of(id);
    progress.save(id, { reached: Math.max(p.reached ?? 0, at), steps: steps.length, ...(at === last && !p.finished ? { finished: Date.now(), seen: Date.now(), level: 0 } : {}) });
    stones.replaceChildren(...[...steps, { title: 'What to keep' }].map((s, i) =>
      h('li', h('button', { type: 'button', class: i < (progress.of(id).reached ?? 0) || progress.of(id).finished ? 'seen' : '', 'aria-current': i === at ? 'step' : null, 'aria-label': `${i + 1} of ${steps.length + 1}: ${s.title}`, title: s.title, onclick: () => go(i) }))));
    back.style.visibility = at ? '' : 'hidden';
    next.replaceChildren(...(at === last ? [following ? `Next: ${following.title}` : 'All lessons', icon('next')] : ['Next', icon('next')]));
    grid.classList.toggle('alone', at === last || !steps[at].scene);
    if (at === last) (right.reset({ none: true }), words.replaceChildren(...ending(lesson)));
    else await step(steps[at], mine);
    if (focus) {
      scrollTo({ top: 0, behavior: 'instant' });
      words.querySelector('h2')?.focus({ preventScroll: true });
    }
  }

  async function step(s, mine) {
    right.reset({ ...s, none: !s.scene, idle: s.guess ? 'First say what you think will happen.' : s.idle });
    const base = await filesAt(lesson, at);
    if (mine !== token) return;
    const i = at;
    const mineSaved = progress.of(id).work?.[i];
    let files = { ...base, ...mineSaved };
    const keep = (path, text) => {
      const p = progress.of(id);
      progress.save(id, { work: { ...p.work, [i]: { ...p.work?.[i], [path]: text } } });
    };
    const forget = () => {
      const { [i]: _, ...rest } = progress.of(id).work ?? {};
      progress.save(id, { work: rest });
    };
    const knobs = knobsOf(s);
    const rows = [];
    let tries = 0;
    let hinted = 0;
    const verdict = h('p.verdict', { role: 'status' });

    const run = async ({ quick } = {}) => {
      if (!s.scene || mine !== token) return;
      right.busy(true);
      code?.trouble(null);
      verdict.replaceChildren();
      const result = await perform({ kind: 'step', lesson: id, step: i, files, knobs });
      if (mine !== token || result.cancelled) return;
      right.busy(false);
      if (!result.ok) {
        if (code) code.trouble(result.mistake);
        else verdict.replaceChildren(h('strong', 'Something in the simulator broke: '), result.mistake.message);
        if (result.mistake.stack) console.error(result.mistake.stack);
        return;
      }
      if (!quick) tries++;
      right.show(result, {
        still: quick === 'still',
        done: () => {
          reveal?.(result);
          if (result.goal) {
            verdict.className = `verdict ${result.goal.met ? 'met' : ''}`;
            verdict.replaceChildren(...(result.goal.met ? [icon('check'), h('span', { html: inline(s.goal.met ?? 'That works. The goal is reached.') }, s.because ? h('span.and', { html: inline(s.because) }) : null)] : quick && !tries ? [] : [h('span', { html: inline(result.goal.why) })]));
            if (result.goal.met) (progress.save(id, { solved: { ...progress.of(id).solved, [i]: true } }), meteor());
            help?.(result.goal.met);
          }
          if (s.break) {
            verdict.className = `verdict ${result.broken ? 'met' : ''}`;
            verdict.replaceChildren(...(result.broken ? [icon('check'), h('span', { html: inline(s.break.because) })] : quick && !tries ? [] : [h('span', 'It still holds. Try something else.')]));
          }
        },
      });
    };

    // --- the pieces ---------------------------------------------------------
    let reveal = null;
    let code = null;
    let help = null;
    const parts = [];

    if (s.guess) {
      const why = h('.why', { hidden: true });
      const skip = h('button.btn.plain.small', { type: 'button', onclick: () => run() }, 'Show me without guessing');
      const options = s.guess.options.map((o, n) => h('button.option', { type: 'button', 'aria-pressed': 'false', onclick: () => {
        const g = { ...progress.of(id).guess, [i]: n };
        progress.save(id, { guess: g });
        options.forEach((b, k) => (b.setAttribute('aria-pressed', String(k === n)), b.classList.remove('right', 'wrong')));
        why.hidden = true;
        run();
      } }, h('span', { html: flat(o) })));
      reveal = (r) => {
        const chosen = options.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
        options.forEach((b, k) => (b.classList.toggle('right', k === r.right), b.classList.toggle('wrong', k === chosen && k !== r.right)));
        why.hidden = false;
        skip.hidden = true;
        why.innerHTML = `<p><strong>${chosen < 0 ? '' : chosen === r.right ? 'Yes. ' : 'Not quite. '}</strong>${inline(r.why ?? '')}</p>`;
      };
      parts.push(h('fieldset.guess', h('legend', { html: inline(s.guess.ask) }), options, why, skip));
    }

    if (s.choose && !s.show) parts.push(choice(s.choose));
    if (s.sort) parts.push(sorting(s.sort));

    const paths = s.show ?? Object.keys(files);
    if (paths.length && s.show !== null && Object.keys(files).length) {
      code = editor({
        files, show: paths, open: s.goal && !s.locked ? (s.open ?? paths) : [],
        onchange: (path, text) => keep(path, text),
        onrun: () => run(),
      });
    }

    if (s.knobs) {
      let wait;
      rows.push(...s.knobs.map((k) => knob(k, (v) => {
        knobs[k.id] = v;
        if (k.file) code?.replace(turnKnobs(s, files, knobs));
        clearTimeout(wait);
        wait = setTimeout(() => run({ quick: k.still ? 'still' : true }), k.options ? 0 : 220);
        tries++;
      })));
      parts.push(h('.knobs', rows));
    }

    if (s.break) parts.push(h('.claim', h('p', h('span', 'Prove this wrong: '), h('strong', { html: inline(s.break.claim) }))));
    if (s.goal) parts.push(h('.goal', h('p', h('span', 'Your goal: '), h('strong', { html: inline(s.goal.say) }))));
    if (code) parts.push(code.el);
    // A question about a file comes after the file.
    if (s.choose && s.show) parts.push(choice(s.choose));

    if (s.goal || (s.scene && !s.guess && !s.knobs)) {
      const edits = s.goal && code && !s.locked;
      const hints = h('.hints');
      const more = s.hints?.length ? h('button.btn.plain', { type: 'button', onclick: () => {
        if (hinted < s.hints.length) hints.append(h('p.hintline', { html: inline(s.hints[hinted++]) }));
        if (hinted >= s.hints.length) more.replaceWith(solve ?? '');
      } }, 'Give me a hint') : null;
      const solve = s.answer || s.best ? h('button.btn.plain', { type: 'button', onclick: async () => {
        const solved = await filesAt(lesson, i, true);
        code?.replace(solved);
        for (const p of Object.keys(solved)) if (solved[p] !== base[p]) keep(p, solved[p]);
        // Some solutions also need a switch.
        s.knobs?.forEach((k, n) => k.id in (s.best ?? {}) && ((knobs[k.id] = s.best[k.id]), rows[n].put?.(s.best[k.id])));
        hints.append(h('p.hintline', { html: s.answer ? 'This is one way to do it. The changed lines are marked. Read them before you go on.' : 'This is one way to do it.' }));
        solve.remove();
        run();
      } }, 'Show me the solution') : null;
      help = (met) => met && (more?.remove(), solve?.remove());
      parts.push(h('.actions',
        h('button.btn', { class: edits ? 'main' : '', type: 'button', onclick: () => run() }, icon('play'), s.run ?? (edits ? 'Deploy to the planet' : 'Play it again')),
        edits ? h('button.btn.plain', { type: 'button', onclick: () => (forget(), code.replace({ ...base }, { mark: false }), run({ quick: true })) }, 'Start over') : null,
        more ?? solve), hints);
    }
    if (s.goal || s.break || s.knobs || s.scene) parts.push(verdict);

    words.replaceChildren(h('h2', { tabindex: '-1' }, s.title), h('.prose', { html: md(s.text) }), ...parts,
      ...(s.more ? [h('details.more', h('summary', s.more.title), h('.prose', { html: md(s.more.text) }), s.more.code ? listing(s.more.file ?? '', s.more.code, { label: s.more.file ?? null }) : null)] : []));
    if (s.scene && s.auto !== false) {
      const guessed = s.guess ? progress.of(id).guess?.[i] : undefined;
      if (!s.guess) run({ quick: true });
      else if (guessed !== undefined) {
        words.querySelectorAll('.option')[guessed]?.setAttribute('aria-pressed', 'true');
        run({ quick: 'still' });
      }
    }
  }

  await go(at, { focus: false });
  return el;
}

/** A question of judgement. Every answer gets a reason, also the good one. */
function choice({ ask, options, note }) {
  const list = options.map((o) => {
    const why = h('p.why', { hidden: true, html: inline(o.why) });
    const b = h('button.option', { type: 'button', 'aria-pressed': 'false', onclick: () => {
      b.setAttribute('aria-pressed', 'true');
      b.classList.add(o.good === true ? 'right' : o.good ? 'almost' : 'wrong');
      why.hidden = false;
    } }, h('span', { html: flat(o.say) }));
    return [b, why];
  });
  return h('fieldset.guess', h('legend', ask), list, note ? h('p.quiet.small', { html: inline(note) }) : null);
}

/** Eight things, four shelves. Every choice gets a reason, also the wrong ones. */
function sorting({ bins, items }) {
  const count = h('p.quiet.small', { role: 'status' });
  const done = new Set();
  const say = () => (count.textContent = `${done.size} of ${items.length} found their place.`);
  const list = items.map((item, i) => {
    const why = h('p.why', { hidden: true });
    const buttons = bins.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => {
      const verdict = id === item.best ? 'right' : item.also?.[id] ? 'almost' : 'wrong';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      e.currentTarget.className = verdict;
      why.hidden = false;
      why.innerHTML = `<strong>${verdict === 'right' ? 'Yes. ' : verdict === 'almost' ? 'That works, too. ' : 'Not the best place. '}</strong>${inline(item.also?.[id] ?? item.why[id])}`;
      if (verdict !== 'wrong') (done.add(i), say());
    } }, label));
    return h('li', h('p', { id: `sort-${i}`, html: inline(item.say) }), h('.seg', { role: 'group', 'aria-labelledby': `sort-${i}` }, buttons), why);
  });
  say();
  return h('.sorting', h('ol', list), count);
}

/** A list whose order matters: take something from below, move it up or down, or put it back. */
function ordered(k, change) {
  let mine = [...k.value];
  const list = h('ol');
  const pool = h('.pool');
  const says = h('p.sr', { role: 'status' });
  const of = (id) => k.pool.find((p) => p.id === id);
  const set = (next, text, focus) => {
    mine = next;
    draw();
    says.textContent = text;
    (focus && [...list.querySelectorAll(focus)].find((b) => !b.disabled) || pool.querySelector('button') || list.querySelector('button'))?.focus();
    change([...mine]);
  };
  const move = (i, by) => {
    const next = [...mine];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set(next, `${of(mine[i]).say} is now number ${i + by + 1}.`, `li:nth-child(${i + by + 1}) button.${by < 0 ? 'up' : 'down'}, li:nth-child(${i + by + 1}) button`);
  };
  const draw = () => {
    list.replaceChildren(...mine.map((id, i) => {
      const { say, note } = of(id);
      return h('li', h('span.task', say, note ? h('small', note) : null),
        h('span.moves',
          h('button.up', { type: 'button', disabled: i === 0, 'aria-label': `Move up: ${say}`, onclick: () => move(i, -1) }, icon('up')),
          h('button.down', { type: 'button', disabled: i === mine.length - 1, 'aria-label': `Move down: ${say}`, onclick: () => move(i, 1) }, icon('down')),
          h('button', { type: 'button', 'aria-label': `Take away: ${say}`, onclick: () => set(mine.filter((x) => x !== id), `${say} is not on the list any more.`) }, icon('close'))));
    }));
    if (!mine.length) list.append(h('li.none', 'The list is empty. Everybody goes on sleeping.'));
    const rest = k.pool.filter((p) => !mine.includes(p.id));
    pool.replaceChildren(...rest.map((p) => h('button', { type: 'button', onclick: () => set([...mine, p.id], `${p.say} is now number ${mine.length + 1}.`) }, icon('plus'), h('span.sr', 'Add to the list: '), h('span', p.say, p.note ? [' ', h('small', p.note)] : null))));
    pool.hidden = !rest.length;
  };
  draw();
  const row = h('.ordered', { role: 'group', 'aria-label': k.label }, h('p.name', k.label), list, pool, says);
  row.put = (v) => ((mine = [...v]), draw());
  return row;
}

function knob(k, change) {
  if (k.pool) return ordered(k, change);
  const show = (v) => k.options?.find((o) => (o.value ?? o) === v)?.label ?? `${typeof v === 'number' ? v.toLocaleString('en') : v}${k.unit ? ` ${k.unit}` : ''}`;
  if (k.options) {
    const buttons = k.options.map((o) => {
      const value = o.value ?? o;
      return h('button', { type: 'button', 'aria-pressed': String(value === k.value), onclick: (e) => {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        change(value);
      } }, o.label ?? String(o));
    });
    const row = h('.knob', h('span.name', k.label), h('.seg', { role: 'group', 'aria-label': k.label }, buttons));
    row.put = (v) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String((k.options[i].value ?? k.options[i]) === v)));
    return row;
  }
  // Steps may be uneven: 1, 10, 60, 3600.
  const scale = k.values;
  const out = h('output', show(k.value));
  const range = h('input', { type: 'range', min: String(scale ? 0 : k.min), max: String(scale ? scale.length - 1 : k.max), step: String(scale ? 1 : k.step ?? 1), value: String(scale ? scale.indexOf(k.value) : k.value), 'aria-label': k.label });
  const fill = () => range.style.setProperty('--f', `${((range.value - range.min) / (range.max - range.min)) * 100}%`);
  fill();
  range.addEventListener('input', () => {
    const v = scale ? scale[range.value] : Number(range.value);
    out.textContent = show(v);
    fill();
    range.setAttribute('aria-valuetext', show(v));
    change(v);
  });
  range.setAttribute('aria-valuetext', show(k.value));
  return h('label.knob', h('span.name', k.label), range, out);
}

/** The last page: what is worth remembering, and a few questions. */
function ending(lesson) {
  const e = lesson.ends;
  const recall = lesson.recall ?? [];
  let right = 0;
  let answered = 0;
  const questions = recall.map((q) => {
    const why = h('p.why', { hidden: true });
    const buttons = q.options.map((o, n) => h('button.option', { type: 'button', onclick: () => {
      if (!why.hidden) return;
      answered++;
      if (n === q.answer) right++;
      buttons.forEach((b, k) => (b.classList.add(k === q.answer ? 'right' : k === n ? 'wrong' : 'rest'), b.setAttribute('aria-pressed', String(k === n))));
      why.hidden = false;
      why.innerHTML = `<strong>${n === q.answer ? 'Yes. ' : 'No. '}</strong>${inline(q.why)}`;
      if (answered === recall.length && right === recall.length) {
        const p = progress.of(lesson.id);
        if (Date.now() - (p.seen ?? 0) > 43_200_000) progress.save(lesson.id, { seen: Date.now(), level: (p.level ?? 0) + 1 });
        meteor();
      }
    } }, h('span', { html: flat(o) })));
    return h('fieldset.guess', h('legend', { html: inline(q.q) }), buttons, why);
  });
  return [
    h('h2', { tabindex: '-1' }, 'What to keep'),
    h('.prose.big', { html: md(e.keep) }),
    h('.pair',
      e.use ? h('div', h('h3', 'Reach for it when'), h('ul', e.use.map((x) => h('li', { html: inline(x) })))) : null,
      e.not ? h('div', h('h3', 'Look elsewhere when'), h('ul', e.not.map((x) => h('li', { html: inline(x) })))) : null),
    e.numbers ? h('div', h('h3', 'Numbers worth knowing'), h('ul.numbers', e.numbers.map((n) => {
      const f = fact(n);
      return h('li', f.say, ' ', h('a.source', { href: link(f), target: '_blank', rel: 'noopener', 'aria-label': source(f).say }, source(f).word));
    }))) : null,
    e.real ? h('div', h('h3', e.real.title ?? 'On your own account'), h('.prose', { html: md(e.real.say) }), (e.real.files ?? []).map(([name, text]) => listing(name, text)), e.real.after ? h('.prose', { html: md(e.real.after) }) : null) : null,
    questions.length ? h('div', h('h3', 'Do you remember?'), questions) : null,
    e.connects ? h('div', h('h3', 'How it connects'), h('.prose', { html: md(e.connects) })) : null,
    e.ask ? h('div', h('h3', 'Ask Claude Code'), ask(e.ask)) : null,
  ];
}

/** Something worked. A meteor crosses the page. */
function meteor() {
  if (calm()) return;
  const m = h('.meteor', { 'aria-hidden': 'true' });
  document.body.append(m);
  m.addEventListener('animationend', () => m.remove());
}
