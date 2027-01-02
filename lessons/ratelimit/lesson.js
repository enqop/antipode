import { count, ms, num, pct, size, KB, Response } from '../kit.js';

/** The computer on the mountain: four hands, 80 ms for each answer. */
const server = { ms: 80, hands: 4, backlog: 2000, uplink: 400, handle: (request) => {
  const { pathname } = new URL(request.url);
  return pathname.startsWith('/pictures/') ? new Response('a small picture', { headers: { 'cache-control': 'max-age=3600' } }) : Response.json({ seeing: 0.7, wind: 12, clouds: 0 });
} };
const STUDENT = '192.0.2.44';
const SCHOOL = '198.51.100.9';
const script = (n, perSecond, more = {}) => Array.from({ length: n }, (_, i) => ({ from: 'stockholm', name: 'the script', ip: STUDENT, agent: 'python-requests/2.32', path: '/api/sky', at: (i * 1000) / perSecond, browser: false, ...more }));
const others = [['lisbon', 'Rui'], ['tokyo', 'Kenji'], ['mumbai', 'Priya'], ['newyork', 'Omar'], ['lima', 'Lucía'], ['berlin', 'Greta'], ['lagos', 'Ada'], ['santiago', 'Ana']]
  .map(([from, name], i) => ({ from, name, path: '/api/sky', at: 1500 + i * 700, browser: false }));
/** Who has a key, and somebody who has none and makes one up each time. */
const keys = { 'stockholm-7': 'a student in Stockholm', ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`porto-${i}`, 'a school in Porto'])) };
const invented = Array.from({ length: 12 }, (_, i) => ({ from: 'london', name: 'a guesser', at: 700 + i * 400, browser: false, do: (v) => v.get('/api/sky', { headers: { 'x-api-key': `my-key-${i}` } }) }));
const isScript = (v) => v.who === 'the script';
const rest = (r) => r.visits.filter((v) => !isScript(v));

