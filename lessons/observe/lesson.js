import { avg, count, ms, num, usd } from '../kit.js';

const S = 1000;
/** Most members have a picture or two. Priya has been coming for six years. */
const MEMBERS = [['santiago', 'ana'], ['lisbon', 'rui'], ['berlin', 'greta'], ['tokyo', 'kenji'], ['newyork', 'mia'], ['london', 'omar'], ['lima', 'sofia'], ['madrid', 'carla'], ['sydney', 'ada'], ['mexico', 'bruno']];
const PICTURES = 44;
const SCHEMA = `CREATE TABLE stars (id INTEGER PRIMARY KEY, name TEXT);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 60) INSERT INTO stars SELECT i, printf('Star %02d', i) FROM n;
CREATE TABLE pictures (id INTEGER PRIMARY KEY, member TEXT, title TEXT, star INTEGER);
CREATE INDEX by_member ON pictures (member);
${MEMBERS.map(([, m], i) => `INSERT INTO pictures (member, title, star) VALUES ('${m}', 'First night', ${i + 1})${i % 3 === 0 ? `, ('${m}', 'Second night', ${i + 20})` : ''};`).join('\n')}
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${PICTURES}) INSERT INTO pictures (member, title, star) SELECT 'priya', printf('Night %d', i), i FROM n;`;

const evening = (visits) => (dice) => [
  ...Array.from({ length: visits }, (_, i) => { const [from, name] = MEMBERS[Math.floor(dice() * MEMBERS.length)]; return { from, name: name[0].toUpperCase() + name.slice(1), at: (i / visits) * 600 * S, path: `/gallery/${name}`, browser: false }; }),
  ...[100, 250, 420].map((t) => ({ from: 'mumbai', name: 'Priya', at: t * S, path: '/gallery/priya', browser: false })),
];
const scene = (visits = 297) => {
  const seen = []; // what is on Priya's screen
  const people = (dice) => evening(visits)(dice).map((x) => (x.name === 'Priya' ? { ...x, do: async (v) => void seen.push((await v.get(x.path)).text) } : x));
  return { zone: { warm: true }, resources: { d1: { gallery: { location: 'enam', schema: SCHEMA } } }, people, collect: () => ({ seen }) };
};
const p = (r, q) => { const l = r.visits.map((v) => v.ms).sort((a, b) => a - b); return l[Math.min(l.length - 1, Math.floor(q * l.length))]; };
const priyas = (r) => r.visits.filter((v) => v.who === 'Priya');
const queries = (v) => v.spans.flatMap((s) => s.queries ?? []).length;
const parsed = (l) => { try { const o = JSON.parse(l.text); return o && typeof o === 'object' ? o : null; } catch { return null; } };

/** 100 million requests a month, and about 2 KB of log for each. */
const MONTH = { requests: 100e6, kb: 2 };
const price = (share) => { const gb = (MONTH.requests * share * MONTH.kb) / 1e6; return Math.max(0, gb - 50) * 0.25 + Math.max(0, (gb * 7) / 30 - 10) * 0.1; };

