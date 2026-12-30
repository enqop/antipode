import { file, num, size, usd, KB } from '../kit.js';

const FROM = ['santiago', 'lima', 'newyork', 'madrid', 'berlin', 'tokyo'];
const PHOTO = 400 * KB;
const PHOTOS = 6;
const people = (n, dice, photo, page = ['/']) => Array.from({ length: n }, (_, i) => ({
  from: FROM[Math.floor(dice() * FROM.length)], at: i * 400, browser: false,
  do: async (v) => {
    for (const p of page) await v.get(p);
    await Promise.all(Array.from({ length: PHOTOS }, (_, j) => v.get(photo(j + 1))));
  },
}));
const photos = Object.fromEntries(Array.from({ length: PHOTOS }, (_, i) => [`${i + 1}.jpg`, file(PHOTO, 'image/jpeg', { headers: { 'cache-control': 'public, max-age=86400' } })]));
const DB = "CREATE TABLE evenings (day TEXT PRIMARY KEY, free INTEGER); INSERT INTO evenings VALUES ('Saturday', 12);";
const elsewhere = (visits) => ((visits * PHOTOS * PHOTO) / 1e9) * 0.09;

const RUN = 150; // so many visits are really made. The rest is multiplication.
const design = (how, visits) => ({
  zone: { warm: true, tiered: true, buckets: { 'photos.quieto.example': 'photos' } },
  resources: {
    r2: { photos: { location: 'enam', files: photos } }, d1: { quieto: { location: 'enam', schema: DB } },
    internet: { 'cdn.another-cloud.example': { at: 'edge', ms: 20 } },
  },
  assets: how === 'all' ? undefined : { '/index.html': '<h1>Quieto</h1> <span id="free"></span>' },
  people: (dice) => people(RUN, dice, how === 'all' ? (j) => `/photos/${j}.jpg` : how === 'lean' ? (j) => `https://photos.quieto.example/${j}.jpg` : () => '/index.html', how === 'all' ? ['/'] : ['/index.html', '/free']),
  month: visits / RUN,
  collect: () => ({ away: how === 'away' ? elsewhere(visits) : 0, visits }),
});
const VISITS = [100_000, 1e6, 20e6];
const visitsKnob = (value) => ({ id: 'visits', label: 'Visits a month', value, options: VISITS.map((v) => ({ value: v, label: v >= 1e6 ? `${v / 1e6} million` : num(v) })) });
const together = (r) => r.bill.total + r.extra.away;

const ROWS = 4000; // so many rows are really in the table. In truth, there are as many as there have been visits.
const LOOKS = 20;
const counter = (visits) => ({
  zone: { warm: true },
  resources: { d1: { quieto: { location: 'enam', schema: `CREATE TABLE visits (id INTEGER PRIMARY KEY, at INTEGER); WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${ROWS}) INSERT INTO visits (at) SELECT i FROM n; CREATE TABLE counters (name TEXT PRIMARY KEY, n INTEGER); INSERT INTO counters VALUES ('visits', ${ROWS});` } } },
  people: Array.from({ length: LOOKS }, (_, i) => ({ from: FROM[i % FROM.length], at: i * 3000, path: '/', browser: false })),
  month: {
    visits,
    // Over the month the table grows from nothing to `visits` rows. On average, half of them are there.
    adjust: (u) => (u['d1.read'] / LOOKS > ROWS / 2 ? { ...u, 'd1.read': (u['d1.read'] / ROWS) * (visits / 2) } : u),
  },
  collect: () => ({ visits }),
});
const fair = (visits) => 5 * (visits / 100_000); // what "as fast as the visitors" would mean

