import { count, file, max, ms, num, KB, Response } from '../kit.js';

const S = 1000;
const MIN = 60 * S;
const OUT = 60 * S; // when the lights go out
const PAGES = [
  ['The front page', 'santiago', 'https://quieto.example/'],
  ['A photo', 'berlin', 'https://photos.quieto.example/carina.jpg'],
  ['The bookings', 'lisbon', 'https://quieto.example/book'],
  ['Tonight', 'tokyo', 'https://quieto.example/tonight'],
  ['The telescope, live', 'newyork', 'https://telescope.quieto.example/live'],
];
const mountain = { name: 'the mountain', ip: '192.0.2.1', cert: 'valid', handle: (q) => (/seeing/.test(q.url) ? new Response('calm') : undefined) };
const site = {
  zone: {
    warm: true, buckets: { 'photos.quieto.example': 'photos' },
    records: ['telescope', 'mountain'].map((name) => ({ type: 'A', name: `${name}.quieto.example`, content: '192.0.2.1', proxied: true, ttl: 1 })),
  },
  server: [mountain],
  assets: { '/index.html': '<h1>Quieto</h1>' },
  resources: {
    kv: { NEWS: { tonight: 'the Carina Nebula' } },
    r2: { photos: { files: { 'carina.jpg': file(300 * KB, 'image/jpeg') } } },
    d1: { bookings: { location: 'enam', schema: "CREATE TABLE evenings (day TEXT PRIMARY KEY, free INTEGER); INSERT INTO evenings VALUES ('Saturday', 12);" } },
  },
};
const dark = (w) => { w.servers[0].dark = true; w.say('The power goes out'); };
const after = (r) => r.visits.filter((v) => v.start > OUT);
const works = (v) => !v.failed && v.status === 200 && !/522|html/i.test(v.body?.replace('<h1>Quieto</h1>', '') ?? '') && v.ms < 10 * S;

const FAR = ['santiago', 'lima', 'bogota', 'saopaulo', 'mexico', 'madrid', 'london', 'berlin', 'newyork', 'tokyo'];
/** The old search program runs on the mountain, and a copy of it in Santiago. */
const two = (interval, visitors) => ({
  zone: {
    warm: true, records: [{ type: 'A', name: 'archive.quieto.example', content: '192.0.2.1', proxied: true, ttl: 1 }],
    balancer: { hostname: 'archive.quieto.example', servers: ['192.0.2.1', '203.0.113.20'], monitor: interval && { interval, timeout: 5, retries: 1 } },
  },
  server: [{ ...mountain, handle: () => new Response('found on the mountain') }, { name: 'the spare', ip: '203.0.113.20', at: 'santiago', cert: 'valid', handle: () => new Response('found in Santiago') }],
  for: 15 * MIN,
  people: Array.from({ length: visitors }, (_, i) => ({ from: FAR[(i * 7) % FAR.length], at: (0.2 + i) * ((12 * MIN) / visitors), path: 'https://archive.quieto.example/search?q=comet', browser: false })),
  during: [{ at: 3 * MIN, do: dark }],
});

