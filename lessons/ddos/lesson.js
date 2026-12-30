import { cities, count, ms, num, pct, Response } from '../kit.js';

/** The computer on the mountain: 8 hands, 50 ms for each page. 160 pages a second. */
const server = { ms: 50, hands: 8, backlog: 600, uplink: 400, handle: (request) => {
  const { pathname, searchParams } = new URL(request.url);
  return new Response(pathname === '/talks' ? `Talks about ${searchParams.get('q')}` : '<h1>Quieto Observatory</h1>');
} };
const people = [['lisbon', 'Rui'], ['tokyo', 'Kenji'], ['mumbai', 'Priya'], ['newyork', 'Omar'], ['lima', 'Lucía'], ['berlin', 'Greta'], ['lagos', 'Ada'], ['santiago', 'Ana'], ['sydney', 'Mia'], ['london', 'Tom']]
  .map(([from, name], i) => ({ from, name, path: '/', at: 1200 + i * 780, browser: false }));
const isBot = (v) => v.bot;
const real = (r) => r.visits.filter((v) => !v.bot && !v.path.startsWith('/talks'));
const well = (r) => count(real(r), (v) => v.status === 200 && v.ms < 3000);

/** An army of small computers all over the world. Each of them asks quietly, every four seconds. */
const army = (n, { seconds = 9, path = () => '/', wave = 'flood' } = {}) => (dice) => Array.from({ length: n }, (_, i) => {
  const from = cities[Math.floor(dice() * cities.length)].id;
  return Array.from({ length: Math.ceil(seconds / 4) }, (_, j) => ({ from, name: 'a bot', ip: `192.0.${2 + (i >> 8)}.${i & 255}`, bot: wave ? { wave } : true, browser: false, path: path(dice), at: dice() * 400 + (i / n) * 3600 + j * 4000 }));
}).flat().filter((v) => v.at < seconds * 1000);
const and = (make) => (dice) => [...people, ...make(dice)];

const dns = (proxied) => [{ type: 'A', name: '@', content: '203.0.113.7', proxied, ttl: 1 }];
const limit = [{ phase: 'http_ratelimit', rules: [{ description: '100 in ten seconds', expression: 'true', action: 'block', ratelimit: { characteristics: ['cf.colo.id', 'ip.src'], period: 10, requests_per_period: 100, mitigation_timeout: 10 } }] }];

// The turnstile: it knows which tokens it has given to people.
const SECRET = 'secret-of-the-turnstile';
const persons = ['Rui', 'Kenji', 'Priya', 'Omar', 'Lucía', 'Greta', 'Ada', 'Ana', 'Mia', 'Tom'];
const turnstile = () => {
  const good = new Map(persons.map((name) => [`0.token-of-${name}`, false]));
  return { 'challenges.cloudflare.com': { at: 'edge', ms: 15, handle: async (request) => {
    const text = await request.text();
    let sent = {};
    try {
      sent = JSON.parse(text);
    } catch {
      sent = Object.fromEntries(new URLSearchParams(text));
    }
    if (request.method !== 'POST' || !sent.secret) return Response.json({ success: false, 'error-codes': ['missing-input-secret'] });
    if (sent.secret !== SECRET) return Response.json({ success: false, 'error-codes': ['invalid-input-secret'] });
    if (!sent.response) return Response.json({ success: false, 'error-codes': ['missing-input-response'] });
    if (!good.has(sent.response)) return Response.json({ success: false, 'error-codes': ['invalid-input-response'] });
    if (good.get(sent.response)) return Response.json({ success: false, 'error-codes': ['timeout-or-duplicate'] });
    good.set(sent.response, true);
    return Response.json({ success: true, 'error-codes': [], hostname: 'quieto.example' });
  } } };
};
const book = (name, token) => (v) => v.post('/seats', new URLSearchParams({ name, 'cf-turnstile-response': token }));

