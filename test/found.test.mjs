// Mistakes that somebody has found in the code that people take home. None of them may come back.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { filesAt, loadLesson } from '../src/lesson.js';
import { go, scene } from './help.mjs';

const text = (path) => readFile(new URL(`../lessons/${path}`, import.meta.url), 'utf8');
const db = (schema) => ({ config: { d1_databases: [{ binding: 'DB', database_name: 'd', database_id: 'd' }] }, resources: { d1: { d: { schema } } } });
const post = (bodies) => bodies.map((body, i) => ({ from: 'lisbon', at: i * 1000, do: (v) => v.post('/', body) }));

test('no code at all is not the right code', async () => {
  const s = scene(`import { memberWithCode } from './codes.js';
    export default { async fetch(request, env) { return Response.json(await memberWithCode(request, env)); } };`, {
    ...db(`CREATE TABLE codes (email TEXT PRIMARY KEY, code TEXT, until INTEGER, tries INTEGER); CREATE TABLE members (email TEXT);
      INSERT INTO members VALUES ('nobody@x.example'), ('a@x.example'); INSERT INTO codes VALUES ('a@x.example', '123456', 9999999999999, 0);`),
    people: post([{ email: 'nobody@x.example' }, { email: 'a@x.example' }, { email: 'a@x.example', code: 123456 }, { email: 'a@x.example', code: '123456' }]),
  });
  s.files['src/codes.js'] = await text('passwords/codes.js');
  assert.deepEqual((await go(s)).visits.map((v) => v.body), ['null', 'null', 'null', '{"email":"a@x.example"}']);
});

test('nobody books minus three seats', async () => {
  for (const [name, code] of [['as it comes', await text('siege/index.js')], ['repaired', (await filesAt(await loadLesson('siege'), 1, true))['src/index.js']]]) {
    const book = code.slice(code.indexOf('async function book('), code.indexOf('\n}\n', code.indexOf('async function book(')) + 3);
    const r = await go(scene(`const NO = (text, status) => new Response(text, { status });
      export default { async fetch(request, env) { return book(await request.json(), { email: 'a@x.example', name: 'A' }, env); } };\n${book}`, {
      ...db('CREATE TABLE tickets (id INTEGER PRIMARY KEY, owner TEXT, name TEXT, night TEXT, seats INTEGER);'),
      people: post([-3, 0, 1.5, '2', 2].map((seats) => ({ night: 'Friday', seats }))),
    }));
    assert.deepEqual(r.visits.map((v) => v.status), [400, 400, 400, 400, 200], name);
  }
});

test('a mail that could not be sent is sent later, and only once', async () => {
  const lesson = await loadLesson('queues');
  const s = lesson.steps[3];
  const files = await filesAt(lesson, 3, true);
  const mail = await s.scene({ k: {}, files });
  const r = await go({ seed: 5, files, ...mail, broken: { ...mail.broken, email: 20_000 }, during: [{ at: 0, do: (w) => { w.planet.broken = { ...w.planet.broken, email: 20_000 }; } }] });
  const to = r.outbox.map((m) => m.to);
  assert.equal(to.length, 6);
  assert.equal(new Set(to).size, 6);
});

test('the number of a login in the log does not open the door', async () => {
  assert.ok(!/bind\(Date\.now\(\), (session|secret)/.test(await text('quiet/index.js')));
  const lesson = await loadLesson('quiet');
  const { resources } = await lesson.steps[0].scene({ k: { by: 'ip' } });
  assert.match(JSON.stringify(resources), /secret TEXT UNIQUE/);
});
