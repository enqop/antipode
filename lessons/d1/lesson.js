import { ms, usd, num } from '../kit.js';

const zone = { warm: true };
const FEW = `CREATE TABLE stars (name TEXT, constellation TEXT, magnitude REAL);
INSERT INTO stars VALUES
 ('Sirius', 'Canis Major', -1.46), ('Canopus', 'Carina', -0.74), ('Rigil Kentaurus', 'Centaurus', -0.27), ('Arcturus', 'Bootes', -0.05),
 ('Vega', 'Lyra', 0.03), ('Rigel', 'Orion', 0.13), ('Achernar', 'Eridanus', 0.46), ('Betelgeuse', 'Orion', 0.5),
 ('Antares', 'Scorpius', 1.09), ('Fomalhaut', 'Piscis Austrinus', 1.16), ('Mimosa', 'Crux', 1.25), ('Polaris', 'Ursa Minor', 1.98);`;
const MANY = `CREATE TABLE stars (id INTEGER PRIMARY KEY, name TEXT, constellation TEXT, magnitude REAL);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200000)
INSERT INTO stars (name, constellation, magnitude)
SELECT CASE i WHEN 4711 THEN 'Vega' WHEN 82411 THEN 'Canopus' WHEN 120003 THEN 'Sirius' ELSE printf('QO %06d', (i * 7919) % 1000003) END,
  CASE i % 5 WHEN 0 THEN 'Carina' WHEN 1 THEN 'Vela' WHEN 2 THEN 'Crux' WHEN 3 THEN 'Orion' ELSE 'Lyra' END, 4 + (i % 90) / 10.0 FROM n;`;
const catalog = (schema) => ({ d1: { catalog: { location: 'enam', schema } } });
const SECRET = `${FEW}
INSERT INTO stars VALUES ('O''Hara''s Star', 'Vela', 7.2);
CREATE TABLE members (email TEXT, note TEXT);
INSERT INTO members VALUES ('greta@example.com', 'paid in cash'), ('kenji@example.com', 'owes two months');`;
const rowsOf = (r) => r.visits.flatMap((v) => v.spans.flatMap((s) => s.queries ?? [])).reduce((n, q) => n + q.read, 0);
const find = (star) => `/?star=${encodeURIComponent(star)}`;
const answer = (v) => { try { return JSON.parse(v.body); } catch { return null; } };

