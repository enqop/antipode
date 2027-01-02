// Small things that Workers do. Each one runs on Cloudflare's own runtime and in our
// simulator, and both have to say the same. Every function gets (env, request, ctx).

/** What a value looks like, so that it can be compared: errors, dates, bytes and maps too. */
const show = `
const show = (v) => v === undefined ? 'undefined' : v instanceof Error ? 'throws ' + v.name + ': ' + v.message : v instanceof Date ? 'a date' : v instanceof ArrayBuffer ? 'bytes ' + [...new Uint8Array(v)] : ArrayBuffer.isView(v) ? 'bytes ' + [...v] : v instanceof Map ? { map: [...v].map(([k, x]) => [k, show(x)]) } : Array.isArray(v) ? v.map(show) : v && typeof v === 'object' && !(v instanceof ReadableStream) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, show(x)])) : v instanceof ReadableStream ? 'a stream' : v;
const answer = async (things, env, request, ctx) => {
  const name = new URL(request.url).pathname.slice(1);
  let v;
  try { v = await things[name](env, request, ctx); } catch (e) { v = e; }
  return v instanceof Response ? v : Response.json(show(v) ?? null);
};`;

const group = (name, things, { extra = '', imports = '', ...more } = {}) => ({
  name,
  asks: Object.keys(things),
  code: `${imports}${show}\nconst things = {\n${Object.entries(things).map(([k, f]) => `  ${k}: ${f.toString()},`).join('\n')}\n};\n${extra}\nexport default {\n  fetch: (request, env, ctx) => answer(things, env, request, ctx),\n  ${more.also ?? ''}\n};`,
  ...more,
});

