import { ms, avg, count, usd } from '../kit.js';

const zone = { warm: true };
const CITIES = ['santiago', 'newyork', 'london', 'berlin', 'mumbai', 'tokyo', 'sydney', 'lagos'];
const STORES = [{ value: 'kv', label: 'KV' }, { value: 'd1', label: 'D1' }, { value: 'object', label: 'Durable Object' }];
const knob = (id, label, value) => ({ id, label, value, options: STORES, file: 'src/index.js', at: new RegExp(`(${id}: ')[^']+`) });
const sold = (r) => count(r.visits, (v) => v.method === 'POST' && v.body.includes('true'));
const pages = (r) => r.visits.filter((v) => v.method === 'GET' && v.start > 5000);

export default {
  id: 'which-store',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Eight things, four shelves',
      text: `
You know the stores now. In real projects the hard question is not how to use them but **which one**. Four questions help nearly always:

- Is it a **file**, or a fact?
- Do you look it up by its **name**, or do you want to search and sort?
- Is it a problem if somebody sees an **old** value for a minute?
- Do many people **change** the same thing at the same moment?

Try it with eight things from the observatory. There is no penalty for a wrong choice. The reasons are the interesting part.`,
      show: null,
      sort: {
        bins: [['kv', 'KV'], ['r2', 'R2'], ['d1', 'D1'], ['object', 'Durable Object']],
        items: [
          { say: 'Raw pictures from the telescope, 60 MB each', best: 'r2', why: { r2: 'Large files that others download. R2 was made for this, and sending them out is free.', kv: 'A value in KV can have 25 MB at most, and storage costs far more than in R2.', d1: 'Databases are made for facts. Keep the **name** of the file here and the file in R2.', object: 'Each object has 10 GB, and every download would pass through one place.' } },
          { say: '“Dome open tonight”, on every page', best: 'kv', why: { kv: 'Read all the time, changed once a night, and a minute of delay hurts nobody.', r2: 'It would work. But every page would wait for a bucket somewhere far away.', d1: 'Works, but every page view asks a database in one place. For one sentence.', object: 'All page views of the world would stand in line at one desk.' } },
          { say: 'Which hours of the telescope are booked', best: 'object', also: { d1: 'If the table says `UNIQUE` and the rules are simple, the database refuses the second booking. Take the object when the rules grow.' }, why: { object: 'Two people may want the same hour at the same moment. One place decides.', kv: 'Both would see that the hour is free. You have seen what happens then.', r2: 'It has no way to look and decide in one step for many people.' } },
          { say: 'The catalog of 200,000 stars', best: 'd1', why: { d1: 'You want to search, sort and count. That is what SQL is for. Do not forget the index.', kv: 'You could look up a star by its name. “All bright stars in Carina” is impossible.', r2: 'As a file, yes. But you would have to read all of it for every question.', object: 'It has SQL inside, so it could. But nothing here has to be decided by one place.' } },
          { say: 'Who is watching the live view right now', best: 'object', why: { object: 'The open lines come together in the object. It simply counts them.', kv: 'It changes every second. KV takes one write per second for each name, and shows it a minute later.', d1: 'A write for everybody who comes and goes. It is possible, slow and expensive.', r2: 'A file for something that changes every second? No.' } },
          { say: 'Texts of the website in twelve languages', best: 'kv', also: { d1: 'Take it if the editors want to search in them. Then put KV or a cache in front.' }, why: { kv: 'Read with every page, by name, and changed rarely.', r2: 'Possible as twelve files. Then put a cache in front. If they come with your code, make them [[static asset]]s, which are free.', object: 'Nobody has to agree on anything here.' } },
          { say: 'Members, and what they have paid', best: 'd1', why: { d1: 'Things with relations between them, reports at the end of the year, and never an old value from KV: a classic database.', kv: '“Who has not paid yet?” KV cannot answer that. And an old value here is a letter to the wrong person.', r2: 'Exports for the accountant can go there. The original belongs into a database.', object: 'One object for each member is possible. But the report over all of them would be hard.' } },
          { say: 'The nightly backup of everything', best: 'r2', why: { r2: 'Large, written once, hopefully never read. There is even a cheaper class of storage for it.', kv: 'Too large, and thirty times the price.', d1: 'A backup of the database in the same database is not a backup.', object: 'Too small, and not made for it.' } },
        ],
      },
    },
    {
      title: 'One page, three decisions',
      text: `
This is the page for a special evening with 40 seats. It does three things. It shows the notice. It writes down each visit for the statistics. And it sells seats: 120 people from all over the world press “buy” within a few seconds.

Somebody chose the stores without much thought. Everything works, and all of it is wrong. Turn the three knobs. The code changes with them.`,
      show: ['src/index.js'],
      locked: true,
      knobs: [knob('notice', 'The notice', 'object'), knob('seats', 'The seats', 'kv'), knob('visits', 'The list of visits', 'kv')],
      goal: {
        say: 'Exactly 40 seats are sold, the page opens in under 100 milliseconds on average, and twenty million visits a month cost less than 50 dollars.',
        test: (r) => {
          const n = sold(r);
          const slow = avg(pages(r).map((v) => v.ms));
          const wrong = r.visits.find((v) => v.status >= 500);
          if (wrong) return `Some visitors get an error: ${wrong.error?.message ?? wrong.status}`;
          if (n !== 40) return `${n} seats were sold, and there are 40 chairs.`;
          if (slow > 100) return `The page takes ${ms(slow)} on average. Everybody waits for the notice, and it comes from far away.`;
          return r.bill.total < 50 || `A month costs ${usd(r.bill.total)}. Look at the bill: which line is the largest?`;
        },
        met: 'Three needs, three stores, and one small Worker that connects them. Good systems on Cloudflare nearly always look like this. The question was never “which database do we use?”, but “what does **this piece of data** need?”',
      },
      hints: ['The seats: which store decides one after the other?', 'The notice: which store has a copy in every city?', 'The visits: a line for each visit, and nobody waits for it. A row in D1 costs a fifth of a write in KV.'],
      views: ['answers', 'bill', 'planet'],
      tell: (v) => (v.method === 'POST' ? (v.status >= 500 ? 'an error' : v.body.includes('true') ? 'bought a seat' : 'sold out') : undefined),
      scene: () => ({
        zone,
        resources: { d1: { quieto: { location: 'enam', schema: 'CREATE TABLE notices (value TEXT); INSERT INTO notices VALUES (\'Dome open\'); CREATE TABLE seats (left INTEGER); INSERT INTO seats VALUES (40); CREATE TABLE visits (at TEXT);' } } },
        people: (dice, w) => {
          w.kv('KV').seed('notice', 'Dome open');
          w.kv('KV').seed('seats', '40');
          return [
            ...Array.from({ length: 200 }, () => ({ from: CITIES[Math.floor(dice() * 8)], at: Math.floor(dice() * 20_000), browser: false })),
            ...Array.from({ length: 120 }, () => ({ from: CITIES[Math.floor(dice() * 8)], at: 8000 + Math.floor(dice() * 4000), browser: false, do: (v) => v.post('/', '') })),
          ];
        },
        month: 20e6 / 200,
      }),
      read: (r) => [['Seats sold', `${sold(r)} of 40`], ['The page opens in', ms(avg(pages(r).map((v) => v.ms)))], ['A month costs', usd(r.bill.total)]],
      more: { title: 'Is there something better for the statistics?', text: 'Yes. [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/) is made for writing down very many small events and asking for sums later. And a [[queue]] could collect a hundred visits and write them at once. You will meet it in the next part.' },
    },
    {
      title: 'And if you are not sure?',
      text: `
You start something new. You do not know yet how it will be used, and nobody can tell you. What do you begin with?`,
      show: null,
      choose: {
        ask: 'A sensible first choice for the facts of a new project:',
        options: [
          { say: 'D1. Move single things out when there is a reason.', good: true, why: 'SQL answers questions that you have not thought of yet, and that is what you need at the beginning. Later you will see which data is read all the time (KV or a cache), which is large (R2), and which people fight over (an object).' },
          { say: 'KV, because it is the fastest.', why: 'It is fast for one kind of question. As soon as somebody asks “how many”, you will wish for a database.' },
          { say: 'Durable Objects, because they can do everything.', good: 'almost', why: 'They can do a lot, and some good systems are built only on them. But you have to know early how to cut your data into pieces. That is hard when the project is young.' },
          { say: 'All of them, to be prepared.', why: 'Every store is one more thing to understand, to pay and to repair at night. Take the second one when the first one hurts.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Do not choose a store for a project. Choose one for **each piece of data**: file or fact, name or search, old or fresh, one writer or many. If you are not sure, begin with D1.',
    use: [], not: [],
    numbers: ['kv.price.writes', 'd1.price.written', 'r2.price.storage', 'do.rate', 'kv.delay'],
    connects: 'All your data has a home now. But some work takes longer than a visitor is willing to wait. The next part is about work that happens later.',
    ask: 'claude "/architect Read my database schema. Which tables should stay in D1, and is there anything that belongs somewhere else? Give me reasons, not a list of products."',
  },
  recall: [
    { q: 'Which question do you ask first when you choose a store?', options: ['Which one is the newest?', 'What does this piece of data need?', 'Which one does the team know?'], answer: 1, why: 'File or fact, name or search, old or fresh, one writer or many.' },
    { q: 'Something is read a million times a day and changed once a week. It may be a minute old. Where?', options: ['KV', 'Durable Object', 'R2'], answer: 0, why: 'KV has a copy in every city that asks for it.' },
  ],
};
