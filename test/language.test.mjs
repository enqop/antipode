import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, prepare, mistakes } from '../src/sim/code.js';
import { jsonc, hcl, terraform, ConfigError } from '../src/sim/config.js';
import { night, SENTENCES } from '../src/sim/night.js';
import { resources } from '../src/sim/plan.js';
import { compile, covers } from '../src/sim/edge/rules.js';
import { Request } from '../src/sim/http.js';
import { scene, go, run } from './help.mjs';

test('reading code loses nothing, whatever is in it', () => {
  const src = 'const a = /[/"]/g; // it\'s "fine"\nlet t = `x ${`y ${1}`} z`; for (;;) break; a / 2 / 3; return /x/.test(b)';
  assert.equal(tokenize(src).map((t) => t.text).join(''), src);
});

test('loops are counted, on the lines where they were', () => {
  const out = prepare('for (let i = 0; i < 3; i++) {\n}\nwhile (x) y();\nfor (const a of b) { c(); }', () => {});
  assert.equal(out.split('\n').length, 4);
  assert.equal(out.match(/\$turn/g).length, 3);
});

test('missing brackets are found before the browser complains without saying where', () => {
  assert.equal(mistakes('a({\n b: 1\n')?.line, 1);
  assert.equal(mistakes('const x = 1;'), null);
});

test('a loop without braces is counted as well', () => {
  let turns = 0;
  const code = prepare('let n = 0;\nfor (const a of [1, 2, 3]) for (const b of [1, 2]) if (a === b) n++; else n += 0;\nreturn n;', () => {});
  assert.equal(new Function('$turn', code)(() => ++turns > 0), 2);
  assert.equal(turns, 9);
});

test('a loop without an end is stopped like on Cloudflare: error 1102', async () => {
  const code = 'export default { fetch() { let n = 0; while (true) n++; } };';
  for (const [plan, ms] of [['free', 10], ['paid', 50]]) {
    const r = await go(scene(code, { plan, config: { limits: { cpu_ms: 50 } }, people: [{ from: 'lisbon' }] }));
    assert.equal(r.visits[0].error.code, 1102);
    assert.ok(Math.abs(r.usage['workers.cpu'] - ms) < 1.5, `${r.usage['workers.cpu']} ms for ${ms}`);
  }
});

test('mistakes in a Worker point at the line', async () => {
  const r = await run(scene('export default {\n  fetch() {\n    return new Response(tonight);\n  },\n};', { people: [{ from: 'lisbon' }] }));
  assert.deepEqual([r.visits[0].error.code, r.visits[0].error.line], [1101, 3]);
  const s = await run(scene('export default {\n  fetch() {\n    return new Response("a);\n  },\n};', { people: [{ from: 'lisbon' }] }));
  assert.equal(s.mistake.line, 3);
});

test('memory belongs to one city and is lost after a while', async () => {
  const r = await go(scene('let n = 0; export default { fetch: () => new Response(String(++n)) };', {
    people: [{ from: 'lisbon', do: async (v) => { await v.get('/'); await v.get('/'); await v.sleep(300_000); await v.get('/'); } }, { from: 'tokyo', at: 5000 }],
  }));
  assert.deepEqual(r.visits.map((v) => [v.from, v.body]), [['lisbon', '1'], ['lisbon', '2'], ['tokyo', '1'], ['lisbon', '1']]);
});

test('the same run gives the same result', async () => {
  const s = () => scene('export default { fetch: () => new Response(crypto.randomUUID() + Math.random()) };', { seed: 4, people: [{ from: 'lisbon' }, { from: 'tokyo' }] });
  const [a, b] = [await go(s()), await go(s())];
  assert.deepEqual(a.visits, b.visits);
});

test('JSON with comments, and its mistakes', () => {
  assert.deepEqual(jsonc('{ // yes\n "a": [1, -2.5, true,], /* no */ "b": { "c": "//" }, }'), { a: [1, -2.5, true], b: { c: '//' } });
  assert.throws(() => jsonc('{\n "a": 1\n "b": 2 }'), (e) => e instanceof ConfigError && e.line === 3);
});

test('Terraform', () => {
  const [b] = hcl('resource "x" "y" {\n # hi\n a = [1, "two", { b = true }]\n c = var.zone_id\n}');
  assert.deepEqual([b.labels, b.a, b.c], [['x', 'y'], [1, 'two', { b: true }], { ref: 'var.zone_id' }]);
});