export const programs = [
  group('requests and responses', {
    json: () => Response.json({ a: 1 }),
    html: () => new Response('<h1>Hi</h1>', { headers: { 'content-type': 'text/html; charset=utf-8' } }),
    plain: () => new Response('hello'),
    empty: () => new Response(null, { status: 204 }),
    redirect: () => Response.redirect('https://quieto.example/new', 301),
    redirectTo: () => { const r = Response.redirect('https://quieto.example/new'); return [r.status, r.headers.get('location')]; },
    badRedirect: () => Response.redirect('https://quieto.example/new', 200),
    teapot: () => new Response('short and stout', { status: 418, statusText: 'Teapot', headers: { 'x-tea': 'green' } }),
    ok: () => [new Response('', { status: 299 }).ok, new Response('', { status: 300 }).ok],
    badStatus: () => new Response('', { status: 99 }),
    bodyWith204: () => new Response('text', { status: 204 }),
    twice: async () => { const r = new Response('once'); await r.text(); return r.text(); },
    clone: async () => { const r = new Response('once'); const c = r.clone(); return [await r.text(), await c.text()]; },
    used: async () => { const r = new Response('once'); const before = r.bodyUsed; await r.text(); return [before, r.bodyUsed]; },
    headersJoin: () => { const h = new Headers({ a: '1' }); h.append('A', '2'); return [h.get('a'), [...h]]; },
    headersMissing: () => new Headers().get('x'),
    cookies: () => { const h = new Headers(); h.append('set-cookie', 'a=1'); h.append('set-cookie', 'b=2'); return [h.getSetCookie(), h.get('set-cookie')]; },
    headersOrder: () => [...new Headers({ b: '2', a: '1', c: '3' }).keys()],
    changeIncoming: (env, request) => request.headers.set('x-user', 'ana'),
    dropIncoming: (env, request) => request.headers.delete('x-user'),
    changeCopy: (env, request) => { const r = new Request(request); r.headers.set('x-user', 'ana'); return r.headers.get('x-user'); },
    changeClone: (env, request) => { const r = request.clone(); r.headers.set('x-user', 'ana'); return r.headers.get('x-user'); },
    immutable: async () => { const r = new Response('x', { headers: { a: '1' } }); const s = new Response(r.body, r); s.headers.set('a', '2'); return s.headers.get('a'); },
    copyWith: async () => { const r = new Response('x', { status: 201, headers: { a: '1' } }); const s = new Response('y', r); return [s.status, s.headers.get('a'), await s.text()]; },
    method: (env, request) => [request.method, new URL(request.url).pathname],
    newRequest: async () => { const r = new Request('https://quieto.example/x', { method: 'POST', body: '{"a":1}', headers: { 'content-type': 'application/json' } }); return [r.method, r.url, await r.json()]; },
    getWithBody: () => new Request('https://quieto.example/x', { body: 'x' }),
    badJson: async () => new Response('not json').json(),
    form: async () => { const f = new FormData(); f.set('name', 'Ana'); f.append('n', '1'); f.append('n', '2'); const r = new Request('https://a.example', { method: 'POST', body: f }); const g = await r.formData(); return [g.get('name'), g.getAll('n'), r.headers.get('content-type').split(';')[0]]; },
    params: async () => { const r = new Request('https://a.example', { method: 'POST', body: new URLSearchParams({ a: '1 2' }) }); return [r.headers.get('content-type'), await r.text()]; },
    bytes: async () => new Response(new Uint8Array([1, 2, 3])).arrayBuffer(),
    type: () => [new Response('x').headers.get('content-type'), new Response(new Uint8Array(1)).headers.get('content-type'), Response.json(1).headers.get('content-type')],
    wrongReturn: () => new Response({ a: 1 }),
    stream: async () => { const { readable, writable } = new TransformStream(); const w = writable.getWriter(); const e = new TextEncoder(); (async () => { await w.write(e.encode('one ')); await w.write(e.encode('two')); await w.close(); })(); return new Response(readable); },
    url: () => { const u = new URL('https://quieto.example/a/../b?x=1&x=2&y=%20#z'); return [u.pathname, u.searchParams.getAll('x'), u.searchParams.get('y'), u.hash]; },
    pattern: () => new URLPattern({ pathname: '/tickets/:id' }).exec('https://quieto.example/tickets/4711')?.pathname.groups.id,
  }),
  group('words, bytes and secrets', {
    base64: () => [btoa('hello'), atob('aGVsbG8=')],
    text: () => new TextEncoder().encode('Lucía'),
    digest: async () => crypto.subtle.digest('SHA-256', new TextEncoder().encode('quieto')),
    hmac: async () => { const e = new TextEncoder(); const k = await crypto.subtle.importKey('raw', e.encode('key'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); const s = await crypto.subtle.sign('HMAC', k, e.encode('m')); return [s, await crypto.subtle.verify('HMAC', k, s, e.encode('m'))]; },
    pbkdf2: async () => { const e = new TextEncoder(); const k = await crypto.subtle.importKey('raw', e.encode('pw'), 'PBKDF2', false, ['deriveBits']); return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('salt'), iterations: 1000 }, k, 256); },
    tooMany: async () => { const e = new TextEncoder(); const k = await crypto.subtle.importKey('raw', e.encode('pw'), 'PBKDF2', false, ['deriveBits']); return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('salt'), iterations: 200000 }, k, 256); },
    same: () => { const e = new TextEncoder(); return [crypto.subtle.timingSafeEqual(e.encode('abc'), e.encode('abc')), crypto.subtle.timingSafeEqual(e.encode('abc'), e.encode('abd'))]; },
    sameLength: () => { const e = new TextEncoder(); return crypto.subtle.timingSafeEqual(e.encode('abc'), e.encode('ab')); },
    uuid: () => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(crypto.randomUUID()),
    noEval: () => eval('1 + 1'),
    clone: () => structuredClone({ a: [1, { b: 2 }] }),
    wait: async () => { await new Promise((r) => setTimeout(r, 5)); await scheduler.wait(5); return 'waited'; },
  }),
  group('KV', {
    missing: (env) => env.KV.get('nothing'),
    text: async (env) => { await env.KV.put('a', 'one'); return env.KV.get('a'); },
    json: async (env) => { await env.KV.put('j', JSON.stringify({ n: 1 })); return [await env.KV.get('j', 'json'), await env.KV.get('j', { type: 'json' })]; },
    badJson: async (env) => { await env.KV.put('bad', 'no json'); return env.KV.get('bad', 'json'); },
    bytes: async (env) => { await env.KV.put('b', new Uint8Array([7, 8])); return env.KV.get('b', 'arrayBuffer'); },
    meta: async (env) => { await env.KV.put('m', 'x', { metadata: { by: 'Ana' } }); const r = await env.KV.getWithMetadata('m'); return [r.value, r.metadata]; },
    noMeta: async (env) => { await env.KV.put('m2', 'x'); const r = await env.KV.getWithMetadata('m2'); return [r.value, r.metadata]; },
    metaMissing: async (env) => { const r = await env.KV.getWithMetadata('nothing'); return [r.value, r.metadata]; },
    list: async (env) => { for (const k of ['p:2', 'p:1', 'q:1']) await env.KV.put(k, 'x'); const r = await env.KV.list({ prefix: 'p:' }); return [r.keys.map((k) => k.name), r.list_complete]; },
    pages: async (env) => { for (const k of ['z:1', 'z:2', 'z:3']) await env.KV.put(k, 'x'); const a = await env.KV.list({ prefix: 'z:', limit: 2 }); const b = await env.KV.list({ prefix: 'z:', limit: 2, cursor: a.cursor }); return [a.keys.map((k) => k.name), a.list_complete, b.keys.map((k) => k.name), b.list_complete]; },
    bigBytes: async (env) => { await env.KV.put('bb', new Uint8Array([200, 255, 0])); return env.KV.get('bb', 'arrayBuffer'); },
    stream: async (env) => { await env.KV.put('st', 'flow'); return new Response(await env.KV.get('st', 'stream')); },
    gone: async (env) => { await env.KV.put('g', 'x'); await env.KV.delete('g'); return env.KV.get('g'); },
    tooShort: (env) => env.KV.put('s', 'x', { expirationTtl: 10 }),
    several: async (env) => { await env.KV.put('k1', '1'); await env.KV.put('k2', '2'); return env.KV.get(['k1', 'k2', 'k3']); },
    longName: (env) => env.KV.put('x'.repeat(600), 'x'),
    emptyName: (env) => env.KV.get(''),
    object: (env) => env.KV.put('o', { a: 1 }),
  }, { kv: ['KV'] }),
  group('D1', {
    make: async (env) => { await env.DB.exec('CREATE TABLE tickets (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, seats INTEGER DEFAULT 1)'); await env.DB.exec("CREATE UNIQUE INDEX one ON tickets (owner)"); return 'made'; },
    insert: async (env) => { const r = await env.DB.prepare('INSERT INTO tickets (owner, seats) VALUES (?, ?)').bind('ana', 2).run(); return [r.success, r.meta.changes, r.meta.last_row_id, r.results]; },
    insertMore: async (env) => { const r = await env.DB.batch([env.DB.prepare('INSERT INTO tickets (owner) VALUES (?)').bind('ben'), env.DB.prepare('SELECT count(*) AS n FROM tickets')]); return [r.length, r[1].results]; },
    all: async (env) => (await env.DB.prepare('SELECT * FROM tickets ORDER BY id').all()).results,
    first: (env) => env.DB.prepare('SELECT * FROM tickets WHERE owner = ?').bind('ana').first(),
    firstColumn: (env) => env.DB.prepare('SELECT * FROM tickets WHERE owner = ?').bind('ana').first('seats'),
    firstWrong: (env) => env.DB.prepare('SELECT * FROM tickets WHERE owner = ?').bind('ana').first('nothing'),
    firstNone: (env) => env.DB.prepare('SELECT * FROM tickets WHERE owner = ?').bind('zoe').first(),
    raw: (env) => env.DB.prepare('SELECT id, owner FROM tickets ORDER BY id').raw(),
    rawNames: (env) => env.DB.prepare('SELECT id, owner FROM tickets ORDER BY id').raw({ columnNames: true }),
    twiceTheSame: (env) => env.DB.prepare('INSERT INTO tickets (owner) VALUES (?)').bind('ana').run(),
    missingValue: (env) => env.DB.prepare('INSERT INTO tickets (seats) VALUES (?)').bind(1).run(),
    undefinedValue: (env) => env.DB.prepare('SELECT ?').bind(undefined).first(),
    tooFew: (env) => env.DB.prepare('SELECT * FROM tickets WHERE id = ? AND owner = ?').bind(1).first(),
    tooMany: (env) => env.DB.prepare('SELECT 1').bind(1).first(),
    noTable: (env) => env.DB.prepare('SELECT * FROM nowhere').all(),
    noColumn: (env) => env.DB.prepare('SELECT nothere FROM tickets').all(),
    sameKey: (env) => env.DB.prepare("INSERT INTO tickets (id, owner) VALUES (1, 'x')").run(),
    execFails: async (env) => { try { await env.DB.exec("INSERT INTO tickets (owner) VALUES ('ed')\nSELEC"); } catch (e) { return [e.message, await env.DB.prepare("SELECT count(*) AS n FROM tickets WHERE owner = 'ed'").first('n')]; } },
    blob: async (env) => (await env.DB.prepare('SELECT ? AS b').bind(new Uint8Array([1, 255]).buffer).first()),
    yes: (env) => env.DB.prepare('SELECT ? AS y, ? AS n').bind(true, null).first(),
    questionInText: (env) => env.DB.prepare("SELECT 'why?' AS w, ? AS v").bind('x').first(),
    wrongWord: (env) => env.DB.prepare('SELEC * FROM tickets').all(),
    batchFails: async (env) => { try { await env.DB.batch([env.DB.prepare("INSERT INTO tickets (owner) VALUES ('carla')"), env.DB.prepare("INSERT INTO tickets (owner) VALUES ('ana')")]); } catch (e) { return [e.message, await env.DB.prepare('SELECT count(*) AS n FROM tickets').first('n')]; } },
    numbered: (env) => env.DB.prepare('SELECT ?2 AS b, ?1 AS a').bind('x', 'y').first(),
    returning: async (env) => (await env.DB.prepare("INSERT INTO tickets (owner) VALUES ('dora') RETURNING id, owner").all()).results,
    upsert: async (env) => (await env.DB.prepare("INSERT INTO tickets (owner, seats) VALUES ('ana', 5) ON CONFLICT (owner) DO UPDATE SET seats = excluded.seats RETURNING seats").first()),
    types: (env) => env.DB.prepare("SELECT 1.5 AS f, 'x' AS t, NULL AS n, 1 = 1 AS b").first(),
    changesOfNone: async (env) => (await env.DB.prepare("UPDATE tickets SET seats = 9 WHERE owner = 'nobody'").run()).meta.changes,
    begin: (env) => env.DB.prepare('BEGIN TRANSACTION').run(),
    beginExec: (env) => env.DB.exec('BEGIN TRANSACTION'),
    commit: (env) => env.DB.prepare('COMMIT').run(),
    savepoint: (env) => env.DB.batch([env.DB.prepare('SAVEPOINT one'), env.DB.prepare('SELECT 1')]),
    hundred: async (env) => (await env.DB.prepare(`SELECT 1 AS n WHERE 1 IN (${Array(100).fill('?').join()})`).bind(...Array(100).fill(1)).all()).results,
    hundredAndOne: async (env) => (await env.DB.prepare(`SELECT 1 AS n WHERE 1 IN (${Array(101).fill('?').join()})`).bind(...Array(101).fill(1)).all()).results,
    session: async (env) => { const s = env.DB.withSession('first-primary'); const n = await s.prepare('SELECT count(*) AS n FROM tickets').first('n'); return [n, typeof s.getBookmark()]; },
  }, { d1: ['DB'] }),
  group('R2', {
    missing: (env) => env.R2.get('nothing'),
    headMissing: (env) => env.R2.head('nothing'),
    put: async (env) => { const o = await env.R2.put('a.txt', 'hello', { httpMetadata: { contentType: 'text/plain' }, customMetadata: { by: 'Ana' } }); return [o.key, o.size, o.etag, o.httpEtag]; },
    get: async (env) => { const o = await env.R2.get('a.txt'); return [await o.text(), o.httpMetadata, o.customMetadata, o.size]; },
    head: async (env) => { const o = await env.R2.head('a.txt'); return [o.size, o.body === undefined]; },
    range: async (env) => { const o = await env.R2.get('a.txt', { range: { offset: 1, length: 3 } }); return [await o.text(), o.size, o.range]; },
    suffix: async (env) => { const o = await env.R2.get('a.txt', { range: { suffix: 2 } }); return o.text(); },
    rangeHeader: async (env) => { const o = await env.R2.get('a.txt', { range: new Headers({ range: 'bytes=1-2' }) }); return [await o.text(), o.range.offset, o.range.length]; },
    headers: async (env) => { const o = await env.R2.get('a.txt'); const h = new Headers(); o.writeHttpMetadata(h); await o.text(); return [...h]; },
    same: async (env) => { const { etag } = await env.R2.head('a.txt'); const o = await env.R2.get('a.txt', { onlyIf: { etagDoesNotMatch: etag } }); return [o.key, 'body' in o && o.body !== undefined]; },
    list: async (env) => { for (const k of ['p/1', 'p/2', 'q/1']) await env.R2.put(k, k); const l = await env.R2.list({ prefix: 'p/' }); return [l.objects.map((o) => o.key), l.truncated]; },
    folders: async (env) => { const l = await env.R2.list({ delimiter: '/' }); return [l.objects.map((o) => o.key), l.delimitedPrefixes]; },
    gone: async (env) => { await env.R2.delete('a.txt'); return env.R2.head('a.txt'); },
    json: async (env) => { await env.R2.put('j', '{"a":1}'); return (await env.R2.get('j')).json(); },
  }, { r2: ['R2'] }),
  group('Durable Objects', {
    call: (env) => env.ROOM.getByName('a').add(2),
    again: (env) => env.ROOM.getByName('a').add(3),
    another: (env) => env.ROOM.getByName('b').add(1),
    byId: async (env) => { const id = env.ROOM.idFromName('a'); return [await env.ROOM.get(id).add(0), id.toString().length, id.equals(env.ROOM.idFromName('a')), id.name]; },
    fetch: async (env) => { const r = await env.ROOM.getByName('a').fetch('https://room/x', { method: 'POST', body: 'hi' }); return [r.status, await r.text()]; },
    fetchChange: async (env) => (await env.ROOM.getByName('a').fetch('https://room/change')).text(),
    changeArrived: async (env) => (await env.ROOM.getByName('a').fetch('https://room/x')).headers.set('a', '1'),
    changeArrivedClone: async (env) => (await env.ROOM.getByName('a').fetch('https://room/x')).clone().headers.set('a', '1'),
    begin: (env) => env.ROOM.getByName('s').ask('BEGIN'),
    hundredAndOne: (env) => env.ROOM.getByName('s').ask(`SELECT 1 AS n WHERE 1 IN (${Array(101).fill('?').join()})`, 101),
    throws: (env) => env.ROOM.getByName('a').fail(),
    noMethod: (env) => env.ROOM.getByName('a').nothing(),
    sql: (env) => env.ROOM.getByName('s').rows(),
    one: (env) => env.ROOM.getByName('s').one(),
    oneOfNone: (env) => env.ROOM.getByName('s').oneOfNone(),
    sqlTwice: (env) => env.ROOM.getByName('s').sqlTwice(),
    sqlWrong: (env) => env.ROOM.getByName('s').sqlWrong(),
    sqlFew: (env) => env.ROOM.getByName('s').sqlFew(),
    keys: (env) => env.ROOM.getByName('k').keys(),
    syncKv: (env) => env.ROOM.getByName('k2').syncKv(),
    rollback: (env) => env.ROOM.getByName('r').rollback(),
    alarm: async (env) => { const o = env.ROOM.getByName('al'); const a = await o.setAlarm(); await new Promise((r) => setTimeout(r, 400)); return [a, await o.rang()]; },
    together: async (env) => { const o = env.ROOM.getByName('t'); return (await Promise.all([1, 2, 3, 4].map(() => o.slowAdd()))).sort(); },
    objectOut: (env) => env.ROOM.getByName('o').things(),
  }, {
    objects: { ROOM: 'Room' },
    imports: "import { DurableObject } from 'cloudflare:workers';\n",
    extra: `export class Room extends DurableObject {
  async add(n) { const now = ((await this.ctx.storage.get('n')) ?? 0) + n; await this.ctx.storage.put('n', now); return now; }
  async slowAdd() { const now = ((await this.ctx.storage.get('n')) ?? 0) + 1; await this.ctx.storage.put('n', now); return now; }
  ask(sql, n = 0) { return this.ctx.storage.sql.exec(sql, ...Array(n).fill(1)).toArray(); }
  async fetch(request) { if (request.url.endsWith('/change')) request.headers.set('a', '1'); return new Response(request.method + ' ' + new URL(request.url).pathname + ' ' + (await request.text()), { status: 201 }); }
  fail() { throw new TypeError('no more seats'); }
  rows() { const { sql } = this.ctx.storage; sql.exec('CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, w TEXT)'); sql.exec('INSERT INTO t (w) VALUES (?), (?)', 'a', 'b'); const c = sql.exec('SELECT * FROM t ORDER BY id'); return [c.columnNames, c.toArray(), [...sql.exec('SELECT w FROM t').raw()]]; }
  one() { return this.ctx.storage.sql.exec('SELECT count(*) AS n FROM t').one(); }
  oneOfNone() { return this.ctx.storage.sql.exec('SELECT * FROM t WHERE id = 99').one(); }
  sqlTwice() { this.ctx.storage.sql.exec("INSERT INTO t (id, w) VALUES (1, 'z')"); }
  sqlWrong() { this.ctx.storage.sql.exec('SELEC 1'); }
  sqlFew() { return this.ctx.storage.sql.exec('SELECT * FROM t WHERE id = ?').toArray(); }
  async keys() { const s = this.ctx.storage; await s.put({ b: 2, a: 1, c: 3 }); const l = await s.list({ limit: 2 }); const two = await s.get(['a', 'z']); const gone = [await s.delete('a'), await s.delete('a')]; return [l, two, gone, await s.list({ reverse: true })]; }
  syncKv() { const { kv } = this.ctx.storage; kv.put('x', { y: 1 }); return [kv.get('x'), kv.get('nothing'), [...kv.list()]]; }
  rollback() { const { sql } = this.ctx.storage; sql.exec('CREATE TABLE IF NOT EXISTS t (id INTEGER)'); try { this.ctx.storage.transactionSync(() => { sql.exec('INSERT INTO t VALUES (1)'); throw new Error('stop'); }); } catch (e) { return [e.message, sql.exec('SELECT count(*) AS n FROM t').one().n]; } }
  async setAlarm() { await this.ctx.storage.setAlarm(Date.now() + 100); return typeof (await this.ctx.storage.getAlarm()); }
  async alarm() { await this.ctx.storage.put('rang', true); }
  async rang() { return [await this.ctx.storage.get('rang'), await this.ctx.storage.getAlarm()]; }
  things() { return { when: new Date(0), list: [1, null], nested: { a: 'b' } }; }
}`,
  }),
  group('Queues', {
    send: async (env) => { await env.QUEUE.send({ to: 'ana' }); await env.QUEUE.sendBatch([{ body: 'two' }, { body: 3 }]); return 'sent'; },
    wait: async () => { await new Promise((r) => setTimeout(r, 1500)); return 'waited'; },
    arrived: async (env) => JSON.parse((await env.KV.get('got')) ?? '[]'),
  }, { kv: ['KV'], queue: { binding: 'QUEUE', name: 'mail' }, also: "async queue(batch, env) { const got = JSON.parse((await env.KV.get('got')) ?? '[]'); for (const m of batch.messages) got.push([m.body, m.attempts]); await env.KV.put('got', JSON.stringify(got)); }," }),
  group('changing pages', {
    title: () => new HTMLRewriter().on('h1', { element: (e) => e.setInnerContent('New <b>') }).transform(new Response('<h1 class="x">Old</h1><p>Text</p>', { headers: { 'content-type': 'text/html' } })),
    html: () => new HTMLRewriter().on('p', { element: (e) => { e.setInnerContent('<b>x</b>', { html: true }); e.before('['); e.after(']'); } }).transform(new Response('<p>Text</p>')),
    attributes: async () => { const seen = []; await new HTMLRewriter().on('a[href]', { element: (e) => { seen.push([e.tagName, e.getAttribute('href'), e.getAttribute('nothing'), e.hasAttribute('href')]); e.setAttribute('rel', 'noopener'); e.removeAttribute('href'); } }).transform(new Response('<a href="/x">x</a><a>y</a>')).text(); return seen; },
    remove: () => new HTMLRewriter().on('script', { element: (e) => e.remove() }).transform(new Response('<p>a</p><script>x()</script><p>b</p>')),
    text: async () => { let all = ''; let last = 0; const r = await new HTMLRewriter().on('p', { text: (t) => { all += t.text; if (t.lastInTextNode) last++; } }).transform(new Response('<p>a <b>b</b> c</p>')).text(); return [all, last, r]; },
    textReplace: () => new HTMLRewriter().on('b', { text: (t) => { if (t.text) t.replace('<i>' + t.text.toUpperCase() + '</i>', { html: true }); } }).transform(new Response('<p>a <b>b</b> c</p>')),
    comments: () => new HTMLRewriter().on('*', { comments: (c) => { if (c.text.includes('secret')) c.remove(); else c.text = ' changed '; } }).transform(new Response('<p>a<!-- secret --><!-- x --></p>')),
    choose: async () => { const seen = []; const w = (s) => ({ element: () => seen.push(s) }); await new HTMLRewriter().on('div.a p', w('div.a p')).on('div > p', w('div > p')).on('#x', w('#x')).on('a[href^="/"]', w('a^')).on('p:first-child', w('first')).on('p:not(.n)', w('not')).transform(new Response('<div class="a b"><p class="n">1</p><section><p id="x">2</p></section><a href="/y">y</a><a href="https://z.example">z</a></div>')).text(); return seen; },
    replace: () => new HTMLRewriter().on('b', { element: (e) => e.replace('<u>new</u>', { html: true }) }).on('i', { element: (e) => e.removeAndKeepContent() }).transform(new Response('<p><b>old</b> and <i>kept</i></p>')),
    endTag: () => new HTMLRewriter().on('p', { element: (e) => e.onEndTag((t) => { t.before('!'); }) }).transform(new Response('<p>a</p><p>b</p>')),
    end: () => new HTMLRewriter().onDocument({ end: (e) => { e.append('<footer>', { html: true }); } }).transform(new Response('<!doctype html><p>a</p>')),
    image: () => new HTMLRewriter().on('img', { element: (e) => { e.setAttribute('loading', 'lazy'); e.after('x'); } }).transform(new Response('<img src=a.jpg><br>y')),
    append: () => new HTMLRewriter().on('body', { element: (e) => { e.prepend('<i>first</i>', { html: true }); e.append('last'); } }).transform(new Response('<body><p>a</p></body>')),
  }),
  group('the cache in your hands', {
    missing: async () => (await caches.default.match('https://quieto.example/nothing')) === undefined,
    putAndGet: async () => { await caches.default.put('https://quieto.example/a', new Response('kept', { headers: { 'cache-control': 'max-age=60' } })); const r = await caches.default.match('https://quieto.example/a'); return r?.text(); },
    noStore: async () => { await caches.default.put('https://quieto.example/b', new Response('no', { headers: { 'cache-control': 'no-store' } })); return (await caches.default.match('https://quieto.example/b')) === undefined; },
    post: () => caches.default.put(new Request('https://quieto.example/c', { method: 'POST' }), new Response('x')),
    gone: async () => { await caches.default.put('https://quieto.example/d', new Response('x', { headers: { 'cache-control': 'max-age=60' } })); return [await caches.default.delete('https://quieto.example/d'), await caches.default.delete('https://quieto.example/d')]; },
  }),
];
