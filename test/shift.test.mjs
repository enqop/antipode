// The night shift: every call can be understood, is really broken, and can be repaired.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asCall, calls } from '../src/content/shift.js';
import { lessons } from '../src/content/curriculum.js';
import { filesAt, knobsOf, loadLesson, perform } from '../src/lesson.js';
import { mixed } from '../src/mix.js';

test('every call has its own name and its own step', () => {
  assert.equal(new Set(calls.map((c) => c.id)).size, calls.length);
  assert.equal(new Set(calls.map((c) => c.from)).size, calls.length);
});

for (const c of calls) test(`${c.at} ${c.title}`, async () => {
  const [id, n] = c.from.split('/');
  const lesson = await loadLesson(id);
  const s = asCall(lesson, c);
  assert.equal(c.causes.filter((x) => x.good).length, 1, 'one cause is right');
  assert.equal(c.causes.length, 4);
  for (const x of c.causes) assert.ok(x.why.length > 20, `a reason for: ${x.say}`);
  // The caller does not know the product, and neither the title nor the desk gives it away.
  for (const p of lessons.find((l) => l.id === id).products) assert.ok(!`${c.title} ${c.says} ${c.desk}`.includes(p), `${p} is named`);
  assert.ok(s.goal && (s.answer || s.best), 'it can be repaired');
  const broken = await perform({ id, step: Number(n) });
  assert.equal(broken.goal?.met, false, 'it is broken');
  const right = await perform({ id, step: Number(n), files: await filesAt(lesson, Number(n), true), knobs: { ...knobsOf(s), ...s.best } });
  assert.equal(right.goal?.met, true, right.goal?.why ?? right.mistake?.message);
});

test('the questions at the end of the lessons do not give themselves away', async () => {
  let longest = 0;
  let all = 0;
  const places = [0, 0, 0];
  for (const l of lessons) for (const q of (await loadLesson(l.id)).recall ?? []) {
    const lengths = q.options.map((o) => o.length);
    const others = Math.max(...lengths.filter((_, i) => i !== q.answer));
    assert.ok(lengths[q.answer] <= others * 1.6 || lengths[q.answer] < 25, `${l.id}: the right answer is by far the longest: “${q.options[q.answer]}”`);
    all++;
    if (lengths[q.answer] > others) longest++;
    const order = mixed(q.options, q.q);
    assert.deepEqual([...order].sort(), q.options.map((_, i) => i));
    if (order.length === 3) places[order.indexOf(q.answer)]++;
  }
  assert.ok(longest / all < 0.45, `the longest answer is right in ${longest} of ${all} questions`);
  for (const n of places) assert.ok(n / all > 0.2 && n / all < 0.46, `the right answers stand in the places ${places}`);
});
