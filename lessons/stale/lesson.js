import { crowd, Response, ms, num, max, count, share, file, MB, pct } from '../kit.js';

const MIN = 60_000;
const PLACES = ['santiago', 'newyork', 'lisbon', 'lagos', 'mumbai', 'tokyo'];

/** The weather mast writes down a new number every minute. */
const mountain = (cc, more = {}) => ({
  uplink: 50,
  handle: (request, server) => {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/photos')) return new Response(file(4 * MB), { headers: { 'content-type': 'image/jpeg' } });
    const minute = Math.floor(server.planet.now / MIN);
    const dome = server.closed ? 'closed' : 'open';
    return new Response(JSON.stringify({ minute, dome, wind: 4 + ((minute * 7) % 5) }), { headers: { 'content-type': 'application/json', 'cache-control': cc } });
  },
  ...more,
});
const zone = {
  warm: true,
  records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: true, ttl: 300 }],
  rulesets: [{ phase: 'http_request_cache_settings', rules: [{ expression: 'http.request.uri.path eq "/tonight"', action: 'set_cache_settings', action_parameters: { cache: true } }] }],
};
/** How many minutes old was the number that somebody saw, when they saw it? */
const age = (v) => Math.max(0, Math.floor((v.end - v.ms * 0.4) / MIN) - JSON.parse(v.body).minute);
const old = (v) => (age(v) === 0 ? 'the newest reading' : age(v) <= 2 ? 'one or two minutes old' : 'older than that');
const watchers = crowd(260, { over: 12 * MIN, path: '/tonight', places: PLACES, browser: false });