test('Terraform works things out: variables, locals, for, for_each and count', () => {
  const text = `
variable "domain" { type = string }
variable "team" {
  type    = list(string)
  default = ["ana@q.example", "rui@q.example"]
}
locals {
  hosts = { app = "a.example.net", api = "b.example.net" }
}
resource "cloudflare_dns_record" "all" {
  for_each = local.hosts
  type     = "CNAME"
  name     = "\${each.key}.\${var.domain}"
  content  = each.value
  proxied  = each.key == "app" ? true : false
  ttl      = 1
}
resource "cloudflare_dns_record" "never" {
  count = length(var.team) > 5 ? 1 : 0
}
resource "cloudflare_zero_trust_access_policy" "team" {
  for_each = toset(["office"])
  name     = upper(each.value)
  decision = "allow"
  include  = [for a in var.team : { email = { email = a } } if a != "rui@q.example"]
}
resource "cloudflare_zero_trust_access_application" "office" {
  account_id   = var.account_id
  destinations = [{ type = "public", uri = "\${var.domain}/office" }]
  policies     = [{ id = cloudflare_zero_trust_access_policy.team["office"].id, precedence = 1 }]
}`;
  const { records, access } = terraform(text, 'x.tf', { domain: 'q.example' });
  assert.deepEqual(records.map((r) => [r.name, r.content, r.proxied]), [['app.q.example', 'a.example.net', true], ['api.q.example', 'b.example.net', false]]);
  assert.deepEqual([access[0].destinations[0].uri, access[0].policies[0].name, access[0].policies[0].include], ['q.example/office', 'OFFICE', [{ email: { email: 'ana@q.example' } }]]);
  const { all } = resources(text);
  assert.deepEqual(all.get('cloudflare_zero_trust_access_application.office').account_id, { ref: 'var.account_id' });
  assert.equal(all.get('cloudflare_dns_record.all["app"]').name, 'app.\${var.domain}');
  assert.throws(() => terraform('locals {\n a = local.b\n b = local.a\n}\nresource "x" "y" { z = local.a }'), /needs itself/);
  assert.throws(() => hcl('a = 1 2'), /does not belong here/);
});

test('rules', () => {
  const r = (path, headers = {}, ip = '203.0.113.9') => ({ url: new URL(`https://q.example${path}`), request: new Request(`https://q.example${path}`, { headers }), ip, country: 'CL' });
  const is = (e, x) => compile(e)(x);
  assert.ok(is('http.request.uri.path contains "/a" and not ip.src in {198.51.100.0/24}', r('/a')));
  assert.ok(is('any(http.request.headers["x-key"][*] eq "k")', r('/', { 'x-key': 'k' })));
  assert.ok(is('http.request.uri.path wildcard "/API/*"', r('/api/x')));
  assert.ok(!is('http.request.uri.path strict wildcard "/API/*"', r('/api/x')));
  assert.ok(is('ip.src.country in {"CL" "PE"} or false', r('/')));
  assert.throws(() => compile('http.request.uri.path matches "^/a"', { regex: false }), /Business/);
  assert.ok(covers('2001:db8::/32', '2001:db8:7::1'));
});

test('a night in plain sentences: outages, services, and where the database stands', () => {
  const n = night('at 10s, D1 breaks\nat 20s, D1 comes back\nthe database stands in Western Europe\nthere is a service at api.example.net that needs 300 ms and answers {"a": 1}\n5 people from Lisbon open /');
  assert.equal(n.database, 'weur');
  assert.equal(n.resources.internet['api.example.net'].ms, 300);
  assert.equal(n.people.length, 5);
  assert.throws(() => night('the moon explodes'));
  // Every example that the page offers is a sentence that can be read.
  for (const s of SENTENCES.flat(9).filter((x) => typeof x === 'string' && /^(at |\d+ |there is|the database)/.test(x))) assert.doesNotThrow(() => night(s), s);
});

test('a DNS record in Terraform has a type of its own', () => {
  const { records, ingress } = terraform(`
resource "cloudflare_dns_record" "site" {
  zone_id = var.zone_id
  type    = "CNAME"
  name    = "@"
  content = "\${cloudflare_zero_trust_tunnel_cloudflared.mountain.id}.cfargotunnel.com"
  ttl     = 1
}
resource "cloudflare_zero_trust_tunnel_cloudflared_config" "mountain" {
  config = { ingress = [{ hostname = "quieto.example", service = "http://localhost:8080" }, { service = "http_status:404" }] }
}`);
  assert.equal(records[0].type, 'CNAME');
  assert.match(records[0].content, /cfargotunnel\.com$/);
  assert.equal(ingress.length, 2);
  assert.throws(() => terraform('resource "cloudflare_zero_trust_tunnel_cloudflared_config" "m" {\n config = { ingress = [{ hostname = "a.example", service = "http://localhost:1" }] }\n}'), /last line of ingress/);
});
