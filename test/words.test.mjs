// The pages that are not lessons: is everything that they point to really there?
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { threats, threatsFile, mine, wallsFrom, WALLS, LAYERS, HAVE, GROUPS, OWASP, listOf } from '../src/content/threats.js';
import { atlas, alike, products, find } from '../src/content/atlas.js';
import { errors, error } from '../src/content/errors.js';
import { glossary } from '../src/content/glossary.js';
import { lesson } from '../src/content/curriculum.js';
import { facts, fact, chapters, elsewhereChapters, byChapter } from '../facts/facts.js';
import { elsewhere } from '../facts/elsewhere.js';
import { loadLesson, filesAt, patch, perform } from '../src/lesson.js';
import { diff } from '../src/diff.js';

const unique = (list, what) => assert.equal(new Set(list).size, list.length, `twice in ${what}: ${list.filter((x, i) => list.indexOf(x) !== i)}`);

test('no long dashes, no shouting, and every explained word has an explanation', async () => {
  for (const f of ['threats', 'atlas', 'errors', 'glossary', 'curriculum', 'playground']) {
    const text = (await readFile(new URL(`../src/content/${f}.js`, import.meta.url), 'utf8')).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
    assert.doesNotMatch(text, /[—–]/, f);
    for (const [, term] of text.matchAll(/\[\[([\w .-]+)(?:\|[^\]]+)?\]\]/g)) assert.ok(glossary[term.toLowerCase()], `${f}: ${term}`);
    for (const [, id] of text.matchAll(/\[\^([a-z0-9.]+)\]/g)) assert.ok(fact(id), `${f}: ${id}`);
  }
});

test('threats: every wall, lesson, fact and list is there', () => {
  unique(threats.map((t) => t.id), 'threats');
  for (const t of threats) {
    assert.ok(GROUPS.some(([id]) => id === t.group), t.id);
    for (const k of ['name', 'short', 'what', 'now', 'do']) assert.ok(t[k]?.length > 5, `${t.id}: ${k}`);
    assert.ok(t.signs.length > 1 && t.lessons.length, t.id);
    for (const w of t.when) assert.ok(HAVE.some((h) => h.id === w), `${t.id}: ${w}`);
    for (const [w, [n, say]] of Object.entries(t.walls)) assert.ok(LAYERS.some((l) => l.id === w) && [1, 2].includes(n) && say, `${t.id}: ${w}`);
    assert.ok(Object.values(t.walls).some(([n]) => n === 2), `${t.id}: nothing stops it`);
    for (const l of t.lessons) assert.ok(lesson(l), `${t.id}: ${l}`);
    for (const f of t.from) assert.ok(fact(f), `${t.id}: ${f}`);
    for (const o of t.owasp) assert.ok(OWASP[o] && listOf(o), `${t.id}: ${o}`);
    assert.ok(t.see || t.code, `${t.id}: nothing to look at and nothing to copy`);
  }
  for (const h of HAVE) assert.ok(threats.some((t) => t.when.includes(h.id)), `nobody asks for ${h.id}`);
});

test('threats: without the wall it happens, with the wall it does not', async () => {
  for (const t of threats.filter((x) => x.see)) {
    const { see } = t;
    const l = await loadLesson(see.lesson);
    const s = l.steps[see.step];
    assert.ok(s.scene, t.id);
    const answer = see.wall ? null : s.answer;
    if (see.wall) continue; // The range has its own test.
    const knobs = see.knobs ?? (see.best ? s.best : undefined);
    if (!answer && !knobs) continue;
    const before = await perform({ id: see.lesson, step: see.step });
    assert.equal(before.goal.met, false, `${t.id}: nothing happens`);
    const after = await perform({ id: see.lesson, step: see.step, files: answer ? await filesAt(l, see.step, true) : undefined, knobs });
    assert.equal(after.goal.met, true, `${t.id}: ${after.goal?.why}`);
  }
});

