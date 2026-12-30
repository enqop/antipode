import { crowd, file, Response, ms, size, num, max, avg, count, share, MB, usd } from '../kit.js';

const PLACES = ['santiago', 'lima', 'bogota', 'newyork', 'london', 'lisbon', 'mumbai', 'tokyo'];
/** The program on the mountain: photos, and a page that is different for everybody. */
const handle = (request) => {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/photo')) return new Response(file(4 * MB, 'the Carina Nebula'), { headers: { 'content-type': 'image/jpeg' } });
  if (url.pathname === '/my-bookings') {
    const who = /name=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? 'nobody';
    return new Response(`Bookings of ${who}`, { headers: { 'content-type': 'text/html' } });
  }
  return new Response('<h1>Quieto Observatory</h1>', { headers: { 'content-type': 'text/html' } });
};
const mountain = { uplink: 50, handle };
const site = { warm: true, records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: true, ttl: 300 }] };
const photos = (r) => r.visits.filter((v) => v.path.startsWith('/photo'));
const fans = (path, n = 40) => crowd(n, { over: 10_000, path, places: PLACES, browser: false });

export default {
  id: 'cache',
  steps: [
    {
      title: 'The photo of the week',
      text: `
Last night was clear, and the telescope took a wonderful picture of the Carina Nebula. It is 4 [[bandwidth|megabytes]] large. The newspaper prints a link to it.

There is one thin cable from the mountain down to the coast. It carries 50 megabits per second, so sending the photo once takes a bit more than half a second.

In the next ten seconds, forty people press the link.`,
      guess: {
        ask: 'The first visitor waits about a second and a half. How long does the unluckiest one wait?',
        options: ['About the same', 'About 5 seconds', 'More than 15 seconds'],
        right: (r) => { const m = max(r.visits.map((v) => v.ms)); return m < 3000 ? 0 : m < 12_000 ? 1 : 2; },
        why: (r) => `${ms(max(r.visits.map((v) => v.ms)))}. The server is not tired: it hardly had to compute anything. But all the photos have to go down **the same cable**, one after the other. This is called a full [[uplink]], and it is how small sites die on their best day.`,
      },
      views: ['planet', 'journey'],
      scene: () => ({ zone: site, server: mountain, people: fans('/photo?id=carina') }),
      read: (r) => [['Average wait', ms(avg(r.visits.map((v) => v.ms)))], ['Longest', ms(max(r.visits.map((v) => v.ms)))], ['Sent down the cable', size(r.servers[0].sent)]],
    },
    {
      title: 'It is always the same photo',
      text: `
Forty people got forty copies of the same picture, and every copy crossed the same cable. That is a waste. The data center in Lima could simply keep the first one and hand it to the next person who asks. A place that keeps copies is called a [[cache]].

Cloudflare’s data centers do this by themselves, for things that look like files. They decide by the **end of the address**: \`.jpg\`, \`.css\`, \`.js\`, \`.pdf\` and about fifty others. \`/photo?id=carina\` does not look like a file. \`/photos/carina.jpg\` does.`,
      knobs: [{ id: 'path', label: 'Address', value: '/photo?id=carina', options: [{ value: '/photo?id=carina', label: '/photo?id=carina' }, { value: '/photos/carina.jpg', label: '/photos/carina.jpg' }] }],
      views: ['planet', 'journey', 'logs'],
      scene: ({ k }) => ({ zone: site, server: mountain, people: fans(k.path) }),
      read: (r) => [['Average wait', ms(avg(r.visits.map((v) => v.ms)))], ['Longest', ms(max(r.visits.map((v) => v.ms)))], ['Sent down the cable', size(r.servers[0].sent)], ['Served from a cache', share(count(r.visits, (v) => v.by === 'cache') / r.visits.length)]],
      after: (r, k) => (k.path.endsWith('.jpg')
        ? 'Each data center fetched the photo once and then answered from its own copy. The header `cf-cache-status` in the view called Requests tells you what happened: **MISS** means it had to ask, **HIT** means it had a copy. If the server says nothing about it, a copy is kept for two hours [^cache.ttl.200].'
        : 'Look at the header `cf-cache-status` in the view called Requests. It says **DYNAMIC**: Cloudflare thinks that this answer is made fresh for every person, and does not dare to keep it.'),
    },
    {
      title: 'Say what may be kept',
      text: `
The newspaper has already printed the old address. So you cannot change it. But you can tell Cloudflare what to keep, with a **cache rule**.

Here is the rule as a file for [[Terraform]], a tool that makes your settings match a text. Somebody wrote it for another site, and it looks at the wrong addresses. Repair the line that begins with \`expression\`.`,
      files: { 'zone.tf': 'zone.tf' },
      goal: {
        say: 'At least 70% of the photos come from a cache. And nobody ever sees the bookings of somebody else.',
        test: (r) => {
          const p = photos(r);
          const wrong = r.visits.filter((v) => v.path === '/my-bookings' && !v.body.includes(v.who));
          if (wrong.length) return `The photos are fast. But ${wrong[0].who} just saw the page “${wrong[0].body}”. Your rule keeps **too much**.`;
          const s = count(p, (v) => v.by === 'cache') / p.length;
          return s >= 0.7 || `${share(s)} of the photos came from a cache. The rule does not match the address \`/photo?id=carina\` yet.`;
        },
        met: 'The photos stay nearby for a day, and the personal pages go to the server every time.',
      },
      hints: ['The path is the part of the address before the question mark. Here it is `/photo`.', 'Change `/pictures` to `/photo`.'],
      answer: { 'zone.tf': [['\\"/pictures\\"', '\\"/photo\\"']] },
      views: ['planet', 'logs', 'journey'],
      scene: () => ({
        zone: site, server: mountain,
        people: (dice) => [...fans('/photo?id=carina')(dice), ...['Ana', 'Rui', 'Eva'].map((name, i) => ({ from: 'lisbon', name, at: 2000 + i * 3000, do: async (v) => { v.cookies.set('name', name); await v.get('/my-bookings'); } }))],
      }),
      read: (r) => { const p = photos(r); return [['Photos from a cache', share(count(p, (v) => v.by === 'cache') / p.length)], ['Longest wait', ms(max(p.map((v) => v.ms)))], ['Sent down the cable', size(r.servers[0].sent)]]; },
    },
    {
      title: 'Keep everything?',
      text: `
It works so well that a colleague has an idea. Why not keep **everything**? They change the expression to \`true\`, which matches every address.

Ana, Rui and Eva each open the page with their own bookings. Ana is first.`,
      guess: {
        ask: 'What does Rui see?',
        options: ['His own bookings', 'An error', 'Ana’s bookings'],
        right: 2,
        why: () => 'The data center kept Ana’s page and gave it to everybody who asked for the same address. It cannot know that this page is personal. This happens to real companies, and it makes the news. **A cache has no idea who you are.**',
      },
      views: ['answers', 'logs'],
      show: null,
      tell: (v) => (v.body.includes(v.who) ? 'their own bookings' : 'the bookings of somebody else'),
      scene: ({ files }) => ({
        files: { 'zone.tf': files['zone.tf'].replace(/expression\s*=.*/, 'expression  = "true"') },
        zone: site, server: mountain,
        people: ['Ana', 'Rui', 'Eva'].map((name, i) => ({ from: 'lisbon', name, at: i * 2000, do: async (v) => { v.cookies.set('name', name); await v.get('/my-bookings'); } })),
      }),
      read: (r) => r.visits.map((v) => [`${v.who} sees`, v.body]),
      after: 'A second lock helps: let the server send `cache-control: private, no-store` with every personal page. Cloudflare respects that, unless a rule explicitly tells it not to.',
    },
    {
      title: 'What the copies save',
      text: `
Suppose the photo becomes famous, and a million people look at it this month. That is 4 terabytes.

A cloud provider that charges for outgoing data asks about 9 cents per gigabyte. Move the knob to see what reaches your server, and what that would cost there.`,
      knobs: [{ id: 'hit', label: 'Answered by a cache', values: [0, 50, 80, 90, 95, 99], value: 0, unit: '%', still: true }],
      show: null,
      views: ['planet'],
      scene: ({ k }) => ({ zone: site, server: mountain, people: (dice) => Array.from({ length: 100 }, (_, i) => ({ at: i * 60, from: PLACES[i % 8], path: i < 100 - k.hit ? `/photo?id=${i}` : '/photos/carina.jpg', browser: false })), extra: k.hit, collect: () => k.hit }),
      read: (r) => { const gb = 4000 * (1 - r.extra / 100); return [['Leaves your server', size(gb * 1e9)], ['At 9 cents per GB', usd(gb * 0.09)], ['Visitors who wait for the mountain', num(1e6 * (1 - r.extra / 100))]]; },
      after: 'Going from 90% to 99% sounds like little. It means that your server has **ten times less** to do. People who run large sites care about the last few percent for this reason.',
    },
  ],
  ends: {
    keep: 'A cache answers a question that was already answered. Cloudflare keeps things that look like files by itself. For everything else you say so. And you never keep a page that is different from person to person.',
    use: ['Photos, videos, styles, scripts, documents: the same for everybody.', 'Pages and data that are public, even if they change every minute. The next lesson shows how.'],
    not: ['Anything behind a login, a shopping cart, a page that says “Hello Ana”.', 'Answers to a POST: they are never kept.'],
    numbers: ['cache.ttl.200', 'cache.ttl.404'],
    real: {
      title: 'On your own site',
      say: 'You can ask any site that is behind Cloudflare what it did. Look for the line `cf-cache-status`, and ask twice.',
      files: [['terminal', 'curl -sI https://www.cloudflare.com/favicon.ico | grep -i -E "cf-cache-status|age|cache-control"']],
      after: 'The words you can meet are HIT, MISS, EXPIRED, STALE, BYPASS and DYNAMIC. [Cloudflare explains each of them](https://developers.cloudflare.com/cache/concepts/cache-responses/).',
    },
    connects: 'You kept the photo for a day. But what if it changes? How long a copy may live is a decision of its own, and that is the next lesson.',
    ask: '/architect Here is a list of the addresses on my site. Which can be cached, for how long, and what should the rules look like?',
  },
  recall: [
    { q: 'A page answers with `cf-cache-status: DYNAMIC`. What does that mean?', options: ['Cloudflare had an old copy, and asked the server if it is still the right one.', 'Cloudflare did not try to keep it: it does not look like a file, and no rule says so.', 'Cloudflare kept it, but only for a moment, because the page contains JavaScript.'], answer: 1, why: 'HTML and JSON are not kept unless you say so.' },
    { q: 'Which rule is dangerous?', options: ['Keep everything under /photos', 'Keep every address', 'Keep every .css file'], answer: 1, why: 'Sooner or later it keeps a personal page and shows it to the wrong person.' },
  ],
};