export default {
  id: 'ddos',
  steps: [
    {
      title: 'Each of them is quiet',
      text: `
Somebody does not like the observatory. For little money, they rent an army: a thousand cameras, printers and old routers, which other people have connected to the internet and forgotten. A stranger controls them now.

Each of these computers opens the front page once every four seconds. That is slower than a person who is clicking around. Together, it is 250 pages a second, and the computer on the mountain can make 160.

This is a [[DDoS]], a distributed denial of service.`,
      guess: {
        ask: 'We still have our rule from the last lesson: at most 100 requests in ten seconds for each address. How many of the attackers does it stop?',
        options: ['Most of them', 'About half', 'None'],
        right: 2,
        why: (r) => `It stopped ${count(r.visits, (v) => v.status === 429)}. Each address asks two or three times, and the rule allows 100. Of the ${real(r).length} real people, ${well(r)} saw the page within three seconds. **The attack is only visible when you look at all of them together.**`,
      },
      views: ['load', 'planet', 'answers'],
      scene: () => ({ server, zone: { ddos: false, rulesets: limit }, people: and(army(1000)) }),
      read: (r) => [['Attackers', '1,000'], ['Longest line', num(Math.max(...r.servers[0].samples.map((s) => s.waiting)))], ['People who saw the page in time', `${well(r)} of ${real(r).length}`]],
      more: { title: 'Did we not say that Cloudflare protects every site?', text: 'It does. In this first picture its protection is switched off, so that you can see what an attack looks like without it. On the real Cloudflare, it is always on.' },
    },
    {
      title: 'Who gets hit?',
      text: `
An attack goes to the address that is written in the [[DNS]]. With the cloud switched on in your DNS record, that is Cloudflare’s address. It is not one place, but [[anycast|the nearest of hundreds]]. So the army is divided: the cameras in Brazil arrive in São Paulo, and the printers in Poland arrive in Warsaw.

And because all of it arrives at Cloudflare, Cloudflare can do what you cannot: compare. It sees a thousand requests that look like twins, and writes a rule against them.`,
      knobs: [{ id: 'cloud', label: 'The DNS record', value: false, options: [{ value: false, label: 'leads to the server' }, { value: true, label: 'leads to Cloudflare' }] }],
      goal: {
        say: 'All ten people see the page.',
        test: (r) => well(r) === real(r).length || `${real(r).length - well(r)} of ten people do not get the page in time.`,
        met: 'You did not have to do anything during the attack. This protection is included in every plan, and it does not matter how big the attack is [^ddos.free].',
      },
      because: 'Look at the first seconds of the picture. Before the rule was there, the server had to work hard. Finding out takes a moment [^ddos.fast], in this simulation three seconds. For those seconds you need something in reserve.',
      views: ['load', 'planet', 'gates'],
      scene: ({ k }) => ({ server, zone: { records: dns(k.cloud) }, people: and(army(1000)) }),
      read: (r) => [['Requests that reached the server', num(r.servers[0].requests)], ['Stopped at the edge', num(count(r.visits, (v) => isBot(v) && v.status === 429))], ['People who saw the page', `${well(r)} of ${real(r).length}`]],
    },
    {
      title: 'A clever attacker',
      text: `
Your reserve is the [[cache]]. If the front page is kept in every data center, a million requests for it are no work at all for the mountain. The rule for that is in \`zone.tf\`.

But this attacker knows caches. Every request asks for a page that nobody has ever asked for: \`/?83641\`, \`/?20077\`. For a cache, these are different pages. And because each request looks a little different, it also takes longer until somebody sees a pattern.

Tell the cache to ignore everything after the question mark. This belongs into \`action_parameters\`:

\`cache_key = { custom_key = { query_string = { exclude = { all = true } } } }\``,
      files: { 'zone.tf': 'cache.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'Fewer than 100 requests reach the mountain, all ten people see the page, and Ana’s search for talks about the moon still finds talks about the moon.',
        test: (r) => {
          const search = r.visits.find((v) => v.path === '/talks?q=moon');
          if (!/moon/.test(search?.body ?? '')) return `Ana searched for “moon” and got “${search?.body}”.`;
          const n = r.servers[0].requests;
          if (n >= 100) return `${num(n)} requests reached the mountain.`;
          return well(r) === real(r).length || `${real(r).length - well(r)} people did not get the page in time.`;
        },
        met: 'Now `/?83641` and `/` are the same page. What the attacker sends is answered in the data center next to the attacker, by a machine that does not mind.',
      },
      hints: ['Put the line below `edge_ttl`, inside the same `{ }`.', 'The rule is only for the front page. Leave its expression as it is, so that searches still work.'],
      answer: { 'zone.tf': [['edge_ttl = { mode = "override_origin", default = 600 }', 'edge_ttl = { mode = "override_origin", default = 600 }\n        cache_key = { custom_key = { query_string = { exclude = { all = true } } } }']] },
      because: '**The best defence against too many requests is an answer that costs nothing.** It works in the first second, before anybody has recognized the attack. And it works just as well on the day when a newspaper writes about you.',
      views: ['load', 'planet', 'answers'],
      scene: () => ({ server, people: (dice) => [...people, { from: 'santiago', name: 'Ana, searching', path: '/talks?q=stars', at: 400, browser: false }, { from: 'santiago', name: 'Ana, searching', path: '/talks?q=moon', at: 5200, browser: false }, ...army(1000, { wave: null, path: (d) => `/?${Math.floor(d() * 1e6)}` })(dice)] }),
      read: (r) => [['Reached the mountain', num(r.servers[0].requests)], ['Answered from a cache', num(count(r.visits, (v) => v.cache === 'HIT'))], ['People who saw the page', `${well(r)} of ${real(r).length}`]],
    },
    {
      title: 'The back door',
      text: `
The site is behind Cloudflare. The attacker gives up on the name, and looks for the **number** of the server. There are lists of all DNS records of the last twenty years. The number of the mountain is on them, from the time before Cloudflare: \`203.0.113.7\`.

What happens if the army goes there directly?`,
      show: ['zone.tf'],
      break: {
        claim: 'The site is behind Cloudflare, so nobody can overload the server.',
        broken: (r) => well(r) < real(r).length,
        because: 'Whoever knows the number walks past Cloudflare, and past every rule you have written. So the server must not talk to strangers: its firewall lets in only the addresses of Cloudflare, which are public. Now turn the second switch, and try again. Even better is a server that has no door at all. That is the next lesson.',
      },
      knobs: [
        { id: 'to', label: 'The army goes to', value: 'name', options: [{ value: 'name', label: 'quieto.example' }, { value: 'number', label: '203.0.113.7' }] },
        { id: 'wall', label: 'The firewall of the server lets in', value: 'open', options: [{ value: 'open', label: 'everybody' }, { value: 'cloudflare', label: 'only Cloudflare' }] },
      ],
      views: ['load', 'planet', 'answers'],
      scene: ({ k }) => ({ server: { ...server, firewall: k.wall }, people: and(army(1000, { path: () => (k.to === 'name' ? '/' : 'http://203.0.113.7/') })) }),
      read: (r) => [['Requests that reached the server', num(r.servers[0].requests)], ['People who saw the page', `${well(r)} of ${real(r).length}`]],
    },
    {
      title: 'Sixty seats, and no people',
      text: `
Another kind of army is not loud at all. On the night of the comet, the observatory has 60 seats. A minute after the booking opens, they are gone. A program has filled in the form 60 times, to sell the seats later.

[[Turnstile]] is a small box on the page. It looks at the browser, most people do not have to do anything, and then it puts a **token** into the form. A token is a receipt: “this looked like a person”.

The box is already on the page. The Worker checks that there is a token. The program sends one too. It has made it up.`,
      files: { 'zone.tf': null, 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc', 'public/seats.html': 'form.html' },
      open: ['src/index.js'], show: ['src/index.js', 'public/seats.html', 'wrangler.jsonc'],
      goal: {
        say: 'No program has a seat, and all ten people have one.',
        test: (r) => {
          const bad = count(r.visits, (v) => isBot(v) && v.status === 200);
          const good = count(real(r), (v) => v.status === 200);
          if (bad) return `${bad} seats belong to programs, and ${good} to people.`;
          return good === 10 || `Only ${good} of ten people got a seat. ${real(r).find((v) => v.status !== 200)?.body?.slice(0, 90)}`;
        },
        met: 'The box on the page protects nothing. **The question of your server is the protection.** A program never has to look at your page, it talks to your server directly. And one of the programs had copied a real token. It did not help, because a token is good only once.',
      },
      hints: [
        'Ask Turnstile with a `POST` to `https://challenges.cloudflare.com/turnstile/v0/siteverify`.',
        'Send JSON with two things: `secret`, which is `env.TURNSTILE_SECRET`, and `response`, which is the token.',
        'The answer is JSON too. Give out a seat only if `success` is true.',
      ],
      answer: { 'src/index.js': [["    const { meta } =", "    const answer = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {\n      method: 'POST',\n      headers: { 'content-type': 'application/json' },\n      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token }),\n    });\n    const { success } = await answer.json();\n    if (!success) return new Response('That did not work. Please try again.', { status: 403 });\n\n    const { meta } ="]] },
      views: ['answers', 'journey', 'logs'],
      scene: () => ({
        server, secrets: { TURNSTILE_SECRET: SECRET },
        resources: { d1: { seats: { schema: 'CREATE TABLE seats (name TEXT);', location: 'wnam' } }, internet: turnstile() },
        people: [
          ...persons.map((name, i) => ({ from: people[i].from, name, at: 300 + i * 400, browser: false, do: book(name, `0.token-of-${name}`) })),
          ...Array.from({ length: 75 }, (_, i) => ({ from: ['miami', 'singapore', 'warsaw'][i % 3], name: 'a program', at: 100 + i * 30, bot: true, do: book(`J. Smith ${i}`, i === 70 ? '0.token-of-Rui' : '0.made-up') })),
        ],
      }),
      read: (r) => [['Seats for programs', num(count(r.visits, (v) => isBot(v) && v.status === 200))], ['Seats for people', num(count(real(r), (v) => v.status === 200))]],
    },
    {
      title: 'In the middle of it',
      text: `
It is Saturday, 21:40. The site is slow. The graph of requests has gone from 5 a second to 4,000, and all of it asks for the search page, which cannot be cached. The server is close to the end. Your phone does not stop.`,
      show: null,
      choose: {
        ask: 'What do you do first?',
        options: [
          { say: 'Write a rule with a managed challenge for the search page', good: true, why: 'You know what they want, so you can protect exactly that. People lose a second, simple programs fail, and the rest of the site stays as it is. Then you have time to look closer.' },
          { say: 'Turn on “Under Attack” mode for the whole site', why: 'It works, and it is there for the case that you do not understand what is happening. Everybody sees a waiting page then, and programs that you like, such as the app or the API, stop working. Keep it as the second step.' },
          { say: 'Buy a bigger server', why: 'Tomorrow the attacker rents a bigger army, and that is cheaper than a server. Never try to win this with strength.' },
          { say: 'Switch the cloud off, to take Cloudflare out of the way', why: 'Now the whole army goes to your server, and everybody can read its number in the DNS. This is the one thing that makes it worse for a long time.' },
        ],
      },
    },
  ],
  ends: {
    keep: 'Nobody can stop an army alone. Cloudflare takes the hit in hundreds of places, compares, and writes rules within seconds. You do your part before it happens: hide the server, answer from the cache, and check on the server if somebody is a person.',
    use: ['The cloud in every DNS record that leads to a website.', 'Turnstile for forms: login, sign-up, booking, contact.', 'A rate limit and a cache rule for each page that is expensive.'],
    not: ['Waiting until the first attack to look at the settings.', 'Turnstile without the check on the server.', 'Protecting the name, and leaving the number open.'],
    numbers: ['ddos.free', 'ddos.fast'],
    real: {
      title: 'On your own account',
      say: 'Find out if your server has a back door. Take its number from your DNS records, and ask it directly, as an attacker would.',
      files: [['terminal', '# If this shows your website, everybody can walk around Cloudflare.\ncurl -sv --max-time 10 http://YOUR-SERVER-NUMBER/ -H "Host: YOUR-DOMAIN"\n\n# The addresses your firewall should let in, and no others:\ncurl https://www.cloudflare.com/ips-v4']],
      after: 'Never test with real traffic in large amounts. You would be attacking the network of other people too. If you want to know what your server can take, read the terms of your provider first.',
    },
    connects: 'A firewall that lets in only Cloudflare is good. But why does the server need an open door at all?',
    ask: '/on-call Let us practise. My site gets 4,000 requests a second and I do not know why. Play the graphs and the logs, and ask me what I do.',
  },
  recall: [
    { q: 'Why does a rate limit for each address not stop a DDoS attack?', options: ['The limit starts to count only after an hour', 'Every single attacker stays below the limit', 'The attackers change their browser every time'], answer: 1, why: 'A thousand quiet computers are loud together. Only somebody who sees all of them can recognize it.' },
    { q: 'Your page is in the cache. The attacker asks for `/?1`, `/?2`, `/?3`. What happens?', options: ['All of them come from the cache', 'Each of them goes to your server', 'Cloudflare blocks question marks'], answer: 1, why: 'For the cache these are different pages, unless you tell it to ignore what comes after the question mark.' },
    { q: 'There is a Turnstile box on your page. What else do you need?', options: ['The box has to be on every page', 'The server has to check the token', 'The visitor has to log in first'], answer: 1, why: 'A program does not look at your page. It sends the form directly, with a token it has made up.' },
  ],
};