export default {
  id: 'ratelimit',
  steps: [
    {
      title: 'One script, and everybody waits',
      text: `
The observatory gives away its measurements. Everybody may ask \`/api/sky\` how clear the air is above the mountain.

A student in Stockholm has written a small program that asks once a minute. That was the plan. Because of a mistake, it asks 90 times a second. The student is asleep. Nobody is attacking anybody here.

The computer on the mountain can give 50 answers a second.`,
      guess: {
        ask: 'Eight other people ask for the same thing in the next few seconds. What do they notice?',
        options: ['Nothing. It is one visitor among many.', 'They wait in line behind the script', 'They get an error at once'],
        right: 1,
        why: (r) => `Ada in Lagos waited ${ms(rest(r).find((v) => v.who === 'Ada').ms)}. The server is fair in the wrong way: it answers in the order of arrival, and most of those who arrive are the script. **One visitor who takes too much is a problem for all the others.**`,
      },
      views: ['load', 'journey', 'answers'],
      focus: (r) => rest(r).find((v) => v.who === 'Ada').id,
      scene: () => ({ server, people: [...script(720, 90), ...others] }),
      read: (r) => [['The script asked', `${num(count(r.visits, isScript))} times`], ['The others waited', ms(pct(rest(r).map((v) => v.ms), 0.5))], ['Longest line', String(Math.max(...r.servers[0].samples.map((s) => s.waiting)))]],
    },
    {
      title: 'How often is fair?',
      text: `
A [[rate limit|rate limiting rule]] counts. It has four parts: **which requests** count, **whose** they are, **how many** are allowed in which time, and **what happens** after that.

Somebody has already written one. But 1,000 requests in ten seconds is more than this script ever sends. And there is a second visitor to think about: Greta opens the gallery, with 60 small pictures. Her browser asks for all of them within a second or two.`,
      files: { 'zone.tf': 'zone.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'The script is stopped after 50 requests or fewer. The eight others get their answer in less than two seconds, and Greta sees all 60 pictures.',
        test: (r) => {
          const got = count(r.visits, (v) => isScript(v) && v.status === 200 && v.start < 9000);
          const pictures = count(r.visits, (v) => v.path.startsWith('/pictures') && v.status === 200);
          if (pictures < 60) return `Greta sees ${pictures} of 60 pictures. A gallery is not a script.`;
          if (got > 50) return `The script got ${got} answers in the first seconds.`;
          const slow = rest(r).filter((v) => v.path === '/api/sky' && !(v.status === 200 && v.ms < 2000));
          return !slow.length || `${slow[0].who} ${slow[0].status === 200 ? `waited ${ms(slow[0].ms)}` : 'was stopped'}.`;
        },
        met: 'The script now hears **429 Too Many Requests**. A well written program understands this answer, and waits. And look at the server: it is bored. The requests that are too many do not reach it any more.',
      },
      hints: [
        'Greta and the script ask for different addresses. Count only what begins with `/api/`.',
        'The first line could be `starts_with(http.request.uri.path, \\"/api/\\")`.',
        '`requests_per_period` is the limit within the `period`, which is in seconds.',
      ],
      answer: { 'zone.tf': [['http.request.uri.path wildcard \\"/*\\"', 'starts_with(http.request.uri.path, \\"/api/\\")'], ['requests_per_period = 1000', 'requests_per_period = 50']] },
      views: ['load', 'gates', 'answers'],
      scene: () => ({ server, people: [...script(720, 90), ...others, ...Array.from({ length: 60 }, (_, i) => ({ from: 'berlin', name: 'Greta', ip: '198.51.100.77', path: `/pictures/${i}.jpg`, at: 2000 + i * 20 }))] }),
      read: (r) => [['Answers for the script', num(count(r.visits, (v) => isScript(v) && v.status === 200))], ['Told to wait', num(count(r.visits, (v) => v.status === 429))], ['The others waited', ms(pct(rest(r).filter((v) => v.path === '/api/sky').map((v) => v.ms), 0.5))]],
    },
    {
      title: 'Thirty children, one address',
      text: `
On Tuesday, a school in Porto has its hour of astronomy. Thirty children ask for the sky, each of them three times.

A house, an office or a school often has only one address on the internet. Everybody inside shares it. For the rule, thirty children are one visitor.`,
      show: ['zone.tf'], locked: true,
      knobs: [{ id: 'n', label: 'Allowed in 10 seconds', value: 50, options: [10, 50, 100, 200, 1000].map((value) => ({ value, label: String(value) })), file: 'zone.tf', at: /(requests_per_period = )\d+/ }],
      goal: {
        say: 'Every child gets an answer every time, and the script is still stopped.',
        test: (r) => {
          const lost = count(r.visits, (v) => v.who === 'a child' && v.status !== 200);
          if (lost) return `${lost} questions from the school got no answer.`;
          return count(r.visits, (v) => isScript(v) && v.status === 429) > 300 || 'The script is hardly stopped at all.';
        },
        met: 'There is room between the two: 90 requests from a whole class, and 900 from a broken program. **Look at what honest visitors do on their busiest day, and put the limit well above that.**',
      },
      because: 'Counting by address is simple, and always a little unfair. The better question is “who is this?” If every user of your API has a key, you can count by key. Two steps from here, a Worker does it.',
      views: ['gates', 'load', 'answers'],
      scene: () => ({ server, people: [...script(900, 90), ...Array.from({ length: 90 }, (_, i) => ({ from: 'lisbon', name: 'a child', ip: SCHOOL, path: '/api/sky', at: 500 + i * 85, browser: false }))] }),
      read: (r) => [['Children without an answer', num(count(r.visits, (v) => v.who === 'a child' && v.status !== 200))], ['Script: answers', num(count(r.visits, (v) => isScript(v) && v.status === 200))], ['Script: stopped', num(count(r.visits, (v) => isScript(v) && v.status === 429))]],
    },
    {
      title: 'A limit has a small print',
      text: `
The rule now says 100 in ten seconds. Somebody else likes the data so much that they copy all of it. They have read about limits, and they rent computers in several cities.

Can they get more than 100 answers in ten seconds?`,
      show: ['zone.tf'],
      break: {
        claim: 'With this rule, one person can never get more than 100 answers in ten seconds.',
        broken: (r) => count(r.visits, (v) => v.status === 200 && v.end < 10_500) > 100,
        because: 'There are two reasons. Every rented computer has its own address. And Cloudflare counts in each data center by itself, because a counter for the whole world would make every request wait for a journey around it [^ratelimit.colo]. **A rate limit protects your server. It is not an accountant.** If a number has to be exact, such as “three free downloads each”, use a [[Durable Object]].',
      },
      knobs: [{ id: 'places', label: 'Rented computers', value: 1, options: [1, 2, 4, 8].map((value) => ({ value, label: String(value) })) }],
      views: ['planet', 'gates', 'load'],
      scene: ({ k, files }) => ({
        server: { ...server, hands: 40 },
        files: { 'zone.tf': files['zone.tf'].replace(/requests_per_period = \d+/, 'requests_per_period = 100') },
        people: ['stockholm', 'newyork', 'singapore', 'saopaulo', 'tokyo', 'sydney', 'london', 'seattle'].slice(0, k.places).flatMap((from, p) => Array.from({ length: 160 }, (_, i) => ({ from, name: 'the copier', ip: `192.0.2.${60 + p}`, path: '/api/sky', at: i * 55, browser: false }))),
      }),
      read: (r) => [['Answers in ten seconds', num(count(r.visits, (v) => v.status === 200 && v.end < 10_500))], ['Stopped', num(count(r.visits, (v) => v.status === 429))]],
    },
    {
      title: 'Count people, not addresses',
      text: `
The observatory now gives a free key to everybody who asks. The key comes with each request, and a Worker looks it up in a list, the [[KV]] store with the name \`KEYS\`. A key that nobody has given out gets the answer 401. So the Worker knows who is asking.

In \`wrangler.jsonc\` there is a counter with the name \`FAIR\`. The code can ask it:

\`const { success } = await env.FAIR.limit({ key: 'some text' })\`

It counts one more for this text, and says if that is still within the limit.`,
      files: { 'zone.tf': null, 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Every key may ask 20 times in ten seconds. After that, the answer is 429. The thirty children all have their own key, and all get their answers.',
        test: (r) => {
          const lost = count(r.visits, (v) => v.who === 'a child' && v.status !== 200);
          if (lost) return `${lost} questions from the school got no answer. Do they share one counter?`;
          const invented = r.visits.filter((v) => v.who === 'a guesser' && v.status !== 401);
          if (invented.length) return `Somebody invents a new key for every request, and gets ${invented[0].status}. A key that is not in KEYS should hear 401.`;
          const got = count(r.visits, (v) => isScript(v) && v.status === 200);
          if (got > 20) return `The script got ${got} answers.`;
          return count(r.visits, (v) => isScript(v) && v.status === 429) > 0 || `The script should hear 429, and not ${r.visits.find((v) => isScript(v) && v.status !== 200)?.status}.`;
        },
        met: 'The same school, the same address, and a much lower limit. It works because you count the right thing. And it only works because the Worker looks the key up first. **A counter for each key is no limit at all if anybody can invent a new key.**',
      },
      hints: [
        'Ask the counter after the key was found, and before you pass the request on: `const { success } = await env.FAIR.limit({ key });`',
        'If `success` is false, answer yourself: `new Response(\'…\', { status: 429 })`.',
      ],
      answer: { 'src/index.js': [["    return fetch(request);", "    const { success } = await env.FAIR.limit({ key });\n    if (!success) {\n      return new Response('Slow down, please. Try again in ten seconds.', {\n        status: 429,\n        headers: { 'retry-after': '10' },\n      });\n    }\n\n    return fetch(request);"]] },
      because: 'An answer that says how long to wait is a kindness, and it is also useful. Programs that read `retry-after` stop knocking.',
      views: ['answers', 'load', 'logs'],
      scene: () => ({ server, resources: { kv: { KEYS: keys } }, people: [...invented, ...script(300, 40).map((p) => ({ ...p, path: undefined, do: (v) => v.get('/api/sky', { headers: { 'x-api-key': 'stockholm-7' } }) })), ...Array.from({ length: 90 }, (_, i) => ({ from: 'lisbon', name: 'a child', ip: SCHOOL, at: 500 + i * 75, browser: false, do: (v) => v.get('/api/sky', { headers: { 'x-api-key': `porto-${i % 30}` } }) }))] }),
      read: (r) => [['Children without an answer', num(count(r.visits, (v) => v.who === 'a child' && v.status !== 200))], ['Script: answers', num(count(r.visits, (v) => isScript(v) && v.status === 200))], ['Script: 429', num(count(r.visits, (v) => isScript(v) && v.status === 429))]],
    },
  ],
  ends: {
    keep: 'Somebody who takes too much is usually not an enemy. A rate limit protects all the others. Decide what you count, whose it is, and how many are fair. Put the limit well above the busiest honest visitor.',
    use: ['APIs, searches and everything that costs you work.', 'Logins, so that nobody can try thousands of passwords.', 'Expensive calls to an AI model.'],
    not: ['Exact numbers, such as a quota that somebody has paid for.', 'As a defence against an attack from many thousand computers. Each of them stays below the limit. That is the next lesson.'],
    numbers: ['ratelimit.free', 'ratelimit.colo'],
    real: {
      title: 'On your own account',
      say: 'Send yourself more requests than the rule allows, and look at the numbers that come back. This takes ten seconds and is allowed, because it is your own site.',
      files: [['terminal', 'for i in $(seq 1 60); do\n  curl -s -o /dev/null -w "%{http_code} " https://YOUR-DOMAIN/api/sky\ndone'], ['wrangler.jsonc', '"ratelimits": [\n  { "name": "FAIR", "namespace_id": "1001", "simple": { "limit": 20, "period": 10 } }\n]']],
      after: 'You will see `200` many times and then `429`. The rule needs a moment to notice, so do not expect the change exactly at the limit.',
    },
    connects: 'A limit works against one visitor who is too loud. What if a hundred thousand come at once, and each of them is quiet?',
    ask: '/architect My API is used by schools, by phones and by a few scripts. What should I count, and which limits are fair?',
  },
  recall: [
    { q: 'Your limit is 50 requests in ten seconds for each address. Whom do you stop by mistake?', options: ['A visitor with a slow line, whose requests all arrive late', 'A school or an office, where many people share one address', 'A visitor from far away, who is counted in two data centers'], answer: 1, why: 'Many people can sit behind one address. Look at your busiest honest visitor before you choose the number.' },
    { q: 'Which status says “too many requests”?', options: ['403', '429', '503'], answer: 1, why: '429 Too Many Requests. With `retry-after` you can say how long to wait.' },
    { q: 'Is a rate limit exact?', options: ['Yes. The whole world is counted as one.', 'No. Each data center counts by itself.', 'Yes. But the count is one minute late.'], answer: 1, why: 'Exact numbers belong into a Durable Object. A rate limit protects the server.' },
  ],
};