export default {
  id: 'failover',
  files: { 'src/index.js': 'site.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'What still works?',
      text: `
A storm. At 20:01 the power goes out on the mountain. The server there does not say “I am down”. It says nothing at all.

Over the months, many parts of the site have moved away from the mountain. The front page is a static file. The photos are in R2. The bookings are in D1. The page \`/tonight\` is a Worker. Only the live picture of the telescope still has to come from the server.`,
      show: ['src/index.js'],
      guess: {
        ask: 'Which pages still work in the dark?',
        options: ['None. The site is down.', 'All except the live picture', 'All except the live picture and /tonight'],
        right: 2,
        why: (r) => `The live picture had to fail. But \`/tonight\` fails too: after ${ms(after(r).find((v) => v.who === 'Tonight').ms)}, there is an error page in the middle of the text. Read its code again. It asks the sensor on the mountain, and waits. **One line, for one word, has tied the whole page to the mountain.** The other three did not even notice.`,
      },
      views: ['answers', 'journey', 'planet'],
      tell: (v) => (works(v) ? 'works' : 'broken'),
      scene: () => ({
        ...site,
        people: PAGES.flatMap(([name, from, path], i) => [10, 40, 70, 100, 130].map((t) => ({ name, from, path, at: (t + i * 2) * S, browser: false }))),
        during: [{ at: OUT, do: dark }],
      }),
      read: (r) => PAGES.map(([name]) => [name, after(r).filter((v) => v.who === name).every(works) ? 'works' : 'broken']),
    },
    {
      title: 'Do not wait for the mountain',
      text: `
When the server is silent, Cloudflare waits 19 seconds for it [^error.522]. Then it gives your Worker an answer with the status 522. For \`fetch\`, this is a normal answer, and not an exception. So the Worker puts the error page into its text.

The page can live without this one word. It only has to decide two things: how long it is willing to wait, and what it says when nothing comes. People call it [[graceful degradation]]: to lose a part, and not everything.`,
      open: ['src/index.js'],
      goal: {
        say: 'In the dark, everybody sees the program of tonight within 3 seconds, and no error page. When the mountain is there, the page still says how the air is.',
        test: (r) => {
          const [light, night] = [r.visits.filter((v) => v.start < OUT), after(r)];
          const bad = r.visits.find((v) => v.status !== 200);
          if (bad) return `${bad.who} gets an error: ${bad.error?.message ?? bad.status}`;
          if (!light.every((v) => /calm/.test(v.body))) return 'With the mountain there, the page should still say that the air is calm.';
          if (!night.every((v) => /Carina/.test(v.body))) return 'In the dark, the program of tonight is missing. It comes from KV, and KV still works.';
          if (night.some((v) => /522|<html/i.test(v.body))) return 'There is still an error page inside the text. `fetch` does not throw at a 522. Look at `sensor.ok`.';
          return max(night.map((v) => v.ms)) < 3 * S || `Somebody still waits ${ms(max(night.map((v) => v.ms)))}.`;
        },
        met: 'The mountain is dark, and the page says so in half a sentence. Notice that you needed two answers: one for “it takes too long”, and one for “it says something is wrong”.',
      },
      hints: ['`fetch(url, { signal: AbortSignal.timeout(1000) })` gives up after a second, and throws.', 'Put it into `try { … } catch { … }`, and look at `sensor.ok` as well.', '`let seeing = "unknown, because the mountain does not answer";` before the `try`.'],
      answer: { 'src/index.js': [["    const sensor = await fetch('https://mountain.quieto.example/seeing');\n    const seeing = await sensor.text();\n", "    let seeing = 'unknown, because the mountain does not answer';\n    try {\n      const sensor = await fetch('https://mountain.quieto.example/seeing', { signal: AbortSignal.timeout(1000) });\n      if (sensor.ok) seeing = await sensor.text();\n    } catch {\n      // It took too long. The page is more important than this word.\n    }\n"]] },
      because: 'Do this with everything that your Worker asks for and that is not yours: the weather, the payment, the map. Ask yourself for each of them: **if this never answers again, what should people see?** If the honest answer is “nothing works without it”, that is fine too. But decide it before the storm.',
      views: ['answers', 'journey'],
      tell: (v) => (/calm/.test(v.body) ? 'with the air' : works(v) ? 'without the air' : 'broken'),
      scene: () => ({
        ...site,
        people: ['santiago', 'lisbon', 'tokyo', 'newyork'].flatMap((from, i) => [20, 80, 110].map((t) => ({ from, at: (t + i * 3) * S, path: '/tonight', browser: false }))),
        during: [{ at: OUT, do: dark }],
      }),
      read: (r) => [['Longest wait in the dark', ms(max(after(r).map((v) => v.ms)))], ['It says', after(r)[0].body.slice(0, 90)]],
    },
    {
      title: 'A second server',
      text: `
There is one thing that cannot move: the search in the old archive. It is a program from 2009. Nobody dares to touch it. But you can run a copy of it on a second computer, in Santiago.

A [[load balancer]] stands in front of both and sends people to the mountain. A [[health check]] asks both of them, again and again: are you there? When the mountain is silent twice, everybody goes to Santiago.`,
      show: null,
      knobs: [
        { id: 'every', label: 'Ask the servers', value: 15, options: [{ value: 0, label: 'never' }, { value: 300, label: 'every 5 min' }, { value: 60, label: 'every minute' }, { value: 15, label: 'every 15 s' }] },
        { id: 'n', label: 'Visitors in 12 minutes', value: 10, options: [10, 100, 400].map((value) => ({ value, label: String(value) })) },
      ],
      break: {
        claim: 'With a second server, nobody notices when the first one dies.',
        broken: (r) => r.visits.some((v) => v.failed || v.status !== 200 || v.ms > 10 * S),
        because: 'Nobody can know that the mountain is dead before somebody has asked it. Until the monitor has noticed, Cloudflare still sends people there, waits 19 seconds in vain, and then tries once more in Santiago [^lb.retry]. So nobody sees an error, but some wait for 19 seconds. If you ask more often, there are fewer of them. More often than every 15 seconds is not possible without an enterprise contract [^lb.interval]. **A second server makes an outage short. It does not make it disappear.**',
      },
      views: ['answers', 'planet', 'spread'],
      tell: (v) => (v.failed || v.status !== 200 ? 'an error' : v.ms > 10 * S ? 'waited 19 seconds' : /Santiago/.test(v.body) ? 'from Santiago' : 'from the mountain'),
      scene: ({ k }) => two(k.every, k.n),
      read: (r) => [['Errors', num(count(r.visits, (v) => v.failed || v.status !== 200))], ['Waited 19 seconds', num(count(r.visits, (v) => v.ms > 10 * S))], ['Answered from Santiago', num(count(r.visits, (v) => /Santiago/.test(v.body ?? '')))]],
    },
    {
      title: 'Two of everything?',
      text: `
“Then let us do that with the bookings too”, says Bruno. “A copy of the whole database in Santiago. Every night, we copy it over. If the mountain is dark, people book in Santiago.”

It sounds like the same idea. It is not.`,
      show: null,
      choose: {
        ask: 'What do you answer?',
        options: [
          { say: 'The search only reads. The bookings change. Two copies that both accept bookings will sell the same seat twice.', good: true, why: 'Right. A copy of something that never changes is always correct. A copy of something that changes is only correct at the moment of the copy. The seats need **one** place that decides. That is why they are in D1 or in a Durable Object. There, Cloudflare takes care of the copies, and there is still only one who decides.' },
          { say: 'Good idea, but every hour instead of every night', why: 'Then an hour of bookings is missing instead of a day. And when the mountain comes back, there are two lists, and somebody has to put them together by hand.' },
          { say: 'Good idea, but then both have to be written to at the same time', why: 'And if one of them does not answer? Then you either accept a booking that the other one does not know, or you accept none. It is one of the hardest problems there are. Leave it to a database that was built for it.' },
          { say: 'Not necessary, because the power never fails for long', why: 'It failed for an hour tonight, and the evening was sold out.' },
        ],
      },
    },
    {
      title: 'And if Cloudflare is down?',
      text: `
It happens. On 18 November 2025, from 11:20 UTC, a large part of the network answered with errors. A file for the bot protection had suddenly become twice as long, and the program that reads it could not cope with that. By 14:30, most of it worked again. Cloudflare has described it [in detail](https://blog.cloudflare.com/18-november-2025-outage/), and it is worth reading.

If everything that you have runs in one place, that place is your new mountain.`,
      show: null,
      choose: {
        ask: 'What does the observatory do about it?',
        options: [
          { say: 'Accept it, and put a status page and a list of phone numbers somewhere else', good: true, why: 'For an observatory, this is the honest answer. A few hours in a few years cost some tickets. A second copy of everything costs money and work, every week. But people have to be able to read somewhere that you know about it. **That page must not run on the thing that is down.**' },
          { say: 'Build the whole site a second time, with another provider', why: 'Hospitals, banks and airports do that, and they have teams for it. It means only using what both providers have, and practicing the switch. A second site that nobody has ever tried is not a second site.' },
          { say: 'Change the DNS to the mountain when it happens', why: 'If the DNS is at Cloudflare too, you may not be able to change it at that moment. And the mountain could not carry all the visitors. You put Cloudflare in front of it for a reason.' },
          { say: 'Nothing. A large company does not fail.', why: 'Every large provider has had such a day. The only question is what your visitors see on it.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Ask of every part: if this is gone, what do people see? Move away from the mountain what can move. Give everything else a time limit and a second sentence. A second server helps for what only reads. And put the page that says “we know” somewhere else.',
    use: ['A time limit for every `fetch` to a server that is not yours.', 'Load balancing, when a program has to run on your own servers and must not be gone for long.', 'Health checks also for a single server. Then you know it before your visitors write.'],
    not: ['Two copies that both accept changes.', 'A plan for emergencies that has never been tried. Turn the server off on a quiet Tuesday morning, on purpose.'],
    numbers: ['error.522', 'lb.retry', 'lb.interval'],
    real: {
      title: 'On your own site',
      say: 'You do not need a second server to try this. Take any Worker that calls another service, and put a time limit on it.',
      files: [
        ['src/index.js', "async function ask(url, instead) {\n  try {\n    const r = await fetch(url, { signal: AbortSignal.timeout(1500) });\n    return r.ok ? await r.json() : instead;\n  } catch {\n    return instead;\n  }\n}"],
        ['balancer.tf', 'resource "cloudflare_load_balancer_monitor" "search" {\n  account_id     = var.account_id\n  type           = "https"\n  path           = "/healthz"\n  expected_codes = "200"\n  interval       = 60\n  timeout        = 5\n  retries        = 2\n}\n\nresource "cloudflare_load_balancer_pool" "search" {\n  account_id = var.account_id\n  name       = "mountain"\n  monitor    = cloudflare_load_balancer_monitor.search.id\n  origins    = [{ name = "mountain", address = "192.0.2.1" }]\n}\n\nresource "cloudflare_load_balancer_pool" "spare" {\n  account_id = var.account_id\n  name       = "santiago"\n  monitor    = cloudflare_load_balancer_monitor.search.id\n  origins    = [{ name = "santiago", address = "203.0.113.20" }]\n}\n\n# In this order: the second one is only asked when the first one is ill.\nresource "cloudflare_load_balancer" "search" {\n  zone_id         = var.zone_id\n  name            = "search.example.com"\n  proxied         = true\n  steering_policy = "off"\n  default_pools   = [cloudflare_load_balancer_pool.search.id, cloudflare_load_balancer_pool.spare.id]\n  fallback_pool   = cloudflare_load_balancer_pool.spare.id\n  adaptive_routing = { failover_across_pools = true }\n}'],
      ],
      after: 'To test it, make a DNS record such as `nobody.example.com` that points to `192.0.2.1`, with the gray cloud, and call that name. Nobody answers there, and your page should be ready after a second and a half. Do not call the bare number: a Worker may not, and gets error 1003 at once.',
    },
    connects: 'A second server, a second copy, a second provider: each of them costs something. So let us talk about money.',
    ask: '/break-it Go through everything that my Worker talks to. For each: what do visitors see if it never answers again?',
  },
  recall: [
    { q: 'Your Worker calls a server that is silent. What happens without a time limit?', options: ['`fetch` throws an error at once, and you can catch it with `try` and `catch`', 'It waits for up to 19 seconds. Then it gets a normal answer with status 522', 'It waits for up to 19 seconds. Then Cloudflare answers from the cache'], answer: 1, why: 'So you need both: a time limit, and a look at `response.ok`.' },
    { q: 'What can safely have a second copy on a spare server?', options: ['The seats that are still free', 'An archive that only gets read', 'Both'], answer: 1, why: 'Two places that both decide will sell the same seat twice.' },
  ],
};
