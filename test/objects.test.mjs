import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, go } from './help.mjs';

const EXPORTS = (name) => ({ exports: { [name]: { type: 'durable-object', storage: 'sqlite' } } });

const RACE = `import { DurableObject } from 'cloudflare:workers';
  export class Telescope extends DurableObject {
    constructor(ctx, env) { super(ctx, env); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS bookings (hour TEXT PRIMARY KEY, who TEXT)'); }
    book(hour, who) {
      const taken = this.ctx.storage.sql.exec('SELECT who FROM bookings WHERE hour = ?', hour).toArray()[0];
      if (taken) return { ok: false, who: taken.who };
      this.ctx.storage.sql.exec('INSERT INTO bookings VALUES (?, ?)', hour, who);
      return { ok: true, who };
    }
  }
  export default { async fetch(request, env) {
    const { hour, who, store } = await request.json();
    if (request.headers.has('x-look')) return new Response(await env.KV.get(hour) ?? 'free');
    if (store === 'object') return Response.json(await env.TELESCOPE.getByName('main').book(hour, who));
    if (await env.KV.get(hour)) return Response.json({ ok: false });
    await env.KV.put(hour, who);
    return Response.json({ ok: true });
  } };`;

test('two people see a free hour and take it: KV gives it to both, a Durable Object to one', async () => {
  for (const [store, winners] of [['kv', 2], ['object', 1]]) {
    const r = await go(scene(RACE, {
      config: { kv_namespaces: [{ binding: 'KV' }], durable_objects: { bindings: [{ name: 'TELESCOPE', class_name: 'Telescope' }] }, ...EXPORTS('Telescope') },
      people: ['tokyo', 'lima'].map((from, i) => ({
        from,
        do: async (v) => {
          await v.post('/', { hour: '22:00' }, { headers: { 'x-look': '1' } });
          await v.sleep(3000 + i * 2000);
          await v.post('/', { hour: '22:00', who: from, store });
        },
      })),
    }));
    assert.equal(r.visits.filter((v) => v.body.includes('"ok":true')).length, winners, store);
  }
});

test('an object is made near the first person who asks, and stays there', async () => {
  const r = await go(scene(RACE, {
    config: { kv_namespaces: [{ binding: 'KV' }], durable_objects: { bindings: [{ name: 'TELESCOPE', class_name: 'Telescope' }] }, ...EXPORTS('Telescope') },
    people: [{ from: 'seoul', do: (v) => v.post('/', { hour: '1', who: 'a', store: 'object' }) }, { from: 'santiago', at: 60_000, do: (v) => v.post('/', { hour: '2', who: 'b', store: 'object' }) }],
  }));
  assert.deepEqual(r.things.filter((t) => t.kind === 'object').map((t) => t.at), ['NRT']);
  assert.ok(r.visits[1].ms > 250, 'the trip from Santiago is long');
});

test('requests to one object wait for each other', async () => {
  const r = await go(scene(`import { DurableObject } from 'cloudflare:workers';
    export class Counter extends DurableObject { async hit() { const n = (await this.ctx.storage.get('n') ?? 0) + 1; await this.ctx.storage.put('n', n); return n; } }
    export default { async fetch(r, env) { return new Response(String(await env.C.getByName('all').hit())); } };`, {
    config: { durable_objects: { bindings: [{ name: 'C', class_name: 'Counter' }] }, ...EXPORTS('Counter') },
    people: Array.from({ length: 300 }, () => ({ from: 'berlin' })),
  }));
  assert.equal(new Set(r.visits.map((v) => v.body)).size, 300, 'nobody got the same number');
  const ms = r.visits.map((v) => v.ms).sort((a, b) => a - b);
  assert.ok(ms.at(-1) - ms[0] > 250, 'the last one waited for the 299 before');
});

