// Letters: who may send for a domain, and what happens to the others.

import test from 'node:test';
import assert from 'node:assert/strict';
import { arrive, lookup, spf, within } from '../src/sim/mail.js';
import { go } from './help.mjs';

const OTHERS = {
  '_spf.host.example': 'v=spf1 ip4:198.51.100.30 -all', 'posta.example': 'v=spf1 ip4:198.51.100.77 -all', 'quieto.dkim.posta.example': 'v=DKIM1; p=POSTA',
  'quiet0.example': 'v=spf1 ip4:203.0.113.99 -all', '_dmarc.quiet0.example': 'v=DMARC1; p=reject',
};
const txt = (name, content, type = 'TXT') => ({ type, name, content });
const zone = (...records) => ({ name: 'quieto.example', records });
const SPF = txt('@', 'v=spf1 include:_spf.host.example ~all');
const DMARC = (p) => txt('_dmarc', `v=DMARC1; p=${p}; rua=mailto:a@b.example`);
const INES = { from: 'ines@quieto.example', ip: '198.51.100.30' };
const FALSE = { from: 'ines@quieto.example', ip: '203.0.113.99' };
const NEWS = { from: 'news@quieto.example', envelope: 'bounce@posta.example', ip: '198.51.100.77', signs: [{ d: 'quieto.example', s: 'posta', key: 'POSTA' }] };
const where = (letter, ...records) => arrive(letter, lookup(zone(...records), OTHERS)).where;

test('ranges of addresses', () => {
  assert.ok(within('198.51.100.30', '198.51.100.0/24'));
  assert.ok(!within('198.51.101.30', '198.51.100.0/24'));
  assert.ok(within('198.51.100.30', '198.51.100.30'));
});

test('without any records, everybody can be Inés', () => {
  assert.equal(where(FALSE), 'inbox');
  assert.equal(where(INES), 'inbox');
});

test('SPF alone says what is wrong, and mostly nothing happens', () => {
  assert.equal(spf('quieto.example', '203.0.113.99', lookup(zone(SPF), OTHERS)), 'softfail');
  assert.equal(where(FALSE, SPF), 'inbox');
  assert.equal(where(FALSE, txt('@', 'v=spf1 include:_spf.host.example -all')), 'spam');
});

test('DMARC decides what happens', () => {
  assert.deepEqual(['none', 'quarantine', 'reject'].map((p) => where(FALSE, SPF, DMARC(p))), ['inbox', 'spam', 'refused']);
  assert.equal(where(INES, SPF, DMARC('reject')), 'inbox');
});

test('a newsletter service has to sign in your name', () => {
  assert.equal(where(NEWS, SPF, DMARC('reject')), 'refused', 'its SPF is right, but for its own name');
  assert.equal(where(NEWS, SPF, DMARC('reject'), txt('posta._domainkey', 'quieto.dkim.posta.example', 'CNAME')), 'inbox');
});

test('two SPF records are none', () => {
  assert.equal(spf('quieto.example', '198.51.100.30', lookup(zone(SPF, txt('@', 'v=spf1 ip4:192.0.2.1 -all')), OTHERS)), 'permerror');
});

test('a domain that only looks like yours can be in perfect order', () => {
  const r = arrive({ from: 'ines@quiet0.example', ip: '203.0.113.99' }, lookup(zone(SPF, DMARC('reject')), OTHERS));
  assert.equal(r.where, 'inbox');
  assert.equal(r.dmarc.result, 'pass');
});

test('letters are part of a run', async () => {
  const r = await go({ server: {}, zone: { records: [SPF, DMARC('reject')] }, txt: OTHERS, letters: [{ at: 1000, ...INES }, { at: 2000, ...FALSE }], people: [] });
  assert.deepEqual(r.letters.map((l) => [l.at, l.where]), [[1000, 'inbox'], [2000, 'refused']]);
});
