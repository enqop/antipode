// The parts of the planet that the security lessons need: side entrances, other
// people's computers, stolen passwords, and rules that Cloudflare writes.

import test from 'node:test';
import assert from 'node:assert/strict';
import { go, run } from './help.mjs';
import { Response } from '../src/sim/http.js';

const CODE = `
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/members') return Response.json((await env.DB.prepare('SELECT * FROM members').run()).results);
    if (pathname === '/login') return new Response(request.headers.get('exposed-credential-check') ?? 'nothing known');
    return new Response(env.PLACE ?? 'hello');
  },
};`;
const D1 = { quieto: { schema: "CREATE TABLE members (name TEXT); INSERT INTO members VALUES ('Carla'), ('Omar');" }, sample: { schema: "CREATE TABLE members (name TEXT); INSERT INTO members VALUES ('Somebody');" } };
const config = (more = {}) => JSON.stringify({ name: 'comet', main: 'src/index.js', compatibility_date: '2026-12-01', routes: [{ pattern: 'quieto.example', custom_domain: true }], vars: { PLACE: 'production' }, d1_databases: [{ binding: 'DB', database_name: 'quieto', database_id: 'x' }], ...more });
const site = (more, rest = {}) => ({ files: { 'src/index.js': CODE, 'wrangler.jsonc': config(more), ...(rest.tf && { 'zone.tf': rest.tf }) }, resources: { d1: D1 }, ...rest });
const ask = (...urls) => urls.map((path, i) => ({ from: 'newyork', path, at: i * 3000, redirect: 'manual', browser: false }));
const statuses = (r) => r.visits.map((v) => v.status);

test('workers.dev: off as soon as there is a route, unless somebody wants it', async () => {
  const at = 'https://comet.quieto.workers.dev/';
  assert.deepEqual(statuses(await go(site({}, { people: ask(at, 'https://nobody.quieto.workers.dev/') }))), [404, 404]);
  assert.deepEqual(statuses(await go(site({ workers_dev: true }, { people: ask(at) }))), [200]);
  const r = await go(site({ workers_dev: true }, { tf: rule('http_request_firewall_custom', '{ action = "block", expression = "true", description = "Nobody" }'), people: ask('/', at) }));
  assert.deepEqual(statuses(r), [403, 200], 'rules of the zone do not count there');
});

const rule = (phase, ...rules) => `resource "cloudflare_ruleset" "x" {
  zone_id = "z"
  name    = "x"
  kind    = "zone"
  phase   = "${phase}"
  rules   = [${rules.join(', ')}]
}`;

test('workers.dev: a lazy program is turned away, and a better name lets it in', async () => {
  const from = (agent, at) => ({ from: 'newyork', path: 'https://comet.quieto.workers.dev/', agent, at, bot: true });
  const r = await go(site({ workers_dev: true }, { people: [from('Python-urllib/3.12', 0), from('Mozilla/5.0', 3000)] }));
  assert.deepEqual(r.visits.map((v) => [v.status, v.body]), [[403, 'error code: 1010'], [200, 'production']]);
});

test('a preview without its own settings uses the real data, and with them it does not', async () => {
  const at = 'https://pr-41-comet.quieto.workers.dev';
  const people = ask(`${at}/`, `${at}/members`);
  const plain = await go(site({ preview_urls: true }, { previews: [{ name: 'pr-41' }], people }));
  assert.equal(plain.visits[0].body, 'production');
  assert.match(plain.visits[1].body, /Carla/);
  assert.equal(plain.visits[0].headers['x-robots-tag'], 'noindex');
  const own = await go(site({ preview_urls: true, previews: { vars: { PLACE: 'preview' }, d1_databases: [{ binding: 'DB', database_name: 'sample', database_id: 'y' }] } }, { previews: [{ name: 'pr-41' }], people }));
  assert.equal(own.visits[0].body, 'preview');
  assert.match(own.visits[1].body, /Somebody/);
  assert.deepEqual(statuses(await go(site({ preview_urls: false, workers_dev: true }, { previews: [{ name: 'pr-41' }], people }))), [404, 404]);
});