export default {
  id: 'observe',
  files: { 'src/index.js': 'gallery.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'It is fast here',
      text: `
Priya writes from Mumbai: “The page with my pictures takes forever. It has been like this for months.”

Tomás opens his own page. It is there at once. He looks at the graph of the evening: 300 visits, no errors, and on average the page takes a third of a second. He writes back: “Everything looks normal here.”`,
      show: null,
      guess: {
        ask: 'What is going on?',
        options: ['Priya’s connection is bad', 'Priya really waits very long, and the average hides it', 'Priya has been unlucky once or twice'],
        right: 1,
        why: (r) => `Priya waits ${ms(avg(priyas(r).map((v) => v.ms)))}, every single time. But Priya is 3 visits out of ${r.visits.length}, and in an average, 3 visits disappear. Half of the visitors wait less than ${ms(p(r, 0.5))}. To see people like Priya, look at the line that 99 of 100 stay under. It is called [[p99]], and it is at ${ms(p(r, 0.99))}. **An average is a person who does not exist.**`,
      },
      views: ['spread', 'planet'],
      scene: () => scene(),
      read: (r) => [['On average', ms(avg(r.visits.map((v) => v.ms)))], ['Half wait less than', ms(p(r, 0.5))], ['99 of 100 wait less than', ms(p(r, 0.99))]],
    },
    {
      title: 'A note that helps',
      text: `
A graph tells you **that** something is wrong. To find out what it is, you have to read what the program has written down about one visit. With \`"observability": { "enabled": true }\`, Cloudflare keeps everything that your Worker writes with \`console.log\` for seven days [^logs.days].

Look at what this Worker writes: \`gallery done\`. Three hundred times. Now find Priya in it.

A useful note answers the questions that you will ask later. Who was it? How much was there to do? How long did it take? If you pass an object, you can search for each part of it.`,
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Each note says which member it was, how many pictures there were, and how many milliseconds it took.',
        test: (r) => {
          const v = priyas(r)[0];
          if (v.status !== 200) return `Priya gets an error: ${v.error?.message ?? v.status}`;
          const note = (v.logs ?? []).map(parsed).find(Boolean);
          if (!note) return 'Priya’s note is only a text. Give `console.log` an object: `console.log({ member })`.';
          const values = Object.values(note);
          if (!values.includes('priya')) return 'The note does not say who it was.';
          if (!values.includes(PICTURES)) return 'The note does not say how many pictures there were.';
          return values.some((x) => typeof x === 'number' && x !== PICTURES && x > 500 && x < 60_000) || 'The note does not say how long it took. Remember `Date.now()` at the beginning, and take it off at the end.';
        },
        met: 'Now you can ask: show me everything above one second, sorted by time. All of it is Priya. And next to the time stands the number of pictures: 44. Everybody else has one or two. That smells.',
      },
      hints: ['Right at the beginning: `const started = Date.now();`', '`console.log({ member, pictures: pictures.length, ms: Date.now() - started });`'],
      answer: { 'src/index.js': [["    const member = new URL", "    const started = Date.now();\n    const member = new URL"], ["console.log('gallery done');", 'console.log({ member, pictures: pictures.length, ms: Date.now() - started });']] },
      views: ['logs', 'spread'],
      scene: () => scene(),
      read: (r) => { const l = priyas(r)[0].logs?.at(-1)?.text ?? ''; return [['Priya’s note', l.length > 60 ? `${l.slice(0, 60)}…` : l]]; },
    },
    {
      title: 'Where the time goes',
      text: `
One visit, piece by piece, is called a [[trace]]. You do not have to write anything for it [^traces.beta]. Cloudflare records each call to a database or another server by itself.

Look at Priya’s journey. The same line again and again: a trip to the database, and back to Mumbai. The code asks for the pictures, and then, **for every picture**, for the name of its star. People call it the N+1 problem: one question for the list, and N more for its N lines.

Ask once.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Priya waits less than a second, and still sees the names of all the stars.',
        test: (r) => {
          const v = priyas(r)[0];
          if (v.status !== 200) return `Priya gets an error: ${v.error?.message ?? v.status}`;
          let list;
          try { list = JSON.parse(r.extra.seen[0]); } catch { return 'The answer should still be a list in JSON.'; }
          if (list.length !== PICTURES) return `Priya has ${PICTURES} pictures, and sees ${list.length}.`;
          if (!list.every((x) => Object.values(x).some((y) => /^Star \d\d$/.test(y)))) return 'The names of the stars are missing.';
          return v.ms < 1000 || `Priya still waits ${ms(v.ms)}, and the Worker still asks ${queries(v)} times.`;
        },
        met: 'One question instead of 45. The database had never been slow: each answer took less than a millisecond. The way there was long, and the code went 45 times.',
      },
      hints: ['SQL can put two tables together: `SELECT pictures.title, stars.name AS star FROM pictures JOIN stars ON stars.id = pictures.star WHERE member = ?`', 'With that, the whole loop can go.'],
      answer: { 'src/index.js': [
        ["'SELECT title, star FROM pictures WHERE member = ?'", "'SELECT pictures.title, stars.name AS star FROM pictures JOIN stars ON stars.id = pictures.star WHERE member = ?'"],
        ["    for (const picture of pictures) {\n      const star = await env.DB\n        .prepare('SELECT name FROM stars WHERE id = ?')\n        .bind(picture.star).first();\n      picture.star = star.name;\n    }\n\n", ''],
      ] },
      because: 'Notice what Tomás could not have found by looking at his own page. With two pictures, the mistake costs him a few milliseconds. **This kind of mistake grows with your most faithful visitors.**',
      views: ['journey', 'spread'],
      focus: (r) => priyas(r)[0].id,
      scene: () => scene(60),
      read: (r) => { const v = priyas(r)[0]; return [['Priya waits', ms(v.ms)], ['Questions to the database', num(queries(v))]]; },
    },
    {
      title: 'Do you keep everything?',
      text: `
The site grows to 100 million requests a month. Each of them writes about 2 KB. Somebody proposes to keep only a part: the setting is \`head_sampling_rate\`. With 0.1, Cloudflare throws dice at the beginning of each request, and writes down one in ten.

It is cheaper. What do you lose?`,
      show: ['wrangler.jsonc'], locked: true,
      knobs: [{ id: 'share', label: 'Write down', value: 1, options: [{ value: 1, label: 'all' }, { value: 0.1, label: '1 in 10' }, { value: 0.01, label: '1 in 100' }], file: 'wrangler.jsonc', at: /("head_sampling_rate": )[\d.]+/ }],
      break: {
        claim: 'When somebody like Priya complains, you find their visits in the logs.',
        broken: (r) => !priyas(r).some((v) => v.kept !== false),
        because: 'A sample is good for questions about **many**: is the site slower than yesterday? How many errors are there in a hundred? It is bad for questions about **one**: what happened to Priya at 20:14? Do the sum before you save. Here, keeping all the logs costs about $41 a month [^logs.price]. The traces are counted on top, and have a `head_sampling_rate` of their own. If it becomes too much, write shorter notes first.',
      },
      views: ['logs'],
      scene: () => ({ ...scene(), seed: 8 }),
      read: (r, k) => [['Written down', `${num(count(r.visits, (v) => v.kept !== false))} of ${num(r.visits.length)}`], ['Priya’s visits among them', `${count(priyas(r), (v) => v.kept !== false)} of 3`], ['Logs, a month', usd(price(k.share))]],
    },
    {
      title: 'What may wake you up?',
      text: 'Inés has had enough of finding out from emails. There should be an alarm. It rings on a phone, at night, and somebody gets up. There are four proposals.',
      show: null,
      choose: {
        ask: 'Which one do you take?',
        options: [
          { say: 'When more than 2 in 100 visitors have seen an error for five minutes', good: true, why: 'It speaks about visitors and not about machines. It waits long enough for a hiccup to pass. And when it rings, there is something to do. **An alarm is good if you are glad that you got up.**' },
          { say: 'At every error', why: 'On the internet, something always goes wrong: a train goes into a tunnel, a robot sends nonsense. After the third night, everybody switches the phone off. Then the real alarm comes, and nobody hears it.' },
          { say: 'When the processor of the server is above 80%', why: 'A busy server can be a happy one, and a bored one can be broken. The number is useful when you look for the reason. It does not tell you if anybody is suffering.' },
          { say: 'When the average is above 500 ms', why: 'You have just seen what an average hides. For Priya, this alarm would never have rung.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Look at the people who wait longest, and not at the average. Write notes that answer questions: who, how much, how long. Then let the trace show you where the time goes. Most slow pages do not compute too much. They travel too often.',
    use: ['`observability` in every Worker, from the first day. When you need it, it is too late to switch it on.', 'Analytics Engine, if you want to count things for months: `env.STATS.writeDataPoint(…)`.'],
    not: ['Passwords, tokens and private data in a log. Many people can read it.', 'Guessing. The trace is one click away.'],
    numbers: ['logs.days', 'logs.price', 'traces.beta'],
    real: {
      title: 'On your own account',
      say: 'Add this to the `wrangler.jsonc` of any of your Workers, and deploy it.',
      files: [['wrangler.jsonc', '{\n  // …\n  "observability": {\n    "enabled": true,\n    "traces": { "enabled": true }\n  }\n}'], ['terminal', '# Live, only what goes wrong\nnpx wrangler tail --status error\n\n# Live, everything with a certain word in it\nnpx wrangler tail --search priya']],
      after: 'In the dashboard, open your Worker and then Observability. Sort by the time that they took. The first line is your Priya.',
    },
    connects: 'You can find out now why something is slow. Next, something is not slow, but gone.',
    ask: '/on-call A member in Mumbai says the gallery takes seconds. Find out why, from the logs and the traces, before you look at the code.',
  },
  recall: [
    { q: 'The average is 90 ms, and people complain. What do you look at?', options: ['The average of each country alone', 'The slowest one in a hundred (p99)', 'The slowest one of all (max)'], answer: 1, why: 'A few very long waits disappear in an average.' },
    { q: 'A trace shows the same short query 60 times in a row. What is the cure?', options: ['A cache in front of the database', 'One query that asks for everything', 'A copy of the database nearby'], answer: 1, why: 'Each question is a trip. Ask once, with a JOIN or an IN.' },
  ],
};
