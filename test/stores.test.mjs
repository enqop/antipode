import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, go } from './help.mjs';

test('KV: the writer sees a change at once, a city that has read before waits up to a minute', async () => {
  const seen = [];
  await go(scene(`
    export default { async fetch(request, env) {
      if (request.method === 'POST') { await env.SKY.put('tonight', await request.text()); return new Response('saved'); }
      return new Response(await env.SKY.get('tonight') ?? 'nothing');
    } };`, {
    config: { kv_namespaces: [{ binding: 'SKY' }] },
    resources: { kv: { SKY: { tonight: 'clear' } } },
    people: [
      { from: 'tokyo', do: async (v) => { for (let i = 0; i < 9; i++) { seen.push([v.planet.now, (await v.get('/')).text]); await v.sleep(10_000); } } },
      { from: 'santiago', at: 5000, do: async (v) => { await v.post('/', 'cloudy'); assert.equal((await v.get('/')).text, 'cloudy'); } },
    ],
  }));
  assert.equal(seen[1][1], 'clear', 'five seconds after the change Tokyo still has the old value');
  assert.equal(seen.at(-1)[1], 'cloudy');
  const first = seen.find(([, text]) => text === 'cloudy')[0];
  assert.ok(first > 55_000 && first < 75_000, `Tokyo noticed after ${first} ms`);
});

test('KV: a missing key is remembered as missing', async () => {
  const seen = [];
  await go(scene(`export default { async fetch(r, env) { if (r.method === 'POST') await env.K.put('new', 'here'); return new Response(await env.K.get('new') ?? 'missing'); } };`, {
    config: { kv_namespaces: [{ binding: 'K' }] },
    people: [{ from: 'tokyo', do: async (v) => { await v.get('/'); await v.sleep(20_000); seen.push((await v.get('/')).text); } }, { from: 'lima', at: 3000, do: (v) => v.post('/', '') }],
  }));
  assert.deepEqual(seen, ['missing']);
});

test('KV: the second write to a key within a second is refused', async () => {
  const r = await go(scene(`export default { async fetch(r, env) { await env.K.put('a', '1'); await env.K.put('a', '2'); return new Response('ok'); } };`, {
    config: { kv_namespaces: [{ binding: 'K' }] }, people: [{ from: 'lisbon' }],
  }));
  assert.equal(r.visits[0].status, 500);
  assert.match(r.visits[0].error.message, /429/);
});

test('R2: everybody sees a new file at once', async () => {
  const r = await go(scene(`export default { async fetch(r, env) {
      const key = new URL(r.url).pathname.slice(1);
      if (r.method === 'PUT') { const o = await env.PHOTOS.put(key, r.body, { httpMetadata: r.headers }); return new Response(o.httpEtag); }
      const o = await env.PHOTOS.get(key);
      if (!o) return new Response('no', { status: 404 });
      const headers = new Headers(); o.writeHttpMetadata(headers); headers.set('etag', o.httpEtag);
      return new Response(o.body, { headers });
    } };`, {
    config: { r2_buckets: [{ binding: 'PHOTOS', bucket_name: 'photos' }] },
    people: [{ from: 'lima', do: async (v) => {
      assert.equal((await v.get('/m31.txt')).status, 404);
      await v.fetch('/m31.txt', { method: 'PUT', body: 'galaxy', headers: { 'content-type': 'text/plain' } });
    } }, { from: 'tokyo', at: 2000, path: '/m31.txt' }],
  }));
  assert.equal(r.visits.at(-1).body, 'galaxy');
  assert.equal(r.visits.at(-1).headers['content-type'], 'text/plain');
});

const CATALOGUE = `create table stars (id integer primary key, name text, mag real);
  with recursive n(i) as (select 1 union all select i + 1 from n where i < 5000)
  insert into stars select i, 'HD ' || i, (i * 31 % 1000) / 100.0 from n;`;

test('D1: rows read are the rows it looks at, and an index changes that', async () => {
  const rows = [];
  for (const index of ['', 'create index by_mag on stars (mag);']) {
    const r = await go(scene(`export default { async fetch(r, env) {
        const { results, meta } = await env.DB.prepare('SELECT name FROM stars WHERE mag < ? LIMIT 100').bind(0.05).all();
        return Response.json({ n: results.length, read: meta.rows_read });
      } };`, {
      config: { d1_databases: [{ binding: 'DB', database_name: 'catalogue' }] },
      resources: { d1: { catalogue: { schema: CATALOGUE + index } } },
      people: [{ from: 'lisbon' }],
    }));
    rows.push(JSON.parse(r.visits[0].body));
  }
  assert.deepEqual(rows, [{ n: 25, read: 5000 }, { n: 25, read: 25 }]);
});

test('D1: a replica can be behind, and a bookmark prevents it', async () => {
  const answers = {};
  for (const mode of ['plain', 'bookmark']) {
    await go(scene(`export default { async fetch(r, env) {
        const mark = r.headers.get('x-mark');
        const db = env.DB.withSession(mark ?? 'first-unconstrained');
        if (r.method === 'POST') {
          await db.prepare('INSERT INTO notes (text) VALUES (?)').bind('hello').run();
          return new Response('saved', { headers: { 'x-mark': db.getBookmark() } });
        }
        const { n } = await db.prepare('SELECT count(*) AS n FROM notes').first();
        return Response.json({ n }, { headers: { 'x-mark': db.getBookmark() } });
      } };`, {
      config: { d1_databases: [{ binding: 'DB', database_name: 'log' }] },
      resources: { d1: { log: { schema: 'create table notes (id integer primary key, text text)', location: 'wnam', replicas: true, lag: 2000 } } },
      people: [{ from: 'berlin', do: async (v) => {
        const w = await v.post('/', '');
        const r = await v.get('/', { headers: mode === 'bookmark' ? { 'x-mark': w.headers.get('x-mark') } : {} });
        answers[mode] = r.json().n;
      } }],
    }));
  }
  assert.deepEqual(answers, { plain: 0, bookmark: 1 });
});

test('D1: mistakes in SQL arrive as errors with D1 in front', async () => {
  const r = await go(scene(`export default { async fetch(r, env) { try { await env.DB.prepare('SELECT * FROM nowhere').all(); } catch (e) { return new Response(e.message); } } };`, {
    config: { d1_databases: [{ binding: 'DB', database_name: 'x' }] }, people: [{ from: 'lisbon' }],
  }));
  assert.match(r.visits[0].body, /^D1_ERROR: no such table: nowhere/);
});
