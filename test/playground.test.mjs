// The playground: the page reads files that somebody is still writing, so it has to live with their mistakes.

import test from 'node:test';
import assert from 'node:assert/strict';
import { beginnings, commands } from '../src/content/playground.js';

const guests = beginnings.find((b) => b.id === 'guestbook').files;
const said = (config, more = {}) => commands({ ...guests, 'wrangler.jsonc': config, ...more }).map(([, run]) => run);

test('what goes to a real account is in the list', () => {
  const steps = said(guests['wrangler.jsonc']);
  assert.equal(steps.length, 4);
  assert.equal(steps[1], 'npx wrangler d1 create quieto');
  assert.match(steps[2], /^npx wrangler d1 execute quieto --local /);
  assert.equal(steps[3], 'npx wrangler deploy');
});

test('a list that is not a list is a mistake in the file, and the page stays open', () => {
  const wrong = {
    'no brackets': '{ "d1_databases": { "binding": "DB", "database_name": "quieto" } }',
    'only a name': '{ "d1_databases": "quieto" }',
    'nothing in the brackets': '{ "d1_databases": [null] }',
    'KV': '{ "kv_namespaces": { "binding": "KV" } }',
    'R2': '{ "r2_buckets": { "binding": "PHOTOS", "bucket_name": "photos" } }',
    'Queues': '{ "queues": { "producers": { "binding": "LETTERS", "queue": "letters" } } }',
    'Vectorize': '{ "vectorize": { "binding": "SKY", "index_name": "sky" } }',
    'the second of two': '{ "d1_databases": [{ "binding": "DB", "database_name": "quieto" }], "kv_namespaces": { "binding": "KV" } }',
    'not even JSON': '{ "d1_databases": [',
  };
  for (const [name, config] of Object.entries(wrong)) {
    assert.deepEqual(said(config), ['npx wrangler check'], name);
    assert.equal(said(config, { 'zone.tf': '# rules' }).length, 2, `${name}: the rules are still there`);
  }
});
