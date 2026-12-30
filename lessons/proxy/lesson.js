import { TEN, oneEach, from, ms, avg, max } from '../kit.js';

const site = (proxied, more = {}) => ({ zone: { ssl: 'full', records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied, ttl: 300 }], ...more } });
const waits = (r) => r.visits.map((v) => v.ms);
const CLOUD = { id: 'proxied', label: 'The cloud is', value: false, options: [{ value: false, label: 'gray: DNS only' }, { value: true, label: 'orange: proxied' }] };

export default {
  id: 'proxy',
  steps: [
    {
      title: 'The orange cloud',
      text: `
Next to every DNS record in Cloudflare’s dashboard there is a small cloud. It is a switch. While it is gray, visitors get the number of your server. When it is orange, they get a number of Cloudflare’s.

Then a computer in the nearest of its [[data center|data centers]] opens the door, takes the question, brings it to your server, and carries the answer back. Somebody who stands in between like this is called a [[reverse proxy]].

Your server stays where it is. You change nothing on it.`,
      guess: {
        ask: 'Now every message makes a stop on its way to Chile. What happens to the waiting time?',
        options: ['It gets longer. A stop costs time.', 'It stays the same. The distance has not changed.', 'It gets shorter for people far away.'],
        right: 2,
        why: (r) => `Tokyo now waits ${ms(from(r, 'tokyo').ms)} and not a whole second. The question still travels to Chile and back. But saying hello and agreeing on a secret now happen **in the same city**, and those were most of the trips.`,
      },
      views: ['planet', 'journey'],
      focus: (r) => from(r, 'tokyo').id,
      scene: () => ({ ...site(true, { warm: true }), people: oneEach(TEN) }),
      read: (r) => [['Average', ms(avg(waits(r)))], ['Tokyo', ms(from(r, 'tokyo').ms)]],
      after: 'Look at Tokyo in the view called Journey. The first two trips are now tiny. Only the question itself still has to cross the ocean.',
    },
    {
      title: 'Both, side by side',
      text: `
Flip the switch and compare.

One more thing helps, and it is easy to miss. The data center keeps its own connection to your server **open** between visits. So when the second visitor from Tokyo comes, the hello and the secret between Tokyo and Chile have already happened.`,
      views: ['journey', 'planet'],
      knobs: [CLOUD, { id: 'n', label: 'Which visitor?', value: 2, options: [{ value: 1, label: 'the first of the day' }, { value: 2, label: 'the second' }] }],
      focus: (r, k) => r.visits.filter((v) => v.from === 'tokyo')[k.n - 1].id,
      scene: ({ k }) => ({ ...site(k.proxied), people: [...oneEach(TEN), ...oneEach(TEN, { name: undefined }).map((p) => ({ ...p, at: 4000 }))] }),
      read: (r, k) => { const v = r.visits.filter((x) => (x.start >= 4000) === (k.n === 2)); return [['Average', ms(avg(waits({ visits: v })))], ['Slowest', ms(max(waits({ visits: v })))], ['Tokyo', ms(v.find((x) => x.from === 'tokyo').ms)]]; },
      after: (r, k) => (k.proxied && k.n === 1 ? 'The very first visitor pays for opening the connection to Chile. For that one person, the proxy is no faster. On a site with a few visitors a day, that is most people.' : k.proxied ? 'One round trip across the planet is left. To get rid of that one too, the answer would have to be in Tokyo already. That is the next part of the journey.' : 'Without the proxy, every visitor makes all the trips to Chile, the first and the hundredth.'),
    },
    {
      title: 'One number, three hundred cities',
      text: `
How does somebody in Lagos get to the computer in Lagos, when everybody in the world is given the same number?

It is a trick of the roads, called [[anycast]]. Every one of Cloudflare’s data centers tells the internet: “the number 104.16.8.1 is here”. The internet delivers each message to whichever is closest. Nobody has to decide anything.

It also means that a data center can disappear. Take away some cities and see where their visitors go.`,
      knobs: [{ id: 'gone', label: 'Data centers', value: 'all', options: [{ value: 'all', label: 'all' }, { value: 'asia', label: 'without Asia' }, { value: 'few', label: 'only three' }] }],
      scene: ({ k }) => ({
        ...site(true),
        colos: k.gone === 'all' ? undefined : k.gone === 'few' ? ['FRA', 'IAD', 'SIN'] : ['LIS', 'MAD', 'LHR', 'CDG', 'FRA', 'LOS', 'JNB', 'CAI', 'SEA', 'SJC', 'DEN', 'ORD', 'EWR', 'IAD', 'MIA', 'LIM', 'BOG', 'GRU', 'SCL', 'SYD', 'AKL'],
        people: [...oneEach(TEN), ...oneEach(TEN).map((p) => ({ ...p, at: 4000 }))],
      }),
      read: (r) => { const v = r.visits.filter((x) => x.start >= 4000); return [['Average', ms(avg(waits({ visits: v })))], ['Failed', String(v.filter((x) => x.failed).length)], ['Data centers used', String(new Set(v.map((x) => x.colo)).size)]]; },
      after: 'Nobody failed. When a data center is gone, the roads lead to the next one. Visitors wait a little longer and never find out why.',
    },
    {
      title: 'What does not belong behind the cloud?',
      text: `
Standing in between is more than a matter of speed. Whoever stands in the door sees everything that goes in and out, and can stop it, change it, or answer it.

Everything else on this site happens in that doorway: caches, rules, attacks that never arrive, and your own code.`,
      choose: {
        ask: 'You turn the cloud orange for the website. For which of these should it stay **gray**?',
        options: [
          { say: 'The record for the mail server', good: true, why: 'Cloudflare’s proxy understands the language of websites. Mail speaks another one, and would not get through.' },
          { say: 'The record for the page with the photos', why: 'Photos are what the proxy is best at. You see why in the next part.' },
          { say: 'The record for the API that a phone app uses', why: 'An [[API]] speaks HTTP too. It gains the same speed and the same protection.' },
          { say: 'The name you use to log in to the server from home', good: true, why: 'That is SSH, another language again. And a gray record with that number tells everybody where your server really is, so choose carefully. A later lesson shows a way without any open door.' },
        ],
        note: 'More than one answer is right. Press them all.',
      },
    },
  ],
  ends: {
    keep: 'With the orange cloud, visitors talk to a computer in their own city, and that computer talks to your server. The first round trips become short, and the connection to your server stays open for the next visitor. One long trip is left, for the question itself.',
    use: ['Every public website and every API. It is part of the free plan.', 'You want to hide where your server is.'],
    not: ['Mail, SSH, games and other things that are not HTTP. For those there is a separate product, [Spectrum](https://developers.cloudflare.com/spectrum/).', 'All your visitors live near your server, and you need nothing of what comes later. Then a proxy gives you little.'],
    connects: 'Once visitors come through Cloudflare, their connection is encrypted twice: once up to Cloudflare and once from there to you. The next lesson is about that second half, which many people forget.',
    ask: '/architect Look at the DNS records I paste here and tell me which ones should be proxied, and why',
  },
  recall: [
    { q: 'Tokyo’s request still has to reach the server in Chile. Why is it faster through Cloudflare?', options: ['Cloudflare has cables of its own, and light is twice as fast in them.', 'The first round trips end in Tokyo, and the connection to Chile is already open.', 'Cloudflare gives the server more power while a request is waiting.'], answer: 1, why: 'Of about three trips across the planet, one is left.' },
    { q: 'What is anycast?', options: ['One message that is sent to all places at once, and the fastest answer counts', 'The same address in many places, so that each message ends up at the closest', 'A list of all data centers, from which the browser takes the closest one'], answer: 1, why: 'All the data centers announce the same number. The network does the rest.' },
  ],
};
