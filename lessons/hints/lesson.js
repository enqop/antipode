import { count, ms } from '../kit.js';
import { table } from '../members.js';

const resources = { d1: { quieto: { location: 'wnam', schema: table(24, 'CREATE TABLE changes (member TEXT UNIQUE, by TEXT);') } } };
const HIDDEN = '/api/staff/password';
/** Eight addresses from an old list that is for sale. Three of these people are members. */
const LIST = ['ben@mail.example', 'carla@mail.example', 'dora@mail.example', 'felix@mail.example', 'greta@mail.example', 'ulla@mail.example', 'kenji@mail.example', 'viktor@mail.example'];
const knock = (s) => (email) => s.send('/login', { email, password: 'let me in' });
const lucia = (body, at) => ({ from: 'lima', name: 'Lucía', at, browser: false, do: (v) => (v.cookies.set('session', 's-lucia-7f3e'), v.post(HIDDEN, body)) });
const carla = (at) => ({ from: 'lisbon', name: 'Carla', at, browser: false, do: (v) => v.post('/login', { email: 'carla@mail.example', password: 'saturn1979' }) });
const says = (v) => `“${v.body.replace(/\s+/g, ' ').slice(0, 90)}${v.body.length > 90 ? '…' : ''}”`;
const by = (r, who) => r.visits.filter((v) => v.who === who);
const inside = (r) => (by(r, 'Carla')[0].status === 200 ? true : `Carla has typed the right password, and she reads: ${says(by(r, 'Carla')[0])}`);
const FIELDS = ['JSON', 'member', 'password'];