export default {
  id: 'bill',
  files: { 'src/index.js': 'lean.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Guess the bill',
      text: `
This is the website, the way we have built it over the last weeks. Each visit loads a page and six photos, and asks how many seats are free. A million visits a month means 2.4 terabytes of photos.

Tomás has asked around. For the same thing, other people have quoted him between $60 and $400 a month.`,
      show: ['src/index.js', 'wrangler.jsonc'],
      guess: {
        ask: 'What does Cloudflare charge for this month?',
        options: ['About $5', 'About $60', 'About $200'],
        right: 0,
        why: (r) => `${usd(r.bill.total)}, and that is the paid plan itself. Everything else stays inside of what the plan includes. Files that are uploaded with the Worker cost nothing [^workers.assets.free]. Photos that leave from R2 cost nothing [^r2.price.egress]. The Worker is only asked once per visit. **It is cheap because most of the work is not done at all.**`,
      },
      views: ['bill', 'planet'],
      scene: () => design('lean', 1e6),
      read: (r) => [['Visits', num(r.extra.visits)], ['Photos sent', size(r.extra.visits * PHOTOS * PHOTO)], ['The bill', usd(r.bill.total)]],
    },
    {
      title: 'Three designs',
      text: `
The same site can be built in many ways. For the visitors, these three look the same:

- **One Worker for everything.** It makes the page and hands out each photo.
- **As little as possible.** Static files, a cache in front of the photos, and the Worker for one question.
- **Photos elsewhere.** Like the second one, but the photos stay with another cloud provider, who charges the usual 9 cents for each gigabyte that leaves.

Which of them would you still like when the site has become famous?`,
      files: { 'all.js': 'all.js', 'away.js': 'away.js' }, show: null,
      knobs: [
        { id: 'how', label: 'The design', value: 'all', options: [{ value: 'all', label: 'one Worker for everything' }, { value: 'lean', label: 'as little as possible' }, { value: 'away', label: 'photos elsewhere' }] },
        visitsKnob(1e6),
      ],
      goal: {
        say: 'With 20 million visits a month, everything together costs less than $20.',
        test: (r) => (r.extra.visits < 20e6 ? `With ${num(r.extra.visits)} visits it costs ${usd(together(r))}. Now make the site famous.` : together(r) < 20 || `It costs ${usd(together(r))}.`),
        met: 'Look at which line is the longest in each design. With one Worker for everything, it is the number of questions. With the photos elsewhere, it is the distance between two companies.',
      },
      because: 'None of the three is wrong. With a million visits, the first two cost the same, and the first one is simpler. **Choose the simple one, but know which line will grow.**',
      views: ['bill', 'planet'],
      scene: ({ k, files }) => ({ ...design(k.how, k.visits), files: { ...files, 'src/index.js': k.how === 'all' ? files['all.js'] : files['src/index.js'] } }),
      read: (r) => [['Cloudflare', usd(r.bill.total)], ['The other provider', usd(r.extra.away)], ['Together', usd(together(r))]],
    },
    {
      title: 'A small joy',
      text: `
Bruno has built something for the front page: “You are visitor number 48,212.” It is seven lines of code, and it works. With 100,000 visitors a month, the bill is still $5.

Then a newspaper writes about the comet.`,
      files: { 'src/index.js': 'counter.js', 'all.js': null, 'away.js': null }, show: ['src/index.js'], locked: true,
      knobs: [{ id: 'visits', label: 'Visits a month', value: 100_000, options: [100_000, 300_000, 1e6, 3e6].map((v) => ({ value: v, label: v >= 1e6 ? `${v / 1e6} million` : num(v) })) }],
      break: {
        claim: 'With ten times as many visitors, the bill is at most ten times as high.',
        broken: (r) => r.bill.total > fair(r.extra.visits) * 1.2,
        because: '`COUNT(*)` counts. It goes through every row of the table, every time, and D1 charges for each row that it reads [^d1.price.read]. More visitors means more questions, **and** more rows for each question. So with ten times the visitors, it reads a hundred times as much. This kind of mistake is invisible in the test, cheap in the first month, and on the front page of your bill in the fourth.',
      },
      views: ['bill', 'answers'],
      scene: ({ k }) => counter(k.visits),
      read: (r) => { const l = r.bill.lines.find((x) => x.meter === 'd1.read'); return [['Rows read in a month', num(l.used)], ['The bill', usd(r.bill.total)], ['If it grew as fast as the visitors', usd(fair(r.extra.visits))]]; },
    },
    {
      title: 'Read the longest line',
      text: `
A million visitors. The bill has one long line, and it says “D1: rows read”. That already tells you where to look: a query that reads much more than it returns.

People do not want you to count. They want to know the number. So remember the number.

There is already a table for it: \`counters\`, with a \`name\` and an \`n\`. It has one row, with the name \`visits\`.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'The month costs less than $10, and every visitor still gets a number of their own, one higher than the last.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status !== 200);
          if (bad) return `Somebody gets an error: ${bad.error?.message ?? bad.status}`;
          const numbers = r.visits.map((v) => Number(/(\d+)\D*$/.exec(v.body)?.[1]));
          if (numbers.some(Number.isNaN)) return 'There is no number in the answer any more.';
          if (numbers.some((n, i) => i && n !== numbers[i - 1] + 1)) return `The numbers do not go up by one: ${numbers.slice(0, 4).join(', ')}…`;
          return r.bill.total < 10 || `It still costs ${usd(r.bill.total)}. Is there still something that counts?`;
        },
        met: 'One row read and one row written, whether you have a hundred visitors or a hundred million. Most of the time, saving money is the same as saving work.',
      },
      hints: ['One sentence can change a number and tell you the new one: `UPDATE … SET n = n + 1 … RETURNING n`.', "`const { n } = await env.DB.prepare(\"UPDATE counters SET n = n + 1 WHERE name = 'visits' RETURNING n\").first();` and nothing else."],
      answer: { 'src/index.js': [["    await env.DB.prepare('INSERT INTO visits (at) VALUES (?)').bind(Date.now()).run();\n    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM visits').first();", "    const { n } = await env.DB.prepare(\"UPDATE counters SET n = n + 1 WHERE name = 'visits' RETURNING n\").first();"]] },
      views: ['bill', 'answers'],
      scene: () => counter(1e6),
      read: (r) => [['Rows read, per visit', num((r.bill.lines.find((l) => l.meter === 'd1.read')?.used ?? 0) / 1e6)], ['The bill', usd(r.bill.total)]],
    },
    {
      title: 'So that nobody wakes up poor',
      text: `
Mistakes happen, and so do attacks. A program that calls itself in a circle can run for a whole weekend. What do you do before you go live?`,
      show: null,
      choose: {
        ask: 'Which one do you set up first?',
        options: [
          { say: 'An email when everything together costs more than, let us say, $20', good: true, why: 'It takes two minutes, covers every product, and breaks nothing [^spend.alert]. Then think about the next one: a spending limit for Workers and Durable Objects really stops them [^spend.limit]. For a hobby, that is right. For a shop on the day before Christmas, a closed door may be more expensive than the bill.' },
          { say: 'A spending limit for Workers, so that it can never cost more', why: 'Useful, but read what it covers: only Workers, or only Durable Objects. The counter from before would have gone on, because it was D1 that cost money. And when the limit is reached, your site is gone.' },
          { say: 'A strict rate limit for all visitors', why: 'It protects from one person who asks too much. It does not protect from your own code, or from 50,000 real visitors.' },
          { say: 'Nothing. We look at the bill every month.', why: 'A month is a long time. The counter would have cost thousands of dollars by then.' },
        ],
      },
    },
    {
      title: 'When is it the wrong place?',
      text: 'Somebody who only knows a hammer sees nails everywhere. You know the tool well now. So be honest: for what would you use it, and for what would you look elsewhere first?',
      show: null,
      sort: {
        bins: [['yes', 'Fits well'], ['no', 'Look elsewhere first']],
        items: [
          { say: 'A website that is quiet for weeks, and then is on television', best: 'yes', why: { yes: 'You pay for what is used, and nobody has to add servers in the evening.', no: 'With servers of your own, you would pay for the television evening on all the quiet days.' } },
          { say: 'Large files that many people download', best: 'yes', why: { yes: 'What leaves from R2 costs nothing. This is the largest difference between the bills.', no: 'With most others, you pay for each gigabyte that leaves.' } },
          { say: 'Computing for six hours on one picture', best: 'no', why: { no: 'A Worker is made for short work. If a machine is busy day and night, it is usually cheaper to rent it.', yes: 'A Worker may compute for five minutes at most. Containers can go on for longer, but a machine that never rests is cheaper elsewhere.' } },
          { say: 'An API for an app with users everywhere', best: 'yes', why: { yes: 'It runs close to all of them, and there is only one thing to deploy.', no: 'Elsewhere you would choose a region, and the rest of the world would wait.' } },
          { say: 'A company database with 3 TB, and reports over all of it', best: 'no', why: { no: 'One D1 database holds 10 GB. Keep it in Postgres, and use Hyperdrive to ask it from a Worker.', yes: 'One D1 database holds 10 GB. You could cut the data into 300 pieces, but reports over all of it would become very hard.' } },
          { say: 'A program from 2009 that needs its own Windows', best: 'no', why: { no: 'Leave it where it is. But a tunnel and Access in front of it are a good idea.', yes: 'Neither Workers nor containers run Windows programs. What fits is a tunnel to the machine that runs it.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'The cheapest request is the one that nobody has to answer. Let files be files, put a cache in front, and use the Worker for the questions that need thinking. Read the longest line of your bill, and ask which line of code it comes from. And watch out for work that grows with the visitors **and** with the data.',
    use: ['The free plan, as long as you learn. When something is used up, it stops, and costs nothing.', 'A budget alert, on the first day of the paid plan.'],
    not: ['Optimizing cents. An hour of your time costs more than a year of the paid plan.', 'Comparing only the price of computing. Ask what it costs when data leaves.'],
    numbers: ['workers.price.base', 'workers.price.requests', 'workers.assets.free', 'r2.price.egress', 'd1.price.read', 'spend.limit', 'spend.alert'],
    real: {
      title: 'On your own account',
      say: 'Every answer of D1 tells you how many rows it has read. Write it down, and you will find your own “small joy”.',
      files: [['src/index.js', "const { results, meta } = await env.DB.prepare(sql).all();\nif (meta.rows_read > 1000) {\n  console.warn({ sql, read: meta.rows_read, returned: results.length });\n}"], ['terminal', '# Which queries read the most?\nnpx wrangler d1 insights quieto --sort-type=sum --sort-by=reads --limit=5']],
      after: 'If a query reads a thousand times more rows than it returns, it needs an index, or it should not be asked at all.',
    },
    connects: 'You know what each part does, how it breaks, and what it costs. There is one evening left.',
    ask: '/architect Read my wrangler.jsonc and my code. What would a month cost with 100,000 and with 10 million visits? Which line grows fastest?',
  },
  recall: [
    { q: 'What is the most expensive part of a site with many photos, with most providers?', options: ['Storing them', 'Sending them out', 'Resizing them'], answer: 1, why: 'It is called egress. R2 does not charge for it.' },
    { q: 'A bill grows a hundredfold when the visitors grow tenfold. What do you look for?', options: ['A cache that keeps the pages for too long', 'A query that reads all the data for every visitor', 'A visitor who comes back every minute'], answer: 1, why: 'More visitors times more rows.' },
  ],
};
