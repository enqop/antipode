import { env, exports } from 'cloudflare:workers';
import { afterEach, expect, it, vi } from 'vitest';
import { internet, wish } from './help.ts';

const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const text = (x: unknown) => btoa(JSON.stringify(x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pair = async () => (await crypto.subtle.generateKey(RSA, true, ['sign', 'verify'])) as CryptoKeyPair;

async function pass(keys: CryptoKeyPair, claims = {}, head = {}) {
  const part = `${text({ alg: 'RS256', kid: 'k1', ...head })}.${text({ iss: 'https://quieto.cloudflareaccess.com', aud: ['the-office'], exp: Date.now() / 1000 + 600, email: 'ines@quieto.example', ...claims })}`;
  const signed = new Uint8Array(await crypto.subtle.sign(RSA.name, keys.privateKey, new TextEncoder().encode(part)));
  return `${part}.${btoa(String.fromCharCode(...signed)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
const open = (token?: string) => exports.default.fetch('https://comet.example/office', { headers: token ? { 'cf-access-jwt-assertion': token } : {} });
afterEach(() => void vi.restoreAllMocks());

it('shows the list to the team, and nobody else learns that it exists', async () => {
  const keys = await pair();
  const jwk = { ...((await crypto.subtle.exportKey('jwk', keys.publicKey)) as JsonWebKey), kid: 'k1' };
  internet({ 'quieto.cloudflareaccess.com': () => Response.json({ keys: [jwk] }) });
  await env.EVENING.getByName('comet').book(wish({ name: '<b>Rui</b>' }) as never);

  const good = await open(await pass(keys));
  expect(good.status).toBe(200);
  expect(await good.text()).toContain('&#60;b&#62;Rui&#60;/b&#62;');

  const wrong = {
    'without a pass': undefined,
    'signed by somebody else': await pass(await pair()),
    'for another program': await pass(keys, { aud: ['the-wiki'] }),
    'from another company': await pass(keys, { iss: 'https://evil.cloudflareaccess.com' }),
    'from last week': await pass(keys, { exp: Date.now() / 1000 - 1 }),
    'without a signature': `${text({ alg: 'none', kid: 'k1' })}.${text({ email: 'ines@quieto.example' })}.x`,
    'not a pass at all': 'hello',
  };
  const nothing = await (await exports.default.fetch('https://comet.example/nothing-here')).text();
  for (const [what, token] of Object.entries(wrong)) {
    const r = await open(token);
    expect([what, r.status, await r.text()]).toEqual([what, 404, nothing]);
  }
});
