// The command line: a folder from the disk goes onto the simulated planet.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runFolder, visit } from '../src/cli/run.js';
import { readFolder } from '../src/cli/folder.js';
import { toml } from '../src/cli/toml.js';
import { search } from '../src/cli/commands.js';
import { headers } from '../src/cli/serve.js';

const BIN = fileURLToPath(new URL('../bin/antipode.mjs', import.meta.url));
const COMET = fileURLToPath(new URL('../labs/comet', import.meta.url));
const cli = (args, cwd) => new Promise((done) => execFile(process.execPath, [BIN, ...args], { cwd, env: { ...process.env, NO_COLOR: '1' }, maxBuffer: 1e8 }, (e, out, err) => done({ code: e?.code ?? 0, out, err })));
async function folder(files) {
  const at = await mkdtemp(join(tmpdir(), 'antipode-test-'));
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(at, path)), { recursive: true });
    await writeFile(join(at, path), text);
  }
  return at;
}
const count = (list, f) => list.filter(f).length;

test('labs/comet keeps its promises on the simulated planet, too', async () => {
  const r = await runFolder(COMET);
  assert.ok(r.ok, r.mistake?.message);
  const booked = r.report.visits.filter((v) => v.path === '/api/book' && !v.bot);
  assert.equal(count(booked, (v) => v.status === 200), 30); // sixty seats, two for each
  assert.equal(count(booked, (v) => v.status === 409), 20);
  assert.equal(count(r.report.visits, (v) => v.bot && v.status === 200), 0);
  assert.ok(r.report.jobs.some((j) => /Queue send failed/.test(j.error?.message)), 'the queue was down');
  const letters = r.report.jobs.flatMap((j) => j.logs).filter((l) => /only in the log/.test(l.text));
  assert.equal(letters.length, 30);
});

const SHOP = {
  'wrangler.toml': `name = "shop"
main = "src/index.ts" # TypeScript
compatibility_date = "2026-10-01"
routes = [ { pattern = "shop.example.com", custom_domain = true } ]
[assets]
directory = "./public"
[vars]
NAME = "Comets & more"
[[d1_databases]]
binding = "DB"
database_name = "shop"
database_id = "1"
[env.staging]
vars = { NAME = "Staging" }
[env.staging.browser]
binding = "BROWSER"
`,
  'src/index.ts': `import { html } from './page';
import type { Env } from './types.ts';
enum Kind { Rock = 'rock', Ice = 'ice' }
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/name') return new Response(html(env.NAME) + Kind.Ice);
    if (url.pathname === '/api/key') return new Response(String(env.API_KEY));
    if (url.pathname === '/api/mail') return new Response(typeof env.EMAIL?.send);
    if (url.pathname.startsWith('/api/orders/')) {
      const row = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(url.pathname.split('/')[3]).first();
      return row ? Response.json(row) : new Response('Not found', { status: 404 });
    }
    if (url.pathname === '/api/search') {
      const { results } = await env.DB.prepare(\`SELECT id FROM orders WHERE email LIKE '%\${url.searchParams.get('q')}%'\`).all();
      return Response.json(results);
    }
    const r = await fetch('https://api.example.net/x'); // env.NOT_A_KEY is only in a comment
    return new Response(await r.text(), { status: r.status });
  },
};`,
  'src/page.ts': 'export const html = (name: string): string => `<b>${name}</b>`;',
  'src/types.ts': 'export interface Env { NAME: string }',
  'public/index.html': '<h1>Shop</h1>',
  'migrations/0002_b.sql': "INSERT INTO orders VALUES (41, 'me@mail.example'), (42, 'ana@mail.example'), (43, 'kenji@mail.example');",
  'migrations/0001_a.sql': 'CREATE TABLE orders (id INTEGER PRIMARY KEY, email TEXT);',
  '.dev.vars': 'API_KEY=the-real-one',
};

test('a project with TypeScript, wrangler.toml, migrations and static files runs as it is', async () => {
  const at = await folder(SHOP);
  const r = await runFolder(at, { say: ['Ana from Lisbon opens / and /api/name and /api/key and /api/mail and /api/orders/42 and /other', 'there is a service at api.example.net that needs 90 ms and answers {"a": 1}'] });
  assert.ok(r.ok, r.mistake?.message);
  const body = Object.fromEntries(r.report.visits.map((v) => [v.path, v.body]));
  assert.equal(body['/api/name'], '<b>Comets & more</b>ice');
  assert.match(body['/'], /Shop/);
  assert.match(body['/api/orders/42'], /ana@/);
  assert.equal(body['/other'], '{"a": 1}');
  assert.equal(body['/api/key'], 'invented-api-key'); // and never what is in .dev.vars
  assert.equal(body['/api/mail'], 'undefined');
  assert.ok(r.report.visits.every((v) => v.host === 'shop.example.com'));
  assert.ok(r.notes.some((n) => /API_KEY/.test(n)) && r.notes.some((n) => /env\.EMAIL/.test(n)));
  assert.ok(!r.notes.some((n) => /NOT_A_KEY/.test(n)));
});

