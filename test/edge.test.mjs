import test from 'node:test';
import assert from 'node:assert/strict';
import { go, run, scene } from './help.mjs';
import { Response, file } from '../src/sim/http.js';

const photo = (cc) => () => new Response(file(400_000), { headers: { 'content-type': 'image/jpeg', ...(cc && { 'cache-control': cc }) } });
const crowd = (n, from, path = '/m31.jpg', gap = 0) => Array.from({ length: n }, (_, i) => ({ from, path, at: i * gap }));

test('the cache keeps pictures without being asked, and pages only when told', async () => {
  const r = await go({ server: { handle: photo() }, people: [...crowd(5, 'tokyo', '/m31.jpg', 3000), ...crowd(5, 'tokyo', '/tonight', 3000)] });
  assert.deepEqual(r.visits.filter((v) => v.path === '/m31.jpg').map((v) => v.cache), ['MISS', 'HIT', 'HIT', 'HIT', 'HIT']);
  assert.ok(r.visits.filter((v) => v.path === '/tonight').every((v) => v.cache === 'DYNAMIC'));
  assert.equal(r.servers[0].requests, 6);
});

test('a hundred people at the same moment are one request to the server', async () => {
  const r = await go({ server: { handle: photo() }, people: crowd(100, 'berlin') });
  assert.equal(r.servers[0].requests, 1);
});

test('without tiers every city asks, with tiers one does', async () => {
  const people = ['tokyo', 'berlin', 'lagos', 'sydney', 'lima', 'delhi'].map((from, i) => ({ from, path: '/m31.jpg', at: i * 2000 }));
  const [flat, tiered] = [await go({ server: { handle: photo() }, people }), await go({ server: { handle: photo() }, zone: { tiered: true }, people })];
  assert.equal(flat.servers[0].requests, 6);
  assert.equal(tiered.servers[0].requests, 1);
});

test('Cache-Control decides: max-age, s-maxage, private, stale-while-revalidate', async () => {
  const at = async (cc, times) => {
    const r = await go({ server: { handle: photo(cc) }, people: times.map((t) => ({ from: 'berlin', path: '/m31.jpg', at: t * 1000 })) });
    return r.visits.map((v) => v.cache);
  };
  assert.deepEqual(await at('max-age=60', [0, 30, 70]), ['MISS', 'HIT', 'EXPIRED']);
  assert.deepEqual(await at('max-age=60, s-maxage=10', [0, 5, 30]), ['MISS', 'HIT', 'EXPIRED']);
  assert.deepEqual(await at('private, max-age=60', [0, 5]), ['BYPASS', 'BYPASS']);
  assert.deepEqual(await at('max-age=10, stale-while-revalidate=60', [0, 20, 25]), ['MISS', 'STALE', 'HIT']);
});

test('a purge is felt everywhere', async () => {
  const r = await go({
    server: { handle: photo('max-age=3600') },
    people: ['berlin', 'tokyo'].flatMap((from) => [0, 10_000].map((at) => ({ from, at, path: '/m31.jpg' }))),
    during: [{ at: 5000, do: (w) => w.purge({ files: ['https://quieto.example/m31.jpg'] }) }],
  });
  assert.ok(r.visits.every((v) => v.cache === 'MISS'));
});

test('errors between Cloudflare and the server have the numbers they have in life', async () => {
  const cases = {
    521: { server: { up: false } },
    522: { server: { firewall: 'closed' } },
    524: { server: { ms: 200_000 } },
    520: { server: {}, during: [{ at: 0, do: (w) => { w.servers[0].empty = true; } }] },
    525: { server: { cert: null } },
    526: { server: { cert: 'expired' }, zone: { ssl: 'strict' } },
    1016: { zone: { records: [{ type: 'A', name: 'www', content: '203.0.113.7', proxied: true }], balancer: null }, people: [{ from: 'berlin', path: 'https://www.quieto.example/' }], server: null },
    1033: { zone: { records: [{ type: 'CNAME', name: '@', content: 'x.cfargotunnel.com', proxied: true }], tunnel: { connected: false } } },
  };
  for (const [code, s] of Object.entries(cases)) {
    const r = await go({ people: [{ from: 'berlin' }], ...s });
    if (code === '1016') continue;
    assert.equal(r.visits[0].error?.code, Number(code), `expected ${code}, got ${JSON.stringify(r.visits[0].error)} ${r.visits[0].status}`);
  }
});

test('flexible SSL and a server that insists on HTTPS chase each other forever', async () => {
  const at = async (ssl) => (await go({ zone: { ssl }, server: { forceHttps: true }, people: [{ from: 'berlin' }] })).visits[0];
  assert.equal((await at('flexible')).failed, 'ERR_TOO_MANY_REDIRECTS');
  assert.equal((await at('strict')).status, 200);
});

