import { TEN, oneEach, ms, count, num } from '../kit.js';

const OLD = '203.0.113.7';
const NEW = '198.51.100.20';
const MIN = 60_000;
const HOUR = 60 * MIN;

/** Two computers: the old one, and the new one that will replace it. */
const pair = () => [
  { ip: OLD, name: 'the old server', at: 'quieto' },
  { ip: NEW, name: 'the new server', at: 'santiago', ms: 15 },
];
const zone = (ttl) => ({ records: [{ type: 'A', name: '@', content: OLD, proxied: false, ttl }], dns: { at: 'santiago' } });

/** People who come back every few minutes, each with a resolver that remembers. */
const regulars = (places, every, until) => places.map((from, i) => ({
  from, at: i * 7000,
  do: async (v) => {
    for (let t = i * 7000; t < until; t += every) {
      v.connections.clear();
      await v.fetch('/', { reload: true });
      await v.sleep(every);
    }
  },
}));
const which = (v) => (v.failed ? 'nobody answers' : v.spans.some((s) => s.name === 'the new server') ? 'the new server' : 'the old server');

export default {
  id: 'dns',
  steps: [
    {
      title: 'Names are for people',
      text: `
A computer on the internet has a number, called an [[IP address]]. The one on the mountain is \`203.0.113.7\`. Nobody can remember that, so the observatory rented a name: \`quieto.example\`.

Something has to turn the name into the number. That is [[DNS]], the phone book of the internet. Your browser does not ask it directly. It asks a [[resolver]], a helper at your internet provider, which finds out for you.

Two people in Lisbon open the page, one after the other. Look at the first line of each visit.`,
      proxied: false,
      views: ['journey', 'planet'],
      focus: (r) => r.visits[0].id,
      scene: () => ({ zone: zone(3600), people: [{ from: 'lisbon', name: 'Ana' }, { from: 'lisbon', name: 'Rui', at: 3000 }] }),
      read: (r) => r.visits.map((v) => [`${v.who}: finding the address`, ms(v.spans[0].end - v.spans[0].start)]),
      after: 'Ana’s resolver had to ask a computer in Chile that keeps the official list for `quieto.example`, the [[name server]]. When Rui came, the resolver **still remembered**. That memory makes the internet fast. It is also the reason for this lesson.',
    },
    {
      title: 'The site moves to a new server',
      text: `
The observatory has bought a new server in Santiago. The old one will be switched off. So you change the line in the phone book, the [[DNS record]]:

\`quieto.example  A  198.51.100.20\`

You change it after ten minutes. Then, as planned, you pull the plug of the old server five minutes later. The record has a [[TTL]] of one hour: everyone may keep an answer for that long.`,
      proxied: false,
      guess: {
        ask: 'What do visitors see after you pull the plug?',
        options: ['Everybody reaches the new server. The record was changed first.', 'Some people get no answer at all, for up to an hour.', 'The site is down for everybody.'],
        right: 1,
        why: (r) => `${num(count(r.visits, (v) => v.failed))} visits ended without an answer. Their resolvers had asked before the change, and were told they could keep the old number for an hour. They did nothing wrong. **You cannot call back what you have already told people.**`,
      },
      views: ['answers', 'planet'],
      tell: which,
      scene: () => ({
        server: pair(), zone: zone(3600),
        people: regulars(['lisbon', 'berlin', 'lagos', 'tokyo', 'lima', 'newyork'], 5 * MIN, 80 * MIN),
        during: [
          { at: 10 * MIN, do: (w) => w.record('@', { content: NEW }) },
          { at: 15 * MIN, do: (w) => ((w.server.up = false), w.say('the old server is switched off')) },
        ],
      }),
      read: (r) => [['Visits that failed', num(count(r.visits, (v) => v.failed))], ['of', num(r.visits.length)]],
    },
    {
      title: 'Prepare the move',
      text: `
Experienced people do this move without anybody noticing. They use two ideas.

The first: some days before, set the TTL to something short. Then nobody remembers the old address for long. The second: after the change, leave the old server on until everybody has forgotten it.

Both knobs work. Find a combination in which nobody is left standing.`,
      proxied: false,
      views: ['answers', 'planet'],
      tell: which,
      knobs: [
        { id: 'ttl', label: 'TTL of the record', values: [60, 300, 1800, 3600], value: 3600, unit: 's' },
        { id: 'keep', label: 'Old server stays on', values: [0, 5, 30, 60], value: 5, unit: 'min' },
      ],
      goalOnly: true,
      goal: {
        say: 'Move to the new server without a single failed visit.',
        test: (r) => { const n = count(r.visits, (v) => v.failed); return n === 0 || `${n} visits still found nobody at the old address.`; },
        met: 'Nobody noticed. The rule behind it: keep the old one alive for **at least as long as the TTL was** when you made the change.',
      },
      show: null,
      hints: ['An answer that was given one second before the change lives for one TTL more.', 'Make the old server stay on for longer than the TTL.'],
      scene: ({ k }) => ({
        server: pair(), zone: zone(k.ttl),
        people: regulars(['lisbon', 'berlin', 'lagos', 'tokyo', 'lima', 'newyork'], 5 * MIN, 80 * MIN),
        during: [
          { at: 10 * MIN, do: (w) => w.record('@', { content: NEW }) },
          { at: (10 + k.keep) * MIN + 1, do: (w) => ((w.server.up = false), w.say('the old server is switched off')) },
        ],
      }),
      read: (r) => [['Failed visits', num(count(r.visits, (v) => v.failed))], ['Questions to the name server', num(r.dns)]],
      after: 'The second number is the price of a short TTL: everybody has to ask more often, and every question takes time. So people make it short before a move, and long again afterwards.',
    },
    {
      title: 'A phone book in every city',
      text: `
So far the official list was kept in one place, in Chile. Resolvers from all over the world had to call there.

When you add a domain to Cloudflare, Cloudflare becomes your [[name server]]. The list is then in all of its [[data center|data centers]] at once, and a resolver asks the nearest. This costs nothing, and it is the first thing that everybody uses.

Switch between the two, and look at how long it takes to find the address.`,
      views: ['planet', 'journey'],
      knobs: [{ id: 'who', label: 'The list is kept by', value: 'chile', options: [{ value: 'chile', label: 'a server in Chile' }, { value: 'cf', label: 'Cloudflare' }] }],
      scene: ({ k }) => ({ zone: { ...zone(300), dns: k.who === 'cf' ? undefined : { at: 'santiago' }, records: [{ type: 'A', name: '@', content: OLD, proxied: false, ttl: 300 }] }, people: oneEach(TEN) }),
      read: (r) => {
        const d = r.visits.map((v) => v.spans[0].end - v.spans[0].start);
        return [['Finding the address, on average', ms(d.reduce((a, b) => a + b) / d.length)], ['Slowest', ms(Math.max(...d))], ['Whole visit, on average', ms(r.visits.reduce((n, v) => n + v.ms, 0) / r.visits.length)]];
      },
      after: 'Finding the address became fast. The visit itself is still slow, because the address leads to the same server in Chile. That is what the next lesson changes.',
    },
  ],
  ends: {
    keep: 'DNS turns names into addresses, and **everybody on the way remembers the answer** for as long as the TTL says. A change is therefore never instant. It is finished when the last memory of the old answer has run out.',
    use: ['You own a name and want it to lead somewhere: a website, a mail server, a video service.', 'You plan a move. Lower the TTL some days before, and keep the old address alive for at least one TTL after.'],
    not: ['You need to switch in seconds when something breaks. Put a proxy or a [[load balancer]] in front, so that the address never has to change.'],
    connects: 'In Cloudflare’s dashboard, every record has a switch with a cloud. Gray means that visitors get your number, as in this lesson. Orange means that they get Cloudflare’s number, and that is where everything else begins.',
    real: {
      title: 'On your own computer',
      say: 'Ask the phone book yourself. The number in the second column is the TTL. Ask twice, and you can watch it count down while the resolver remembers.',
      files: [['terminal', 'dig cloudflare.com\ndig cloudflare.com        # a few seconds later\ndig +trace cloudflare.com # the whole way, from the root of the internet']],
      after: 'With Cloudflare and [[Terraform]], the same record is a few lines in a file. You write such files yourself in a later lesson.',
    },
    ask: '/mentor My domain is at another provider and I want to move it to Cloudflare without downtime. What exactly do I do, in which order?',
  },
  recall: [
    { q: 'You change a DNS record that had a TTL of 3600. When can you switch off the old server?', options: ['At once', 'After about an hour', 'When the new server has been tested'], answer: 1, why: 'Somebody may have asked one second before your change. They may keep the old address for 3,600 seconds.' },
    { q: 'Why not always use a TTL of 60 seconds?', options: ['Cloudflare allows such a short time only for records that are not proxied.', 'Everybody has to look up the name again and again, and each lookup costs time.', 'The server has to answer every one of these lookups, and that makes it slow.'], answer: 1, why: 'A long memory is fast. A short memory is flexible. You choose.' },
  ],
};
