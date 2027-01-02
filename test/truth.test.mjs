// Things that the simulator once let through and Cloudflare does not. A lesson that
// lets a mistake pass teaches the mistake. What D1, Durable Objects and requests do
// was compared with Cloudflare's own runtime: tools/real/programs.mjs has the same questions.

import test from 'node:test';
import assert from 'node:assert/strict';
import { go, run, scene } from './help.mjs';
import { complaints, terraform } from '../src/sim/config.js';
import { compile } from '../src/sim/edge/rules.js';
import { keyOf } from '../src/sim/edge/edge.js';
import { decide } from '../src/sim/edge/cache.js';
import { commands } from '../src/content/playground.js';
import { Response } from '../src/sim/http.js';

const zone = (text) => terraform(text, 'zone.tf');
const BASE = { name: 'x', compatibility_date: '2026-12-01' };

test('a setting of the wrong shape gets a sentence and never a crash', async () => {
  const wrong = [
    [], null, 'text', { ...BASE, d1_databases: {} }, { ...BASE, d1_databases: ['DB'] }, { ...BASE, kv_namespaces: [{}] }, { ...BASE, durable_objects: [] },
    { ...BASE, durable_objects: { bindings: {} } }, { ...BASE, durable_objects: { bindings: [{ name: 'A' }] } }, { ...BASE, queues: { consumers: 'q' } }, { ...BASE, triggers: { crons: '* * * * *' } },
    { ...BASE, routes: 'quieto.example/*' }, { ...BASE, routes: [7] }, { ...BASE, assets: './public' }, { ...BASE, vars: [] }, { ...BASE, name: 7 }, { ...BASE, exports: { A: 'x' } },
  ];
  for (const w of wrong) {
    const files = { 'wrangler.jsonc': JSON.stringify(w), 'src/index.js': 'export default { fetch: () => new Response("x") };' };
    const says = complaints(w, files);
    assert.ok(says.length && says.every((s) => typeof s === 'string' && !/undefined|\[object/.test(s)), `${JSON.stringify(w)}: ${says}`);
    const r = await run({ files, people: [{ from: 'lisbon', path: '/' }] });
    assert.deepEqual([r.ok, r.mistake.file], [false, 'wrangler.jsonc'], JSON.stringify(w));
    assert.ok(Array.isArray(commands(files)) || typeof commands(files) === 'object');
  }
  assert.deepEqual(complaints({ ...BASE, routes: ['quieto.example/*'], d1_databases: [{ binding: 'DB', database_name: 'a', database_id: 'b' }] }, {}), []);
});

const policy = (decision) => `resource "cloudflare_zero_trust_access_policy" "staff" {\n  name = "Staff"\n  decision = ${decision}\n  include = [{ everyone = {} }]\n}
resource "cloudflare_zero_trust_access_application" "dome" {\n  name = "Dome"\n  domain = "quieto.example/dome"\n  policies = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]\n}`;
const rule = (phase, more) => `resource "cloudflare_ruleset" "r" {\n  phase = "${phase}"\n  rules = [{ expression = "true", ${more} }]\n}`;

test('a word that Cloudflare does not know is a mistake, and never an open door', () => {
  assert.throws(() => zone(policy('"banana"')), /decision of the policy "Staff" is "banana"\. It can be "allow", "deny", "non_identity" or "bypass"/);
  assert.throws(() => zone(policy('"block"')), /write "deny"/);
  for (const d of ['allow', 'deny', 'non_identity', 'bypass']) assert.equal(zone(policy(`"${d}"`)).access[0].policies[0].decision, d);

  assert.throws(() => zone(rule('http_request_firewall_custom', 'action = "blok"')), /cannot do "blok"\. Here, action can be .*"block"/);
  assert.throws(() => zone(rule('http_request_firewall_custom', 'description = "x"')), /needs an action/);
  assert.throws(() => zone(rule('http_request_firewal_custom', 'action = "block"')), /Did you mean "http_request_firewall_custom"/);
  assert.throws(() => zone(rule('http_request_firewall_managed', 'action = "execute", action_parameters = { id = "x", overrides = { action = "stop" } }')), /managed rules cannot do "stop"/);
  const limit = (more, action = 'block') => zone(rule('http_ratelimit', `action = "${action}", ratelimit = { characteristics = ["ip.src", "cf.colo.id"], ${more} }`));
  assert.throws(() => limit('period = 7, requests_per_period = 5'), /period is 7\. .*10, 15, 20/);
  assert.throws(() => limit('requests_per_period = 5'), /period is missing/);
  assert.throws(() => limit('period = 10'), /requests_per_period/);
  assert.throws(() => limit('period = 10, requests_per_period = 5, mitigation_timeout = 90000'), /a day at most/);
  assert.throws(() => limit('period = 10, requests_per_period = 5', 'skip'), /cannot do "skip"/);
  assert.equal(limit('period = 10, requests_per_period = 5').rulesets.length, 1);
});

test('what a plan allows: a rate limit of the free plan counts for ten seconds', async () => {
  const text = (period) => rule('http_ratelimit', `action = "block", ratelimit = { characteristics = ["ip.src", "cf.colo.id"], period = ${period}, requests_per_period = 5 }`);
  const at = (period, plan) => run({ terraform: text(period), zone: { plan }, people: [{ from: 'lisbon', path: '/' }] });
  assert.match((await at(60, 'free')).mistake.message, /On the free plan, a rate limit can count for 10 seconds at most/);
  assert.equal((await at(60, 'pro')).ok, true);
});

const tunnel = (service) => `resource "cloudflare_zero_trust_tunnel_cloudflared_config" "m" {\n  config = { ingress = [{ hostname = "quieto.example", service = "${service}" }, { service = "http_status:404" }] }\n}`;
test('a line in a tunnel has to say how to speak to the program', async () => {
  for (const [service, says] of [['localhost:3000', /"http:\/\/localhost:3000"/], ['htp://localhost:3000', /does not know "htp:\/\/"/], ['http://localhost:3000/shop', /ends after the port/]]) assert.throws(() => zone(tunnel(service)), says);
  for (const service of ['http://localhost:3000', 'https://localhost:3000/', 'unix:/tmp/x.sock', 'http_status:503', 'ssh://localhost:22', 'hello_world', 'http://[2001:db8::1]:8000']) assert.equal(zone(tunnel(service)).ingress.length, 2, service);
  const see = async (service) => {
    const r = await go({ terraform: tunnel(service), server: { port: 3000, https: false, firewall: 'closed', name: 'the camera' }, zone: { records: [{ type: 'CNAME', name: '@', content: 'quieto.cfargotunnel.com', proxied: true, ttl: 1 }], tunnel: { connected: true } }, people: [{ from: 'lisbon', path: '/' }] });
    return [r.visits[0].status, r.visits[0].error?.message];
  };
  assert.equal((await see('http://localhost:3000'))[0], 200);
  assert.deepEqual(await see('https://localhost:3000'), [502, 'cloudflared speaks https with the camera, and that only understands http']);
  assert.match((await see('tcp://localhost:3000'))[1], /carries tcp/);
});

test('rules: an address without quotes, and real fields that are not here are called by their name', () => {
  for (const x of ['ip.src ne "192.0.2.1"', 'ip.src in {"192.0.2.1"}']) assert.throws(() => compile(x), /without quotes: write 192\.0\.2\.1/);
  assert.throws(() => compile('ip.src.asnum eq "64496"'), /number stands without quotes/);
  assert.equal(compile('ip.src ne 192.0.2.1')({ ip: '192.0.2.2' }), true);
  assert.throws(() => compile('cf.ray_id eq "x"'), /real field of Cloudflare, but it is not in this simulator/);
  assert.throws(() => compile('len(trim(http.host)) > 3'), /trim\(\) is a real function/);
  assert.throws(() => compile('http.hots eq "x"'), /There is no field called http\.hots/);
  assert.throws(() => compile('shout(http.host) eq "x"'), /There is no function called shout/);
});

test('a cache key leaves out what a rule excludes, and keeps only what it includes', () => {
  const url = new URL('https://quieto.example/a?size=2&from=mail&size=3');
  const key = (query) => keyOf(url, { query }).replace('https://quieto.example/a', '');
  assert.equal(key(undefined), '?size=2&from=mail&size=3');
  assert.equal(key({ include: { list: ['size'] } }), '?size=2&size=3');
  assert.equal(key({ include: ['from'] }), '?from=mail');
  assert.equal(key({ include: { all: true } }), '?size=2&from=mail&size=3');
  assert.equal(key({ include: { list: [] } }), '');
  assert.equal(key({ exclude: { list: ['from'] } }), '?size=2&size=3');
  assert.equal(key({ exclude: { all: true } }), '');
});

test('the cache keeps nothing that belongs to one person', async () => {
  const planet = { fact: () => ({ v: 7200 }) };
  const about = (headers, rules) => decide(planet, '/a.css', new Response('x', { headers }), rules);
  assert.equal(about({ 'cache-control': 'max-age=60' }, { pass: true }).status, 'BYPASS');
  for (const more of ['public, max-age=60', 's-maxage=60', 'max-age=60, must-revalidate']) assert.equal(about({ 'cache-control': more }, { pass: true }).keep, 60, more);
  assert.equal(about({ 'set-cookie': 'a=1' }, {}).status, 'BYPASS');
  assert.equal(about({ 'set-cookie': 'a=1' }, { eligible: true, rule: true }).status, 'MISS');

  // A rule with a time of its own keeps the page, and takes the cookie off, for everybody.
  const r = await go({
    terraform: `resource "cloudflare_ruleset" "c" {\n  phase = "http_request_cache_settings"\n  rules = [{ expression = "true", action = "set_cache_settings", action_parameters = { cache = true, edge_ttl = { mode = "override_origin", default = 600 } } }]\n}`,
    server: { handle: () => new Response('x', { headers: { 'set-cookie': 'session=ana' } }) },
    people: [{ from: 'lisbon', path: '/', browser: false }, { from: 'lisbon', path: '/', at: 2000, browser: false }],
  });
  assert.deepEqual(r.visits.map((v) => [v.headers['cf-cache-status'], v.headers['set-cookie']]), [['MISS', undefined], ['HIT', undefined]]);
});

test('a request arrives with fixed headers, and a copy of it can be changed', async () => {
  const code = `export default { async fetch(request) {
    const out = [];
    for (const f of [() => request.headers.set('x', '1'), () => request.headers.delete('x'), () => request.clone().headers.set('x', '1')]) try { f(); out.push('changed'); } catch (e) { out.push(e.message); }
    const mine = new Request(request);
    mine.headers.set('x', '1');
    return Response.json([...out, mine.headers.get('x')]);
  } };`;
  const r = await go(scene(code, { people: [{ from: 'lisbon', path: '/' }] }));
  assert.deepEqual(JSON.parse(r.visits[0].body), [...Array(3).fill("Can't modify immutable headers."), '1']);
});

test('D1 makes its own transactions, and a question has at most a hundred values', async () => {
  const code = `export default { async fetch(request, env) {
    const say = async (f) => { try { await f(); return 'fine'; } catch (e) { return e.message; } };
    const many = (n) => env.DB.prepare('SELECT 1 WHERE 1 IN (' + Array(n).fill('?').join() + ')').bind(...Array(n).fill(1)).all();
    return Response.json([await say(() => env.DB.prepare('-- now\\nBEGIN').run()), await say(() => env.DB.prepare('SELECT 1 AS "begin"').run()), await say(() => many(100)), await say(() => many(101))]);
  } };`;
  const r = await go(scene(code, { config: { d1_databases: [{ binding: 'DB', database_name: 'a', database_id: 'b' }] }, people: [{ from: 'lisbon', path: '/' }] }));
  const [begin, name, hundred, more] = JSON.parse(r.visits[0].body);
  assert.match(begin, /^D1_ERROR: To execute a transaction/);
  assert.deepEqual([name, hundred], ['fine', 'fine']);
  assert.equal(more, 'D1_ERROR: too many SQL variables at offset 221: SQLITE_ERROR');
});

test('endless code at the top of a file is stopped with the words that Cloudflare uses', async () => {
  const r = await run(scene('while (true) {}\nexport default { fetch: () => new Response("x") };', { people: [{ from: 'lisbon', path: '/' }] }));
  assert.match(JSON.stringify(r.mistake ?? r.visits), /Script startup exceeded CPU time limit/);
});
