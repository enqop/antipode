import { file, max, ms, num, usd, KB, Response } from '../kit.js';

const S = 1000;
const FROM = ['santiago', 'lima', 'saopaulo', 'mexico', 'newyork', 'lisbon', 'london', 'berlin', 'lagos', 'mumbai', 'tokyo', 'sydney'];
const PEOPLE = 220; // who want a seat
const ROBOTS = 4; // computers that buy tickets to sell them again
const LOOKERS = 420; // who only want to see the comet
const DARK = [100 * S, 130 * S]; // the lights on the mountain flicker
const MAIL = 45 * S; // so long the mail service is overwhelmed

const say = (v) => { try { return JSON.parse(v.body); } catch { return {}; } };
const booking = (v) => v.path === '/book';
const sold = (r) => r.visits.filter((v) => booking(v) && v.status === 200 && say(v).seat);
const pictures = (r) => r.visits.filter((v) => !booking(v));
/** A picture says in which minute it was taken. How old was it when somebody saw it? */
const old = (v) => v.status === 200 && Math.floor(v.start / 60_000) - Number(v.headers['x-minute']) > 1;
const lost = (v) => v.failed || v.status >= 400 || v.ms > 8 * S;

/** What came of the evening, one line for each promise. */
const count = (r) => {
  const seats = sold(r);
  const people = seats.filter((v) => !v.bot);
  const mails = (v) => r.outbox.filter((m) => m.subject === `Seat ${say(v).seat} is yours` && m.to === `${v.tag}@example.com`).length;
  // Whoever saw an error has no seat in their own eyes, whatever the computer has written down.
  return {
    seats: seats.length, twice: seats.length - new Set(seats.map((v) => say(v).seat)).size, robots: seats.length - people.length,
    errors: r.visits.filter((v) => booking(v) && !v.bot && (v.failed || v.status >= 500)).length,
    without: people.filter((v) => !mails(v)).length,
    lost: pictures(r).filter(lost).length, old: pictures(r).filter(old).length, all: pictures(r).length,
  };
};

const zone = (door) => ({
  warm: true,
  records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: true, ttl: 300 }],
  rulesets: door !== 'limit' ? [] : [{ phase: 'http_ratelimit', rules: [{ description: 'Not more than 3 tries', expression: 'http.request.uri.path eq "/book"', action: 'block', ratelimit: { characteristics: ['cf.colo.id', 'ip.src'], period: 60, requests_per_period: 3, mitigation_timeout: 600 } }] }],
});

const night = ({ door, picture }) => ({
  zone: zone(door),
  for: 240 * S,
  server: {
    uplink: 60, hands: 40,
    handle: (_, server) => new Response(file(300 * KB), {
      headers: { 'content-type': 'image/jpeg', 'x-minute': String(Math.floor(server.planet.now / 60_000)), 'cache-control': { none: 'no-store', short: 'public, max-age=10, stale-while-revalidate=600, stale-if-error=600', hour: 'public, max-age=3600' }[picture] },
    }),
  },
  broken: { email: MAIL },
  resources: {
    d1: { comet: { location: 'enam', schema: 'CREATE TABLE bookings (seat INTEGER, who TEXT);' } },
    internet: { 'challenges.cloudflare.com': { at: 'edge', ms: 15, handle: async (q) => Response.json({ success: /^person/.test((await q.json()).response) }) } },
  },
  people: (dice) => [
    ...Array.from({ length: PEOPLE }, (_, i) => ({
      from: FROM[Math.floor(dice() * FROM.length)], at: 8 * S + dice() * dice() * 80 * S, browser: false,
      do: (v) => v.post('/book', { who: `Guest ${i + 1}`, email: `guest-${i + 1}@example.com`, token: `person-${i}` }, { tag: `guest-${i + 1}` }),
    })),
    ...Array.from({ length: ROBOTS }, (_, i) => ({
      from: ['newyork', 'london', 'tokyo', 'saopaulo'][i], name: `robot ${i + 1}`, bot: { score: 25 }, at: 8 * S + i * 40,
      do: async (v) => { for (let n = 0; n < 30; n++) { await v.post('/book', { who: v.name, email: `robot-${i + 1}@example.com` }); await v.sleep(300); } },
    })),
    ...Array.from({ length: LOOKERS }, () => ({
      from: FROM[Math.floor(dice() * FROM.length)], at: dice() * 60 * S, browser: false,
      do: async (v) => { for (let n = 0; n < 3; n++) { await v.get('/comet.jpg'); await v.sleep(50 * S); } },
    })),
  ],
  during: [
    { at: 8 * S, do: (w) => w.say('the seats go on sale') },
    { at: DARK[0], do: (w) => { w.servers[0].dark = true; w.say('the mountain goes dark'); } },
    { at: DARK[1], do: (w) => { w.servers[0].dark = false; } },
  ],
});

