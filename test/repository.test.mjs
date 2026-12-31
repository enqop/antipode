// What the first page promises, the few files around the page, and what only the page itself can show.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { lessons, parts } from '../src/content/curriculum.js';
import { products } from '../src/content/atlas.js';
import { errors } from '../src/content/errors.js';
import { threats } from '../src/content/threats.js';
import { skills } from '../src/content/skills.js';
import { facts } from '../facts/facts.js';
import { built, serve } from '../src/cli/serve.js';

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
  assert.ok(read('public/_headers').includes(hash), `the script in index.html has changed. In public/_headers, its hash should be ${hash}`);

  if (!built()) return; // `npm run build` has not made the page yet
  const { server, url } = await serve(0);
  try {
    const at = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(at);
    assert.equal(page.status, 200, url);
    const policy = page.headers.get('content-security-policy');
    assert.match(policy, /default-src 'none'/);
    assert.match(policy, /connect-src 'self';/);
    const worker = `/assets/${readdirSync(new URL('../dist/assets/', import.meta.url)).find((f) => f.startsWith('worker-'))}`;
    assert.equal((await fetch(`${at}${worker}`)).headers.get('content-security-policy'), policy, 'the thread in which code runs has the same rules');
    assert.equal((await fetch(`${at}/.git/config`)).status, 404);
    assert.equal((await fetch(`${at}/..%2f..%2fetc/passwd`)).status, 404);
  } finally {
    server.close();
  }
});

test('a row that is moved with the keys can be moved on', async (t) => {
  if (!built()) return t.skip('`npm run build` has not made the page yet');
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : { channel: 'chrome' }).catch(() => null);
  if (!browser) return t.skip('Chrome does not start here');
  const { server } = await serve(0);
  try {
    const tab = await browser.newPage();
    await tab.goto(`http://127.0.0.1:${server.address().port}/#inside/2`);
    // In this list, each row has a second button before the handle: "Take away".
    await tab.locator('[data-row="keys"] > button').focus();
    const now = () => tab.evaluate(() => ({ focus: document.activeElement.ariaLabel, order: [...document.querySelectorAll('[data-row]')].map((row) => row.dataset.row) }));
    const { focus, order } = await now();
    assert.match(focus, /^Move /);
    assert.deepEqual(order, ['keys', 'roll']);
    for (const [key, then] of [['ArrowDown', ['roll', 'keys']], ['ArrowUp', ['keys', 'roll']], ['Enter', ['keys', 'roll']]]) {
      await tab.keyboard.press(key);
      assert.deepEqual(await now(), { focus, order: then }, key);
    }
  } finally {
    await browser.close();
    server.close();
  }
});
