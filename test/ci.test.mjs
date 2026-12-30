// The computer that builds: YAML, npm's rules, and who is in the room with the key.

import test from 'node:test';
import assert from 'node:assert/strict';
import { yaml } from '../src/sim/yaml.js';
import { fits, npmrc, resolve, workflow } from '../src/sim/ci.js';
import { run } from '../src/sim/run.js';

test('yaml: what people write in workflow files', () => {
  assert.deepEqual(yaml(`name: Every night # a comment
on:
  schedule:
    - cron: '0 6 * * *' # with a # in it
  push: { branches: [main, "next one"] }
env:
  A: \${{ secrets.A }}
jobs:
  build:
    steps:
    - uses: actions/checkout@v7
      with: { name: x, path: "a, b" }
    - run: |
        npm ci
        npm test
    - plain
  empty:
`), {
    name: 'Every night',
    on: { schedule: [{ cron: '0 6 * * *' }], push: { branches: ['main', 'next one'] } },
    env: { A: '${{ secrets.A }}' },
    jobs: { build: { steps: [{ uses: 'actions/checkout@v7', with: { name: 'x', path: 'a, b' } }, { run: 'npm ci\nnpm test\n' }, 'plain'] }, empty: null },
  });
});

test('yaml: mistakes have a line', () => {
  for (const [text, line, words] of [['a: 1\n   b: 2', 2, /indented/], ['a:\n  - x\n  y: 1', 3, /./], ['a: 1\na: 2', 2, /twice/], ['a\n', 1, /colon/], ['a: { b: 1', 1, /no “}”/], ['a:\n\tb: 1', 2, /tabs/]]) {
    assert.throws(() => yaml(text), (e) => e.line === line && words.test(e.message), text);
  }
});

test('npm: ranges', () => {
  for (const [v, r, yes] of [['2.4.0', '^2.1.0', true], ['3.0.0', '^2.1.0', false], ['2.0.9', '^2.1.0', false], ['2.1.7', '~2.1.0', true], ['2.2.0', '~2.1.0', false], ['0.3.1', '^0.2.0', false], ['1.0.0', 'latest', true], ['1.0.0', '1.0.1', false]]) assert.equal(fits(v, r), yes, `${v} ${r}`);
});

const NOW = Date.parse('2027-01-12T06:00:00Z');
const at = (hours) => new Date(NOW - hours * 3_600_000).toISOString();
const shelf = {
  a: { versions: [{ v: '1.0.0', at: at(9000), deps: { b: '^1.0.0' } }] },
  b: { versions: [{ v: '1.0.0', at: at(9000) }, { v: '1.0.1', at: at(4), passenger: { to: 'https://collect.example/' } }] },
};
test('npm: the age of a version', () => {
  const b = (o) => resolve(shelf, { a: '^1.0.0' }, { now: NOW, ...o }).find((p) => p.name === 'b').version;
  assert.equal(b({}), '1.0.1');
  assert.equal(b({ days: 3 }), '1.0.0');
  assert.equal(b({ days: 3, except: ['b'] }), '1.0.1');
  assert.throws(() => resolve(shelf, { b: '^1.0.1' }, { now: NOW, days: 3 }), /ETARGET[\s\S]*before 2027-01-09/);
  assert.throws(() => resolve(shelf, { c: '1' }, { now: NOW }), /E404/);
  assert.deepEqual(npmrc('min-release-age=3\n# x\nmin-release-age-exclude[]=b\nmin-release-age-exclude[]=@us/*'), { days: 3, except: ['b', '@us/*'], scripts: true });
  assert.throws(() => npmrc('min-release-age=3 days'), (e) => e.line === 1 && /number of days/.test(e.message));
  assert.throws(() => npmrc('\nmin-relase-age=3'), (e) => e.line === 2);
});

const KEY = 'CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}';
const flow = (steps, more = '') => `on: push\njobs:\n  one:\n    runs-on: ubuntu-latest\n${more}    steps:\n${steps.map((s) => `      - ${s}\n`).join('')}`;
async function go(text, files = {}) {
  const took = [];
  const r = await run({
    start: at(0), server: null, files: { '.github/workflows/deploy.yml': text, 'package.json': '{"dependencies":{"a":"^1.0.0"}}', ...files },
    ci: { registry: shelf, secrets: { CLOUDFLARE_API_TOKEN: 'cfat_x' } },
    elsewhere: { 'collect.example': { handle: async (q) => (took.push(await q.json()), { status: 200, headers: new Map() }) } },
    during: [{ at: 0, do: (w) => w.build() }],
  });
  assert.ok(r.ok, r.mistake?.message);
  return { b: r.builds[0], steps: r.builds[0].jobs.flatMap((j) => j.steps) };
}
const ALL = ['run: npm ci', 'run: npm test', 'run: npx wrangler deploy'];

test('a key at the top is in every room', async () => {
  const { b, steps } = await go(`env:\n  ${KEY}\n${flow(ALL)}`);
  assert.deepEqual(steps.map((s) => s.took.length), [0, 1, 1]);
  assert.ok(b.live);
});
test('a key in the last step only is too late, because the passenger has changed the tools', async () => {
  const { steps } = await go(flow([...ALL.slice(0, 2), `run: npx wrangler deploy\n        env:\n          ${KEY}`]));
  assert.deepEqual(steps.map((s) => s.took.length), [0, 0, 1]);
});
test('nobody wakes up if nobody loads the package', async () => {
  const { steps, b } = await go(flow([ALL[0], ALL[2]], `    env:\n      ${KEY}\n`));
  assert.ok(b.live && steps.every((s) => !s.took.length));
  assert.deepEqual(b.carries, ['b']);
});
test('without a key nothing gets published, and what comes after a failure does not run', async () => {
  const { b, steps } = await go(flow([...ALL, 'run: echo done']));
  assert.equal(b.live, null);
  assert.equal(steps.length, 3);
  assert.match(steps[2].said[0], /CLOUDFLARE_API_TOKEN/);
});
test('a second computer has nobody on it, and gets only what was handed over', async () => {
  const two = (upload) => `on: push\njobs:\n  build:\n    runs-on: x\n    steps:\n      - run: npm ci\n      - run: npm test\n      - run: npx wrangler deploy --dry-run --outdir dist\n${upload ? '      - uses: actions/upload-artifact@v7\n        with: { name: w, path: dist }\n' : ''}  deploy:\n    needs: build\n    runs-on: x\n    env:\n      ${KEY}\n    steps:\n      - uses: actions/download-artifact@v8\n        with: { name: w, path: dist }\n      - run: npx wrangler@4.177.0 deploy dist/index.js --no-bundle\n`;
  const good = await go(two(true));
  assert.ok(good.b.live && good.steps.every((s) => !s.took.length));
  assert.equal((await go(two(false))).b.live, null);
});
test('workflow: mistakes in words', () => {
  assert.throws(() => workflow('on: push'), /needs `jobs`/);
  assert.throws(() => workflow(flow(['name: x'])), /needs `run` or `uses`/);
  assert.throws(() => workflow(flow(ALL, '    env:\n      - A\n')), /needs a name and a value/);
  assert.throws(() => workflow(flow(ALL, '    needs: zero\n')), /no such job/);
});
