import { TEN, oneEach, from, ms, avg, max } from '../kit.js';

/** One server, and nobody else. */
const alone = (server = {}) => ({
  server,
  zone: { records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: false, ttl: 3600 }], dns: { at: 'santiago' } },
});
const waits = (r) => r.visits.map((v) => v.ms);

export default {
  id: 'request',
  steps: [
    {
      title: 'A computer in a cupboard',
      text: `
Every website is a computer somewhere that answers questions. Such a computer is called a [[server]].

The Quieto Observatory has one. It stands in a cupboard under the dome, on a mountain in the Atacama desert in Chile. The people here study the sky, and they would like the world to look with them.

It is evening. Somebody in Santiago, two hours away by plane, opens the page. Their [[browser]] sends a question, called a [[request]], and the server sends back an answer. Watch it travel.`,
      proxied: false,
      camera: { lon: -70, lat: -29, zoom: 4.5 },
      scene: () => ({ ...alone(), people: [{ from: 'santiago' }] }),
      read: (r) => [['Waiting time', ms(r.visits[0].ms)]],
      after: (r) => `The page was there after **${Math.round(r.visits[0].ms)} [[millisecond|milliseconds]]**. That is about as long as a blink of an eye. In Santiago, this site feels instant.`,
    },
    {
      title: 'The same page, from Tokyo',
      text: `
Now somebody in Tokyo opens it. It is the same page and the same server, and nothing else is going on tonight. Tokyo is 17,000 km away, almost on the other side of the planet.`,
      proxied: false,
      guess: {
        ask: 'Santiago waited about an eighth of a second. How long will Tokyo wait?',
        options: ['About the same. The internet is fast.', 'Twice as long.', 'About ten times as long.'],
        right: (r) => { const x = from(r, 'tokyo').ms / from(r, 'santiago').ms; return x < 1.5 ? 0 : x < 3.5 ? 1 : 2; },
        why: (r) => `Tokyo waited ${ms(from(r, 'tokyo').ms)}. That is long enough to notice, on every single page. Nothing was slow on the way. It is only very far.`,
      },
      scene: () => ({ ...alone(), people: [{ from: 'santiago' }, { from: 'tokyo' }] }),
      read: (r) => [['Santiago', ms(from(r, 'santiago').ms)], ['Tokyo', ms(from(r, 'tokyo').ms)]],
    },
    {
      title: 'Where the time went',
      text: `
Here is the visit from Tokyo in pieces. The orange bars are travel. Only the small dark one is the server doing its work.

Before a browser can ask for anything, it has to say hello, and then agree on a secret so that nobody can listen. With the question itself, that makes three trips to the other side of the world and back. Each is called a [[round trip]]. (Finding the address comes before all of them. You see that in the next lesson.)

A round trip to Tokyo takes more than a quarter of a second. Light in a cable covers 200 km every millisecond, and no invoice will make it hurry.`,
      proxied: false,
      views: ['journey', 'planet'],
      focus: (r) => from(r, 'tokyo').id,
      scene: () => ({ ...alone(), people: [{ from: 'santiago' }, { from: 'tokyo' }] }),
      read: (r) => {
        const v = from(r, 'tokyo');
        const work = v.spans.filter((s) => s.kind === 'origin').reduce((n, s) => n + s.end - s.start, 0);
        return [['Travelling', ms(v.ms - work)], ['Working', ms(work)]];
      },
      after: 'Compare it with Santiago: press the other name above the bars. The pieces are the same. Only their length changes.',
    },
    {
      title: 'Buy a faster computer?',
      text: `
The director has some money and an idea: replace the old machine with one that builds the page four times as fast.

Turn the first knob to find out what that does for the ten people on the map. Then try the other one: carry the server down the mountain and put it somewhere else.`,
      proxied: false,
      knobs: [
        { id: 'work', label: 'The server needs', values: [10, 20, 40, 100, 200], value: 40, unit: 'ms' },
        { id: 'at', label: 'It stands in', value: 'quieto', options: [{ value: 'quieto', label: 'Chile' }, { value: 'newyork', label: 'New York' }, { value: 'berlin', label: 'Berlin' }, { value: 'singapore', label: 'Singapore' }] },
      ],
      scene: ({ k }) => ({ ...alone({ ms: k.work, at: k.at }), people: oneEach(TEN) }),
      read: (r) => {
        const w = waits(r);
        const slow = r.visits.reduce((a, b) => (b.ms > a.ms ? b : a));
        return [['Average', ms(avg(w))], ['Fastest', ms(Math.min(...w))], ['Slowest', ms(max(w)), slow.from === 'newyork' ? 'New York' : slow.from[0].toUpperCase() + slow.from.slice(1)]];
      },
      after: 'A faster computer takes a few milliseconds off a wait of hundreds. Moving helps the people nearby and hurts the others. The Earth is round, so **wherever you put one server, it is far away from somebody**.',
    },
    {
      title: 'What would you do?',
      text: 'You are the only person at the observatory who understands computers. The director asks what to do about the people who are far away.',
      choose: {
        ask: 'What do you answer?',
        options: [
          { say: 'Buy the faster computer.', why: 'You saw it: the work is 40 of more than 1,000 milliseconds. Even a computer that needs no time at all would not save Tokyo.' },
          { say: 'Make a second and a third server in other countries.', good: 'almost', why: 'That works, and big companies do it. But now you have three machines to repair, to update and to pay, and the pages on all of them have to be the same. Remember this thought.' },
          { say: 'Find somebody who already has computers everywhere, and let them stand in front.', good: true, why: 'That is what this whole site is about. You keep your one server. Somebody nearby greets the visitors, and only bothers you when they have to.' },
          { say: 'Nothing. A second is fine.', good: 'almost', why: 'Sometimes that is a good answer: a site for the neighborhood does not need a planet. But a page usually needs dozens of requests and not one, and people do leave when they have to wait.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'A website is a computer that answers questions. When it is far away, most of the waiting is **distance and not work**, because every visit begins with several round trips. No faster computer can change that. Only being closer can.',
    connects: 'Everything Cloudflare does rests on this one fact. It has computers in hundreds of cities, so one of them is close to almost everybody. In the next lesson you find out how a visitor gets to a computer at all: by looking up its name.',
    real: {
      title: 'On your own computer',
      say: 'You can see the same pieces for any website. This command opens a page and prints the time at which each part was finished. Try it with something nearby and something far away.',
      files: [['terminal', 'curl -so /dev/null https://www.gov.za -w \'\nname found   %{time_namelookup}\nsaid hello   %{time_connect}\nsecret made  %{time_appconnect}\nfirst byte   %{time_starttransfer}\nall of it    %{time_total}\n\'']],
    },
    ask: '/mentor Measure example.com with curl, and explain to me where the time goes, like in the first lesson.',
  },
  recall: [
    { q: 'Why does a page from a server in Chile take so long to appear in Tokyo?', options: ['The cables to Japan are slower than others, and the page has to wait in line.', 'Several messages go back and forth first, and each one crosses the planet.', 'The server treats foreign visitors after its own, so they wait a little longer.'], answer: 1, why: 'Finding the address, saying hello, agreeing on a secret, asking: each is a round trip, and each round trip is more than a quarter of a second.' },
    { q: 'Your server builds a page in 40 ms. A visitor waits 1,100 ms. How much would a server that needs 0 ms save them?', options: ['About 40 ms', 'About 500 ms', 'About 1,000 ms'], answer: 0, why: 'Only the work gets shorter. The travel stays.' },
  ],
};