const GROUPS = [2, 4, 1, 3, 2, 4, 2, 1, 4, 3, 2, 4, 4, 2, 3, 4, 2, 4, 3, 4, 4, 3, 1, 2, 1];
/** Who fits, in the order in which they came. */
const fits = () => { let left = 60; return GROUPS.reduce((n, g) => (g <= left ? ((left -= g), n + g) : n), 0); };
const inside = (r) => sold2(r).reduce((n, v) => n + say(v).seats, 0);
const sold2 = (r) => r.visits.filter((v) => v.status === 200 && say(v).seats);

export default {
  id: 'capstone',
  files: {
    'src/index.js': 'index.js', 'src/seats.js': 'seats-kv.js', 'src/mail.js': 'mail-now.js', 'src/door.js': 'door-open.js', 'src/evening.js': 'evening.js', 'wrangler.jsonc': 'wrangler.jsonc',
    'seats/kv': 'seats-kv.js', 'seats/d1': 'seats-d1.js', 'seats/object': 'seats-object.js', 'mail/now': 'mail-now.js', 'mail/after': 'mail-after.js', 'mail/queue': 'mail-queue.js', 'door/open': 'door-open.js', 'door/turnstile': 'door-turnstile.js',
  },
  steps: [
    {
      title: 'Tonight',
      text: `
A comet that comes once in 80,000 years. At 20:00, Inés puts 60 seats next to the big telescope on sale. Everybody else can look at a picture that the telescope takes every minute.

Here is what you know, and nobody else in the building does:

- About 220 people will try to get a seat in the first minute.
- Four computers will try too. Their owners sell tickets for ten times the price.
- The mail service will be overwhelmed for the first 45 seconds.
- The power on the mountain is not reliable tonight.

You have four decisions. The code on this page changes with them. Then let the evening run. You can run it as often as you want. Inés can not.`,
      show: ['src/index.js', 'src/seats.js', 'src/mail.js', 'src/door.js'], locked: true,
      knobs: [
        { id: 'seats', label: 'Who counts the seats', value: 'kv', file: 'src/seats.js', pick: { kv: 'seats/kv', d1: 'seats/d1', object: 'seats/object' }, options: [{ value: 'kv', label: 'KV' }, { value: 'd1', label: 'a database, D1' }, { value: 'object', label: 'one Durable Object' }] },
        { id: 'mail', label: 'The confirmation', value: 'now', file: 'src/mail.js', pick: { now: 'mail/now', after: 'mail/after', queue: 'mail/queue' }, options: [{ value: 'now', label: 'send it at once' }, { value: 'after', label: 'after the answer' }, { value: 'queue', label: 'through a queue' }] },
        { id: 'door', label: 'The door', value: 'open', file: 'src/door.js', pick: { open: 'door/open', limit: 'door/open', turnstile: 'door/turnstile' }, options: [{ value: 'open', label: 'open' }, { value: 'limit', label: '3 tries a minute' }, { value: 'turnstile', label: 'Turnstile' }] },
        { id: 'picture', label: 'Copies of the picture', value: 'none', options: [{ value: 'none', label: 'none' }, { value: 'short', label: 'for 10 seconds, or longer if the mountain is silent' }, { value: 'hour', label: 'for an hour' }] },
      ],
      best: { seats: 'object', mail: 'queue', door: 'turnstile', picture: 'short' },
      goal: {
        say: 'No seat is sold twice, no robot gets one, everybody who has a seat gets one email, and everybody sees the comet.',
        test: (r) => {
          const c = count(r);
          if (c.twice) return `${c.twice} seats have been sold more than once. There will be a crowd at the door.`;
          if (c.robots) return `${c.robots} of the 60 seats belong to robots now. Tomorrow they are for sale again.`;
          if (c.errors) return `${c.errors} people saw an error at the moment when they wanted to book. Some of them do have a seat, but they do not know it.`;
          if (c.without) return `${c.without} people have a seat, but have never got an email.`;
          if (c.lost) return `${num(c.lost)} of ${num(c.all)} times, somebody wanted to see the comet and got nothing, or waited more than 8 seconds.`;
          return !c.old || `${num(c.old)} times, somebody saw a picture that was more than a minute old. The comet had moved on.`;
        },
        met: 'Sixty people, sixty seats, sixty emails, and the whole world has seen the comet. While the mail service was down and the mountain was dark, nobody has noticed anything. **That is what all of this is for.**',
      },
      hints: ['One decision after the other. Read the sentence under the picture: it names the first thing that went wrong.', 'Who can decide something that must be decided only once? What does not get lost when the mail service is down?', 'A picture that changes every minute may be ten seconds old. And what is in the copy when the mountain is dark?'],
      because: 'None of the four decisions is right everywhere. KV would be perfect for the program of the evening. D1 is right for the list of members. “At once” is fine if the visitor needs the result. An hour is right for a photo that never changes. **You have not learned which product is the best. You have learned what to ask.**',
      views: ['answers', 'planet', 'load', 'lanes', 'bill'],
      tell: (v) => (!booking(v) ? undefined : v.failed || v.status >= 500 ? 'an error' : v.status === 200 ? (v.bot ? 'a robot got a seat' : 'a person got a seat') : v.status === 409 ? 'sold out' : 'stopped at the door'),
      scene: ({ k }) => night(k),
      read: (r) => {
        const c = count(r);
        return [['Seats sold', num(c.seats)], ['To robots', num(c.robots)], ['Without an email', num(c.without)], ['Pictures that did not come', `${num(c.lost)} of ${num(c.all)}`], ['Longest wait for one', ms(max(pictures(r).map((v) => v.ms)))]];
      },
    },
    {
      title: '21:10, a phone call',
      text: `
A second round of seats goes on sale, this time for families. One booking can be for up to four people. Tomás has changed the code for that in ten minutes. He has tested it with a family of four.

At 21:10, somebody calls from the door: “We have 60 chairs up here, and more people than that. They all have a booking.”

Look at the requests, from the last one to the first. Then find the line.`,
      files: { 'src/index.js': 'family.js', 'src/evening.js': 'evening-family.js', 'src/seats.js': null, 'src/mail.js': null, 'src/door.js': null, 'seats/kv': null, 'seats/d1': null, 'seats/object': null, 'mail/now': null, 'mail/after': null, 'mail/queue': null, 'door/open': null, 'door/turnstile': null },
      open: ['src/evening.js'], show: ['src/evening.js', 'src/index.js'],
      goal: {
        say: 'Never more than 60 people. And if a family of four does not fit any more, the couple behind them may still come.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status >= 500 || v.failed);
          if (bad) return `${bad.who} gets an error: ${bad.error?.message ?? bad.status}`;
          const n = inside(r);
          if (n > 60) return `${n} people have a booking, and there are 60 chairs.`;
          return n === fits() || `Only ${n} people have a booking. There are still free chairs, and people who would have fitted on them.`;
        },
        met: 'Exactly 60. The old line asked: “Is there nothing left?” For one person, that is the same as “Is there not enough left?”. For four, it is not. The object did everything one after the other, as it had promised. It just did the wrong thing, one after the other.',
      },
      hints: ['How many are left before the last booking? And how many does it want?', '`if (left < seats) return null;`'],
      answer: { 'src/evening.js': [['if (left === 0) return null;', 'if (left < seats) return null;']] },
      because: 'No product protects you from this. A test does: sell 58 seats, then ask for four. Good tests stand **at the edge**: the last seat, the first of the month, the empty list, the name with an accent.',
      views: ['logs', 'answers'],
      tell: (v) => (v.status === 200 ? `${say(v).seats} seats` : v.status === 409 ? 'sold out' : 'an error'),
      scene: () => ({
        zone: { warm: true },
        people: GROUPS.map((seats, i) => ({ from: FROM[i % FROM.length], name: `family ${i + 1}`, at: i * 2 * S, browser: false, do: (v) => v.post('/book', { who: v.name, seats }) })),
      }),
      read: (r) => [['Chairs', '60'], ['People with a booking', num(inside(r))]],
    },
    {
      title: 'The morning after',
      text: `
It is Sunday, 11:00. Everybody has slept. There were 64 people for 60 chairs, and four of them stood on the stairs for two hours. The local newspaper has written about it, in a friendly way.

Inés wants a page about it. It should help the people who will work here in five years. What is the most important sentence on it?`,
      show: null,
      choose: {
        ask: 'Which sentence do you write?',
        options: [
          { say: '“A booking for several people was only checked against zero. We had no test with fewer free seats than people. Now there is one, and it runs before every deployment.”', good: true, why: 'It says what was possible, why nobody noticed, and what is different now. Somebody who reads it in five years can learn from it. Notice that no name is in it. **People make mistakes every day. The question is why this one could get through.**' },
          { say: '“Tomás has changed the code too quickly and has not tested it properly.”', why: 'It may even be true. But next time, nobody will tell you what they have done. And the next person in a hurry is not Tomás.' },
          { say: '“We will be more careful in the future.”', why: 'Everybody was careful. A good intention is not a change. What exactly is different on Monday?' },
          { say: '“We will not sell seats to families any more.”', why: 'That would have prevented it, like closing the observatory. The families were not the problem.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'You began with one server on a mountain, and a world that had to wait for it. Now the pictures come from nearby, one object counts the seats, a queue carries the emails, and the mountain may sleep. More important: for each part, you can say what it does, when you would not take it, how it breaks, and what it costs.',
    use: ['Everything, if it answers a question that you really have.'],
    not: ['Everything at once. Begin with a static page and one Worker. Add a part when you feel the pain that it takes away.'],
    numbers: ['workers.price.base', 'queues.time', 'r2.price.egress'],
    real: {
      title: 'Build it for real',
      say: 'The whole evening is in this repository as a real project, with tests, with settings in Terraform, and without the mistake. It runs on the free plan, and first of all on your own computer.',
      files: [['terminal', 'git clone https://github.com/enqop/antipode\ncd antipode/labs/comet\nnpm install\nnpm test          # sells the last seat, again and again\nnpx wrangler dev  # http://localhost:8787\n\n# When you are ready, and only then:\nnpx wrangler deploy']],
      after: 'Then change something. Give it a waiting list. Send a reminder an hour before. You know where to look.',
    },
    connects: 'There is no next lesson. There is a [playground](#playground) in which you can build your own night, an [atlas](#atlas) with everything that we have not visited, and a [collection of errors](#errors) for the day on which something breaks.',
    ask: '/architect I want to build this: … Interview me first. Then draw it, tell me what it costs, and what breaks first.',
  },
  recall: [
    { q: 'What do you give to a Durable Object, and not to KV?', options: ['A text that everybody reads often', 'A decision that must be made only once', 'A picture that is several megabytes'], answer: 1, why: 'There is only one of it, and it does one thing at a time.' },
    { q: 'An email has to arrive, even if the mail service is down for a minute. What do you take?', options: ['`waitUntil`', 'A queue', 'A longer time limit'], answer: 1, why: 'A queue keeps the message and tries again. What is in `waitUntil` is lost when it fails.' },
    { q: 'A service that you depend on is silent. What do visitors see?', options: ['That depends on what you decided beforehand', 'An error page with a number, always', 'The last page from the cache, always'], answer: 0, why: 'A time limit, a copy, a second sentence, or an honest error. But decide it before.' },
  ],
};
