import { count, ms, num, pct, share, sum, usd } from '../kit.js';

const GUIDE = `You are the guide of the Quieto Observatory. Answer only from these notes. If the answer is not there, say so.
We are open from Thursday to Sunday, from 21:00 to 24:00.
A ticket costs 8,000 pesos. Children under 12 pay nothing.
It is cold on the mountain at night. Bring a warm jacket.
The bus leaves from the main square of Vicuña at 20:00 and goes back at 00:30.
In winter, the rings of Saturn can be seen in the small telescope.
You can cancel a reservation until noon of the same day.
`;
const resources = { kv: { NOTES: { guide: GUIDE } } };
const POPULAR = ['When are you open?', 'What does a ticket cost?', 'What should I wear?', 'How do I get there by bus?', 'Can I see the rings of Saturn?'];
const RARE = ['Is it cold in January?', 'Do children pay?', 'When does the bus go back?', 'Can I cancel my reservation?', 'Are you open on Friday?', 'How much is a ticket for my daughter?', 'Is the dome heated?'];
const PLACES = ['lima', 'santiago', 'lisbon', 'berlin', 'newyork', 'mexico', 'madrid', 'buenosaires'];
/** A month in a few seconds: most people ask one of five things. */
const evening = (n = 150, gap = 200) => (dice) => Array.from({ length: n }, (_, i) => {
  const question = i % 30 === 29 ? RARE[Math.floor(i / 30) % RARE.length] : POPULAR[Math.floor(dice() ** 1.6 * POPULAR.length)];
  return { from: PLACES[Math.floor(dice() * PLACES.length)], name: 'a visitor', at: i * gap, browser: false, do: (v) => v.post('/ask', question, { tag: question, headers: { 'x-user': `visitor-${i}` } }) };
});
const calls = (r) => r.usage['ai.calls'] ?? 0;
const aiCost = (r) => r.bill.lines.find((l) => l.meter === 'ai.neurons')?.cost ?? 0;
const isScript = (v) => v.who === 'a script';
const log = (r) => r.gateways.quieto ?? [];
const spentBy = (r, who) => sum(log(r).filter((l) => l.meta.user_id === who).map((l) => l.cost));

const WAYS = {
  same: ['When are you open?', 'When are you open?'],
  capital: ['When are you open?', 'when are you open?'],
  other: ['When are you open?', 'What are your opening hours?'],
};

