import { ms, avg, max, oneEach } from '../kit.js';

const PLACES = ['newyork', 'chicago', 'lima', 'london', 'berlin', 'lagos', 'mumbai', 'singapore', 'tokyo', 'sydney'];
const schema = `
CREATE TABLE observations (id INTEGER PRIMARY KEY, next INTEGER);
INSERT INTO observations SELECT value, value + 1 FROM generate_series(1, 50);
CREATE TABLE nights (id INTEGER PRIMARY KEY, sky TEXT);
CREATE TABLE photos (id INTEGER PRIMARY KEY, night INTEGER, name TEXT);
CREATE TABLE people (id INTEGER PRIMARY KEY, night INTEGER, name TEXT);
CREATE TABLE notes (id INTEGER PRIMARY KEY, night INTEGER, text TEXT);
INSERT INTO nights VALUES (1,'cloudy'),(2,'clear'),(3,'clear');
INSERT INTO photos(night, name) VALUES (3,'carina'),(3,'comet'),(2,'moon');
INSERT INTO people(night, name) VALUES (3,'Inés'),(3,'Tomás'),(3,'Aiko');
INSERT INTO notes(night, text) VALUES (3,'Seeing 0.6'),(3,'Wind from the west');
`.replace("SELECT value, value + 1 FROM generate_series(1, 50)", "WITH RECURSIVE s(value) AS (SELECT 1 UNION ALL SELECT value + 1 FROM s WHERE value < 50) SELECT value, value + 1 FROM s");
const base = { zone: { warm: true }, resources: { d1: { nights: { location: 'enam', schema } } } };
/** The first visit starts the Workers. The second is what people feel. */
const twice = (path) => [...oneEach(PLACES, { path, browser: false }), ...oneEach(PLACES, { path, browser: false }).map((p) => ({ ...p, at: 9000 }))];
const second = (r) => r.visits.filter((v) => v.start >= 9000);