test('memory is lost when an object sleeps, storage is not', async () => {
  const seen = [];
  await go(scene(`import { DurableObject } from 'cloudflare:workers';
    export class M extends DurableObject { n = 0; async hit() { this.n++; const kept = (await this.ctx.storage.get('n') ?? 0) + 1; await this.ctx.storage.put('n', kept); return [this.n, kept]; } }
    export default { async fetch(r, env) { return Response.json(await env.M.getByName('x').hit()); } };`, {
    config: { durable_objects: { bindings: [{ name: 'M', class_name: 'M' }] }, ...EXPORTS('M') },
    people: [{ from: 'berlin', do: async (v) => { for (const wait of [0, 1000, 15_000]) { await v.sleep(wait); seen.push((await v.get('/')).json()); } } }],
  }));
  assert.deepEqual(seen, [[1, 1], [2, 2], [1, 3]]);
});

const LIVE = (accept) => `import { DurableObject } from 'cloudflare:workers';
  export class Dome extends DurableObject {
    fetch(request) {
      const [client, server] = Object.values(new WebSocketPair());
      ${accept}
      return new Response(null, { status: 101, webSocket: client });
    }
    webSocketMessage(ws, text) { for (const other of this.ctx.getWebSockets()) other.send(text); }
    say(text) { for (const other of this.ctx.getWebSockets()) other.send(text); }
  }
  export default { async fetch(r, env) {
    const dome = env.DOME.getByName('live');
    if (r.method === 'POST') { await dome.say(await r.text()); return new Response('sent'); }
    return dome.fetch(r);
  } };`;

test('WebSockets: one message reaches everybody, and sleeping costs nothing', async () => {
  const got = {};
  const world = (accept) => scene(LIVE(accept), {
    config: { durable_objects: { bindings: [{ name: 'DOME', class_name: 'Dome' }] }, ...EXPORTS('Dome') },
    people: [
      ...['tokyo', 'berlin', 'lima'].map((from) => ({ from, do: async (v) => { const s = await v.socket('/live'); await v.sleep(100_000); got[from] = s.messages.map((m) => m.data); s.close(); } })),
      { from: 'santiago', at: 50_000, do: (v) => v.post('/', 'Saturn is up') },
    ],
  });
  const sleeping = await go(world('this.ctx.acceptWebSocket(server);'));
  assert.deepEqual(got, { tokyo: ['Saturn is up'], berlin: ['Saturn is up'], lima: ['Saturn is up'] });
  const awake = await go(world('server.accept();'));
  assert.ok(sleeping.usage['do.seconds'] < 1, `slept: ${sleeping.usage['do.seconds']}`);
  assert.ok(awake.usage['do.seconds'] > 95, `awake: ${awake.usage['do.seconds']}`);
});

test('an alarm wakes an object by itself, and is tried again when it fails', async () => {
  const r = await go(scene(`import { DurableObject } from 'cloudflare:workers';
    export class A extends DurableObject {
      async start() { await this.ctx.storage.setAlarm(Date.now() + 60_000); }
      async alarm({ retryCount }) { console.log('ring', retryCount); if (retryCount === 0) throw new Error('not yet'); await this.ctx.storage.put('done', true); }
      done() { return this.ctx.storage.get('done'); }
    }
    export default { async fetch(r, env) { const a = env.A.getByName('x'); if (r.method === 'POST') { await a.start(); return new Response('ok'); } return new Response(String(await a.done())); } };`, {
    config: { durable_objects: { bindings: [{ name: 'A', class_name: 'A' }] }, ...EXPORTS('A') },
    people: [{ from: 'berlin', do: async (v) => { await v.post('/', ''); await v.sleep(120_000); await v.get('/'); } }],
  }));
  assert.equal(r.visits.at(-1).body, 'true');
  assert.deepEqual(r.jobs.filter((j) => j.kind === 'alarm').flatMap((j) => j.logs.filter((l) => l.level === 'log').map((l) => l.text)), ['ring 0', 'ring 1']);
});