test('an environment changes the settings, and what is missing in the simulation is said', async () => {
  const f = await readFolder(await folder(SHOP), { env: 'staging' });
  assert.equal(f.config.name, 'shop-staging');
  assert.equal(f.config.vars.NAME, 'Staging');
  assert.ok(f.notes.some((n) => /Browser Run/.test(n)));
  await assert.rejects(readFolder(f.root, { env: 'moon' }), /There is no environment "moon"/);
});

test('the stranger finds the open doors of a project that it has never seen', async () => {
  const r = await visit(await folder(SHOP), { field: '/api/search?q=', number: '/api/orders/{41}' });
  assert.ok(r.ok, r.mistake?.message);
  const { notebook, loot } = r.report.stranger;
  assert.equal(loot.people, 2);
  assert.ok(notebook.some((n) => n.kind === 'door' && /apostrophe/.test(n.did)));
});

test('a mistake names the file and the line, and a package that is not installed is said clearly', async () => {
  const at = await folder({ ...SHOP, 'src/page.ts': 'export const html = (name: string) => `<b>${name}`\n+ ;' });
  const r = await runFolder(at);
  assert.equal(r.ok, false);
  assert.match(r.mistake.file, /page/);
  const hono = await runFolder(await folder({ ...SHOP, 'src/page.ts': "import { Hono } from 'hono';\nexport const html = Hono;" }));
  assert.match(hono.mistake.message, /src\/page\.ts needs the package hono\..*npm install/);
});

test('TOML, as it appears in old projects', () => {
  assert.deepEqual(toml(`a.b = 1_000\n"c d" = 'x' # y\nlist = [\n  "1", # one\n  "2",\n]\n[t]\nx = true\n[[t.y]]\nn = { k = "v", l = [1, -2.5] }\n[[t.y]]\nn = """\nlong"""\n`), {
    a: { b: 1000 }, 'c d': 'x', list: ['1', '2'], t: { x: true, y: [{ n: { k: 'v', l: [1, -2.5] } }, { n: 'long' }] },
  });
  assert.throws(() => toml('a = 1\nb ='), (e) => e.line === 2);
});

test('a lesson can be done in an editor: start, check, hint, answer, next', async () => {
  const at = await folder({});
  assert.match((await cli(['start', 'objects'], at)).out, /Your goal/);
  const work = join(at, 'my/objects');
  assert.equal((await cli(['start', 'objects'], at)).code, 2); // it does not overwrite anything
  const no = await cli(['check', 'my/objects'], at);
  assert.equal(no.code, 1);
  assert.match(no.out, /Not yet/);
  const hints = [await cli(['hint', work]), await cli(['hint', work])].map((r) => r.out);
  assert.notEqual(hints[0], hints[1]);
  assert.match((await cli(['answer', work])).out, /^\+ .*storage/m);
  const file = join(work, 'src/index.js');
  const lines = (await cli(['answer', work])).out.split('\n').filter((l) => l.startsWith('+ ')).map((l) => l.slice(2));
  const source = await readFile(file, 'utf8');
  await writeFile(file, source.replace(/^.*Write here:.*$/m, lines.join('\n')));
  const yes = await cli(['check', '--json', work]);
  assert.deepEqual([yes.code, JSON.parse(yes.out).goal.met], [0, true]);
  assert.equal((await cli(['next', work])).code, 0);
});

test('find, price and help say something useful, and mistakes get a sentence', async () => {
  assert.equal(search('1101').errors[0].code, '1101');
  assert.ok(search('d1 rows').facts.length);
  const price = JSON.parse((await cli(['price', 'workers.requests=110M', 'workers.cpu=30M', '--json'])).out);
  assert.equal(price.total, 5 + 30);
  for (const args of [['run', '/nowhere'], ['price', 'x=1'], ['nonsense'], ['lesson', 'nonsense'], ['run', '--colour', 'red']]) {
    const r = await cli(args);
    assert.notEqual(r.code, 0);
    assert.ok(!/ {4}at /.test(r.out + r.err), args.join(' '));
  }
  for (const topic of ['run', 'night', 'stranger', 'price', 'honest']) assert.ok((await cli(['help', topic])).out.length > 300);
});

test('the page opens from a checkout with Windows line endings, with the same headers', async () => {
  const windows = async (path) => (await readFile(new URL(`../${path}`, import.meta.url), 'utf8')).replace(/\r?\n/g, '\r\n');
  const at = await folder({
    'package.json': await windows('package.json'),
    'public/_headers': await windows('public/_headers'),
    'src/cli/serve.js': await windows('src/cli/serve.js'),
    'dist/index.html': await windows('index.html'),
  });
  const there = await import(pathToFileURL(join(at, 'src/cli/serve.js')));
  const { server } = await there.serve(0);
  try {
    const page = await fetch(`http://127.0.0.1:${server.address().port}`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<title>Antipode<\/title>/);
    assert.deepEqual(there.headers, headers);
    assert.equal(page.headers.get('content-security-policy'), headers['Content-Security-Policy']);
  } finally {
    server.close();
  }
});