export default {
  id: 'd1',
  files: { 'src/index.js': 'bright.js', 'wrangler.jsonc': 'wrangler.jsonc', 'migrations/0002_index.sql': 'index.sql' },
  steps: [
    {
      title: 'Ask in a sentence',
      text: `
A [[KV]] store answers one question only: what is written under this name? The astronomers have other questions. Which stars are in Carina? Which are the brightest? How many pictures did we take in May?

For such questions there are databases. The data lies in **tables**, like in a spreadsheet, and you ask with [[SQL]], a language that is fifty years old and reads almost like English:

\`SELECT name FROM stars WHERE constellation = 'Orion' ORDER BY name\`

[[D1]] is Cloudflare’s SQL database. This page shows all twelve stars in it. It should show only the bright ones.`,
      show: ['src/index.js', 'wrangler.jsonc'], open: ['src/index.js'],
      goal: {
        say: 'Show only the stars with a magnitude below 0.5, and the brightest one first. Astronomers count backwards: the smaller the number, the brighter the star.',
        test: (r) => {
          const list = answer(r.visits[0]);
          if (r.visits[0].status !== 200) return r.visits[0].error?.message ?? 'The page is broken.';
          if (!Array.isArray(list)) return 'The page should answer with a list of stars.';
          if (list.some((s) => s.magnitude >= 0.5)) return `${list.find((s) => s.magnitude >= 0.5).name} has a magnitude of ${list.find((s) => s.magnitude >= 0.5).magnitude}. That is too faint.`;
          if (list.length !== 7) return `There are seven such stars, and the page shows ${list.length}.`;
          return list.every((s, i) => !i || list[i - 1].magnitude <= s.magnitude) || 'The right stars. Now the brightest should be the first.';
        },
        met: 'You said **what** you want, and not how to find it. How the database finds it is its own business, and that is what the next step is about.',
      },
      hints: ['Add a condition: `WHERE magnitude < 0.5`', 'Then an order: `ORDER BY magnitude`'],
      answer: { 'src/index.js': [['SELECT name, magnitude FROM stars', 'SELECT name, magnitude FROM stars WHERE magnitude < 0.5 ORDER BY magnitude']] },
      views: ['logs', 'journey'],
      scene: () => ({ zone, resources: catalog(FEW), people: [{ from: 'santiago', name: 'Ana', browser: false }] }),
      read: (r) => { const l = answer(r.visits[0]); return Array.isArray(l) ? [['Stars on the page', String(l.length)], ['The first one', String(l[0]?.name ?? 'nobody')]] : [['Status', String(r.visits[0].status)]]; },
    },
    {
      title: 'Two hundred thousand stars',
      text: `
The full catalog has 200,000 stars. Visitors type a name, and the page shows this one star.

Three people search. One asks for Vega, one for Canopus and one for a star that does not exist.`,
      files: { 'src/index.js': 'search.js' },
      show: ['src/index.js'],
      guess: {
        ask: 'How many stars does the database look at to find one?',
        options: ['One. It knows where Vega is', 'A few hundred', 'Every one of the 200,000'],
        right: 2,
        why: () => 'The stars lie there in the order in which they were entered. To find a name, the database starts at the top and compares, row after row. It does not even stop when it has found Vega, unless you tell it that there is only one. This is called a **scan**.',
      },
      views: ['rows', 'journey', 'bill'], rows: 200_000,
      seconds: 9,
      scene: () => ({ zone, resources: catalog(MANY), people: [{ from: 'santiago', name: 'Ana', path: find('Vega'), browser: false }, { from: 'lima', name: 'Bruno', at: 400, path: find('Canopus'), browser: false }, { from: 'santiago', name: 'Carla', at: 800, path: find('Nibiru'), browser: false }], month: { visits: 3e6 } }),
      read: (r) => [['Rows read for three searches', num(rowsOf(r))], ['Three million searches a month', usd(r.bill.total)]],
      after: 'The time is not the worst part. D1 charges for the rows it **looks at**, and not for the rows it gives you [^d1.scan]. Three people wanted one star each, and you pay for six hundred thousand. On the free plan there are five million rows a day [^d1.free.read]. That is enough for **25 searches** of this kind.',
    },
    {
      title: 'The list at the end of the book',
      text: `
A thick book has an [[index]] on its last pages: all the words in order, and where to find each. Nobody reads the whole book to find “Vega”.

A database can have the same. You describe it once, with one line of SQL, and from then on the database keeps it up to date by itself.

Changes to a database are written into numbered files, called migrations. That way, everybody who works on the project has the same tables. Write the index into the second one.`,
      files: { 'src/index.js': 'search.js' },
      open: ['migrations/0002_index.sql'], show: ['migrations/0002_index.sql', 'src/index.js'],
      goal: {
        say: 'Three searches read no more than ten rows.',
        test: (r) => { const n = rowsOf(r); return n <= 10 || `${num(n)} rows were read. ${n > 5e5 ? 'The database still looks at every star.' : 'Closer.'}`; },
        met: 'From 600,000 rows to a handful. The question is the same and the answer is the same. This is the most useful line of SQL there is.',
      },
      hints: ['The form is `CREATE INDEX some_name ON table (column);`', '`CREATE INDEX stars_by_name ON stars (name);`'],
      answer: { 'migrations/0002_index.sql': [['every star.\n', 'every star.\nCREATE INDEX stars_by_name ON stars (name);\n']] },
      views: ['rows', 'journey', 'bill'], rows: 200_000,
      seconds: 7,
      scene: ({ files }) => ({ zone, resources: catalog(`${MANY}\n${files['migrations/0002_index.sql']}`), people: [{ from: 'santiago', name: 'Ana', path: find('Vega'), browser: false }, { from: 'lima', name: 'Bruno', at: 400, path: find('Canopus'), browser: false }, { from: 'santiago', name: 'Carla', at: 800, path: find('Nibiru'), browser: false }], month: { visits: 3e6 } }),
      read: (r) => [['Rows read for three searches', num(rowsOf(r))], ['Three million searches a month', usd(r.bill.total)]],
      because: 'It is not free. The list has to be updated with every new star, and D1 counts that as one more row written [^d1.index.write]. So make an index for the questions that people really ask, and not for every column.',
    },
    {
      title: 'The index that nobody uses',
      text: `
There is an index on the name now. So every search by name is fast, isn’t it?

Visitors do not always type the exact name. Try the ways in which a programmer might write the question, and look at what the database does.`,
      show: ['src/index.js'],
      break: {
        claim: 'With an index on the name, every search for a name is fast.',
        broken: (r) => rowsOf(r) > 1000,
        because: 'The list is sorted by the exact name. If you ask for names that **end** in “rius”, the order does not help, just as you cannot find all words ending in “-ing” in a dictionary. The same happens when you change the name first, as with `lower(name)`: the list has “Sirius”, and not “sirius”. The database does not complain. It simply reads everything.',
      },
      files: { 'src/index.js': 'names.js' },
      knobs: [{ id: 'how', label: 'The question', value: "name = 'Sirius'", file: 'src/index.js', at: /(WHERE )[^`]+/, options: [
        { value: "name = 'Sirius'", label: 'the exact name' }, { value: "name LIKE '%rius'", label: 'ends in “rius”' }, { value: "lower(name) = 'sirius'", label: 'in small letters' }, { value: "name >= 'Siri' AND name < 'Sirj'", label: 'begins with “Siri”' },
      ] }],
      views: ['rows', 'journey'], rows: 200_000,
      seconds: 6,
      scene: () => ({ zone, resources: catalog(`${MANY}\nCREATE INDEX stars_by_name ON stars (name);`), people: [{ from: 'santiago', name: 'Ana', browser: false }] }),
      read: (r) => [['Rows read', num(rowsOf(r))], ['Answer after', ms(r.visits[0].ms)]],
      more: { title: 'How do I find that out for my own queries?', text: 'Put `EXPLAIN QUERY PLAN` in front of a query. If the answer says `SCAN`, it reads everything. If it says `SEARCH … USING INDEX`, it uses the list. D1 also tells you with every answer how many rows it has read, in `meta.rows_read`.' },
    },
    {
      title: 'A visitor who speaks SQL',
      text: `
This version of the search was written in a hurry. It puts the name that somebody typed **directly into the sentence**. It works for Vega.

Then come two more visitors. Somebody looks for *O'Hara's Star*, which exists. And somebody types a name that is not a name at all.`,
      files: { 'src/index.js': 'careless.js' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Everybody finds the star they asked for, and nobody finds anything else.',
        test: (r) => {
          const [vega, ohara, thief] = r.visits;
          if (/@/.test(thief.body)) return `The stranger received this: ${thief.body.slice(0, 120)}`;
          if (ohara.status !== 200) return `O'Hara's Star still breaks the page: ${ohara.error?.message ?? ohara.status}`;
          if (!/Hara/.test(ohara.body)) return 'O\'Hara\'s Star is in the catalog, and the page does not find it.';
          return /Vega/.test(vega.body) || 'Now Vega is missing.';
        },
        met: 'With `bind`, the sentence and the value travel separately. The database never reads what a visitor typed as an instruction. An apostrophe is just an apostrophe.',
      },
      hints: ['In the sentence, write a question mark where the value belongs: `WHERE name = ?`. Without quotes.', 'Then hand over the value: `.bind(name)`, before `.run()`.'],
      answer: { 'src/index.js': [["WHERE name = '${name}'`\n    ).run()", 'WHERE name = ?`\n    ).bind(name).run()']] },
      views: ['logs', 'journey'],
      scene: () => ({ zone: { ...zone, managed_rules: false }, resources: catalog(SECRET), people: [
        { from: 'santiago', name: 'Ana', path: find('Vega'), browser: false },
        { from: 'lima', name: 'Bruno', at: 1000, path: find("O'Hara's Star"), browser: false },
        { from: 'saopaulo', name: 'a stranger', at: 2000, path: find("' UNION SELECT email, note FROM members --"), browser: false },
      ] }),
      read: (r) => r.visits.map((v) => [v.who, v.status !== 200 ? 'an error' : /@/.test(v.body) ? 'the list of members!' : `${answer(v)?.length ?? 0} found`]),
      because: 'This is called SQL injection. It is one of the oldest holes on the web, and it is still found every week. The rule is simple: **never build a query out of text that came from outside.** Cloudflare’s firewall stops the crudest attempts before they reach you, and there is a lesson about that. We switched it off here. A seat belt is no reason to drive into walls.',
    },
  ],
  ends: {
    keep: 'D1 is a complete SQL database for questions about your data. It counts and charges the **rows it reads**. An [[index]] turns a search through everything into a look at the right page. And values from visitors go through `bind`, always.',
    use: ['Users, orders, articles, bookings, catalogs: things with relations between them.', 'One database for each customer. You can have thousands, and an unused one costs only its storage.'],
    not: ['Files and pictures. Keep only their names here.', 'More than 10 GB in one database. Split it, or use another database through [[Hyperdrive]].', 'Many writes per second to the same few rows. One database does one thing at a time.'],
    numbers: ['d1.scan', 'd1.price.read', 'd1.price.written', 'd1.price.storage', 'd1.index.write', 'd1.size', 'd1.travel'],
    real: {
      title: 'On your own account',
      say: 'Make a database, describe its tables in a file, and apply it. First on your computer, then for real with `--remote`.',
      files: [['terminal', 'npx wrangler d1 create catalog\nnpx wrangler d1 migrations create catalog stars\nnpx wrangler d1 migrations apply catalog --local\nnpx wrangler d1 migrations apply catalog --remote\nnpx wrangler d1 execute catalog --remote --command "SELECT count(*) FROM stars"']],
      after: 'If something goes wrong, `npx wrangler d1 time-travel restore` takes the database back to any minute of the last days [^d1.travel].',
    },
    connects: 'The database lives in one place, in Virginia. For somebody in Tokyo, every question is a trip around half the planet. The next lesson puts copies near them, and shows what that breaks.',
    ask: '/break-it Look at my D1 queries. Which of them scan a whole table, and what will that cost with a million users?',
  },
  recall: [
    { q: 'A query returns 3 rows and had to look at 50,000. What do you pay for?', options: ['3 rows, the result', '50,000 rows', '1 row, the query'], answer: 1, why: 'Rows read are what the database looked at. An index brings that number down.' },
    { q: 'Why is `WHERE name = ?` with `.bind(name)` better than putting the name into the text?', options: ['The query is shorter, and the database can read it more quickly', 'What a visitor types can never become part of the instruction', 'The database then keeps the answer and does not have to search again'], answer: 1, why: 'The value and the sentence stay separate. No input can change what the query does.' },
  ],
};