const access = (destinations, more = '') => `resource "cloudflare_zero_trust_access_application" "x" {
  account_id   = "a"
  name         = "Inside"
  type         = "self_hosted"
  destinations = [${destinations}]
  policies = [{ name = "The team", decision = "allow", include = [{ email_domain = { domain = "quieto.example" } }] }]
  ${more}
}`;

test('Access can stand in front of all previews, of one Worker, or of everything', async () => {
  const people = ask('/', 'https://comet.quieto.workers.dev/', 'https://pr-41-comet.quieto.workers.dev/');
  const s = (tf) => site({ workers_dev: true, preview_urls: true }, { previews: [{ name: 'pr-41' }], tf, people });
  assert.deepEqual(statuses(await go(s(access('{ type = "all_preview_workers" }')))), [200, 200, 302]);
  assert.deepEqual(statuses(await go(s(access('{ type = "worker", worker_id = cloudflare_worker.comet.id }')))), [302, 302, 302]);
  assert.deepEqual(statuses(await go(s(access('{ type = "public", uri = "comet.quieto.workers.dev" }')))), [200, 302, 200]);
  const bad = await run(s(access('{ type = "previews" }')));
  assert.match(bad.mistake.message, /all_preview_workers/);
});

test('Access can ask for a proof that cannot be typed into the wrong page', async () => {
  const who = (methods, at) => ({ from: 'santiago', at, path: '/', identity: { email: 'tomas@quieto.example', methods } });
  const r = await go(site({}, { tf: access('{ type = "all_workers" }', 'mfa_config = { allowed_authenticators = ["security_key", "biometrics"], session_duration = "8h" }'), people: [who(['pwd', 'totp'], 0), who(['security_key'], 3000), who(undefined, 6000)] }));
  assert.deepEqual(statuses(r), [403, 200, 403]);
});

test('a domain of somebody else can point at your server, and none of your rules are there', async () => {
  const s = {
    server: { firewall: 'cloudflare', handle: () => new Response('the server') },
    zone: { rulesets: [{ phase: 'http_request_firewall_custom', rules: [{ action: 'block', expression: 'true' }] }] },
    elsewhere: { 'stranger.example': { origin: '203.0.113.7' }, 'shop.example': { handle: () => new Response('another shop') } },
    people: ask('/', 'https://203.0.113.7/', 'https://stranger.example/', 'https://shop.example/'),
  };
  const r = await go(s);
  assert.deepEqual(r.visits.map((v) => v.body ?? v.failed), [r.visits[0].body, 'ERR_CONNECTION_TIMED_OUT', 'the server', 'another shop']);
  assert.equal(r.visits[0].status, 403);
  assert.equal(r.servers.length, 1, 'only your own servers are in the report');
  assert.equal(r.usage['origin.requests'], 1);
  const closed = await go({ ...s, server: { ...s.server, firewall: 'closed' } });
  assert.equal(closed.visits[2].status, 522);
});

test('Cloudflare knows leaked passwords, and says so in a field and in a header', async () => {
  const leaked = { passwords: ['saturn1979'], pairs: [['omar@mail.example', 'comet!']] };
  const login = (email, password, at) => ({ from: 'cairo', at, do: (v) => v.post('/login', { email, password }) });
  const people = [login('carla@mail.example', 'a long and new one', 0), login('carla@mail.example', 'saturn1979', 2000), login('omar@mail.example', 'comet!', 4000)];
  const transforms = `resource "cloudflare_managed_transforms" "x" {
    zone_id = "z"
    managed_request_headers  = [{ id = "add_waf_credential_check_status_header", enabled = true }]
    managed_response_headers = []
  }`;
  const free = await go(site({}, { zone: { leaked }, tf: transforms, people }));
  assert.deepEqual(free.visits.map((v) => v.body), ['nothing known', '4', '4']);
  const check = 'resource "cloudflare_leaked_credential_check" "x" {\n zone_id = "z"\n enabled = true\n}\n';
  const pro = await go(site({}, { zone: { leaked, plan: 'pro' }, tf: transforms + check, people }));
  assert.deepEqual(pro.visits.map((v) => v.body), ['nothing known', '4', '1']);
  const block = (field) => rule('http_request_firewall_custom', `{ action = "block", expression = "${field}" }`);
  assert.deepEqual(statuses(await go(site({}, { zone: { leaked }, tf: block('cf.waf.credential_check.password_leaked'), people }))), [200, 403, 403]);
  assert.match((await run(site({}, { zone: { leaked }, tf: block('cf.waf.credential_check.username_and_password_leaked'), people }))).mistake.message, /Pro plan/);
});

