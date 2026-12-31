// Every lesson, every step: does it run, is the goal open at the start, and does
// the solution reach it? Nobody should ever be asked for something impossible.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { loadLesson, perform, filesAt } from '../../src/lesson.js';
import { lessons } from '../../src/content/curriculum.js';
import { glossary } from '../../src/content/glossary.js';
import { facts } from '../../facts/facts.js';
import { elsewhere } from '../../facts/elsewhere.js';

const VIEWS = ['planet', 'journey', 'answers', 'load', 'gates', 'rows', 'lanes', 'bill', 'logs', 'vectors', 'plan', 'spread', 'notebook', 'mail', 'worth', 'circles', 'runbook', 'keys', 'screen', 'sieve', 'alarms', 'build', 'parcel', 'top', 'inbox', 'book', 'roads', 'walls'];
const made = (await readdir(new URL('../../lessons/', import.meta.url), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);

/** All combinations of the knobs. Where there are very many, each one alone, and the best. */
function* settings(step) {
  const list = (step.knobs ?? []).map((k) => (k.pool ? [k.value, [], ...k.pool.map((p) => [p.id]), k.pool.map((p) => p.id)] : k.options ? k.options.map((o) => o.value ?? o) : k.values ?? [k.min, k.value, k.max]).map((v) => [k.id, v]));
  if (step.best) {
    for (const values of list) for (const [id, v] of values) yield { [id]: v };
    return void (yield step.best);
  }
  const all = list.reduce((out, values) => out.flatMap((o) => values.map(([id, v]) => ({ ...o, [id]: v }))), [{}]);
  yield* all.slice(0, 80);
}
/** Every text in a lesson: words in [[ ]] need an explanation, facts need a source. */
function words(x, path = '') {
  if (typeof x === 'string') {
    for (const [, term] of x.matchAll(/\[\[([^\]|]+)/g)) assert.ok(glossary[term.toLowerCase()], `${path}: no explanation for “${term}”`);
    for (const [, id] of x.matchAll(/\[\^([a-z0-9.]+)\]/g)) assert.ok(facts[id] ?? elsewhere[id], `${path}: no fact ${id}`);
    assert.ok(!/—|–(?!\d)/.test(x) || path.includes('files'), `${path}: a dash`);
  } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) words(v, `${path}.${k}`);
}

/**
 * The lessons are split over several files, because Node runs files side by side.
 * To look at some of them only:  LESSON=doors,owner node --test test/lessons-1.test.mjs
 */
export const check = (part, parts) => {
  const only = process.env.LESSON?.split(',');
  for (const l of lessons.filter((x) => made.includes(x.id)).filter((x, i) => (only ? only.includes(x.id) : i % parts === part))) one(l);
};
const one = (l) =>
  test(`${l.id}: ${l.title}`, async (t) => {
    const lesson = await loadLesson(l.id);
    assert.equal(lesson.id, l.id);
    words(lesson, l.id);
    for (const n of lesson.ends.numbers ?? []) assert.ok(facts[n] ?? elsewhere[n], `no fact ${n}`);
    for (const q of lesson.recall ?? []) assert.ok(q.options[q.answer], q.q);
    assert.ok(lesson.recall?.length, 'nothing to recall');
    for (const k of ['keep', 'connects', 'ask']) assert.equal(typeof lesson.ends[k], 'string', `ends.${k} is a text`);
    for (const [, title, to] of JSON.stringify(lesson.ends).matchAll(/\[([^\][]+)\]\(#([a-z-]+)\)/g)) {
      const named = lessons.find((x) => x.title === title);
      assert.ok(named ? named.id === to : [...lessons.map((x) => x.id), 'atlas', 'errors', 'security', 'playground', 'mentor', 'facts'].includes(to), `ends: ${title} does not lead to ${to}`);
    }
    for (const [i, s] of lesson.steps.entries()) {
      await t.test(s.title, async () => {
        for (const v of s.views ?? []) assert.ok(VIEWS.includes(v), `no view ${v}`);
        assert.ok(s.scene || s.choose || s.sort, 'nothing to do');
        if (s.choose) assert.ok(s.choose.options.some((o) => o.good === true));
        for (const x of s.sort?.items ?? []) for (const [id] of s.sort.bins) assert.ok(x.why[id] ?? x.also?.[id], `${x.say}: no reason for ${id}`);
        await filesAt(lesson, i, true);
        if (!s.scene) return;
        const start = await perform({ id: l.id, step: i });
        assert.ok(start.ok || s.starts === 'broken', start.mistake && `${start.mistake.file}:${start.mistake.line} ${start.mistake.message}\n${start.mistake.stack ?? ''}`);
        if (start.ok) {
          assert.ok(!start.report.notes.length, JSON.stringify(start.report.notes[0]));
          words(start.after, `${l.id} ${i} after`);
          words(start.why, `${l.id} ${i} why`);
          if (s.guess) assert.ok(s.guess.options[start.right], `the right guess is ${start.right}`);
          if (s.goal) assert.equal(start.goal.met, false, 'the goal is reached before anybody did anything');
          if (s.break) assert.equal(start.broken, false, 'the claim is broken from the start');
        }
        // The page shows the files and sends them along. They have to say the same as the knobs.
        if (s.knobs?.some((k) => k.file)) {
          const shown = await perform({ id: l.id, step: i, files: await filesAt(lesson, i) });
          for (const what of ['read', 'after', 'goal', 'broken']) assert.deepEqual(shown[what], start[what], `${what}: the files say something else than the knobs`);
        }
        const tried = [];
        if (s.knobs) {
          for (const knobs of settings(s)) {
            const r = await perform({ id: l.id, step: i, knobs });
            if (!s.goal && !s.mayFail) assert.ok(r.ok, `${JSON.stringify(knobs)}: ${r.mistake?.message}`);
            words(r.after, `${l.id} ${i} ${JSON.stringify(knobs)}`);
            tried.push(r);
          }
        }
        if (s.answer) {
          const r = await perform({ id: l.id, step: i, files: await filesAt(lesson, i, true), knobs: s.best });
          assert.ok(r.ok, r.mistake && `solution: ${r.mistake.file}:${r.mistake.line} ${r.mistake.message}`);
          assert.equal(r.goal.met, true, `the solution does not reach the goal: ${r.goal.why}`);
        } else if (s.goal) assert.ok(tried.some((r) => r.goal?.met), 'no setting of the knobs reaches the goal');
        if (s.break) assert.ok(tried.some((r) => r.broken) || s.answer, 'no setting breaks the claim');
      });
    }
  });
