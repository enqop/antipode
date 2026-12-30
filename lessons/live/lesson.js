import { ms, avg, num, usd } from '../kit.js';

const zone = { warm: true };
const S = 1000;
const NEWS = [[12, 'The dome is opening'], [27, 'First light: Saturn'], [44, 'Look at that ring!']];
const CITIES = ['santiago', 'lima', 'newyork', 'lisbon', 'berlin', 'mumbai', 'tokyo', 'sydney'];
const observer = (news) => ({ from: 'santiago', name: 'the observer', browser: false, do: async (v) => { for (const [at, text] of news) { await v.sleep(at * S - (v.planet?.now ?? 0) > 0 ? at * S - v.planet.now : 0); await v.post('/', text); } } });

/** People who look on. What they hear, and when, ends up in `heard`. */
function audience(n, until, listen) {
  const heard = [];
  return { heard, people: Array.from({ length: n }, (_, i) => ({ from: CITIES[i % CITIES.length], name: `a visitor in ${CITIES[i % CITIES.length]}`, at: 100 + i * 37, browser: false, do: (v) => listen(v, i, (text) => heard.push({ i, text, at: v.planet.now }), until) })) };
}
const ask = (every) => async (v, i, hear, until) => {
  let last = 'nothing yet';
  await v.sleep((i / 40) * every * S);
  while (v.planet.now < until) {
    const { text } = await v.get('/');
    if (text !== last) hear((last = text));
    await v.sleep(every * S);
  }
};
const listen = async (v, i, hear, until) => {
  const line = await v.socket('/', hear);
  await v.sleep(until - v.planet.now);
  line.close();
};
const delay = (heard, news = NEWS) => avg(heard.map((x) => { const n = news.find(([, t]) => t === x.text); return n ? x.at - n[0] * S : 0; }));