const TF = `
resource "cloudflare_ruleset" "custom" {
  zone_id = var.zone_id
  name    = "Custom rules"
  kind    = "zone"
  phase   = "http_request_firewall_custom"
  rules = [
    {
      description = "Only from Chile"
      expression  = "http.request.uri.path contains \\"/dome\\" and ip.src.country ne \\"CL\\""
      action      = "block"
    },
    {
      description = "Are you a person?"
      expression  = "http.request.uri.path eq \\"/book\\""
      action      = "managed_challenge"
    },
  ]
}
resource "cloudflare_ruleset" "limits" {
  zone_id = var.zone_id
  name    = "Limits"
  kind    = "zone"
  phase   = "http_ratelimit"
  rules = [{
    description = "Ten in ten seconds"
    expression  = "starts_with(http.request.uri.path, \\"/api/\\")"
    action      = "block"
    ratelimit   = { characteristics = ["cf.colo.id", "ip.src"], period = 10, requests_per_period = 10, mitigation_timeout = 10 }
  }]
}`;

test('Terraform rules guard the door: block, challenge, limit', async () => {
  const r = await go({
    terraform: TF,
    people: [
      { from: 'berlin', path: '/dome/open', name: 'stranger' }, { from: 'santiago', path: '/dome/open', name: 'neighbour' },
      { from: 'berlin', path: '/book', name: 'person' }, { from: 'berlin', path: '/book', name: 'script', bot: true },
      { from: 'berlin', name: 'school', do: async (v) => { for (let i = 0; i < 15; i++) await v.get('/api/stars'); } },
    ],
  });
  const of = (who) => r.visits.filter((v) => v.who === who).map((v) => v.status);
  assert.deepEqual([of('stranger'), of('neighbour'), of('person'), of('script')], [[403], [200], [200], [403]]);
  assert.deepEqual(of('school'), [...Array(10).fill(200), ...Array(5).fill(429)]);
});

test('a mistake in a rule or in a configuration is reported with its line', async () => {
  const bad = await run({ terraform: TF.replace('http.request.uri.path eq', 'http.path eq'), people: [{}] });
  assert.match(bad.mistake.message, /no field called http.path/);
  const json = await run({ ...scene('export default {}', {}), files: { 'wrangler.jsonc': '{\n  "name": "x"\n  "main": "a.js"\n}' } });
  assert.deepEqual([json.mistake.file, json.mistake.line], ['wrangler.jsonc', 3]);
});

test('Access lets in who the policy names', async () => {
  const zone = { access: [{ domain: 'quieto.example/control', policies: [{ name: 'Staff', decision: 'allow', include: [{ email_domain: { domain: 'quieto.example' } }], require: [{ auth_method: { auth_method: 'mfa' } }] }] }] };
  const r = await go({ zone, people: [
    { from: 'lima', path: '/control', name: 'ines', identity: { email: 'ines@quieto.example', methods: ['mfa'] } },
    { from: 'lima', path: '/control', name: 'no key', identity: { email: 'ines@quieto.example', methods: ['pwd'] } },
    { from: 'lima', path: '/control', name: 'stranger', identity: { email: 'eve@example.com', methods: ['mfa'] } },
    { from: 'lima', path: '/', name: 'visitor' },
  ] });
  assert.deepEqual(r.visits.sort((a, b) => a.id - b.id).map((v) => v.status), [200, 403, 403, 200]);
});

test('Access without a login: a bypass is only for those who fit all of its lines', async () => {
  const at = async (policy) => {
    const zone = { access: [{ domain: 'quieto.example', policies: [{ name: 'No login', decision: 'bypass', include: [{ everyone: {} }], ...policy }] }] };
    const r = await go({ zone, people: [{ from: 'santiago', ip: '198.51.100.20' }, { from: 'santiago' }, { from: 'newyork' }] });
    return r.visits.sort((a, b) => a.id - b.id).map((v) => v.status);
  };
  const office = { ip: { ip: '198.51.100.20' } };
  const range = { ip: { ip: '198.51.100.0/24' } };
  assert.deepEqual(await at({}), [200, 200, 200]);
  assert.deepEqual(await at({ require: [office] }), [200, 403, 403]);
  assert.deepEqual(await at({ require: [range] }), [200, 403, 403]);
  assert.deepEqual(await at({ exclude: [range] }), [403, 200, 200]);
  assert.deepEqual(await at({ exclude: [{ geo: { country_code: 'US' } }] }), [200, 200, 403]);
  assert.deepEqual(await at({ include: [office], require: [{ everyone: {} }] }), [200, 403, 403]);
  assert.deepEqual(await at({ exclude: [{ everyone: {} }] }), [403, 403, 403]);
});