export default {
  id: 'placement',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'A conversation across the ocean',
      text: `
The observatory keeps its records in a database in Virginia, on the east coast of the United States. A page about one observation needs five questions, and each question needs the answer to the one before. So they cannot be asked at the same time.

The Worker runs in the city of the visitor. That was a good thing until now.`,
      show: ['src/index.js'],
      guess: {
        ask: 'Somebody in Tokyo opens the page. How often does something cross the Pacific?',
        options: ['Once there and once back', 'Five times there and five times back', 'Never. The Worker is in Tokyo.'],
        right: 1,
        why: (r) => `The Worker in Tokyo has a conversation with Virginia, and every sentence takes a round trip. The visitor waits ${ms(second(r).find((v) => v.from === 'tokyo').ms)}. **The code is close to the person and far away from the data.**`,
      },
      views: ['journey', 'planet'],
      focus: (r) => second(r).find((v) => v.from === 'tokyo').id,
      scene: () => ({ ...base, people: twice('/?questions=5') }),
      read: (r) => [['Tokyo', ms(second(r).find((v) => v.from === 'tokyo').ms)], ['New York', ms(second(r).find((v) => v.from === 'newyork').ms)]],
    },
    {
      title: 'Move the code to the data',
      text: `
What if the Worker did not run in Tokyo, but in Virginia, next to the database? Then the visitor’s question crosses the ocean once, the conversation takes place in one building, and the finished page comes back.

Cloudflare calls this [[smart placement]]. It watches where your Worker spends its time, and moves it if that is faster. Try both, with few and with many questions.`,
      show: ['src/index.js'],
      knobs: [
        { id: 'where', label: 'The Worker runs', value: 'visitor', options: [{ value: 'visitor', label: 'near the visitor' }, { value: 'data', label: 'near the data' }] },
        { id: 'n', label: 'Questions', min: 0, max: 10, value: 5 },
      ],
      views: ['planet', 'journey'],
      focus: (r) => second(r).find((v) => v.from === 'tokyo').id,
      scene: ({ k, files }) => ({ ...base, files: { ...files, 'wrangler.jsonc': k.where === 'data' ? files['wrangler.jsonc'].replace('"main"', '"placement": { "mode": "smart" },\n  "main"') : files['wrangler.jsonc'] }, people: twice(`/?questions=${k.n}`) }),
      read: (r) => { const w = second(r).map((v) => v.ms); return [['Average', ms(avg(w))], ['Slowest', ms(max(w))]]; },
      after: (r, k) => (k.n === 0 ? 'Without any question to the database, being near the visitor is best, and moving the Worker away is a loss.' : k.n === 1 ? 'With one question it makes no difference. One round trip has to cross the ocean, and it does not matter who makes it.' : `With ${k.n} questions, the Worker near the visitor crosses the ocean ${k.n} times. Near the data, it is always once.`),
    },
    {
      title: 'Write it down',
      text: `
The place is not something in the code. It is a line in \`wrangler.jsonc\`, the file that describes your Worker. Add it, and leave everything else as it is:

\`"placement": { "mode": "smart" }\`

Take care of the comma between two entries.`,
      open: ['wrangler.jsonc'],
      show: ['wrangler.jsonc', 'src/index.js'],
      goal: {
        say: 'With five questions, nobody waits longer than 450 milliseconds.',
        test: (r) => { const w = max(second(r).map((v) => v.ms)); return w <= 450 || `Somebody still waits ${ms(w)}.`; },
        met: 'One line, and the code did not change.',
      },
      hints: ['It can stand anywhere between the outer brackets, for example below `"main"`.', 'The line before it needs a comma at its end, and so does this one, if something follows.'],
      answer: { 'wrangler.jsonc': [['  "compatibility_date": "2026-12-01",\n', '  "compatibility_date": "2026-12-01",\n  "placement": { "mode": "smart" },\n']] },
      views: ['planet', 'journey'],
      scene: () => ({ ...base, people: twice('/?questions=5') }),
      read: (r) => { const w = second(r).map((v) => v.ms); return [['Average', ms(avg(w))], ['Slowest', ms(max(w))]]; },
      after: 'If you know where your data is, you can also name the place yourself: `"placement": { "region": "aws:us-east-1" }`.',
    },
    {
      title: 'Or say it all at once',
      text: `
There is another way out, and it is often the better one: talk less.

This page also asks several questions. But they do not depend on each other: the weather, the photos, the people and the notes of one night. [[D1]] lets you hand over a whole list of questions in one trip:

\`const [a, b] = await env.DB.batch([ question1, question2 ]);\`

Each result has a list called \`results\`.`,
      files: { 'src/index.js': 'batch.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js'],
      show: ['src/index.js'],
      goal: {
        say: 'The same page with a single trip to the database, while the Worker stays near the visitor.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status !== 200);
          if (bad) return `The Worker failed: ${bad.error?.message}`;
          let j;
          try { j = JSON.parse(r.visits[0].body); } catch { return 'The answer is not JSON any more.'; }
          if (j.sky !== 'clear' || j.photos !== 2 || j.people !== 3 || j.notes !== 2) return `The answer is wrong: ${r.visits[0].body}`;
          const trips = max(r.visits.map((v) => v.spans.filter((s) => s.kind === 'd1').length));
          return trips === 1 || `There are still ${trips} trips.`;
        },
        met: 'One trip there, one trip back. The database answers all four one after the other, but they wait for each other in the same building and not across an ocean. And they belong together: if one of them fails, none of them is kept.',
      },
      hints: ['A question without `.first()` or `.all()` at the end is only prepared, and not asked yet. That is what `batch` wants.', 'With `batch`, every answer is a list. The weather is `weather.results[0].sky`.'],
      answer: { 'src/index.js': [[`    const weather = await env.DB
      .prepare('SELECT sky FROM nights WHERE id = ?').bind(night).first();
    const photos = await env.DB
      .prepare('SELECT name FROM photos WHERE night = ?').bind(night).all();
    const people = await env.DB
      .prepare('SELECT name FROM people WHERE night = ?').bind(night).all();
    const notes = await env.DB
      .prepare('SELECT text FROM notes WHERE night = ?').bind(night).all();
`, `    const [weather, photos, people, notes] = await env.DB.batch([
      env.DB.prepare('SELECT sky FROM nights WHERE id = ?').bind(night),
      env.DB.prepare('SELECT name FROM photos WHERE night = ?').bind(night),
      env.DB.prepare('SELECT name FROM people WHERE night = ?').bind(night),
      env.DB.prepare('SELECT text FROM notes WHERE night = ?').bind(night),
    ]);
`], ['sky: weather.sky,', 'sky: weather.results[0].sky,']] },
      views: ['journey', 'planet', 'logs'],
      focus: (r) => second(r).find((v) => v.from === 'tokyo').id,
      scene: () => ({ ...base, people: twice('/') }),
      read: (r) => { const w = second(r).map((v) => v.ms); return [['Average', ms(avg(w))], ['Slowest', ms(max(w))]]; },
    },
    {
      title: 'Which one, when?',
      text: 'Four Workers of the observatory. Three of them talk to the database in Virginia.',
      choose: {
        ask: 'For which of them would you turn on Smart Placement?',
        options: [
          { say: 'A page that asks the database eight questions, each depending on the last', good: true, why: 'Eight trips become one.' },
          { say: 'A Worker that redirects visitors to the page in their language', why: 'It needs no data at all. Keep it near the visitor.' },
          { say: 'A search that asks the database one question', good: 'almost', why: 'It makes no difference. One trip has to be made in any case.' },
          { say: 'A Worker that answers most visitors from [[KV]] and rarely asks the database', why: 'KV is fast near the visitor. If you moved the Worker, the many would pay for the few. You could split it into two Workers: one in front, one near the data.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Every page is a conversation between three: the visitor, the code and the data. Count who talks more. If the code asks the data several times, put the **code near the data**, or ask everything in one trip.',
    use: ['Smart Placement, when a request needs two or more trips to one place, one after the other.', '`batch`, when the questions do not depend on each other.'],
    not: ['Workers that mostly answer by themselves, from KV or from a cache.'],
    connects: 'In the lesson about [[Durable Object|Durable Objects]] you see a third way: put the code and the data into the same small box, so that there is no conversation over a distance at all.',
    real: { title: 'On your own account', say: 'Smart Placement needs steady traffic from several places, and up to 15 minutes, before it can decide. With little traffic it does nothing. The answer tells you what it chose, in the header `cf-placement`: `remote-IAD` means that your program ran near Washington. [How it decides](https://developers.cloudflare.com/workers/configuration/placement/).' },
    ask: '/in-my-code Count the round trips that my Worker makes for one request, and tell me which could go away',
  },
  recall: [
    { q: 'A Worker asks a far database four questions, one after the other. Where should it run?', options: ['Near the visitor', 'Near the database', 'It does not matter'], answer: 1, why: 'Four trips over the ocean become one.' },
    { q: 'And if it asks only one question?', options: ['Near the visitor, that is always faster', 'Near the database, that is always faster', 'It makes hardly any difference'], answer: 2, why: 'One trip is needed in both cases.' },
  ],
};
