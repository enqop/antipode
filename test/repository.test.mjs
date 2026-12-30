// What the first page promises, and the few files around the page.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { lessons, parts } from '../src/content/curriculum.js';
import { products } from '../src/content/atlas.js';
import { errors } from '../src/content/errors.js';
import { threats } from '../src/content/threats.js';
import { skills } from '../src/content/skills.js';
import { facts } from '../facts/facts.js';
import { serve } from '../src/cli/serve.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const readme = read('README.md');

test('the README counts right, and knows every lesson and every skill', () => {
  const says = (text) => assert.ok(readme.includes(text), `README.md should say “${text}”`);
  says(`All ${lessons.length} lessons`);
  says(`${products.length} things that Cloudflare offers`);
  says(`${errors.length} of them`);
  says(`today: ${threats.length} things`);
  says(`${lessons.filter((l) => l.part === 'stranger').length} lessons are about it`);
  says(`${Object.keys(facts).length} prices, limits and rules`);
  for (const p of parts) says(`**${p.title}**`);
  for (const l of lessons) says(`- **${l.title}`);
  for (const s of skills) says(`| \`/${s.id ?? s.name}\` |`);
});

test('every file that a page of text points to is there', () => {
  for (const page of ['README.md', 'CONTRIBUTING.md', 'docs/how-honest.md', 'docs/lessons.md', 'docs/mentor.md', 'labs/comet/README.md']) {
    const folder = new URL(`../${page}`, import.meta.url);
    for (const [, to] of read(page).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|#)/.test(to)) continue;
      assert.ok(existsSync(new URL(to.split('#')[0], folder)), `${page} points to ${to}`);
    }
  }
});

test('the page may talk to nobody but itself, and its own small script is on the list', async () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(read('index.html'))[1];
  const hash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
  assert.ok(read('_headers').includes(hash), `the script in index.html has changed. In _headers, its hash should be ${hash}`);

  const { server, url } = await serve(0);
  try {
    const at = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(at);
    assert.equal(page.status, 200, url);
    const policy = page.headers.get('content-security-policy');
    assert.match(policy, /default-src 'none'/);
    assert.match(policy, /connect-src 'self';/);
    assert.equal((await fetch(`${at}/src/ui/worker.js`)).headers.get('content-security-policy'), policy, 'the thread in which code runs has the same rules');
    assert.equal((await fetch(`${at}/.git/config`)).status, 404);
    assert.equal((await fetch(`${at}/..%2f..%2fetc/passwd`)).status, 404);
  } finally {
    server.close();
  }
});
