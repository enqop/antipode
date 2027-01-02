// What the page remembers in the browser, and how it reads an address.

import test from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) };
const { progress } = await import('../src/ui/progress.js');
const { night, SENT } = await import('../src/ui/night.js');
const { placeOf } = await import('../src/ui/place.js');
const { lessons } = await import('../src/content/curriculum.js');
const { beginnings } = await import('../src/content/playground.js');
const put = (value) => kept.set('antipode', JSON.stringify(value));
const DAY = 86_400_000;

test('the button goes on with the lesson that was open last, and then with the first new one', () => {
  put({});
  assert.equal(progress.next().id, lessons[0].id);
  progress.save('d1', { steps: 5, reached: 1, opened: 100 });
  progress.save('dns', { steps: 5, reached: 1, opened: 50 });
  assert.equal(progress.next().id, 'd1');
  progress.save('dns', { opened: 200 });
  assert.equal(progress.next().id, 'dns');
  progress.finish('dns');
  progress.finish('d1');
  assert.equal(progress.next().id, lessons[0].id);
  for (const l of lessons) progress.finish(l.id);
  assert.equal(progress.next(), undefined);
  assert.equal(progress.done(), lessons.length);
});

test('a wrong answer comes back on the next day, a lesson that went well later', () => {
  put({});
  progress.finish('d1');
  progress.finish('kv');
  progress.miss('kv', 0);
  const ids = (days) => progress.due(Date.now() + days * DAY).map((l) => l.id);
  assert.deepEqual([ids(0), ids(1), ids(4)], [[], ['kv'], ['kv', 'd1']]);
  progress.forget();
  assert.deepEqual([progress.done(), progress.due(Date.now() + 99 * DAY)], [0, []]);
});

test('each beginning of the playground keeps its own files, and what is unchanged is not kept', () => {
  put({});
  const [a, b] = beginnings;
  assert.equal(night.from(), a.id);
  const mine = { ...a.files, 'src/index.js': '// mine' };
  night.keep(a.id, mine);
  night.keep(b.id, b.files); // only looked at
  assert.deepEqual([night.from(), night.changed(a.id), night.changed(b.id)], [b.id, true, false]);
  assert.deepEqual(night.files(a.id), mine);
  night.keep(SENT, { 'night.txt': '0s, Ana from Lisbon opens /' });
  assert.deepEqual([night.from(), night.sent()], [SENT, true]);
  night.again(a.id);
  assert.deepEqual(night.files(a.id), a.files);
  // Notes from an older version, and notes that somebody has broken.
  put({ playground: { files: mine, from: a.id } });
  assert.deepEqual(night.now(), mine);
  put({ playground: { from: 'gone', work: { [a.id]: 'text' } } });
  assert.deepEqual(night.now(), a.files);
});

test('an address is read generously', () => {
  const rooms = { home: 1, lessons: 1, atlas: 1, errors: 1, playground: 1, security: 1 };
  const at = (hash) => { const { room, at: where, step } = placeOf(hash, rooms); return [room, where, step].filter((x) => x !== undefined).join(' '); };
  for (const [hash, is] of [['', 'home'], ['#', 'home'], ['#/', 'home'], ['#cache', 'lessons cache'], ['#Cache/2', 'lessons cache 2'], ['#/cache/', 'lessons cache'], ['#lessons/cache', 'lessons cache'],
    ['#errors-522', 'errors 522'], ['#errors/522', 'errors 522'], ['#part-guard', 'lessons guard'], ['#atlas', 'atlas'], ['#playground-aBc_D', 'playground aBc_D'], ['#nonsense', ''], ['#constructor', ''], ['#%', '']]) {
    assert.equal(at(hash), is, hash);
  }
});
