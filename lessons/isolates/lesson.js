import { max, Response } from '../kit.js';

const zone = { warm: true };
const numbers = (r) => r.visits.map((v) => Number(v.body));
const three = ['lima', 'lisbon', 'tokyo'];

export default {
  id: 'isolates',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'You are visitor number …',
      text: `
In the old days, every website had a counter. It is the smallest program that has to remember something, so let us write one.

The variable \`visitors\` stands **outside** of the function. It is made once, and then every request adds one to it. Thirty people open the page: ten in Lima, ten in Lisbon and ten in Tokyo.`,
      show: ['src/index.js'],
      guess: {
        ask: 'What is the highest number that anybody sees?',
        options: ['30', '10', '1'],
        right: (r) => ({ 30: 0, 10: 1, 1: 2 })[max(numbers(r))],
        why: (r) => `The highest number is ${max(numbers(r))}. There is not one counter. **There is one in every city**, and they know nothing of each other. Three people were told that they are number 1.`,
      },
      views: ['answers', 'planet', 'logs'],
      tell: (v) => Number(v.body),
      scene: () => ({ zone, people: Array.from({ length: 30 }, (_, i) => ({ from: three[i % 3], at: i * 400, name: undefined })) }),
      read: (r) => [['Visitors', String(r.visits.length)], ['Highest number', String(max(numbers(r)))], ['Running copies of the program', String(r.isolates.length)]],
      after: 'Your program runs in a small sealed room, called an [[isolate]]. Each data center opens its own when the first request arrives. In reality it can be several per city.',
    },
    {
      title: 'And then it forgets',
      text: `
A room that nobody visits is cleared out. Cloudflare needs the space for others. When the next person comes, a new room is opened, and the variable begins at zero again.

It also happens when you put a new version online, and sometimes for no reason that you can see. Here only people from Lima come. Change the time between them.`,
      show: ['src/index.js'],
      knobs: [{ id: 'gap', label: 'A visitor every', values: [1, 10, 50, 90, 300], value: 1, unit: 's' }],
      views: ['answers', 'logs'],
      tell: (v) => Number(v.body),
      scene: ({ k }) => ({ zone, people: Array.from({ length: 10 }, (_, i) => ({ from: 'lima', at: i * k.gap * 1000 })) }),
      read: (r) => [['Visitors', String(r.visits.length)], ['Highest number', String(max(numbers(r)))]],
      after: (r) => (max(numbers(r)) === 1 ? 'Everybody is the first. Nobody can tell you exactly how long a room stays open, and no program should depend on it. Here we assume one quiet minute.' : 'While somebody comes often enough, the memory stays. That is what makes this mistake so mean: **on a busy day everything looks fine**.'),
    },
    {
      title: 'Hello, Ana. Sorry, Rui.',
      text: `
A forgotten counter is annoying. This one is dangerous.

The page greets people by name, and asks a weather service in between. That takes a moment, and while it waits, the same room can serve **other people**. That is good: nobody has to stand in line. But look at where the name is kept.

Ana, Rui, Eva and Leo open the page from Lisbon at nearly the same time. Find the mistake, and repair it.`,
      files: { 'src/index.js': 'name.js' },
      open: ['src/index.js'],
      goal: {
        say: 'Everybody is greeted by their own name.',
        test: (r) => {
          const w = r.visits.find((v) => !v.body.includes(v.who));
          if (w) return w.status >= 500 ? `The Worker failed: ${w.error?.message}` : `${w.who} reads “${w.body}”`;
          return r.visits.every((v) => v.body.includes('clear')) || 'Everybody has their name. But the weather is gone, and it was on the page before.';
        },
        met: 'A variable inside of the function belongs to one request. A variable outside belongs to everybody. **Never keep anything about a person outside.** Cloudflare calls this one of the most common mistakes with Workers.',
      },
      hints: ['Two people share the variable `visitor`. The second one writes over the first, while the first still waits for the weather.', 'Write `const visitor = …` inside of the function, and delete the line at the top.'],
      answer: { 'src/index.js': [['let visitor;\n\n', ''], ['    visitor = new URL', '    const visitor = new URL']] },
      views: ['answers', 'logs', 'journey'],
      tell: (v) => (v.body.includes(v.who) ? 'their own name' : 'the name of somebody else'),
      scene: () => ({ zone, resources: { internet: { 'weather.example': { at: 'FRA', ms: 120, handle: () => new Response(JSON.stringify({ sky: 'clear' })) } } }, people: ['Ana', 'Rui', 'Eva', 'Leo'].map((name, i) => ({ from: 'lisbon', name, at: i * 45, path: `/?name=${name}` })) }),
      read: (r) => r.visits.map((v) => [`${v.who} reads`, v.body.split(',')[0]]),
    },
    {
      title: 'What the memory is good for',
      text: `
So is the space outside of the function useless? No. It is the right place for things that are **the same for everybody** and slow to make.

This Worker looks up stars in a catalogue. Before it can search, it has to read 300,000 lines, and that keeps the [[CPU time|processor]] busy. At the moment it does this again for every single visitor.

If the memory is lost, nothing bad happens. The next request just makes it again.`,
      files: { 'src/index.js': 'stars.js', 'src/catalogue.js': 'catalogue.js' },
      open: ['src/index.js'],
      goal: {
        say: 'Read the catalogue once per room and not once per visitor: less than a third of the processor time.',
        test: (r) => { if (r.visits.some((v) => v.status !== 200 || !v.body.includes('line'))) return 'Somebody did not get their star.'; const c = r.usage['workers.cpu']; return c < 56 || `All visits together kept the processor busy for ${c.toFixed(0)} ms.`; },
        met: 'Each room reads the catalogue once, when it opens. After that, every visitor finds it done.',
      },
      hints: ['Move `const stars = readCatalogue();` out of the function, to the top of the file.', 'It can stand right below the `import`.'],
      answer: { 'src/index.js': [["    const stars = readCatalogue();\n\n", ''], ["from './catalogue.js';\n", "from './catalogue.js';\n\nconst stars = readCatalogue();\n"]] },
      views: ['journey', 'bill', 'logs'],
      scene: () => ({ zone, month: { visits: 3e8 }, people: Array.from({ length: 24 }, (_, i) => ({ from: 'lima', at: i * 100, path: `/?star=${['Canopus', 'Sirius', 'Vega'][i % 3]}` })) }),
      read: (r) => [['Processor time, all visits', `${r.usage['workers.cpu'].toFixed(0)} ms`], ['Per visit', `${(r.usage['workers.cpu'] / r.visits.length).toFixed(1)} ms`]],
      after: 'The view called Bill shows what the difference is worth with 300 million visits a month.',
    },
    {
      title: 'Inside or outside?',
      text: 'Four things that a Worker may want to keep in a variable at the top of the file.',
      choose: {
        ask: 'Which of them may stand there?',
        options: [
          { say: 'The table that translates country codes into names', good: true, why: 'The same for everybody, and easy to make again.' },
          { say: 'The items in a visitor’s shopping cart', why: 'It would be shown to somebody else, or be gone in a minute. Usually both.' },
          { say: 'A pattern for checking email addresses', good: true, why: 'Made once, used by everybody.' },
          { say: 'How many tickets are left', why: 'Every city would count for itself. Three hundred cities would each sell the last ticket.' },
        ],
        note: 'More than one answer is right.',
      },
    },
  ],
  ends: {
    keep: 'A Worker is not one program. It is many copies of the same program, and each copy can disappear at any time. Whatever has to be **remembered** or **agreed on** needs a place outside of the Worker.',
    use: ['Memory outside of the function: for things that are the same for everybody and can be made again.'],
    not: ['Counters, sessions, carts, stocks, anything about a person.'],
    numbers: ['workers.memory'],
    connects: 'This is why Cloudflare has so many places to keep things: [[KV]], [[D1]], [[R2]], [[Durable Object|Durable Objects]]. They are the memory that Workers do not have. You meet them in the next part.\n\nThe small rooms are also why there is hardly any [[cold start]]. A [[container]] has to start an operating system’s worth of things. An isolate is only a new room in a program that is already running.',
    ask: '/in-my-code Look for state that is shared between requests in my Worker',
  },
  recall: [
    { q: 'You store the logged-in user in `let user;` at the top of the file. What happens on a busy day?', options: ['Each visitor has a `user` of their own', 'One visitor may see the data of another', 'The Worker stops when memory is full'], answer: 1, why: 'Many requests share the room, and the variable with it.' },
    { q: 'You test your counter on your own computer and it works. Why does it fail on the planet?', options: ['Your computer has one copy of the program. The planet has many.', 'Cloudflare deletes all variables after every single request.', 'The planet has a cache, and the cache remembers the old number.'], answer: 0, why: 'One room at home, hundreds outside.' },
  ],
};
