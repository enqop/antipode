import { ms, max, avg, count, place } from '../kit.js';

const zone = { warm: true };
const BOOKINGS = 'CREATE TABLE bookings (hour TEXT, who TEXT);';
const book = (from, name, at, hour = '22:00', more = {}) => ({ from, name, at, browser: false, do: (v) => v.post('/', { hour, who: name, ...more }) });
const said = (v) => { try { return JSON.parse(v.body); } catch { return {}; } };
const won = (r, hour) => r.visits.filter((v) => said(v).ok && (!hour || v.hour === hour));
const verdict = (v) => (v.status !== 200 ? 'an error' : said(v).ok ? 'got the hour' : `no, ${said(v).who} has it`);
const names = ['Kenji', 'Greta', 'Priya', 'Ana', 'Bruno', 'Zoe', 'Omar', 'Lena'];

export default {
  id: 'objects',
  files: { 'src/index.js': 'database.js', 'wrangler.jsonc': 'database.jsonc' },
  steps: [
    {
      title: 'Two people, one hour',
      text: `
On clear nights, amateurs can book the big telescope by the hour. The Worker looks in the database if the hour is free. If it is, it writes down the name.

The database is the original, no copies, no cache. Kenji in Tokyo and Greta in Berlin both want 22:00, and they press the button at the same moment.`,
      show: ['src/index.js'],
      guess: {
        ask: 'Who gets the telescope?',
        options: ['The one whose request arrives first', 'Both of them', 'Nobody, because the database refuses'],
        right: 1,
        why: () => 'Look at the timeline. Kenji’s Worker asks, and the hour is free. Before it can write that down, Greta’s Worker asks as well. It is still free. Both write. The database did everything right, and there will be two people in front of one telescope.',
      },
      views: ['lanes', 'answers', 'logs'],
      tell: verdict,
      scene: () => ({ zone, resources: { d1: { bookings: { location: 'enam', schema: BOOKINGS } } }, people: [book('tokyo', 'Kenji', 0), book('berlin', 'Greta', 90)] }),
      read: (r) => [['People with the same hour', String(won(r).length)]],
      after: 'This is a [[race condition]]. It hides well: on your own computer, with one visitor, the code works every time. It appears on the day on which many people want the same thing, and that is the worst day for it.',
      more: { title: 'Could the database not prevent this?', text: 'Yes. If the table says `hour TEXT UNIQUE`, the second `INSERT` fails, and the code can tell Greta. For a simple booking that is a **good** solution, and cheaper than what comes next. It becomes difficult when the decision is more than one line: “no more than two hours for each person, and none during maintenance, and hold the hour for five minutes while they pay”.' },
    },
    {
      title: 'One desk, one clerk',
      text: `
In a village, this problem does not exist. There is one desk with one book and one clerk. People stand in line.

A [[Durable Object]] is such a desk. You write a class. For every **name** there is exactly one object of it in the whole world, with its own small storage. Everybody who asks for \`getByName('main')\` reaches the same one, from any city. While it thinks and writes, everybody else waits: it works on **one thing at a time**.

The class is there, but its clerk says yes to everybody.`,
      files: { 'src/index.js': 'telescope.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'Eight people want 22:00, one gets it. The others learn who has it.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status !== 200);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const at22 = r.visits.filter((v) => v.who !== 'Sofia');
          const w = at22.filter((v) => said(v).ok);
          if (w.length > 1) return `${w.length} people have the telescope at 22:00.`;
          if (!w.length) return 'Nobody gets the hour, not even the first one.';
          if (!at22.every((v) => said(v).ok || said(v).who === said(w[0]).who)) return `${w[0].who} has the hour. The others should receive { ok: false, who: '${w[0].who}' }.`;
          return said(r.visits.find((v) => v.who === 'Sofia')).ok || 'Sofia wants 23:00, which is free, and does not get it.';
        },
        met: 'No locks, no tricks. The object finished with one person before it looked at the next. The look and the decision can no longer be torn apart. This holds as long as nothing outside is asked in between. If you put an `await fetch(…)` there, the clerk is on the telephone, and somebody else may step up to the desk. **Decide and write first, and call outside afterwards.**',
      },
      hints: ['The object has its own store: `this.ctx.storage.kv`. It has `get(name)` and `put(name, value)`, and you do not need to wait for them.', 'Look first: `const taken = this.ctx.storage.kv.get(hour);` and if there is one, `return { ok: false, who: taken };`', 'Otherwise keep it: `this.ctx.storage.kv.put(hour, who);`'],
      answer: { 'src/index.js': [["    // Write here: is the hour taken? If not, keep it.\n", "    const taken = this.ctx.storage.kv.get(hour);\n    if (taken) return { ok: false, who: taken };\n\n    this.ctx.storage.kv.put(hour, who);\n"]] },
      views: ['lanes', 'answers', 'logs', 'planet'],
      tell: verdict,
      scene: () => ({ zone, // Lena lives next to Kenji and presses 5 ms later. Whoever lets go of the desk between looking and writing gives the hour to both.
      people: [...['tokyo', 'berlin', 'mumbai', 'santiago', 'lima', 'sydney', 'istanbul'].map((c, i) => book(c, names[i], i * 25)), book('tokyo', 'Lena', 5), book('newyork', 'Sofia', 260, '23:00')] }),
      read: (r) => [['Have 22:00', String(r.visits.filter((v) => v.who !== 'Sofia' && said(v).ok).length)], ['Were told who has it', String(count(r.visits, (v) => said(v).ok === false))]],
      more: { title: 'Two new parts in wrangler.jsonc', text: '`exports` says that the class `Telescope` is a Durable Object with a small SQLite database inside. `durable_objects` connects it to the Worker, under the name `TELESCOPE`. You need both.' },
    },
    {
      title: 'It must remember, doesn’t it?',
      text: `
A colleague makes it simpler. “There is only one object. So it can keep the bookings in a variable. No storage needed.”

It passes every test.`,
      files: { 'src/index.js': 'forgetful.js' },
      show: ['src/index.js'],
      break: {
        claim: 'What a Durable Object keeps in a variable is still there next time.',
        broken: (r) => won(r).length > 1,
        because: 'After ten quiet seconds the object may go to sleep [^do.sleep], and with a new version of your code it always starts again. The variables are gone, and only `ctx.storage` is still there. Variables are good for what you can find again. The bookings belong into the storage.',
      },
      knobs: [{ id: 'pause', label: 'Greta comes after Kenji by', values: [1, 5, 9, 15, 60], value: 1, unit: 's' }],
      views: ['lanes', 'logs'],
      tell: verdict,
      scene: ({ k }) => ({ zone, people: [book('tokyo', 'Kenji', 0), book('berlin', 'Greta', k.pause * 1000)] }),
      read: (r) => r.visits.map((v) => [v.who, verdict(v)]),
    },
    {
      title: 'A line around the block',
      text: `
In August there is a festival of ten nights with 60 seats each. The tickets open at noon, and 1,500 people press the button within half a second.

One clerk, one thing at a time. That was the good news, and now it is the bad news. An object can handle about a thousand requests a second [^do.rate].

But who says that all ten nights need the same clerk?`,
      files: { 'src/index.js': 'festival.js', 'wrangler.jsonc': 'festival.jsonc' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'Nobody waits longer than 400 milliseconds, and no night has more than 60 guests.',
        test: (r) => {
          const bad = r.visits.find((v) => v.status !== 200);
          if (bad) return bad.error?.message ?? `Somebody got status ${bad.status}.`;
          const seats = {};
          for (const v of r.visits) if (said(v).ok) seats[v.who] = (seats[v.who] ?? 0) + 1;
          const full = Object.values(seats);
          if (max(full) > 60) return `One night has ${max(full)} guests, for 60 seats.`;
          const slow = max(r.visits.map((v) => v.ms));
          if (slow > 400) return `The last person waits ${ms(slow)}. All of them stand in front of the same desk.`;
          return full.reduce((a, b) => a + b, 0) === 600 || `There are 600 seats, and ${full.reduce((a, b) => a + b, 0)} were given away.`;
        },
        met: 'Ten nights, ten desks. This is the most important habit with Durable Objects: **one object for each thing that has to agree with itself.** One for each night, each document, each chat room. Never one for everything.',
      },
      hints: ['The name decides which object you get. Now everybody asks for `\'festival\'`.', 'The request says which night it is about. `env.NIGHT.getByName(night)`'],
      answer: { 'src/index.js': [["getByName('festival')", 'getByName(night)']] },
      views: ['answers', 'planet', 'lanes'],
      seconds: 7,
      scene: () => ({
        zone,
        people: (dice) => Array.from({ length: 1500 }, (_, i) => ({ from: ['santiago', 'lima', 'buenosaires', 'saopaulo', 'bogota'][Math.floor(dice() * 5)], name: `a guest of night ${(i % 10) + 1}`, browser: false, at: Math.floor(dice() * 500), do: (v) => v.post('/', { night: `night ${(i % 10) + 1}`, who: `guest ${i}` }) })),
      }),
      read: (r) => [['The last person waits', ms(max(r.visits.map((v) => v.ms)))], ['On average', ms(avg(r.visits.map((v) => v.ms)))], ['Seats given', String(count(r.visits, (v) => said(v).ok))], ['Desks', String(r.things.filter((t) => t.kind === 'object').length)]],
    },
    {
      title: 'Where does the clerk live?',
      text: `
There is one object, so it has to be **somewhere**. It is made near the first person who asks for it, and stays there [^do.place].

The booking desk was tested by Kenji, in Tokyo. Since then only people in Santiago use it.`,
      files: { 'src/index.js': 'telescope.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      show: null,
      guess: {
        ask: 'How long does a booking from Santiago take, a month later?',
        options: ['As long as on the first day, because the object is still in Tokyo', 'It is fast. The object has moved to where it is used', 'It is fast. There is a copy in Santiago'],
        right: 0,
        why: (r) => `Every booking travels to ${place(r.things.find((t) => t.kind === 'object').at).name} and back. You can say where an object should be made, when you ask for it the first time: \`getByName('main', { locationHint: 'sam' })\`. For South America, Cloudflare uses a nearby location, and here that is Miami.`,
      },
      knobs: [{ id: 'hint', label: 'Location hint', value: 'none', options: [{ value: 'none', label: 'none' }, { value: 'sam', label: 'sam, South America' }, { value: 'weur', label: 'weur, Western Europe' }] }],
      views: ['planet', 'answers'],
      tell: null,
      scene: ({ k, files }) => ({
        zone,
        files: { ...files, 'src/index.js': files['src/index.js'].replace("getByName('main')", k.hint === 'none' ? "getByName('main')" : `getByName('main', { locationHint: '${k.hint}' })`) },
        people: [book('tokyo', 'Kenji', 0, '20:00'), ...['Ana', 'Bruno', 'Carla', 'Diego'].map((n, i) => book('santiago', n, 4000 + i * 1500, `2${i}:30`))],
      }),
      read: (r) => [['The object lives in', place(r.things.find((t) => t.kind === 'object').at).name], ['A booking from Santiago', ms(avg(r.visits.slice(1).map((v) => v.ms)))]],
    },
  ],
  ends: {
    keep: 'A Durable Object exists **once** for each name, decides one thing after the other, and has its own storage. Use it when many people have to agree on one thing. Give each thing its own object.',
    use: ['Bookings, seats, auctions, stocks, turns in a game.', 'Documents that several people edit together, and chat rooms.', 'Counting exactly, and limits for each customer.'],
    not: ['Pages that everybody reads. That is work for a [[cache]], [[KV]] or D1.', 'One object for the whole website. It will become the line around the block.', 'A question over all objects, such as “all bookings of this year”. Copy those facts into [[D1]] as well.'],
    numbers: ['do.rate', 'do.storage', 'do.sleep', 'do.place', 'do.price.requests', 'do.price.duration'],
    real: {
      title: 'On your own account',
      say: 'Durable Objects are part of the free plan as long as they use SQLite. There is nothing to create first. The class and these lines are enough, and the next deploy does the rest.',
      files: [['terminal', 'npx wrangler dev\ncurl -X POST localhost:8787 -d \'{"hour":"22:00","who":"Kenji"}\'\ncurl -X POST localhost:8787 -d \'{"hour":"22:00","who":"Greta"}\'']],
    },
    connects: 'An object can do one more thing that nothing else here can. It can keep a line open to many people at once, and speak first.',
    ask: '/break-it Here is my booking code. Find a way in which two people get the same seat.',
  },
  recall: [
    { q: 'Two requests check if a seat is free, and then both write. What is that called, and when do you see it?', options: ['A race condition. When many people come at once', 'A cache miss. Right after a deploy', 'A deadlock. When the database is full'], answer: 0, why: 'It works when you test it alone. It fails when it matters.' },
    { q: 'You build a chat with 5,000 rooms. How many Durable Objects?', options: ['One, so that everything is in one place', '5,000, one for each room', 'One for each city'], answer: 1, why: 'One object for each thing that has to agree with itself. An unused room costs almost nothing.' },
  ],
};