test('the range: each switch closes one road and no other, and all of them together are the solution', async () => {
  const l = await loadLesson('siege');
  const { answer } = l.steps[1];
  const all = WALLS.flatMap((w) => Object.entries(w.files).flatMap(([p, list]) => list.map((i) => `${p} ${i}`)));
  unique(all, 'the walls');
  assert.equal(all.length, Object.values(answer).flat().length);
  const base = await filesAt(l, 1);
  const night = async (ids) => {
    const files = { ...base };
    for (const [p, c] of Object.entries(wallsFrom(answer, ids))) files[p] = patch(files[p], c);
    return (await perform({ id: 'siege', step: 1, files })).report.extra.roads;
  };
  const free = await night([]);
  for (const w of WALLS) {
    for (const r of await night([w.id])) {
      const was = free.find((x) => x.id === r.id);
      if (r.id === w.id) assert.ok(r.at !== 'inside' && !r.hole, w.id);
      else assert.deepEqual([r.id, r.at, Boolean(r.hole)], [was.id, was.at, Boolean(was.hole)], `${w.id} changes ${r.id}`);
    }
  }
});

test('the page for your own project has what concerns you, and a state for each point', () => {
  const all = threatsFile(HAVE.map((h) => h.id));
  assert.equal(all.match(/State: not checked yet/g).length, threats.length);
  const some = threatsFile(['agent']);
  assert.match(some, /too many keys/);
  assert.doesNotMatch(some, /another shop/);
  assert.ok(mine([]).length > 3 && mine([]).length < 12);
  assert.doesNotMatch(all, /\[\[|undefined/);
});

test('a difference between two texts can be read again', () => {
  const a = 'one\ntwo\nthree\nfour\nfive\nsix\nseven';
  const b = 'one\n2\nthree\nfour\nfive\nsix\n7\neight';
  const d = diff(a, b);
  assert.deepEqual(d.filter(([m]) => m === '-').map(([, l]) => l), ['two', 'seven']);
  assert.deepEqual(d.filter(([m]) => m === '+').map(([, l]) => l), ['2', '7', 'eight']);
  assert.deepEqual(d.filter(([m]) => m === '…').length, 1);
  assert.deepEqual(diff(a, a), []);
});

test('atlas: names, neighbours, lessons and pages', () => {
  unique(products.map((p) => p.id), 'the atlas');
  unique(products.map((p) => p.name), 'the names of the atlas');
  for (const g of atlas) assert.ok(g.title && g.say && g.products.length, g.id);
  for (const p of products) {
    for (const k of ['is', 'want', 'not']) assert.ok(p[k]?.length > 5, `${p.id}: ${k}`);
    assert.match(p.docs, /^\/.+\/$/, p.id);
    if (p.lesson) assert.ok(lesson(p.lesson), `${p.id}: ${p.lesson}`);
  }
  for (const [a, b] of alike) for (const n of [a, b]) assert.ok(products.some((p) => p.name === n), n);
  for (const [word, id] of [['S3', 'r2'], ['Kafka', 'k2'], ['captcha', 'turnstile'], ['VPN', 'access']]) assert.ok(find(word).slice(0, 4).some((p) => p.id === id), `${word}: ${find(word).slice(0, 4).map((p) => p.id)}`);
});

test('errors: each of them can be caused, and repaired', async () => {
  unique(errors.map((e) => e.id), 'the errors');
  const { cause } = await import('../src/content/errors.js');
  const { run } = await import('../src/sim/run.js');
  for (const e of errors) {
    assert.ok(e.docs.startsWith('/'), e.id);
    if (e.lesson) assert.ok(lesson(e.lesson), e.id);
    const [was, now] = [await cause({ id: e.id, fixed: false }, run), await cause({ id: e.id, fixed: true }, run)];
    assert.ok(was.ok && now.ok, `${e.id}: ${was.mistake?.message ?? now.mistake?.message}`);
    const picture = (r) => JSON.stringify(r.report.visits.map((v) => [v.status, v.error?.code, v.body]));
    assert.notEqual(picture(was), picture(now), `${e.id}: the repair changes nothing`);
  }
  assert.ok(error('522'));
});

test('facts say something, and say where it is written', () => {
  for (const id of Object.keys(facts)) {
    const f = fact(id);
    assert.ok(f.say?.length > 10 && f.page && f.q, id);
  }
  for (const [list, titles] of [[facts, chapters], [elsewhere, elsewhereChapters]]) {
    for (const [title, first] of titles) assert.ok(list[first], title);
    assert.deepEqual(byChapter(list, titles).flatMap(([, l]) => l.map(([id]) => id)), Object.keys(list));
  }
  for (const [id, f] of Object.entries(elsewhere)) assert.ok(f.say && f.who && /^20\d\d/.test(f.when) && f.url.startsWith('https://'), id);
});
