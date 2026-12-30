import { ms, max, avg, Response } from '../kit.js';

const json = (o) => () => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
const internet = {
  'weather.example': { at: 'FRA', ms: 120, handle: json({ sky: 'clear' }) },
  'moon.example': { at: 'IAD', ms: 90, handle: json({ phase: 'waning' }) },
  'comets.example': { at: 'SIN', ms: 60, handle: json(['C/2026 Q1']) },
  'statistics.example': { at: 'SYD', ms: 180, handle: json({ ok: true }) },
  'cameras.example': { at: 'SCL', ms: 200, handle: json({ picture: true }) },
};
const zone = { warm: true };
const cpu = (r) => r.usage['workers.cpu'] / r.visits.length;

export default {
  id: 'cpu',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Thinking and waiting',
      text: `
This Worker builds the page for tonight. It asks three services for the weather, the moon and the comets. They stand in Frankfurt, Virginia and Singapore.

Most of the time, the Worker does nothing. It waits for answers. A cook who waits for the oven is not cooking.`,
      show: ['src/index.js'],
      guess: {
        ask: 'The visit takes more than half a second. How much of it is on the bill?',
        options: ['For the whole time', 'For about a thousandth of a second', 'For half of it'],
        right: 1,
        why: (r) => `For ${cpu(r).toFixed(1)} milliseconds. Cloudflare counts [[CPU time]]: the time in which the processor really worked on your code. **Waiting costs nothing.** On most other platforms you rent the whole machine while it waits.`,
      },
      views: ['journey', 'planet', 'bill'],
      scene: () => ({ zone, resources: { internet }, people: [{ from: 'lisbon' }], month: { visits: 2e7 } }),
      read: (r) => [['The visitor waited', ms(r.visits[0].ms)], ['The processor worked', `${cpu(r).toFixed(1)} ms`]],
    },
    {
      title: 'Do not wait in line for yourself',
      text: `
Free or not, the visitor waits all the same. And look at the journey: the three questions are asked **one after the other**. The moon is only asked when the weather has answered. Nobody needs the weather to ask for the moon.

\`await\` means: stop here until it is there. If you start several things first and then wait for all of them, they run at the same time. \`Promise.all([a, b, c])\` waits for a list and gives you a list of results.`,
      open: ['src/index.js'],
      goal: {
        say: 'The visitor gets the same page in less than 400 milliseconds.',
        test: (r) => {
          const v = r.visits[0];
          let j;
          try { j = JSON.parse(v.body); } catch { return `The answer is broken: ${v.error?.message ?? v.body}`; }
          if (j.weather?.sky !== 'clear' || j.moon?.phase !== 'waning' || !Array.isArray(j.comets)) return 'Something is missing in the answer. It should have the weather, the moon and the comets.';
          if ((r.usage['internet.calls'] ?? 0) < 3) return 'It is fast, but nobody was asked. The page should still get all three answers from the three services.';
          return v.ms < 400 || `It took ${ms(v.ms)}.`;
        },
        met: 'Now you only wait for the slowest of the three. The bill did not change at all: the processor did the same work.',
      },
      hints: ['`const [weather, moon, comets] = await Promise.all([ … ]);`', 'Inside of the brackets: the three calls of `ask(…)`, without `await`, with commas between them.'],
      answer: { 'src/index.js': [["    const weather = await ask('https://weather.example/quieto');\n    const moon = await ask('https://moon.example/tonight');\n    const comets = await ask('https://comets.example/visible');", "    const [weather, moon, comets] = await Promise.all([\n      ask('https://weather.example/quieto'),\n      ask('https://moon.example/tonight'),\n      ask('https://comets.example/visible'),\n    ]);"]] },
      views: ['journey', 'planet', 'logs'],
      scene: () => ({ zone, resources: { internet }, people: [{ from: 'lisbon' }] }),
      read: (r) => [['The visitor waited', ms(r.visits[0].ms)], ['The processor worked', `${cpu(r).toFixed(1)} ms`]],
    },
    {
      title: 'Six at a time',
      text: `
So Promise.all solves everything? There are several cameras on the mountain, and this Worker asks all of them at once. Each needs 200 milliseconds.`,
      files: { 'src/index.js': 'many.js' },
      show: ['src/index.js'],
      break: {
        claim: 'With Promise.all, any number of questions takes as long as one.',
        broken: (r) => r.visits[0].ms > 480,
        because: 'A Worker can wait for the beginning of **six** answers at the same time [^workers.connections]. The seventh question stands in line until one of the first has come back. In the journey you can see the second wave.',
      },
      knobs: [{ id: 'n', label: 'Cameras', min: 1, max: 14, value: 3 }],
      views: ['journey', 'planet'],
      scene: ({ k }) => ({ zone, resources: { internet }, people: [{ from: 'lima', path: `/?n=${k.n}` }] }),
      read: (r) => [['The visitor waited', ms(r.visits[0].ms)]],
    },
    {
      title: 'Thinking too long',
      text: `
The other limit is thinking. On the free plan, the processor may work for **10 milliseconds** on one request [^workers.free.cpu]. That sounds like nothing. For most programs it is plenty: the average is 2.2 [^workers.average.cpu].

This Worker looks for stars that appear on two lists. It compares **every star with every other star**. With 2,000 stars, that is two million comparisons. Cloudflare stops it, and the visitor sees **error 1102**.

You could pay for more time. Or you could think for a moment, so that the processor does not have to.`,
      files: { 'src/index.js': 'doubles.js', 'src/stars.js': 'stars.js' },
      open: ['src/index.js'],
      goal: {
        say: 'Find all 40 stars on the free plan.',
        test: (r) => {
          const v = r.visits[0];
          if (v.error?.code === 1102) return `Error 1102. The processor had worked for ${r.usage['workers.cpu'].toFixed(0)} ms and was stopped. A list inside a list counts as a loop, also when it is written with \`filter\` or \`forEach\`.`;
          let j;
          try { j = JSON.parse(v.body); } catch { return `The Worker failed: ${v.error?.message ?? v.body}`; }
          return (j.twice === 40 && j.stars === 2000) || `It is fast enough, but it found ${j.twice} stars. There should be 40.`;
        },
        met: 'One walk through the list, with a notebook in the hand: **have I seen this position before?** That is 2,000 steps and not two million.',
      },
      hints: ['How would you do it with paper? You would write down every position you have seen, and check each new one against your notes.', 'The notebook is a `Set`: `seen.has(x)` asks, and `seen.add(x)` writes down. Both are fast, however long the list is.', 'You need only one loop: `for (const star of stars) { … }`'],
      answer: { 'src/index.js': [["    for (let i = 0; i < stars.length; i++) {\n      for (let j = i + 1; j < stars.length; j++) {\n        if (stars[i].position === stars[j].position) twice.push(stars[i].name);\n      }\n    }", "    const seen = new Set();\n    for (const star of stars) {\n      if (seen.has(star.position)) twice.push(star.name);\n      seen.add(star.position);\n    }"]] },
      views: ['logs', 'journey'],
      scene: () => ({ zone, plan: 'free', people: [{ from: 'lisbon' }] }),
      read: (r) => [['The processor worked', `${r.usage['workers.cpu'].toFixed(1)} ms`], ['Answer', String(r.visits[0].status)]],
    },
    {
      title: 'After the answer',
      text: `
The university would like some statistics, so the Worker reports each visit to a computer in Sydney. The visitor has nothing from that. But they wait for it.

Some work can be done when the visitor is already gone. \`ctx.waitUntil(…)\` tells Cloudflare: keep this going, but do not hold up the answer.

Careful: if you only delete the word \`await\`, the work may be cut off when the answer is sent.`,
      files: { 'src/index.js': 'log.js' },
      open: ['src/index.js'],
      goal: {
        say: 'Everybody gets their page in under 150 milliseconds, and Sydney still hears of every visit.',
        test: (r) => {
          const heard = r.usage['internet.calls'] ?? 0;
          if (r.visits.some((v) => v.status !== 200)) return `A visit failed: ${r.visits.find((v) => v.status !== 200).error?.message}`;
          if (heard < r.visits.length) return `Sydney heard of ${heard} of ${r.visits.length} visits. The rest was cut off when the answer was sent.`;
          return max(r.visits.map((v) => v.ms)) < 150 || `The slowest visitor waited ${ms(max(r.visits.map((v) => v.ms)))}.`;
        },
        met: 'The visitor is happy, and the report arrives a moment later. You have up to 30 seconds for such things [^workers.waituntil]. For work that must **not** get lost, there is something stronger: a [[queue]].',
      },
      hints: ['Give the call to `ctx.waitUntil( … )` in place of `await`.'],
      answer: { 'src/index.js': [['    await report(request.cf.city);', '    ctx.waitUntil(report(request.cf.city));']] },
      views: ['journey', 'planet'],
      scene: () => ({ zone, resources: { internet }, people: ['lisbon', 'newyork', 'lagos', 'tokyo'].map((from, i) => ({ from, at: i * 300 })) }),
      read: (r) => [['Average wait', ms(avg(r.visits.map((v) => v.ms)))], ['Reports that arrived', `${r.usage['internet.calls'] ?? 0} of ${r.visits.length}`]],
    },
  ],
  ends: {
    keep: 'Cloudflare counts how long the processor **thinks**, and not how long the program waits. So a Worker can wait for slow services all day. What it must not do is think for long. And your visitors do not care which of the two it was: start things together that do not need each other.',
    use: ['`Promise.all` for questions that do not depend on each other.', '`ctx.waitUntil` for things that the visitor does not need: statistics, filling a cache, writing a log.'],
    not: ['Heavy work such as converting a video. Use [Containers](https://developers.cloudflare.com/containers/), or a service that is made for it.', '`waitUntil` for things that must happen, such as a payment. If they fail, nobody will ever know.'],
    numbers: ['workers.free.cpu', 'workers.paid.cpu', 'workers.average.cpu', 'workers.connections', 'workers.waituntil', 'workers.price.cpu'],
    real: {
      title: 'On your own account',
      say: 'On the paid plan you can set your own limit. A low limit protects you from an expensive mistake.',
      files: [['wrangler.jsonc', '{\n  "limits": { "cpu_ms": 50 }\n}']],
    },
    connects: 'You have made the questions run at the same time. But sometimes the second question needs the answer to the first. Then only one thing helps: being close to whoever you ask. That is the next lesson.',
    ask: '/in-my-code Find places in my Worker where it waits for things one after the other, although it does not have to',
  },
  recall: [
    { q: 'A Worker waits 5 seconds for a slow service and then thinks for 2 ms. What does Cloudflare charge?', options: ['5 seconds', '2 milliseconds', '5.002 seconds'], answer: 1, why: 'Only the time in which the processor worked.' },
    { q: 'Error 1102 means:', options: ['The visitor was blocked.', 'The Worker used too much processor time.', 'The Worker waited too long for another server.'], answer: 1, why: 'Thinking has a limit. Waiting has practically none.' },
  ],
};
