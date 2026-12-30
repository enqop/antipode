import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../src/sim/run.js';
import { ACCOUNT, ZONE, API } from '../src/sim/account.js';

const group = (key, name) => `data "cloudflare_account_api_token_permission_groups_list" "${key}" {\n  account_id = var.account_id\n  name = "${name}"\n}\n`;
const tf = ({ may = ['D1 Read'], more = '' } = {}) => `
${may.map((n, i) => group(`p${i}`, n)).join('')}
resource "cloudflare_account_token" "robot" {
  account_id = var.account_id
  name = "robot"
  policies = [{ effect = "allow", permission_groups = [${may.map((_, i) => `{ id = data.cloudflare_account_api_token_permission_groups_list.p${i}.result[0].id }`).join(', ')}], resources = jsonencode({ "com.cloudflare.api.account.\${var.account_id}" = "*" }) }]
  ${more}
}`;
const KEY = 'cfat_test1234567';
const files = { 'wrangler.jsonc': '{ "name": "quieto", "main": "src/index.js", "compatibility_date": "2026-12-01", "d1_databases": [{ "binding": "DB", "database_name": "quieto" }] }', 'src/index.js': 'export default { fetch: () => new Response("hello") };' };
const resources = { d1: { quieto: { schema: 'CREATE TABLE people (name TEXT); INSERT INTO people VALUES (\'Carla\');' } } };

/** Ask the API some questions, one after the other. */
async function ask(options, questions, { ip, start, key = KEY } = {}) {
  const got = [];
  const r = await run({
    start, files, resources, terraform: tf(options), account: { secrets: { robot: KEY } },
    people: [{ name: 'robot', ip, browser: false, do: async (v, w) => {
      for (const q of questions) {
        if (typeof q === 'function') q(w);
        else {
          const [method, path, body] = q;
          const a = await v.fetch(`${API}${path}`, { method, body: body && JSON.stringify(body), headers: key ? { authorization: `Bearer ${key}` } : {} });
          got.push({ status: a.status, ...a.json() });
        }
      }
    } }],
  });
  assert.ok(r.ok, r.mistake?.message);
  assert.deepEqual(r.notes, []);
  return { got, r };
}
const VERIFY = ['GET', `/accounts/${ACCOUNT}/tokens/verify`];
const LIST = ['GET', `/accounts/${ACCOUNT}/d1/database`];
const QUERY = (sql) => ['POST', `/accounts/${ACCOUNT}/d1/database/quieto/query`, { sql }];

test('a key opens what is written on it, and nothing else', async () => {
  const { got } = await ask({}, [VERIFY, LIST, QUERY('SELECT * FROM people'), QUERY('DELETE FROM people'), ['GET', `/accounts/${ACCOUNT}/workers/scripts`], ['GET', `/zones/${ZONE}/dns_records`]]);
  assert.deepEqual(got.map((g) => g.status), [200, 200, 200, 403, 403, 403]);
  assert.deepEqual(got[2].result[0].results, [{ name: 'Carla' }]);
  assert.equal(got[3].errors[0].code, 10000);
});

test('no key, a wrong key, a deleted key', async () => {
  assert.equal((await ask({}, [LIST], { key: null })).got[0].status, 400);
  assert.equal((await ask({}, [LIST], { key: 'cfat_something_else' })).got[0].status, 401);
  const { got } = await ask({}, [LIST, (w) => w.account.revoke('robot'), LIST, VERIFY]);
  assert.deepEqual(got.map((g) => g.status), [200, 401, 401]);
});

test('from the wrong place it is alive, but opens nothing', async () => {
  const more = 'condition = { request_ip = { in = ["203.0.113.0/28"], not_in = ["203.0.113.9"] } }';
  assert.deepEqual((await ask({ more }, [VERIFY, LIST], { ip: '203.0.113.5' })).got.map((g) => g.status), [200, 200]);
  assert.deepEqual((await ask({ more }, [VERIFY, LIST], { ip: '203.0.113.9' })).got.map((g) => g.status), [200, 403]);
  const { got } = await ask({ more }, [VERIFY, LIST], { ip: '198.51.100.7' });
  assert.deepEqual(got.map((g) => g.status), [200, 403]);
  assert.match(got[1].errors[0].message, /from location: 198\.51\.100\.7/);
});

test('it dies when its time is over', async () => {
  const more = 'expires_on = "2027-01-31T00:00:00Z"';
  assert.equal((await ask({ more }, [LIST], { start: '2027-01-30T23:00:00Z' })).got[0].status, 200);
  assert.equal((await ask({ more }, [LIST], { start: '2027-01-31T01:00:00Z' })).got[0].status, 401);
});

test('a key can make another key, but never a bigger one, and it survives the first', async () => {
  const { r } = await ask({ may: ['Account API Tokens Write'] }, [['POST', `/accounts/${ACCOUNT}/tokens`, { name: 'backup' }], (w) => w.account.revoke('robot')]);
  const [first, second] = r.account.tokens;
  assert.ok(first.gone !== null && second.gone === null);
  assert.deepEqual(second.permissions, first.permissions);
  assert.equal(second.by, 'robot');
});

test('everything is in the book, also what was refused', async () => {
  const { r } = await ask({}, [LIST, ['GET', `/accounts/${ACCOUNT}/r2/buckets`]], { ip: '198.51.100.7' });
  const [a, b] = r.account.log;
  assert.equal(a.actor.token_name, 'robot');
  assert.equal(a.actor.ip_address, '198.51.100.7');
  assert.deepEqual([a.action.result, b.action.result], ['success', 'failure']);
  assert.equal(b.raw.status_code, 403);
});

test('mistakes in the file are explained', async () => {
  const wrong = async (o) => (await run({ files, resources, terraform: tf(o), people: [] })).mistake.message;
  assert.match(await wrong({ may: ['D1 Everything'] }), /no permission called "D1 Everything".*"D1 Read"/);
  assert.match(await wrong({ more: 'expires_on = "next year"' }), /2027-01-31T00:00:00Z/);
});