export default {
  id: 'stale',
  steps: [
    {
      title: 'Is the sky clear tonight?',
      text: `
The page \`/tonight\` shows the weather on the mountain: wind, clouds, and whether the dome is open. A mast writes down a new reading **every minute**.

Everybody who watches a comet has this page open. It is the same for all of them, so it could be kept in a [[cache]]. But a copy gets old. The server decides how old, with a line in its answer:

\`cache-control: s-maxage=60\`

That means: a shared cache may hand this out for 60 seconds. This duration is the [[TTL]]. Turn it, and watch two numbers move against each other.`,
      knobs: [{ id: 'ttl', label: 's-maxage', values: [0, 10, 60, 300, 3600], value: 0, unit: 's' }],
      views: ['answers', 'planet'],
      tell: old,
      scene: ({ k }) => ({ zone, server: mountain(k.ttl ? `s-maxage=${k.ttl}` : 'no-store'), people: watchers }),
      read: (r) => [['Questions to the server', `${num(r.servers[0].requests)} of ${r.visits.length}`], ['Oldest reading somebody saw', `${max(r.visits.map(age))} min`], ['Half of the visitors wait less than', ms(pct(r.visits.map((v) => v.ms), 0.5))]],
      after: (r, k) => (k.ttl === 0 ? 'Always new, and every single question travels to Chile.' : k.ttl <= 60 ? 'Even a very short life helps. The more people watch, the larger the share that the caches answer.' : k.ttl === 300 ? 'The server has almost nothing to do. But people see weather from five minutes ago.' : 'The server is idle, and people look at the weather from the beginning. For this page, that is simply wrong.'),
    },
    {
      title: 'Fresh enough',
      text: `
There is no right number that fits every page. There is only a right question: **how old may this be before it hurts somebody?**

For the weather, the astronomers say: two minutes. Now you can choose with a clear conscience.`,
      knobs: [{ id: 'ttl', label: 's-maxage', values: [0, 10, 30, 60, 120, 300, 900], value: 0, unit: 's' }],
      views: ['answers', 'planet'],
      tell: old,
      goal: {
        say: 'Nobody sees a reading older than two minutes, and the server gets fewer than 90 questions.',
        test: (r) => {
          const a = max(r.visits.map(age));
          if (a > 2) return `Somebody saw a reading that was ${a} minutes old.`;
          return r.servers[0].requests < 90 || `The server was asked ${r.servers[0].requests} times.`;
        },
        met: 'With ten times as many visitors, the caches would take over even more, and the server would be asked just as often as now. **The load no longer depends on how many people come.**',
      },
      show: null,
      hints: ['Six cities, twelve minutes: with a TTL of one minute, how often can each city ask?', 'A copy that lives for a minute can carry a number that is almost a minute old already. Both add up.'],
      scene: ({ k }) => ({ zone, server: mountain(k.ttl ? `s-maxage=${k.ttl}` : 'no-store'), people: watchers }),
      read: (r) => [['Questions to the server', num(r.servers[0].requests)], ['Oldest reading', `${max(r.visits.map(age))} min`]],
    },
    {
      title: 'The unlucky one',
      text: `
There is still something unfair. When a copy runs out, the **next** person has to wait while the data center asks Chile. Everybody else gets their answer at once. In each city, one unlucky visitor per minute pays for the others.

There is a polite way out. The server may add a second permission:

\`cache-control: max-age=60, stale-while-revalidate=120\`

It means: for a while after it has run out, you may hand out the old copy **and get a new one in the meantime**.`,
      guess: {
        ask: 'With this permission, who waits for the trip to Chile?',
        options: ['Every first visitor after a minute, as before', 'Only the very first visitor in each city', 'Everybody waits a little'],
        right: 1,
        why: (r) => `Only ${count(r.visits, (v) => v.by === 'origin')} of ${r.visits.length} visitors waited for the mountain: one per city, at the very beginning. After that, the data centers went to get new copies behind everybody’s back.`,
      },
      views: ['answers', 'logs'],
      tell: (v) => (v.by === 'origin' ? 'waited for the mountain' : v.cache === 'HIT' ? 'got a fresh copy at once' : 'got an old copy at once'),
      scene: () => ({ zone, server: mountain('max-age=60, stale-while-revalidate=120'), people: crowd(500, { over: 12 * MIN, path: '/tonight', places: PLACES, browser: false }) }),
      read: (r) => [['Waited for the mountain', String(count(r.visits, (v) => v.by === 'origin'))], ['99 of 100 waited less than', ms(pct(r.visits.map((v) => v.ms), 0.99))], ['Oldest reading', `${max(r.visits.map(age))} min`]],
      after: 'The price: a reading can now be a little older than before. Freshness, speed and load are three wishes, and you can have about two and a half of them.',
    },
    {
      title: 'The dome closes',
      text: `
Five minutes in, the wind gets dangerous and the dome closes. This is news that cannot wait for a TTL. Visitors should not read “open” for another ten minutes.

You can tell every cache in the world to forget something. This is called a [[purge]], and it takes a fraction of a second. You can name exactly what to forget, or say “everything”.

Photos are kept in the same caches, and people are looking at those as well.`,
      knobs: [
        { id: 'ttl', label: 's-maxage', values: [60, 300, 900], value: 900, unit: 's' },
        { id: 'purge', label: 'When it closes, purge', value: 'no', options: [{ value: 'no', label: 'nothing' }, { value: 'one', label: '/tonight' }, { value: 'all', label: 'everything' }] },
      ],
      views: ['answers', 'planet'],
      tell: (v) => (v.path.startsWith('/photos') ? undefined : JSON.parse(v.body).dome === 'open' ? 'reads: open' : 'reads: closed'),
      goal: {
        say: 'After the dome closes, nobody reads “open” any more. And the photos do not have to come from the mountain again.',
        test: (r) => {
          const wrong = r.visits.filter((v) => v.path === '/tonight' && v.start > 5 * MIN + 1000 && JSON.parse(v.body).dome === 'open').length;
          if (wrong) return `${wrong} people were told that the dome is open, after it had closed.`;
          const again = r.visits.filter((v) => v.path.startsWith('/photos') && v.start > 5 * MIN && v.by === 'origin').length;
          return again === 0 || `Everybody reads the truth. But ${again} photos had to be sent up from the mountain again, because the caches forgot them too.`;
        },
        met: 'Because you can purge, you can afford a **long** TTL. Keep things for a long time, and call them back when they change. That is better than guessing how long they will be true.',
      },
      show: null,
      hints: ['Forget as little as possible.', 'Purge only `/tonight`.'],
      best: { purge: 'one' },
      scene: ({ k }) => ({
        zone, server: mountain(`s-maxage=${k.ttl}`),
        people: (dice) => [...crowd(150, { over: 10 * MIN, path: '/tonight', places: PLACES, browser: false })(dice), ...crowd(90, { over: 10 * MIN, path: '/photos/carina.jpg', places: PLACES, browser: false })(dice)],
        during: [{ at: 5 * MIN, do: async (w) => { w.server.closed = true; w.say('the dome closes'); if (k.purge === 'one') await w.purge({ files: ['https://quieto.example/tonight'] }); if (k.purge === 'all') await w.purge({ everything: true }); } }],
      }),
      read: (r) => {
        const t = r.visits.filter((v) => v.path === '/tonight' && v.start > 5 * MIN + 1000);
        return [['Told the wrong thing', String(count(t, (v) => JSON.parse(v.body).dome === 'open'))], ['Photos sent from the mountain', String(count(r.visits, (v) => v.path.startsWith('/photos') && v.by === 'origin'))], ['Answered by a cache', share(count(r.visits, (v) => v.by === 'cache') / r.visits.length)]];
      },
    },
    {
      title: 'A year',
      text: `
There is one more trick, and every large site uses it. If the **name** of a file changes whenever its content changes, the copy can never be wrong. \`site.4f9a1c.css\` will always be exactly that file. When you change the design, the page asks for \`site.b27e03.css\` instead.

Build tools make such names by themselves. Then you can say: keep it for a year, and do not even ask.

\`cache-control: public, max-age=31536000, immutable\``,
      choose: {
        ask: 'Which of these may be kept for a year?',
        options: [
          { say: '`/assets/app.4f9a1c.js`', good: true, why: 'The name contains a fingerprint of the content. A new version gets a new name.' },
          { say: '`/index.html`', why: 'It has the same name forever, and it is the page that says which files to load. Keep it for a very short time, or purge it with every new version.' },
          { say: '`/photos/carina-2026-12-29.jpg`', good: true, why: 'A photo of a certain night will not change. If you ever edit it, give it another name.' },
          { say: '`/tonight`', why: 'Tomorrow it says something else under the same name.' },
        ],
        note: 'More than one answer is right.',
      },
    },
  ],
  ends: {
    keep: 'Ask for every page: how old may this be before it hurts somebody? That is its TTL. With **stale-while-revalidate**, nobody has to wait for the new copy. With a **purge**, you can keep things for a long time and still correct them at once.',
    use: ['`s-maxage` speaks to shared caches such as Cloudflare. `max-age` speaks to browsers too.', 'Fingerprints in file names, together with a year.', 'A purge by address, tag or prefix, whenever your data changes.'],
    not: ['`s-maxage` together with `stale-while-revalidate`: the first one switches the second one off. Write `max-age` with it, and if Cloudflare should keep it for another time than the browsers, say so in a cache rule.', 'A long `max-age` on something that can change. **You can purge Cloudflare. You cannot purge the browsers of your visitors.**', '“Purge everything” as a habit. The next minute, all the load is back on your server.'],
    numbers: ['cache.ttl.200', 'cache.ttl.302', 'cache.ttl.404'],
    real: {
      title: 'On your own site',
      say: 'A purge is one call to Cloudflare’s [[API]]. Put it at the end of whatever changes your data.',
      files: [['terminal', 'curl https://api.cloudflare.com/client/v4/zones/$ZONE_ID/purge_cache \\\n  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d \'{ "files": ["https://quieto.example/tonight"] }\'']],
    },
    connects: 'Each city still asks for itself. With six cities that is nothing. With three hundred, it adds up. The next lesson puts a cache in front of the caches.',
    ask: '/break-it Here are the cache-control headers of my site. Find a way in which a visitor sees something wrong.',
  },
  recall: [
    { q: 'You set `max-age=86400` on your start page, and there is a mistake on it. You fix it and purge Cloudflare. Who still sees the mistake?', options: ['Everybody, until the day is over', 'Nobody. A purge reaches every copy', 'People who opened the page earlier today'], answer: 2, why: 'Their browsers were told to keep it for a day, and no purge reaches them. Use `s-maxage` for Cloudflare and a short `max-age` for browsers.' },
    { q: 'What does stale-while-revalidate do?', options: ['It hands out an old copy at once and fetches a new one in the background.', 'It hides an old copy until the new one is there, so that nobody sees it.', 'It asks the server about every copy before it hands one out.'], answer: 0, why: 'Nobody waits for the trip.' },
  ],
};