export default {
  id: 'live',
  files: { 'src/index.js': 'asking.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Are we there yet?',
      text: `
Tonight the observatory shows Saturn live. Whenever something happens in the dome, a line of text should appear on every screen in the world.

But on the web, the visitor always speaks first. A server cannot call you. So the page does what children do in the back of a car. It asks again and again: “Anything new?” This is called **polling**.

Forty people look on for one minute. In this minute, the observer says three things.`,
      show: ['src/index.js'],
      guess: {
        ask: 'Every page asks once in two seconds. How many questions are asked for three pieces of news?',
        options: ['About 120', 'About 1,200', 'About 12,000'],
        right: 1,
        why: (r) => `${num(r.visits.length - 3)} questions with your setting. Nearly all of them were answered with “nothing new”. And each of them wakes the Worker and the object. If you ask less often, the news arrive later. If you ask more often, you pay more. There is no good setting.`,
      },
      knobs: [{ id: 'every', label: 'Each page asks every', values: [1, 2, 5, 15, 30], value: 2, unit: 's' }],
      views: ['planet', 'answers', 'bill'],
      tell: () => undefined,
      scene: ({ k }) => { const a = audience(40, 60 * S, ask(k.every)); return { zone, people: [observer(NEWS), ...a.people], month: 60 * 3 * 30 * 10, collect: () => ({ late: delay(a.heard) }) }; },
      read: (r) => [['Questions', num(r.visits.length - 3)], ['News arrive after', ms(r.extra.late)], ['400 people, 3 hours, every night of a month', usd(r.bill.total)]],
    },
    {
      title: 'A line that stays open',
      text: `
A [[WebSocket]] begins like any other request. Then both sides agree to keep the line open. From now on each of them can speak whenever there is something to say.

But who holds the other end of forty lines? A Worker cannot: it is gone after each answer, and the forty people have forty different Workers. They need **one place where all lines come together**. You know that place. It is a [[Durable Object]].

The lines are open already. The observer speaks, and nobody hears it.`,
      files: { 'src/index.js': 'live.js' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'All forty people hear all three pieces of news.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status >= 400);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const n = r.extra.heard;
          return n === 120 || (n === 0 ? 'Nobody has heard anything.' : `${n} messages arrived. It should be 120, three for each person.`);
        },
        met: 'No questions any more. The news travel once to each person, as fast as the distance allows. The messages that go **out** are free [^do.messages].',
      },
      hints: ['`this.ctx.getWebSockets()` gives you all the open lines.', '`for (const line of this.ctx.getWebSockets()) line.send(text);`'],
      answer: { 'src/index.js': [['    // Write here: send it to everybody who is connected.\n', '    for (const line of this.ctx.getWebSockets()) line.send(text);\n']] },
      views: ['planet', 'bill', 'logs'],
      scene: () => { const a = audience(40, 60 * S, listen); return { zone, people: [observer(NEWS), ...a.people], month: 60 * 3 * 30 * 10, collect: () => ({ late: delay(a.heard), heard: a.heard.length }) }; },
      read: (r) => [['Requests', num(r.visits.length)], ['Messages received', String(r.extra.heard)], ...(r.extra.heard ? [['News arrive after', ms(r.extra.late)]] : [])],
    },
    {
      title: 'Who pays for the silence?',
      text: `
Astronomy is mostly waiting. In an evening of eight hours, the observer says ten things. The rest is silence.

There are two ways to hold a line, and only one word is different. With \`dome.accept()\`, the object holds it itself. With \`this.ctx.acceptWebSocket(dome)\`, Cloudflare holds it for the object.

A hundred observatories now use your service, every night of the month.`,
      files: { 'src/index.js': 'sleeping.js', 'src/awake.js': 'awake.js', 'src/worker.js': 'entry.js' },
      show: ['src/index.js', 'src/awake.js'],
      guess: {
        ask: 'The object holds the lines itself. For how much of the eight hours is it awake?',
        options: ['A few seconds, when somebody speaks', 'All eight hours', 'About one hour'],
        right: 1,
        why: () => 'While it holds an open line, it cannot sleep, and you pay for the time it is awake [^do.accept]. Turn the knob to the other way. After ten quiet seconds the object goes to sleep, and the lines **stay open**. If somebody speaks, it wakes up, and the visitors do not notice anything. This is called [[hibernation]].',
      },
      knobs: [{ id: 'main', label: 'Who holds the lines', value: 'src/awake.js', file: 'wrangler.jsonc', at: /("main": ")[^"]+/, options: [{ value: 'src/awake.js', label: 'the object: accept()' }, { value: 'src/index.js', label: 'Cloudflare: acceptWebSocket()' }] }],
      views: ['bill', 'planet'],
      scene: () => {
        const H = 8 * 3600;
        const news = Array.from({ length: 10 }, (_, i) => [i * H / 10 + 600, `message ${i + 1}`]);
        const a = audience(8, H * S, listen);
        return { zone, people: [observer(news), ...a.people], month: 100 * 30, collect: () => ({ heard: a.heard.length }) };
      },
      read: (r) => [['Awake in one evening', r.usage['do.seconds'] > 3600 ? `${(r.usage['do.seconds'] / 3600).toFixed(1)} hours` : ms(r.usage['do.seconds'] * 1000)], ['Messages received', String(r.extra.heard)], ['100 observatories, one month', usd(r.bill.total)]],
      after: (r, k) => (k.main === 'src/awake.js' ? 'It works perfectly, and nobody would notice the mistake until the bill comes.' : 'The same messages, the same visitors. The difference is one line of code.'),
    },
    {
      title: 'Who said that?',
      text: `
The visitors may write as well now. Each one gives a name when connecting. The object keeps the names in a \`Map\`, and puts them in front of every message.

At the beginning it works. Later in the evening, after some silence, the messages come from somebody called “undefined”.

You already know why. What an object keeps in a variable is lost when it sleeps. But the lines stay, and you can stick a small note on each of them.`,
      files: { 'src/index.js': 'chat.js', 'src/awake.js': null, 'src/worker.js': null, 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Every message comes with the right name, also after half a minute of silence.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status >= 400);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const broken = r.jobs.find((j) => j.error);
          if (broken) return broken.error.message;
          const { said } = r.extra;
          if (said.length !== 3) return `Greta should have heard three messages, and she heard ${said.length}.`;
          const wrong = said.find((t) => !/^(Kenji|Greta): /.test(t));
          return !wrong || `Greta reads: “${wrong}”`;
        },
        met: 'The note is kept together with the line. If the object wakes up, everything it needs to know is still there.',
      },
      hints: ['The note is written with `dome.serializeAttachment({ name })`.', 'And read with `from.deserializeAttachment()`. It gives you back the same object.'],
      answer: { 'src/index.js': [['  names = new Map();\n\n', ''], ['    this.names.set(dome, name);\n', '    dome.serializeAttachment({ name });\n'], ['const name = this.names.get(from);', 'const { name } = from.deserializeAttachment();']] },
      views: ['planet', 'logs'],
      scene: () => {
        const said = [];
        return {
          zone,
          people: [
            { from: 'berlin', name: 'Greta', browser: false, do: async (v) => { const l = await v.socket('/?name=Greta', (t) => said.push(t)); await v.sleep(6 * S); l.send('Hello from Berlin'); await v.sleep(50 * S); l.close(); } },
            { from: 'tokyo', name: 'Kenji', at: 1000, browser: false, do: async (v) => { const l = await v.socket('/?name=Kenji'); await v.sleep(2 * S); l.send('Hello from Tokyo'); await v.sleep(35 * S); l.send('Is that Titan?'); await v.sleep(15 * S); l.close(); } },
          ],
          collect: () => ({ said }),
        };
      },
      read: (r) => r.extra.said.map((t, i) => [`Greta reads, ${['first', 'then', 'after the silence'][i] ?? 'and'}`, t]),
    },
  ],
  ends: {
    keep: 'With a WebSocket the server can speak first. A Durable Object is where all the lines come together. Use `acceptWebSocket`, so that it can sleep while nobody speaks, and keep what it must know in the storage or on the line.',
    use: ['Chats, live scores, dashboards, games, documents with several cursors.', 'Progress of a long job, shown to the person who is waiting for it.'],
    not: ['News that may be a minute late. A page that asks once a minute, with an answer from the cache, is simpler and costs nothing.', 'Tens of thousands of people in one room. Split them over several objects that pass messages on to each other.'],
    numbers: ['do.accept', 'do.messages', 'do.sleep', 'do.price.duration'],
    real: {
      title: 'On your own account',
      say: 'Run it on your computer and open two terminals with a small tool that speaks WebSocket.',
      files: [['terminal', 'npx wrangler dev\nnpx wscat -c "ws://localhost:8787/?name=Kenji"\nnpx wscat -c "ws://localhost:8787/?name=Greta"']],
    },
    connects: 'Everything so far was new. But most companies already have a database, full of data, on a server somewhere. It can stay where it is.',
    ask: '/architect I want live cursors in a shared document. How many Durable Objects, what goes into storage, and what happens at 5,000 people?',
  },
  recall: [
    { q: 'Why does a chat need a Durable Object and not only a Worker?', options: ['A Worker can only send pages, and no single lines of text', 'All open lines have to come together in one place', 'A Worker is too far away from most of the people in the chat'], answer: 1, why: 'Each visitor may be with a different Worker, in a different city. Somebody has to know all of them.' },
    { q: 'What does `acceptWebSocket` do better than `accept`?', options: ['The messages arrive faster than before', 'The object can sleep while the lines stay open', 'More people can be in the same room'], answer: 1, why: 'And sleeping costs nothing. For a quiet room, that is almost all of the time.' },
  ],
};