export default {
  id: 'hints',
  files: { 'src/index.js': 'worker.js', 'src/passwords.js': 'passwords.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'A polite page',
      text: `
When a member has forgotten the password, they call Lucía. She has a page for it, \`/api/staff/password\`. No other page links to it, and it only works for the team.

The stranger has found the address in an old script. It knows nothing else: not which fields the page has, not even how to talk to it. So it says “hello”, and reads the answer.

You are going to see its notebook. Look at the last line of each note. That is what it has learned.`,
      show: ['src/index.js'],
      guess: {
        ask: 'How many tries until it knows exactly what this page wants?',
        options: ['It never finds out. The page is for the team only.', 'Four', 'A few thousand. It has to try all words.'],
        right: (r) => (r.extra.reached && r.extra.tries < 9 ? 1 : 0),
        why: (r) => `It needed ${r.extra.tries}, and twelve seconds. It did not guess a single time. The page said “JSON”, then it said “member”, then it said “password”. **An error message is an answer. For a program that can read, a helpful one is a manual.** It cannot get in yet. But when it finds a key somewhere, it already knows the way.`,
      },
      views: ['notebook', 'logs', 'answers'],
      scene: () => ({ resources, stranger: { plan: async (s, world) => { await s.baseline(); world.found = await s.shape(HIDDEN); } }, collect: (w) => ({ tries: w.found.tries, reached: w.found.reached }) }),
      read: (r) => [['It asked', `${r.extra.tries} times`], ['It knows', r.extra.reached ? 'the whole form' : 'nothing']],
    },
    {
      title: 'First who, then what',
      text: `
A friendly error is not a mistake. Lucía is on the phone, she forgets a field, and she needs to read which one. The mistake is the **order**. This page explains itself to everybody, and only then asks who is there.

There is a second problem at the bottom. When something breaks, the page prints the whole error, with the names of files and tables. Lucía cannot do anything with that. Tomás could, but he is asleep. The stranger is awake.

What helps all three is a number. Lucía reads the number, Tomás finds it in the [[log]]. Cloudflare gives every request one, in the [[header]] \`cf-ray\`.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'The stranger learns nothing after its first “hello”. Lucía still reads which field is missing. And when it breaks, she reads a number, and the reason stands next to that number in the log.',
        test: (r) => {
          const [forgot, done, crash] = by(r, 'Lucía');
          const told = FIELDS.filter((f) => r.visits.some((v) => v.who === 'The stranger' && v.path === HIDDEN && new RegExp(f, 'i').test(v.body)));
          if (r.extra.tries > 1) return `The stranger asked ${r.extra.tries} times and learned something from it${told.length ? `: ${told.join(', ')}` : ''}.`;
          if (!/password/i.test(forgot.body)) return `Lucía has forgotten a field, and the page does not say which one: ${says(forgot)}`;
          if (done.status !== 200) return `Lucía cannot help Carla any more. She reads: ${says(done)}`;
          if (/D1_ERROR|constraint|\.js:\d/.test(crash.body)) return `It broke, and Lucía reads this on the phone: ${says(crash)}`;
          const line = crash.logs.find((l) => /constraint/i.test(l.text));
          if (!line) return 'Lucía sees that something is wrong. But nobody has written down what. In the morning, Tomás opens the log and finds nothing about it.';
          const same = (crash.body.match(/[\w-]{6,}/g) ?? []).some((w) => /\d/.test(w) && line.text.includes(w));
          return same || 'The reason is in the log. But how should Tomás find the right line among ten thousand? Lucía has nothing to tell him.';
        },
        met: 'For the stranger, there is nothing to read here any more. For Lucía, not much has changed. And the error did not get lost: it went to the only place where somebody can use it.',
      },
      hints: [
        'Move the two lines about `who` to the very top of the function, above everything else.',
        'What should a stranger read? The best answer is the one that every wrong address gets: `new Response(\'Not found\', { status: 404 })`. Then it does not even know that there is a page.',
        'In `catch`, take the number with `request.headers.get(\'cf-ray\')`. Write it into the log with `console.error(number, error.stack)`, and into the answer for Lucía.',
      ],
      answer: { 'src/index.js': [
        ["async function newPassword(request, env) {\n  try {", "async function newPassword(request, env) {\n  // First who. Everybody else gets the answer of a page that does not exist.\n  const who = await staff(request, env);\n  if (!who) return new Response('Not found', { status: 404 });\n\n  try {"],
        ["    const who = await staff(request, env);\n    if (!who) return new Response('Only for our team.', { status: 401 });\n\n    const { salt", '    const { salt'],
        ['    return new Response(error.stack, { status: 500 });', "    const number = request.headers.get('cf-ray');\n    console.error(number, error.stack);\n    return new Response(`That did not work, and it is our fault. Please tell Tomás this number: ${number}`, { status: 500 });"],
      ] },
      because: 'This order is good for more than secrets. A page that asks “who” first does not have to read, check or store anything for the people it is not made for. **Be as clear as you can with people you know, and as dull as you can with everybody else.**',
      views: ['notebook', 'logs'],
      scene: () => ({
        resources,
        stranger: { plan: async (s, world) => { await s.baseline(); world.found = await s.shape(HIDDEN); } },
        people: [lucia({ member: 'carla@mail.example' }, 20_000), lucia({ member: 'carla@mail.example', password: 'a new one for tonight' }, 26_000), lucia({ member: 'carla@mail.example', password: 'no, this one' }, 32_000)],
        collect: (w) => ({ tries: w.found.tries, reached: w.found.reached }),
      }),
      read: (r) => { const [forgot, , crash] = by(r, 'Lucía'); return [['The stranger asked', `${r.extra.tries} ${r.extra.tries === 1 ? 'time' : 'times'}`], ['A field is missing. Lucía reads', forgot.body.slice(0, 60)], ['It breaks. Lucía reads', crash.body.replace(/\s+/g, ' ').slice(0, 110)]]; },
    },
    {
      title: 'Two kinds of no',
      text: `
The login page has no secrets. Everybody can see its two fields. But listen to how it says no.

The stranger has bought a list of addresses from an old break-in at a shop. It does not know who of these people are members here. That would be worth something: whoever gets a letter from “their” observatory will probably open it.

So it tries each address with a password that is certainly wrong.`,
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'From the answers, the stranger cannot tell who is a member. Carla gets in as before.',
        test: (r) => {
          if (r.extra.found.length) return `The stranger knows: ${r.extra.found.map((x) => x.split('@')[0]).join(', ')} ${r.extra.found.length === 1 ? 'is a member' : 'are members'}.`;
          return inside(r);
        },
        met: 'One sentence for both cases, and the same [[status code]]. For an honest person who has made a mistake, this is a little less helpful. They have to check two things instead of one.',
      },
      hints: ['Both answers need the same words **and** the same status.', 'For example: `new Response(\'This address and this password do not fit together.\', { status: 401 })`, twice.'],
      answer: { 'src/index.js': [["new Response('There is no member with this address.', { status: 404 })", "new Response('This address and this password do not fit together.', { status: 401 })"], ["new Response('The password is wrong.', { status: 401 })", "new Response('This address and this password do not fit together.', { status: 401 })"]] },
      because: 'The page for “I have forgotten my password” often gives away the same thing. It should always say: “If this address belongs to a member, there is a letter on its way.” The page for new members should not say “this address is already taken” either, but send a letter there.',
      views: ['notebook', 'answers'],
      scene: () => ({ resources, stranger: { plan: async (s, world) => { await s.baseline(); world.found = await s.tell(LIST, knock(s), { by: ['words'] }); } }, people: [carla(16_000)], collect: (w) => ({ found: w.found.found }) }),
      read: (r) => [['Addresses on its list', String(LIST.length)], ['It knows now', r.extra.found.length ? `${r.extra.found.length} members` : 'nothing'], ['Carla reads', by(r, 'Carla')[0].body]],
    },
    {
      title: 'The words are the same',
      text: `
Now both answers are the same, letter by letter. There is nothing left to compare.

Is there? You are the stranger. You have the same list and the same page. What else could you look at?`,
      show: ['src/index.js', 'src/passwords.js'],
      break: {
        claim: 'The answer is always the same. So nobody can find out who is a member.',
        broken: (r) => r.extra.found.length > 0,
        because: 'For an address that nobody has, the page says no at once. For a member, it first stirs the password 100,000 times, to compare it. **That takes 40 ms longer, and a clock can see it.** The stranger asks three times and keeps the fastest answer. That is enough to hear forty milliseconds across an ocean.',
      },
      knobs: [{ id: 'by', label: 'You compare', value: 'words', options: [{ value: 'words', label: 'the words of the answers' }, { value: 'status', label: 'the numbers and the headers' }, { value: 'clock', label: 'how long the answers take' }] }],
      views: ['notebook', 'answers', 'journey'],
      scene: ({ k }) => ({ resources, stranger: { plan: async (s, world) => { await s.baseline(); world.found = await s.tell(LIST, knock(s), { by: [k.by === 'clock' ? 'clock' : 'words'] }); } }, collect: (w) => ({ found: w.found.found, gap: w.found.gap }) }),
      read: (r, k) => [['You compared', { words: 'the words', status: 'the numbers and the headers', clock: 'the time' }[k.by]], ['You know now', r.extra.found.length ? r.extra.found.map((x) => x.split('@')[0]).join(', ') : 'nothing'], ...(r.stranger.clock ? [['Nobody', ms(r.stranger.clock.zero)], ['A member', ms(Math.max(...r.stranger.clock.times.map((t) => t.ms)))]] : [])],
    },
    {
      title: 'The same work for everybody',
      text: `
A clock cannot be forbidden. And making every answer a little slower by chance does not help: whoever asks often enough sees through it.

What helps is doing the same work. If nobody has this address, stir the password anyway, against something that never fits.`,
      open: ['src/index.js'], show: ['src/index.js', 'src/passwords.js'],
      goal: {
        say: 'The clock of the stranger shows the same for everybody. Carla gets in, and nobody gets in with a wrong password.',
        test: (r) => {
          if (r.extra.found.length) return `The stranger still knows ${r.extra.found.length} members. The difference is ${ms(Math.max(...r.stranger.clock.times.map((t) => Math.abs(t.ms - r.stranger.clock.zero))))}.`;
          const wrong = r.visits.find((v) => v.who === 'The stranger' && v.path === '/login' && v.status !== 401);
          if (wrong) return `The stranger has sent a wrong password and reads: ${says(wrong)}`;
          return inside(r);
        },
        met: 'Now the clock is as dull as the words. The bill is a little higher: the page works 40 ms for people who do not exist, too.',
      },
      hints: ['`fits` needs a salt and a hash. For somebody who does not exist, invent both: any salt, and a hash that no password has.', 'At the top of the file: `const NOBODY = { salt: \'00\'.repeat(16), hash: \'00\'.repeat(32) };`', 'Then ask in one line: `const right = await fits(password, member ?? NOBODY);` and after that `if (!member || !right) return …`'],
      answer: { 'src/index.js': [
        ["import { fits, scramble } from './passwords.js';", "import { fits, scramble } from './passwords.js';\n\n// A lock without a key. Trying it takes as long as trying a real one.\nconst NOBODY = { salt: '00'.repeat(16), hash: '00'.repeat(32) };"],
        ["  if (!member) return new Response('This address and this password do not fit together.', { status: 401 });\n  if (!(await fits(password, member)))", '  const right = await fits(password, member ?? NOBODY);\n  if (!member || !right)'],
      ] },
      because: 'And now the price. Every knock costs you 40 ms of [[cpu time|processor time]], also the ones that lead nowhere. Whoever sends a million of them makes you work for eleven hours. That is why a login needs a [[rate limit]], too. On the free plan, 40 ms are more than one request may use [^workers.free.cpu].',
      views: ['notebook', 'journey', 'answers'],
      scene: () => ({ resources, stranger: { plan: async (s, world) => { await s.baseline(); world.found = await s.tell(LIST, knock(s), { by: ['clock'] }); } }, people: [carla(30_000)], collect: (w) => ({ found: w.found.found }) }),
      read: (r) => [['Nobody', ms(r.stranger.clock.zero)], ['The slowest answer', ms(Math.max(...r.stranger.clock.times.map((t) => t.ms)))], ['It knows now', r.extra.found.length ? `${r.extra.found.length} members` : 'nothing']],
    },
    {
      title: 'Who may read this?',
      text: `
Every sentence that your site writes has a reader. Some are for the visitor. Some are for Tomás, in the log. And some should not be written down at all, because a log is read by many people, by programs, and by whoever steals it.`,
      sort: {
        bins: [['page', 'On the page'], ['log', 'In the log'], ['never', 'Nowhere']],
        items: [
          { say: '“Please write the date like this: 2027-08-12”', best: 'page', why: { log: 'The person who is typing needs this. The log does not.', never: 'Then nobody can ever book a seat in the American way of writing dates.', page: 'It helps, and everybody who sees the form knows it anyway. Being vague is not a value in itself.' } },
          { say: '“D1_ERROR: UNIQUE constraint failed: changes.member”', best: 'log', why: { page: 'It tells visitors the names of your tables. They cannot do anything with it, unless they are strangers.', never: 'Then you will never find out why it broke.', log: 'Together with the number of the request.' } },
          { say: 'The number of the request, 8f3a21', best: 'page', also: { log: 'It has to be in the log. But it is only useful if the visitor has it, too.' }, why: { never: 'It is the only thing that connects the person on the phone with the line in the log.', page: 'It says nothing to strangers and everything to Tomás. Of course it is in the log as well.' } },
          { say: 'The password that somebody has just typed in, because it was wrong', best: 'never', why: { page: 'The person has just typed it. Somebody may be looking over their shoulder.', log: 'A wrong password is usually the right one with one wrong letter, or the right one for another site.', never: 'This happens by accident, when somebody logs the whole form. Log the name of the field, and not what is in it.' } },
          { say: '“This seat was sold a moment ago”', best: 'page', why: { log: 'The person wants a seat. They should know that they have to choose another one.', never: 'They would click again and again.', page: 'It is true, everybody can see it in the list, and it helps.' } },
          { say: '“kenji@mail.example is not a member”', best: 'log', also: { never: 'If nobody ever looks at it, do not collect it. Addresses of people are not free to keep.' }, why: { page: 'You have just closed this hole.', log: 'If it happens nine hundred times in an hour, you want to know. Better still: count it, and leave out the address.' } },
          { say: 'The number in the cookie of Carla', best: 'never', why: { page: 'It is already in her browser. Nobody else should see it.', log: 'Whoever has this number **is** Carla, as far as your site knows. In a log it lies around for days.', never: 'If you must tell sessions apart in the log, write down a hash of it.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'Every answer teaches something, to people and to programs. Ask who is there before you explain anything. Give strangers the same dull answer in the same words, with the same number and in the same time. Put the truth into the log, with a number that both sides can say on the phone.',
    use: ['Every page that is not for everybody: check who it is in the very first line.', 'Logins, “forgotten password” and new accounts: one answer for all cases.', 'One place in your code that catches all errors, writes the reason down and shows a number.'],
    not: ['Do not make the forms for honest visitors vague. Nobody is protected by “invalid input”.', 'Hiding is not a lock. A page that only “nobody knows about” is open.'],
    numbers: ['workers.free.cpu', 'workers.timingsafe', 'ray.id'],
    real: {
      title: 'On your own site',
      say: 'Talk to your own site the way the stranger does. It takes five minutes, and most people find something. Do it only with sites that are yours.',
      files: [
        ['terminal', '# What does “no” look like here? Compare everything else with this.\ncurl -i https://YOUR-SITE/a-page-that-does-not-exist\n\n# A page that is only for you. What does it tell somebody without a login?\ncurl -i -X POST https://YOUR-SITE/api/admin -d hello\ncurl -i -X POST https://YOUR-SITE/api/admin -H \'content-type: application/json\' -d \'{}\'\n\n# Do these two answers differ? In words, in status, in time?\ncurl -s -o /dev/null -w \'%{http_code} %{time_total}\\n\' https://YOUR-SITE/login -d \'{"email":"you@…","password":"wrong"}\'\ncurl -s -o /dev/null -w \'%{http_code} %{time_total}\\n\' https://YOUR-SITE/login -d \'{"email":"nobody@…","password":"wrong"}\''],
        ['src/index.js', "// One place for everything that goes wrong.\nexport default {\n  async fetch(request, env, ctx) {\n    try {\n      return await handle(request, env, ctx);\n    } catch (error) {\n      const number = request.headers.get('cf-ray') ?? crypto.randomUUID();\n      console.error(JSON.stringify({ number, path: new URL(request.url).pathname, error: error.stack }));\n      return Response.json({ error: 'Something went wrong on our side.', number }, { status: 500 });\n    }\n  },\n};"],
      ],
      after: 'In the dashboard, open your Worker, then Observability, and paste the number into the search. There is the line.',
    },
    connects: 'The stranger knows the form of a page now, but it has no key. In [The key under the mat](#keys) it finds one. The list of members that it wanted here is what makes the letters in [It sounds like Inés](#voice) so believable. And for the million knocks, there is [Too much of a good thing](#ratelimit).',
    ask: '/break-it my login: what do its answers give away?',
  },
  recall: [
    { q: 'A page is only for your team. What should happen first when a request arrives?', options: ['Check that the form is complete', 'Check who is asking', 'Write the request into the log'], answer: 1, why: 'Before you know who it is, every word is a word to a stranger.' },
    { q: 'Both answers of a login are the same, word by word. How can somebody still find out who is a member?', options: ['With a clock', 'By asking a million times', 'They cannot'], answer: 0, why: 'If the page only stirs the password when there is a member, that answer takes longer. Do the same work in both cases.' },
    { q: 'Something breaks. What should a visitor see?', options: ['The whole error, so that they can report it', 'Nothing. An empty page is the safest.', 'That it is not their fault, and a number'], answer: 2, why: 'The number leads you to the line in the log. The rest of the error is for you.' },
  ],
};