export default {
  id: 'gateway',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'The same five questions',
      text: `
The guide is a success. A travel blog has written about it, and now 1.5 million questions arrive in a month.

Somebody has chosen a large model for it, just to be safe. You have a model, a Worker and a bill. What you do not have is an overview. Who asks what, how often, and what does it cost? Every call goes directly to the model, and nobody writes anything down.

Here are 150 of the questions.`,
      show: ['src/index.js'],
      guess: {
        ask: 'How many different questions are among these 150?',
        options: ['About 10', 'About 70', 'Nearly 150'],
        right: 0,
        why: (r) => `Exactly ${new Set(r.visits.map((v) => v.tag)).size}. People want to know when it is open, what it costs and what to wear. The model has thought about each of them again, ${calls(r)} times, and you have paid ${calls(r)} times.`,
      },
      views: ['answers', 'bill'],
      scene: () => ({ resources, people: evening(), month: { visits: 1.5e6 } }),
      read: (r) => [['Calls to the model', num(calls(r))], ['Different questions', String(new Set(r.visits.map((v) => v.tag)).size)], ['The model, a month', usd(aiCost(r))]],
    },
    {
      title: 'One door for all questions',
      text: `
[[AI Gateway]] stands between your code and the models. Every question passes through it, no matter which model it is for. It writes down each call with its price. And it can remember answers.

You do not have to install anything. You create a gateway once in the dashboard and give it a name, here \`quieto\`. (One with the name \`default\` makes itself on the first call.) \`env.AI.run\` takes a third argument, and there you say through which gateway the call should go:

\`{ gateway: { id: 'quieto', cacheTtl: 3600 } }\`

\`cacheTtl\` says for how many seconds an answer may be used again.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Every visitor gets an answer, and the model is called fewer than 25 times.',
        test: (r) => {
          if (r.visits.some((v) => v.status !== 200)) return 'Some visitors did not get an answer.';
          if (!log(r).length) return `The model was called ${calls(r)} times, and nothing went through the gateway.`;
          return calls(r) < 25 || `The gateway has seen every question, but it called the model ${calls(r)} times. May it remember the answers?`;
        },
        met: 'The same answers, with a tenth of the calls. And look at the times: an answer from the gateway is there before a model has read the question.',
      },
      hints: ['The third argument comes after `{ messages }`, with a comma in between.', '`env.AI.run(MODEL, { messages }, { gateway: { id: \'quieto\', cacheTtl: 3600 } })`'],
      answer: { 'src/index.js': [['env.AI.run(MODEL, { messages })', "env.AI.run(MODEL, { messages }, {\n      gateway: { id: 'quieto', cacheTtl: 3600 },\n    })"]] },
      views: ['answers', 'bill', 'journey'],
      scene: () => ({ resources, people: evening(), month: { visits: 1.5e6 } }),
      read: (r) => [['Calls to the model', num(calls(r))], ['Answered from memory', share(count(log(r), (l) => l.cached) / r.visits.length)], ['The model, a month', usd(aiCost(r))]],
    },
    {
      title: 'Exactly the same',
      text: `
A colleague says: “Great. From now on, nobody ever pays twice for the same question.”

Two people ask one after the other. Choose what the second one writes. And there is a second switch: somebody wants the guide to know what time it is, and puts the time into the message.`,
      files: { 'src/index.js': 'same.js' },
      show: ['src/index.js'],
      break: {
        claim: 'If two people want to know the same thing, the model is called only once.',
        broken: (r) => calls(r) > 1,
        because: 'The gateway compares the whole request, letter by letter [^gateway.exact]. A small letter at the beginning is enough, and it is a new question. The time in the message is the worst case: then **no** request is ever like another, and your cache is empty for good without any error. So put into a prompt only what the answer needs. And if you can, offer the five popular questions as buttons. Then they are always written the same way.',
      },
      knobs: [
        { id: 'way', label: 'The second person writes', value: 'same', options: Object.entries(WAYS).map(([value, [, label]]) => ({ value, label })) },
        { id: 'time', label: 'The time in the message', value: false, options: [{ value: false, label: 'no' }, { value: true, label: 'yes' }] },
      ],
      views: ['answers', 'journey'],
      scene: ({ k, files }) => ({
        resources,
        files: k.time ? { ...files, 'src/index.js': files['src/index.js'].replace("await env.NOTES.get('guide') }", "`${await env.NOTES.get('guide')}It is ${time}.` }") } : files,
        people: WAYS[k.way].map((q, i) => ({ from: ['lima', 'lisbon'][i], name: ['Lucía', 'Rui'][i], at: i * 3000, browser: false, do: (v) => v.post('/ask', q, { tag: q }) })),
      }),
      read: (r) => [['Calls to the model', String(calls(r))], ...r.visits.map((v) => [v.who, ms(v.ms)])],
    },
    {
      title: 'One of them does not sleep',
      text: `
Last night, a script asked 400 questions, each of them different. No cache helps against that. This one visitor cost as much as 400 others.

The Worker now writes the name of the user on each call, as \`metadata\`. In the settings of the gateway, a **policy** can say how much somebody may spend [^gateway.policy]. When it is used up, the gateway says no.

A cent is a lot here. It pays for about 170 questions. Which policy is right?`,
      files: { 'src/index.js': 'budget.js' },
      show: ['src/index.js'], locked: true,
      knobs: [{ id: 'policy', label: 'The policy', value: 'none', options: [{ value: 'none', label: 'no limit' }, { value: 'shared', label: 'half a cent a day, for all together' }, { value: 'each', label: 'half a cent a day, for each user' }] }],
      goal: {
        say: 'The script is stopped, and all the visitors get their answers.',
        test: (r) => {
          const lost = count(r.visits, (v) => !isScript(v) && v.status !== 200);
          const got = count(r.visits, (v) => isScript(v) && v.status === 200);
          if (lost) return `${lost} visitors get no answer, because the script has used up the budget of all.`;
          return got < 100 || `The script got ${got} answers.`;
        },
        met: 'A limit for all together protects your money, and lets one person switch off the guide for everybody. A limit for each user protects both.',
      },
      because: 'Have both in the end: a small budget for each user, and a large one for all, which only stops when something is really wrong. And be careful with the first policy that you write. From then on, the gateway turns away everything that fits no policy [^gateway.closed].',
      views: ['answers', 'bill', 'logs'],
      scene: ({ k }) => ({
        resources: { ...resources, gateways: { quieto: k.policy === 'none' ? {} : k.policy === 'shared' ? { budget: 0.005 } : { budget: 0.005, per: 'user_id' } } },
        people: (dice) => [...evening(80, 380)(dice), ...Array.from({ length: 400 }, (_, i) => ({ from: 'warsaw', name: 'a script', at: i * 75, bot: true, do: (v) => v.post('/ask', `Tell me about star number ${i}`, { headers: { 'x-user': 'script-7' } }) }))],
      }),
      read: (r) => [['Answers for the script', num(count(r.visits, (v) => isScript(v) && v.status === 200))], ['The script has cost', `${(spentBy(r, 'script-7') * 100).toFixed(1)} cents`], ['Visitors without an answer', num(count(r.visits, (v) => !isScript(v) && v.status !== 200))]],
    },
    {
      title: 'The model has a bad day',
      text: `
It happens to every provider. For twenty minutes, one of the models answers only: “Capacity temporarily exceeded.”

Your guide does not depend on this one model. There are others, and they understand the same messages. In the file there is a function \`ask\`, and it can ask any of them. For now, it is called once.`,
      files: { 'src/index.js': 'fallback.js' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'While the first model is down, the second one answers. If both are down, the visitor gets an honest sentence with the status 503, and not an error page.',
        test: (r) => {
          const early = r.visits.filter((v) => v.start < 10_000);
          const late = r.visits.filter((v) => v.start >= 10_000);
          if (early.some((v) => v.status !== 200)) return `While only the first model is down, visitors see: “${early.find((v) => v.status !== 200).body.slice(0, 60)}”`;
          const bad = late.find((v) => v.status !== 503);
          return !bad || (bad.status === 500 ? `When both models are down, visitors see: “${bad.body.slice(0, 60)}”` : `When both models are down, the status should be 503. It is ${bad.status}.`);
        },
        met: 'A weaker model that answers is better than a better one that does not. And an honest sentence is better than an error page.',
      },
      hints: [
        'If a call fails, `ask` throws an error. Catch it: `try { return await ask(FIRST); } catch { … }`. The word `await` is needed, or the error escapes.',
        'In the `catch`, do the same with `SECOND`. In the inner `catch`, return a `new Response(\'…\', { status: 503 })`.',
      ],
      answer: { 'src/index.js': [['    return await ask(FIRST);', "    try {\n      return await ask(FIRST);\n    } catch {\n      try {\n        return await ask(SECOND);\n      } catch {\n        return new Response('The guide is resting. The opening hours are on our front page.', { status: 503 });\n      }\n    }"]] },
      because: 'The gateway can do this too. In its settings you can draw a **dynamic route**: first this model, then that one, and for free users always the small one. Then your code asks for `dynamic/guide` and does not know which model has answered.',
      views: ['answers', 'journey', 'logs'],
      focus: (r) => r.visits[0].id,
      scene: () => {
        const broken = { ai: ['@cf/openai/gpt-oss-120b'] };
        return {
          resources, broken,
          people: ['When are you open?', 'What does a ticket cost?', 'What should I wear?', 'Can I cancel my reservation?', 'Do children pay?'].map((q, i) => ({ from: PLACES[i], name: ['Lucía', 'Ana', 'Rui', 'Greta', 'Omar'][i], at: i < 3 ? i * 1500 : 12_000 + i * 1500, browser: false, do: (v) => v.post('/ask', q, { tag: q }) })),
          during: [{ at: 10_000, do: (w) => (broken.ai.push('@cf/google/gemma-4-26b-a4b-it'), w.say('Now the second model is down too')) }],
        };
      },
      read: (r) => r.visits.map((v) => [v.tag, `${v.status}: ${v.body.slice(0, 60)}`]),
    },
  ],
  ends: {
    keep: 'Send every call to a model through one gateway. Then you see who asks what and what it costs, the same question is paid only once, nobody can spend more than you allow, and a second model is there when the first one fails.',
    use: ['From the first day on. It is one more argument.', 'Several models from several companies, on one bill.', 'A budget for each user or each team.'],
    not: ['The cache for answers that depend on the person. “When is **my** visit?” must never come from memory.', 'Hoping that nobody finds your address. Somebody will, and it is your money.'],
    numbers: ['gateway.exact', 'gateway.policy', 'gateway.closed'],
    real: {
      title: 'On your own account',
      say: 'Add the third argument to your Worker, with the name `default`. This gateway creates itself. Ask your guide the same question three times, and then open AI, AI Gateway, Logs in the dashboard.',
      files: [['src/index.js', 'const answer = await env.AI.run(MODEL, { messages }, {\n  gateway: { id: \'default\', cacheTtl: 3600, metadata: { user_id: user.id } },\n});']],
      after: 'In the log you see each question, each answer, the tokens, the price and the time. If people write personal things to your guide, think about how long you want to keep this log. You can switch it off for each call.',
    },
    connects: 'So far, the guide only talks. Now it gets hands.',
    ask: '/in-my-code Find every place where we call a language model. Send them through one gateway, and tell me where a cache would be dangerous.',
  },
  recall: [
    { q: 'Someone puts the current time into every prompt. What happens to the cache of the gateway?', options: ['It finds an old answer every time', 'It never finds an answer again', 'It forgets everything after an hour'], answer: 1, why: 'It compares the whole request. With the time inside, each request is new.' },
    { q: 'You set one budget for all users together. What can go wrong?', options: ['The money is counted twice, for the user and for all', 'One user can use it up, and then nobody gets an answer', 'The budget starts again with each user who is new'], answer: 1, why: 'Give each user a small budget, and all together a large one.' },
    { q: 'What do you do when the model does not answer?', options: ['Ask the same model again and again, until it has an answer', 'Ask a second model, and if that fails, say so honestly', 'Show the message of the model, so that people know the reason'], answer: 1, why: 'Most models understand the same messages. So changing between them is easy.' },
  ],
};
