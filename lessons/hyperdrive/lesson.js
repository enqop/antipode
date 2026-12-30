import { ms, max, avg, count, oneEach } from '../kit.js';

const zone = { warm: true };
const S = 1000;
const schema = `CREATE TABLE comets (year INTEGER, visitor TEXT);
INSERT INTO comets VALUES (1910, 'Halley'), (1986, 'Halley'), (1997, 'Hale-Bopp'), (2007, 'McNaught'), (2020, 'NEOWISE'), (2023, 'Nishimura');`;
const archive = (connections = 100) => ({ databases: { ARCHIVE: { at: 'FRA', schema, connections } } });
const PLACES = ['berlin', 'newyork', 'santiago', 'mumbai', 'tokyo'];
const twice = [...oneEach(PLACES), ...oneEach(PLACES)].map((p, i) => ({ ...p, at: i < PLACES.length ? 0 : 6000, path: `/?year=${1980 + i * 3}`, browser: false }));
const second = (r) => r.visits.filter((v) => v.start >= 6000);
const from = (r, city) => second(r).find((v) => v.from === city);
const span = (v, re) => v.spans.filter((s) => re.test(s.name)).reduce((n, s) => n + s.end - s.start, 0);
const seconds = (v) => Math.round(v.start / S);

export default {
  id: 'hyperdrive',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Hello, hello, hello',
      text: `
An institute in Germany has an archive of comets that goes back a hundred years. It is a Postgres database, the kind that you find in half of all companies. Nobody wants to move it, and nobody has to. A Worker can talk to it like any other program.

Before the first question, the two have to get to know each other: open a connection, agree on encryption, say the name, prove the password. That takes about seven round trips. A normal server does this once in the morning and keeps the connection all day. A Worker starts fresh with every visitor.`,
      show: ['src/index.js'],
      guess: {
        ask: 'Somebody in Santiago opens the page. How much of the waiting is for the question itself?',
        options: ['Nearly all of it', 'About half', 'About an eighth'],
        right: 2,
        why: (r) => { const v = from(r, 'santiago'); return `Saying hello takes ${ms(span(v, /connect/))}, and the question ${ms(span(v, /SELECT/))}. Far away from the database, politeness is expensive.`; },
      },
      views: ['journey', 'planet', 'answers'],
      focus: (r) => from(r, 'santiago').id,
      scene: () => ({ zone, resources: archive(), people: twice }),
      read: (r) => PLACES.filter((c) => ['berlin', 'santiago', 'tokyo'].includes(c)).map((c) => [{ berlin: 'Berlin', santiago: 'Santiago', tokyo: 'Tokyo' }[c], ms(from(r, c).ms)]),
    },
    {
      title: 'Somebody who has already said hello',
      text: `
[[Hyperdrive]] stands between your Workers and your database. It keeps a [[connection pool]]: a set of connections that are open all the time, right next to the database. Your Worker says hello to Hyperdrive, which is around the corner. Only the question makes the long trip.

You tell Hyperdrive once where the database is. It gives you an id. Then there are two changes: a line in the configuration, and another address in the code. The rest stays, also the package that you use to talk to Postgres.`,
      open: ['src/index.js', 'wrangler.jsonc'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Nobody says hello across an ocean. Everybody has the answer in less than 400 milliseconds.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status !== 200);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const slow = max(second(r).map((v) => v.ms));
          return slow < 400 || `The slowest waits ${ms(slow)}. ${second(r).some((v) => span(v, /connect to the database/)) ? 'The Workers still talk to the database directly.' : ''}`;
        },
        met: 'Seven round trips became one. The database, its address and its data are the same as before.',
      },
      hints: [
        'In `wrangler.jsonc`: `"hyperdrive": [{ "binding": "ARCHIVE", "id": "…" }]`. In this simulation, any id will do.',
        'In the code: `env.ARCHIVE.connectionString` in place of `env.DATABASE_URL`.',
      ],
      answer: {
        'src/index.js': [['env.DATABASE_URL', 'env.ARCHIVE.connectionString']],
        'wrangler.jsonc': [['["nodejs_compat"]\n', '["nodejs_compat"],\n  "hyperdrive": [\n    { "binding": "ARCHIVE", "id": "9a7b1c3d5e7f4a2b8c6d0e1f2a3b4c5d" }\n  ]\n']],
      },
      views: ['journey', 'planet', 'answers'],
      focus: (r) => from(r, 'santiago').id,
      scene: () => ({ zone, resources: archive(), people: twice }),
      read: (r) => [['Santiago', ms(from(r, 'santiago').ms)], ['Slowest', ms(max(second(r).map((v) => v.ms)))]],
    },
    {
      title: 'Only a hundred chairs',
      text: `
There is a second reason, and one day it will be the more important one. Postgres keeps some memory for each open connection, so it allows only so many. A hundred is usual. The database of the institute is small and allows 40.

Workers have no such limit. If two hundred people come, there are two hundred Workers.`,
      show: null,
      break: {
        claim: 'If Cloudflare can handle all the visitors, the page works for all of them.',
        broken: (r) => r.visits.some((v) => v.status >= 500),
        because: 'The Workers were fine. The database said “too many clients already”, and it says that to **everybody**, also to the other programs of the institute. A system that grows without a limit in front of one that does not is a common reason for a bad night. Hyperdrive opens only a certain number of connections and lets the questions take turns [^hyperdrive.connections].',
      },
      knobs: [
        { id: 'n', label: 'Visitors in one second', values: [10, 40, 100, 200], value: 10 },
        { id: 'way', label: 'Connection', value: 'direct', options: [{ value: 'direct', label: 'direct' }, { value: 'hyperdrive', label: 'through Hyperdrive' }] },
      ],
      views: ['answers', 'logs', 'planet'],
      tell: (v) => (v.status >= 500 ? 'an error' : 'the page'),
      scene: ({ k, files }) => ({
        zone, resources: archive(40),
        files: k.way === 'direct' ? { ...files, 'src/index.js': files['src/index.js'].replace('env.ARCHIVE.connectionString', 'env.DATABASE_URL') } : files,
        people: (dice) => Array.from({ length: k.n }, (_, i) => ({ from: PLACES[Math.floor(dice() * PLACES.length)], at: Math.floor(dice() * S), path: `/?year=${1700 + i}`, browser: false })),
      }),
      read: (r) => { const db = r.things.find((t) => t.kind === 'postgres'); return [['Errors', String(count(r.visits, (v) => v.status >= 500))], ['Most direct connections at once', String(db?.most ?? 0)], ['Average', ms(avg(r.visits.map((v) => v.ms)))]]; },
    },
    {
      title: 'It is in the database, I saw it',
      text: `
Hyperdrive has a third talent. If the same question comes again within a minute, it gives the answer from its memory, and the database has nothing to do.

A new comet is discovered. The institute adds it to the archive, and the page shows how many there are. Postgres itself never gives an old answer. That is one of the reasons why people trust it.`,
      files: { 'src/index.js': 'count.js', 'wrangler.jsonc': 'pooled.jsonc' },
      show: ['src/index.js'],
      break: {
        claim: 'After the comet is in the database, everybody sees seven comets.',
        broken: (r) => { const wrote = r.visits.find((v) => v.method === 'POST'); return r.visits.some((v) => v.method === 'GET' && v.start > wrote.end && v.body.startsWith('6')); },
        because: 'Somebody had asked shortly before, and Hyperdrive still knew the answer. It does not throw it away when you write [^hyperdrive.fresh]. You have now met the same trade in a cache, in KV, in a replica and here. It is always the same question: **how old may this answer be?** For questions that must be fresh, make a second Hyperdrive configuration with `--caching-disabled`, and use both in one Worker.',
      },
      knobs: [
        { id: 'before', label: 'Somebody asks shortly before', value: false, options: [{ value: false, label: 'no' }, { value: true, label: 'yes' }] },
        { id: 'after', label: 'Then people ask after', values: [1, 10, 30, 90], value: 10, unit: 's' },
      ],
      views: ['lanes', 'logs'],
      tell: (v) => (v.method === 'GET' ? `reads: ${v.body}` : undefined),
      scene: ({ k }) => ({ zone, resources: archive(), people: [
        ...(k.before ? [{ from: 'berlin', name: 'somebody', at: 0, browser: false }] : []),
        { from: 'berlin', name: 'the institute', at: 5 * S, browser: false, do: (v) => v.post('/', { year: 2027, visitor: 'Quieto-1' }) },
        { from: 'santiago', name: 'Ana', at: (5 + k.after) * S, browser: false },
        { from: 'tokyo', name: 'Kenji', at: (6 + k.after) * S, browser: false },
      ] }),
      read: (r) => r.visits.filter((v) => v.method === 'GET').map((v) => [`${v.who}, second ${seconds(v)}`, v.body]),
    },
  ],
  ends: {
    keep: 'Your database can stay where it is. Hyperdrive keeps connections to it open, shares them, and remembers answers for a minute. It works with Postgres and MySQL, and with the packages you already know.',
    use: ['An existing Postgres or MySQL, at any provider or in your own basement behind a [[tunnel]].', 'Data that is too large or too complicated for [[D1]].'],
    not: ['A new small project without a database. D1 is simpler, and there is nothing to connect.', 'A page with many questions, one after the other. Then the trips add up again. Use [[smart placement]] as well.'],
    numbers: ['hyperdrive.price', 'hyperdrive.connections', 'hyperdrive.cache', 'hyperdrive.fresh'],
    real: {
      title: 'On your own account',
      say: 'You need the address of a database. Hyperdrive tests the connection before it saves it.',
      files: [['terminal', 'npx wrangler hyperdrive create archive \\\n  --connection-string="postgres://user:password@db.example.com:5432/comets"\nnpm install pg']],
      after: 'The password is kept by Cloudflare and never appears in your code. Do not paste it into a file that you commit.',
    },
    connects: 'That makes seven places where data can live. In the next lesson there is nothing new to learn. You only have to choose.',
    ask: '/in-my-code We have a Postgres on AWS. Show me what a Worker in front of it would look like, and which of our queries may be cached.',
  },
  recall: [
    { q: 'Why is a direct connection from a Worker to Postgres slow?', options: ['Postgres reads the whole table again for every new visitor', 'Every request has to say hello again, over the whole distance', 'Workers may only send a few bytes at a time to a database'], answer: 1, why: 'About seven round trips before the first question.' },
    { q: 'Two hundred Workers, a database with 40 connections. What does Hyperdrive do?', options: ['It opens 160 more connections in the database', 'It lets the questions share a few open connections', 'It sends every fifth visitor away with an error'], answer: 1, why: 'A connection pool. The questions take turns.' },
  ],
};
