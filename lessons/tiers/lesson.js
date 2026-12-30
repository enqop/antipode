import { cities, file, Response, ms, size, num, max, count, avg, MB, crowd } from '../kit.js';

const all = cities.map((c) => c.id);
const mountain = (more = {}) => ({ uplink: 50, handle: () => new Response(file(4 * MB), { headers: { 'content-type': 'image/jpeg', ...more } }) });
const zone = (tiered) => ({ warm: true, tiered, records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: true, ttl: 300 }] });
const worldwide = (gap) => all.map((from, i) => ({ from, at: i * gap, path: '/photos/carina.jpg', browser: false }));

export default {
  id: 'tiers',
  steps: [
    {
      title: 'Once per city',
      text: `
The photo of the nebula now ends in \`.jpg\`, and every [[data center]] keeps its copy for a day. During the morning, one person in each of ${all.length} cities around the world opens it.`,
      guess: {
        ask: 'How often does the mountain have to send the photo?',
        options: ['Once. After that it is in the cache.', `About ${all.length} times, once for each city`, 'Never'],
        right: 1,
        why: (r) => `${r.servers[0].requests} times. **“The cache” does not exist.** There are hundreds of caches, and each data center only knows what it has seen itself. A photo that is well known in Lima is news in Seoul.`,
      },
      scene: () => ({ zone: zone(false), server: mountain(), people: worldwide(2000) }),
      read: (r) => [['Sent from the mountain', `${r.servers[0].requests} times`], ['Down the cable', size(r.servers[0].sent)], ['Longest wait', ms(max(r.visits.map((v) => v.ms)))]],
    },
    {
      title: 'Ask a colleague first',
      text: `
Cloudflare has a switch for this, [[tiered cache]]. When it is on, a data center that does not have the photo asks **another data center** before it asks you: the one closest to your server. Only that one is allowed to call the mountain.

It is one switch, and it is free.`,
      knobs: [{ id: 'tiered', label: 'Tiered Cache', value: false, options: [{ value: false, label: 'off' }, { value: true, label: 'on' }] }],
      views: ['planet', 'journey'],
      goal: {
        say: 'The mountain sends the photo to all these cities only once.',
        test: (r) => r.servers[0].requests === 1 || `It was sent ${r.servers[0].requests} times.`,
        met: 'Santiago now has a copy for everybody. One city asks the mountain, and the others ask Santiago.',
      },
      show: null,
      scene: ({ k }) => ({ zone: zone(k.tiered), server: mountain(), people: worldwide(2000) }),
      read: (r) => [['Sent from the mountain', `${r.servers[0].requests} ${r.servers[0].requests === 1 ? 'time' : 'times'}`], ['Down the cable', size(r.servers[0].sent)], ['Average wait', ms(avg(r.visits.map((v) => v.ms)))]],
      after: 'The first visitor in each city does not get the photo much sooner: it still has to cross the ocean, only from Santiago and not from the mountain. What you gain is **quiet for your server**.',
    },
    {
      title: 'All in the same second',
      text: `
At nine in the evening the director speaks on television in Santiago and shows the address. In the next second, two hundred people open it. The photo is new, so **no cache has it yet**. Until the first copy arrives, nobody can be served from a copy.`,
      guess: {
        ask: 'How many of these two hundred questions reach the mountain?',
        options: ['All of them, because there is no copy yet', 'About half', 'One'],
        right: 2,
        why: (r) => `One. The data center notices that it is already asking for this photo, and lets everybody who comes in the meantime wait for the same answer. The rest find it in the cache. Without this, the best moment of the year would be the moment when the server falls over.`,
      },
      views: ['planet', 'journey', 'logs'],
      camera: { lon: -70, lat: -29, zoom: 4.5 },
      scene: () => ({ zone: zone(false), server: mountain(), people: crowd(200, { over: 1000, places: ['santiago'], path: '/photos/comet.jpg', browser: false }) }),
      read: (r) => [['Reached the mountain', String(r.servers[0].requests)], ['Waited for the same answer', String(count(r.visits, (v) => v.spans.some((s) => s.name === 'wait for the same answer')))], ['Longest wait', ms(max(r.visits.map((v) => v.ms)))]],
    },
    {
      title: 'Break it',
      text: `
So a cache is also a shield. But the shield only holds under one condition. Here are three small things that a server might do. One of them is a habit of many frameworks, and it switches the shield off without any warning.`,
      break: {
        claim: 'The mountain never has to answer the same question many times.',
        broken: (r) => r.servers[0].requests > 10,
        because: 'A `set-cookie` line in the answer. A [[cookie]] belongs to one person, so Cloudflare does not keep the answer for others. Everybody who waited has waited for nothing, and now they all go to the mountain **at once**. Many frameworks set a cookie on every page without being asked. If you cannot stop it there, a cache rule with a time of its own takes the cookie out and keeps the answer. Do this only for things that are the same for everybody.',
      },
      knobs: [{ id: 'more', label: 'The server also sends', value: 'nothing', options: [{ value: 'nothing', label: 'nothing' }, { value: 'etag', label: 'an etag' }, { value: 'cookie', label: 'a cookie' }] }],
      views: ['planet', 'logs', 'journey'],
      camera: { lon: -70, lat: -29, zoom: 4.5 },
      scene: ({ k }) => ({ zone: zone(true), server: mountain({ nothing: {}, etag: { etag: '"c0met"' }, cookie: { 'set-cookie': 'session=4a81; Path=/' } }[k.more]), people: crowd(60, { over: 1000, places: ['santiago'], path: '/photos/comet.jpg', browser: false }) }),
      read: (r) => [['Reached the mountain', String(r.servers[0].requests)], ['Longest wait', ms(max(r.visits.map((v) => v.ms)))], ['cf-cache-status', [...new Set(r.visits.map((v) => v.cache))].join(', ')]],
      after: (r) => `In the view called Requests you can open any visit and read the header. Here it says ${[...new Set(r.visits.map((v) => `**${v.cache}**`))].join(' and ')}.`,
    },
  ],
  ends: {
    keep: 'Every data center has its own cache. **Tiered Cache** puts one of them in front of your server, so that it hears each question once. And when many people ask at the same moment, only one question goes through, as long as the answer may be kept.',
    use: ['Always. Smart Tiered Cache is free and is one switch.', 'Cache Reserve, a paid addition, when you have many files that are rarely asked for. It keeps them in [[R2]] so that they do not fall out of the caches.'],
    not: ['It does not make the first visit in a city fast. For that, the thing itself has to be there: a Worker that builds the page on the spot, or data that is already everywhere.'],
    real: {
      title: 'On your own account',
      say: 'The switch as a file:',
      files: [['zone.tf', 'resource "cloudflare_tiered_cache" "smart" {\n  zone_id = var.zone_id\n  value   = "on"\n}']],
      after: 'Caches are not a promise. When a data center needs the space, it throws out what nobody has asked for lately, even if its time is not over. [How Tiered Cache chooses](https://developers.cloudflare.com/cache/how-to/tiered-cache/).',
    },
    connects: 'So far, Cloudflare has only passed on and kept what your server made. From the next lesson on, it runs **your own code**. Then the answer does not have to come from the mountain at all.',
    ask: '/break-it My cache hit rate is 40% and I expected 95%. What could be the reasons, most likely first?',
  },
  recall: [
    { q: 'You publish a new photo. The first person in Seoul opens it, an hour after the first person in Lima did. Without tiered cache, where does it come from?', options: ['From the cache in Lima', 'From your server', 'From the cache in Seoul'], answer: 1, why: 'Seoul has never seen it. What Lima keeps is known only in Lima.' },
    { q: 'Which header stops Cloudflare from keeping an answer, unless a rule sets its own time?', options: ['etag', 'content-type', 'set-cookie'], answer: 2, why: 'A cookie belongs to one person.' },
  ],
};
