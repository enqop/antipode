// Three conversations with Claude Code, to show what the skills are for. The words
// are written in advance. The numbers are not: the planet works them out each time.

const ms = (n) => (n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(1)} seconds`);
const from = (r, name) => r.visits.find((v) => v.who === name);
const ok = (r) => r.visits.filter((v) => v.status === 200).length;
const cost = (r) => `${Math.round(r.bill.total).toLocaleString('en-US')} dollars`;
const settings = (name, more) => `{
  "name": "${name}",
  "main": "src/index.js",
  "compatibility_date": "2026-12-01",
  "d1_databases": [{ "binding": "DB", "database_name": "${name}", "database_id": "…" }]${more ?? ''}
}`;

const SLOW = `export default {
  async fetch(request, env) {
    const shop = await env.DB.prepare('SELECT * FROM shops WHERE id = 1').first();
    const menu = await env.DB.prepare('SELECT * FROM dishes WHERE shop = 1').all();
    const open = await env.DB.prepare('SELECT * FROM hours WHERE shop = 1').all();
    const news = await env.DB.prepare('SELECT * FROM news WHERE shop = 1').all();
    return Response.json({ shop, menu: menu.results, open: open.results, news: news.results });
  },
};`;
const FAST = `export default {
  async fetch(request, env) {
    const ask = (sql) => env.DB.prepare(sql);
    const [shop, menu, open, news] = await env.DB.batch([
      ask('SELECT * FROM shops WHERE id = 1'),
      ask('SELECT * FROM dishes WHERE shop = 1'),
      ask('SELECT * FROM hours WHERE shop = 1'),
      ask('SELECT * FROM news WHERE shop = 1'),
    ]);
    return Response.json({ shop: shop.results[0], menu: menu.results, open: open.results, news: news.results });
  },
};`;

const BOOK = `export default {
  async fetch(request, env) {
    const { left } = await env.DB.prepare('SELECT left FROM evening').first();
    if (left < 1) return new Response('Sold out', { status: 409 });
    await env.DB.prepare('UPDATE evening SET left = ?').bind(left - 1).run();
    return new Response('You have a seat');
  },
};`;
const BOOKED = `export default {
  async fetch(request, env) {
    const { meta } = await env.DB.prepare('UPDATE evening SET left = left - 1 WHERE left > 0').run();
    if (!meta.changes) return new Response('Sold out', { status: 409 });
    return new Response('You have a seat');
  },
};`;

const COUNT = `export default {
  async fetch(request, env) {
    const { n } = await env.DB.prepare("SELECT count(*) AS n FROM likes WHERE photo = 'carina'").first();
    return new Response(\`\${n} people like this photo\`);
  },
};`;
const INDEX = 'CREATE TABLE likes (photo TEXT, who TEXT);\nWITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 40000)\nINSERT INTO likes SELECT \'photo-\' || (i % 400), \'fan-\' || i FROM n;\nUPDATE likes SET photo = \'carina\' WHERE photo = \'photo-7\';';

export const talks = [
  {
    id: 'mentor', tab: 'Understand something', skill: 'mentor',
    picture: (r) => ({ bars: r.visits.map((v) => [`${v.who}, ${v.who === 'Ana' ? 'Berlin' : 'Sydney'}`, v.ms, ms(v.ms)]) }),
    files: {
      'src/index.js': SLOW, 'wrangler.jsonc': settings('trattoria'),
      'schema.sql': 'CREATE TABLE shops (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE dishes (shop INT, name TEXT);\nCREATE TABLE hours (shop INT, day TEXT);\nCREATE TABLE news (shop INT, text TEXT);\nINSERT INTO shops VALUES (1, \'Trattoria\');',
      'night.txt': 'the database stands in Western Europe\nthere is no server\nat 1s, Ana from Berlin opens /\nat 3s, Bruno from Sydney opens /',
    },
    moves: [
      { you: 'My page is fast here in Berlin. A friend in Sydney says that it is slow. Why?' },
      {
        say: () => 'Let us look at it together. I have put your Worker on the planet, and I will let one person in Berlin and one in Sydney open the page. Before I do: where do you think the time goes?',
        guess: { options: ['My code computes for too long', 'The way from Sydney to the next city of Cloudflare', 'The way between my code and the database'], right: 2 },
      },
      { run: 'lenticular run . --say "Ana from Berlin opens /" --say "Bruno from Sydney opens /"', in: {} },
      { say: (r) => `Berlin waits ${ms(from(r, 'Ana').ms)}, and Sydney ${ms(from(r, 'Bruno').ms)}. Your code runs next to Bruno, in Sydney, and needs hardly any time there. But it asks the database four questions, **one after the other**, and the database is in Western Europe. That is four journeys around half of the planet.` },
      { say: () => 'The questions do not need each other. So they can travel together, in one envelope:', change: { 'src/index.js': FAST } },
      { run: 'lenticular run .  # the same two people', in: { 'src/index.js': FAST } },
      { say: (r, before) => `Sydney waits ${ms(from(r, 'Bruno').ms)} now, and not ${ms(from(before, 'Bruno').ms)}. Nothing has become faster. It only travels less often. Look at your other pages with this question: **how often does it go there and back, for one visit?**` },
      { you: 'And could the data be closer to Sydney?' },
      { say: () => 'Yes, as a copy that is a little behind. Whether that is a good idea depends on one thing: what happens if somebody sees the menu of a minute ago? Think about it, and then the lesson [Copies that lag behind](#replicas) is ten minutes well spent.' },
    ],
  },
  {
    id: 'break', tab: 'Break something', skill: 'break-it',
    picture: (r) => ({ dots: r.visits.map((v) => v.status === 200), fit: 10, say: `${ok(r)} people with a seat, and ten seats` }),
    files: { 'src/index.js': BOOK, 'wrangler.jsonc': settings('evening'), 'schema.sql': 'CREATE TABLE evening (left INTEGER);\nINSERT INTO evening VALUES (10);', 'night.txt': 'the database stands in Eastern North America\nthere is no server\n0s to 1s, 30 people from everywhere post {"seats": 1} to /' },
    moves: [
      { you: 'There are ten seats. Can it happen that I sell more?' },
      { say: () => 'The code first asks if there is a seat, and then takes one. In your tests that always works, because you come alone. So I will let thirty people press the button within one second.' },
      { run: 'lenticular run . --say "0s to 1s, 30 people from everywhere post {\\"seats\\": 1} to /"', in: {} },
      { say: (r) => `**${ok(r)} people have a seat. There are ten.** Between the question and the answer of one visitor, others have asked as well, and for all of them there was still a seat. It needs no attack and no mistake of anybody. It happens on the evening when you are successful.` },
      { say: () => 'The smallest change: do not ask first. Take a seat only if there is one, in a single sentence, and look afterwards if you got it.', change: { 'src/index.js': BOOKED } },
      { run: 'lenticular run .  # the same second again', in: { 'src/index.js': BOOKED } },
      { say: (r) => `${ok(r)} have a seat, ${r.visits.length - ok(r)} got a clear no. **What I have not solved:** if the answer gets lost and somebody presses the button again, they have two seats. For that, each wish needs a number of its own. And I have only looked at this one button, not at who can see the list of guests. Shall I write the change into your file?` },
    ],
  },
  {
    id: 'architect', tab: 'Decide something', skill: 'architect',
    picture: (r) => ({ bars: [['The paid plan', r.bill.base, `$${r.bill.base}`], ...r.bill.lines.filter((l) => l.meter === 'd1.read').map((l) => [l.name, l.cost, `$${Math.round(l.cost)}`])] }),
    files: { 'src/index.js': COUNT, 'wrangler.jsonc': settings('likes'), 'schema.sql': INDEX, 'night.txt': 'there is no server\n20 people from everywhere open /\na month has 10 million visits' },
    moves: [
      { you: 'We show under each photo how many people like it. What does that cost with ten million visits a month?' },
      { say: () => 'It depends on how many rows the database looks at, and not on how many it gives back. I take your table with 40,000 likes, and let some people come.' },
      { run: 'lenticular run . --say "20 people from everywhere open /" --say "a month has 10 million visits"', in: {} },
      { say: (r) => `**About ${cost(r)} a month.** Nearly all of it is one line on the bill: rows read. To count the likes of one photo, the database reads all 40,000, each time. And with twice as many likes, it is twice as much.` },
      { say: () => 'With an index, it only looks at the likes of this photo:', change: { 'schema.sql': `${INDEX}\nCREATE INDEX likes_photo ON likes (photo);` } },
      { run: 'lenticular run .  # the same month', in: { 'schema.sql': `${INDEX}\nCREATE INDEX likes_photo ON likes (photo);` } },
      { say: (r, before) => `About ${cost(r)}, and not ${cost(before)}. I would do this today, because it is one line. **When I would choose again:** if a photo gets a hundred thousand likes, counting them each time is too much, even with an index. Then keep the number itself, and add one to it with each like. If it may be a minute old, a cache does the same with less work.` },
    ],
  },
];
