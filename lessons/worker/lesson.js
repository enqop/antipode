import { TEN, oneEach, ms, avg, max, count, cities, usd } from '../kit.js';

const world = { warm: true, records: [{ type: 'A', name: '@', content: '203.0.113.7', proxied: true, ttl: 300 }] };
const nameOf = Object.fromEntries(cities.map((c) => [c.id, c]));
/** The Carina Nebula is far in the south: at 59.7 degrees. Who can see it rise? */
const canSee = (id) => nameOf[id].lat < 30;
const waits = (r) => r.visits.map((v) => v.ms);

export default {
  id: 'worker',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'A program without a server',
      text: `
Until now, only the computer on the mountain could think. Everybody else could just pass things on, or keep copies.

This is a [[worker|Worker]]: a program of your own that Cloudflare runs in **all** of its data centers. Here is a complete one. When a [[request]] comes in, Cloudflare calls \`fetch\`, and whatever it returns is the answer. You do not start it, stop it, or choose a place for it.

Ten people open the page. Look at who answers.`,
      views: ['planet', 'logs', 'journey'],
      scene: () => ({ zone: world, people: oneEach(TEN) }),
      read: (r) => [['Average wait', ms(avg(waits(r)))], ['Longest', ms(max(waits(r)))], ['Asked the mountain', String(r.servers[0].requests)]],
      after: 'Nobody had to wait for Chile. The program was already in their city, or was started there within 5 milliseconds.',
    },
    {
      title: 'Say hello properly',
      text: `
Now you write. Together with the request, the Worker gets some facts about it, in \`request.cf\`. Among them is the city that the visitor is calling from: \`request.cf.city\`.

Greet everybody by their city. In JavaScript, a text between \`backticks\` can contain a value: \`\${name}\`.`.replace('`backticks`', 'backticks'),
      open: ['src/index.js'],
      goal: {
        say: 'Tokyo reads “Good evening, Tokyo!”, and everybody else the name of their own city.',
        test: (r) => {
          const wrong = r.visits.find((v) => !v.body.includes(nameOf[v.from].name));
          return !wrong || (wrong.status >= 500 ? `The Worker failed: ${wrong.error?.message}` : `Somebody in ${nameOf[wrong.from].name} reads “${wrong.body}”.`);
        },
        met: 'Your first program is running in every city of the world. The answer is different for each visitor, so no cache could have given it. And it still took only milliseconds.',
      },
      hints: ['Replace the quotes with backticks, the slanted ones: `` ` ``. Then you can write a value inside.'.replace('`` ` ``', 'usually left of the 1 on the keyboard'), 'The value is `${request.cf.city}`.'],
      answer: { 'src/index.js': [["'Good evening, somebody!'", '`Good evening, ${request.cf.city}!`']] },
      views: ['answers', 'planet', 'logs'],
      tell: (v) => (v.body.includes(nameOf[v.from].name) ? 'their own city' : v.status >= 500 ? 'an error' : 'something else'),
      scene: () => ({ zone: world, people: oneEach(TEN, {}, 40) }),
      read: (r) => [['Greeted by name', `${count(r.visits, (v) => v.body.includes(nameOf[v.from].name))} of ${r.visits.length}`], ['Average wait', ms(avg(waits(r)))]],
    },
    {
      title: 'Something only code can do',
      text: `
Visitors keep asking the observatory: “Can I see the Carina Nebula from where I live?” It stands far in the southern sky. You can only see it from places south of 30 degrees north.

So the answer depends on where you are, and the Worker knows that: \`request.cf.latitude\` is a number as text, such as \`"35.7"\`. South of the equator it is negative.

Answer in [[JSON]], so that an app can read it too: \`Response.json({ ... })\`.`,
      files: { 'src/index.js': 'visible.js' },
      open: ['src/index.js'],
      goal: {
        say: 'Everybody gets `visible: true` or `false`, and it is right for their city.',
        test: (r) => {
          for (const v of r.visits) {
            let j;
            try {
              j = JSON.parse(v.body);
            } catch {
              return `The answer is not JSON: “${v.body.slice(0, 60)}”`;
            }
            if (typeof j?.visible !== 'boolean') return `The answer is \`${v.body.slice(0, 60)}\`. It should be an object with \`visible\`, and that is true or false.`;
            if (j.visible !== canSee(v.from)) return `${nameOf[v.from].name} is at ${nameOf[v.from].lat} degrees and was told \`visible: ${j.visible}\`.`;
          }
          return true;
        },
        met: 'A small [[API]], in three lines, in every city. Lagos and Mumbai can see the nebula. Lisbon has to travel.',
      },
      hints: ['`Number(request.cf.latitude)` turns the text into a number.', 'Compare it: `Number(request.cf.latitude) < 30`.'],
      answer: { 'src/index.js': [['const visible = true;', 'const visible = Number(request.cf.latitude) < 30;']] },
      views: ['answers', 'logs', 'planet'],
      tell: (v) => { try { return JSON.parse(v.body).visible ? 'can see it' : 'cannot see it'; } catch { return 'an error'; } },
      scene: () => ({ zone: world, people: oneEach([...TEN, 'honolulu', 'capetown'], { path: '/api/visible' }, 40) }),
      read: (r) => r.visits.slice(0, 3).map((v) => [nameOf[v.from].name, (() => { try { return JSON.parse(v.body).visible ? 'yes' : 'no'; } catch { return 'error'; } })()]),
    },
    {
      title: 'Oops, where are the photos?',
      text: `
Your Worker listens on \`quieto.example/*\`, and the star means **every** address. The old website on the mountain still has the photos and the history of the house. But the Worker is standing in front of it now, and it only knows one answer.

A Worker can also pass a request on. \`fetch(request)\` sends it to your server, and what comes back can be returned as it is.

Answer \`/api/visible\` yourself, and leave the rest to the mountain.`,
      files: { 'src/index.js': 'front.js' },
      open: ['src/index.js'],
      goal: {
        say: 'The API is answered by the Worker. Everything else is answered by the old site again.',
        test: (r) => {
          const api = r.visits.filter((v) => v.path === '/api/visible');
          const rest = r.visits.filter((v) => v.path !== '/api/visible');
          const lost = rest.find((v) => v.body.includes('visible'));
          if (lost) return `Somebody asked for \`${lost.path}\` and got \`${lost.body.slice(0, 40)}\`.`;
          if (r.visits.find((v) => v.status >= 400)) return `\`${r.visits.find((v) => v.status >= 400).path}\` failed with ${r.visits.find((v) => v.status >= 400).status}.`;
          const old = r.servers[0].requests;
          if (old > rest.length) return 'The API is not answered by the Worker any more. It went to the mountain, too.';
          if (old < rest.length) return `\`${rest[0].path}\` was answered, but not by the old site. The mountain was asked ${old} times and should be asked ${rest.length} times. Did the answer of \`fetch(request)\` really get back to the visitor?`;
          const says = (v) => { try { return JSON.parse(v.body)?.visible; } catch { return undefined; } };
          const odd = api.find((v) => says(v) !== canSee(v.from));
          return !odd || `The API works, but ${nameOf[odd.from].name} was told \`${odd.body.slice(0, 40)}\`.`;
        },
        met: 'This is how people move away from an old system without a big day of moving: put a Worker in front, take over one address after the other, and let the old server do the rest.',
      },
      hints: ['`url.pathname` is the part of the address after the domain, for example `/api/visible`.', 'Before the last line: `if (url.pathname !== \'/api/visible\') return fetch(request);`'],
      answer: { 'src/index.js': [["    // Everything else belongs to the old site.\n", "    // Everything else belongs to the old site.\n    if (url.pathname !== '/api/visible') return fetch(request);\n"]] },
      views: ['planet', 'logs'],
      scene: () => ({ zone: world, people: [...oneEach(TEN.slice(0, 5), { path: '/api/visible' }, 60), ...oneEach(TEN.slice(5), { path: '/history' }, 60), { from: 'tokyo', path: '/photos/carina.jpg', at: 300 }] }),
      read: (r) => [['Answered by the Worker alone', String(count(r.visits, (v) => v.path.startsWith('/api')))], ['Reached the mountain', String(r.servers[0].requests)]],
    },
    {
      title: 'What does it cost?',
      text: `
You pay nothing while nobody comes. There is no machine that waits for visitors, so there is no rent for one.

Up to 100,000 requests **a day** are free [^workers.free.requests]. Beyond that, the paid plan costs 5 dollars a month and includes ten million requests [^workers.price.requests]. Turn the knob to see where the bill begins to move.`,
      guess: {
        ask: 'Suppose two million requests arrive in a month. What do you pay?',
        options: ['$0', '$5', 'About $40'],
        right: () => 0,
        why: () => 'Two million a month are about 67,000 a day. That fits into the free plan. If they all came on the same day, most of them would see an error, because the free limit is per day.',
      },
      knobs: [{ id: 'month', label: 'Requests a month', values: [2e6, 1e7, 5e7, 2e8, 1e9], value: 2e6, still: true }],
      show: null,
      views: ['bill', 'planet'],
      scene: ({ k }) => ({ zone: world, people: oneEach(TEN, { path: '/api/visible' }), plan: k.month <= 3e6 ? 'free' : 'paid', month: { visits: k.month } }),
      read: (r, k) => [['A month costs', usd(r.bill.total)], ['For a million requests', usd(r.bill.total / (k.month / 1e6))]],
      after: 'Prices like this are easy to forget and hard to beat. What costs money later is rarely the Worker. It is what the Worker talks to.',
    },
  ],
  ends: {
    keep: 'A Worker is a function: a request goes in, a response comes out. Cloudflare runs it in the city of the visitor. It can answer by itself, or pass the request on to your server with `fetch(request)` and change what comes back.',
    use: ['Answers that depend on the visitor: language, country, login, a price.', 'Small APIs, redirects, forms, webhooks.', 'Standing in front of an old system and replacing it piece by piece.'],
    not: ['Programs that need a graphics card, a lot of memory, or an operating system. For those, Cloudflare has [Containers](https://developers.cloudflare.com/containers/).', 'Something that is the same for everybody. A static file costs nothing at all.'],
    numbers: ['workers.free.requests', 'workers.price.requests', 'workers.price.cpu', 'workers.memory'],
    real: {
      title: 'On your own account',
      say: 'A free account is enough, and you do not need a domain. You get an address that ends in `workers.dev`. The tool is called [[wrangler|Wrangler]].',
      files: [['terminal', 'npm create cloudflare@latest quieto   # makes a folder with a Worker in it\ncd quieto\nnpx wrangler dev                       # runs it on your computer\nnpx wrangler deploy                    # runs it on the planet']],
      after: 'The greeting and the API from this lesson work there, if you leave the line `"routes"` out of `wrangler.jsonc`. For the last step, passing requests on with `fetch(request)`, you need your own domain on Cloudflare with a server behind it.',
    },
    connects: 'Your program now runs in hundreds of places at once. That sounds like one program. It is not, and the next lesson shows what follows from it.',
    ask: '/ship Take the Worker from the lesson called worker and put it on my own Cloudflare account. Explain every step before you do it.',
  },
  recall: [
    { q: 'What does `return fetch(request)` do in a Worker that stands in front of your site?', options: ['It starts the Worker once more, with the request of the same visitor.', 'It passes the visitor’s request on to your own server and returns its answer.', 'It loads the page into the cache, and the next visitor gets it from there.'], answer: 1, why: 'A Worker is in the middle. It can answer or pass on.' },
    { q: 'Nobody visits your Worker for a month. What do you pay for it on the free plan?', options: ['Nothing', 'Rent for one server', 'Rent for every city'], answer: 0, why: 'It only exists while there is something to do.' },
  ],
};