test('managed rules: an exception counts for what comes after it, and log does not stop anybody', async () => {
  const ID = 'efb7b8c949ac4650a09736fc376e9aee';
  const run1 = (more = '') => `{ action = "execute", expression = "true", action_parameters = { id = "${ID}"${more} } }`;
  const skip = '{ action = "skip", expression = "http.request.uri.path eq \\"/essays\\"", action_parameters = { ruleset = "current" } }';
  const people = ask('/?q=%27 or 1=1', '/essays?q=%27 or 1=1');
  const at = (...rules) => go({ zone: { plan: 'pro' }, server: {}, files: { 'zone.tf': rule('http_request_firewall_managed', ...rules) }, people });
  assert.deepEqual(statuses(await at(run1())), [403, 403]);
  assert.deepEqual(statuses(await at(skip, run1())), [403, 200]);
  assert.deepEqual(statuses(await at(run1(), skip)), [403, 403]);
  const log = await at(run1(', overrides = { action = "log" }'));
  assert.deepEqual(statuses(log), [200, 200]);
  assert.equal(log.visits[0].gates.find((g) => g.gate === 'Managed rules').decision, 'log');
  assert.match((await run({ server: {}, files: { 'zone.tf': rule('http_request_firewall_managed', run1()) }, people })).mistake.message, /Pro plan/);
});

test('Workers compare secrets without telling how much of them was right', async () => {
  const code = `export default { async fetch(request) {
    const enc = new TextEncoder();
    const hash = (s) => crypto.subtle.digest('SHA-256', enc.encode(s));
    const [a, b, c] = await Promise.all(['one', 'one', 'two'].map(hash));
    let short = '';
    try { crypto.subtle.timingSafeEqual(enc.encode('a'), enc.encode('ab')); } catch (e) { short = e.message; }
    return Response.json([crypto.subtle.timingSafeEqual(a, b), crypto.subtle.timingSafeEqual(a, c), short]);
  } }`;
  const r = await go({ files: { 'src/index.js': code, 'wrangler.jsonc': config() }, resources: { d1: D1 }, people: ask('/') });
  assert.deepEqual(JSON.parse(r.visits[0].body), [true, false, 'Input buffers must have the same byte length.']);
});

test('a federated credential works for one service, and the code never sees a key', async () => {
  const code = `export default { async fetch(request, env) {
    const r = await env.CLAUDE.fetch('https://api.anthropic.com/v1/messages', { method: 'POST', body: '{}' });
    let other = '';
    try { await env.CLAUDE.fetch('https://stranger.example/'); } catch (e) { other = e.message; }
    return Response.json([await r.text(), Object.keys(env.CLAUDE), other]);
  } }`;
  const r = await go({
    files: { 'src/index.js': code, 'wrangler.jsonc': config({ federated_credentials: [{ binding: 'CLAUDE', provider: 'anthropic' }] }) },
    resources: { d1: D1, internet: { 'api.anthropic.com': { handle: (q) => new Response(q.headers.get('authorization') ? 'hello' : 'no key') } } }, people: ask('/'),
  });
  const [said, keys, other] = JSON.parse(r.visits[0].body);
  assert.equal(said, 'hello');
  assert.deepEqual(keys, ['fetch']);
  assert.match(other, /somebody else/);
});
