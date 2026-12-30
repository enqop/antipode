import { ms, max, count, avg, usd, num, oneEach } from '../kit.js';

const zone = { warm: true };
const FIVE = ['santiago', 'newyork', 'lisbon', 'mumbai', 'tokyo'];
const S = 1000;
const start = (w, value = 'Dome open') => w.kv('NOTICES').seed('tonight', value);
/** Somebody in each city looks again and again. */
const watch = (every, until, from = FIVE, more = {}) => from.flatMap((city, c) => Array.from({ length: Math.floor(until / every) }, (_, i) => ({ from: city, at: i * every + c * 900, path: '/', browser: false, ...more })));
const kv = (r, v) => v.spans.filter((s) => s.kind === 'kv').reduce((n, s) => n + s.end - s.start, 0);

export default {
  id: 'kv',
  files: { 'src/index.js': 'notice.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'A sign on every door',
      text: `
On every page of the observatory there is a short notice, such as “Dome open” or “Closed because of wind”. A Worker cannot remember it: you saw that every copy forgets. The notice has to live somewhere outside.

[[KV|Workers KV]] is the simplest place. It keeps **names and values**: under \`tonight\` it says “Dome open”. Every Worker in every city can ask for it with one line.

The file \`wrangler.jsonc\` connects the two. This is called a [[binding]]: the store is simply there, as \`env.NOTICES\`, without any address or password.`,
      show: ['src/index.js', 'wrangler.jsonc'],
      views: ['journey', 'planet', 'logs'],
      focus: (r) => r.visits.filter((v) => v.from === 'tokyo').at(-1).id,
      scene: () => ({ zone, people: (d, w) => (start(w), [...oneEach(FIVE), ...oneEach(FIVE).map((p) => ({ ...p, at: 3000 }))]) }),
      read: (r) => { const t = r.visits.filter((v) => v.from === 'tokyo'); return [['Tokyo, first read', ms(kv(r, t[0]))], ['Tokyo, second read', ms(kv(r, t[1]))]]; },
      after: 'The first person in a city waits while the value is fetched from a central store. After that, the data center has a copy, and reading takes about two milliseconds. That is faster than any database far away.',
    },
    {
      title: 'The wind picks up',
      text: `
Everybody can read the notice in a moment. Now it has to **change**. After thirty seconds, the operator writes “Closed because of wind”.

In five cities, somebody looks at the page every few seconds.`,
      show: ['src/index.js'],
      guess: {
        ask: 'When does everybody see the new notice?',
        options: ['At once', 'After a second or two, when it has travelled around the world', 'City by city, within about a minute'],
        right: 2,
        why: (r) => { const late = max(r.visits.filter((v) => v.body === 'Dome open').map((v) => v.end)) - 30 * S; return `The last person who still read “Dome open” did so ${ms(late)} after the change. Nobody sends the new value around. Each city keeps its copy for 60 seconds [^kv.ttl], and only then asks again.`; },
      },
      views: ['answers', 'planet'],
      tell: (v) => `reads: ${v.body}`,
      scene: () => ({ zone, people: (d, w) => (start(w), watch(5 * S, 110 * S)), during: [{ at: 30 * S, do: (w) => { w.say('the operator changes the notice'); w.kv('NOTICES').seed('tonight', 'Closed because of wind'); } }] }),
      read: (r) => [['Read the old notice after the change', String(count(r.visits, (v) => v.start > 30 * S && v.body === 'Dome open'))], ['Average time for a read', ms(avg(r.visits.map((v) => kv(r, v))))]],
      after: 'This is called eventual [[consistency]]: everybody agrees, eventually. It is the price for reading in two milliseconds. For a sign on the door, that is a good deal.',
    },
    {
      title: 'But it is new!',
      text: `
A colleague says: “That is only a problem for things that **change**. If I write something new, there can be no old copy of it anywhere.”

It sounds convincing. A visitor in Lisbon asks for the notice after it was written for the very first time.`,
      show: null,
      break: {
        claim: 'A value that did not exist before can be read as soon as it is written.',
        broken: (r) => r.visits.at(-1).body === 'no notice',
        because: 'If somebody has **already asked** for the name, the city remembers the answer “there is nothing” just as it remembers everything else [^kv.missing]. The new value exists, and Lisbon does not believe it for a minute.',
      },
      knobs: [
        { id: 'before', label: 'Did somebody in Lisbon ask before?', value: false, options: [{ value: false, label: 'no' }, { value: true, label: 'yes' }] },
        { id: 'wait', label: 'Asks after', values: [1, 10, 30, 90], value: 1, unit: 's' },
      ],
      views: ['answers', 'logs'],
      tell: (v) => `reads: ${v.body}`,
      scene: ({ k }) => ({ zone, people: [...(k.before ? [{ from: 'lisbon', name: 'somebody else', at: 5 * S }] : []), { from: 'lisbon', name: 'the visitor', at: (20 + k.wait) * S }], during: [{ at: 20 * S, do: (w) => { w.say('the notice is written'); w.kv('NOTICES').seed('tonight', 'Dome open'); } }] }),
      read: (r) => [['The visitor reads', r.visits.at(-1).body]],
    },
    {
      title: 'Counting visitors',
      text: `
The counter from the lesson about forgetting still does not work. KV remembers, so let us count there: read the number, add one, write it back.

Forty people in Lisbon open the page within four seconds.`,
      files: { 'src/index.js': 'counter.js' },
      show: ['src/index.js'],
      guess: {
        ask: 'What does the counter say at the end?',
        options: ['40', 'A little less than 40', 'Something very wrong'],
        right: 2,
        why: (r) => `The highest number anybody saw is ${max(r.visits.map((v) => Number(v.body) || 0))}, and ${count(r.visits, (v) => v.status >= 500)} visitors got an error. Two things went wrong. Many people read the same old number, so they all wrote the same new one. And KV takes only **one write per second** for the same name [^kv.writes].`,
      },
      views: ['answers', 'logs'],
      tell: (v) => (v.status >= 500 ? 'an error' : `number ${v.body}`),
      scene: () => ({ zone, people: Array.from({ length: 40 }, (_, i) => ({ from: 'lisbon', name: ['window 1', 'window 2', 'window 3', 'window 4'][i % 4], at: i * 100, browser: false })) }),
      read: (r) => [['Visitors', '40'], ['Highest number', String(max(r.visits.map((v) => Number(v.body) || 0)))], ['Errors', String(count(r.visits, (v) => v.status >= 500))]],
      after: 'KV is a notice board and not an accountant. Something that many people change at once needs one place where they stand in line. That is a [[Durable Object]], some lessons from here.',
    },
    {
      title: 'What it costs',
      text: `
Reading is cheap, and writing costs ten times as much. That tells you what KV was built for: things that are read all the time and changed now and then.

Imagine a hundred million page views a month. Each reads the notice once. Then turn the second knob.`,
      show: null,
      knobs: [
        { id: 'reads', label: 'Reads a month', values: [1e7, 1e8, 1e9], value: 1e8, still: true },
        { id: 'share', label: 'Writes per 100 reads', values: [0, 1, 10, 50, 100], value: 0, still: true },
      ],
      views: ['bill'],
      scene: ({ k, files }) => ({
        zone,
        files: { ...files, 'src/index.js': `export default { async fetch(request, env) { const n = Number(new URL(request.url).searchParams.get('n')); await env.NOTICES.get('tonight'); if (n < ${k.share}) await env.NOTICES.put('p' + n, 'x'); return new Response('ok'); } };` },
        people: Array.from({ length: 100 }, (_, i) => ({ from: 'lisbon', at: i * 50, path: `/?n=${i}`, browser: false })), month: { visits: k.reads },
      }),
      read: (r) => [['A month costs', usd(r.bill.total)], ['Reads', num((r.bill.lines.find((l) => l.meter === 'kv.reads')?.cost ?? 0)) + ' dollars'], ['Writes', num((r.bill.lines.find((l) => l.meter === 'kv.writes')?.cost ?? 0)) + ' dollars']],
    },
  ],
  ends: {
    keep: 'KV has a copy in every city that asks. Reading is very fast. A change takes **up to a minute or more** to be seen everywhere, and that is also true for things that were missing before. It is perfect for what is read often and changed rarely.',
    use: ['Settings, notices, feature switches, translations, lists of redirects.', 'Results that were expensive to compute and may be a little old.', 'Login sessions, if a minute of delay after a logout is acceptable.'],
    not: ['Counters, stocks, bookings, balances.', 'Anything where somebody writes and then immediately expects to read it, somewhere else.', 'Large numbers of writes.'],
    numbers: ['kv.ttl', 'kv.delay', 'kv.missing', 'kv.writes', 'kv.value', 'kv.price.reads', 'kv.price.writes'],
    real: {
      title: 'On your own account',
      say: 'Make a store, and write into it from your terminal. The first command prints the lines for `wrangler.jsonc`.',
      files: [['terminal', 'npx wrangler kv namespace create NOTICES\nnpx wrangler kv key put --binding NOTICES tonight "Dome open" --remote\nnpx wrangler kv key get --binding NOTICES tonight --remote']],
    },
    connects: 'KV keeps small things. A photo of the sky from the big telescope has 60 megabytes, and there are thousands. They need another kind of shelf.',
    ask: '/architect I want to keep user sessions. KV, D1 or Durable Objects? Ask me what you need to know first.',
  },
  recall: [
    { q: 'You write a value in Santiago. When can you be sure that Tokyo reads it?', options: ['Immediately, as everywhere', 'After about one second', 'After a minute or more'], answer: 2, why: 'Tokyo may have a copy that it keeps for 60 seconds, or longer if you asked for that.' },
    { q: 'Which of these fits KV best?', options: ['The number of tickets that are left for tonight', 'The text of the welcome page in twelve languages', 'The messages of a chat, in the right order'], answer: 1, why: 'Read all the time, changed rarely, and a minute of delay hurts nobody.' },
  ],
};
