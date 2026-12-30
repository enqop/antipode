import { count } from '../kit.js';
import { MEMBERS } from '../members.js';

const of = (name) => MEMBERS.find((m) => m.name === name);
const [carlas, kenji, greta] = ['Carla', 'Kenji', 'Greta'].map(of);
const leaked = MEMBERS.filter((m) => m.leaked);
const COMMON = ['123456', 'password1', 'qwerty2024', 'iloveyou', 'dragon', 'football', 'welcome1', 'abc12345', 'summer2023', 'princess'];

const people = (list) => `
CREATE TABLE members (email TEXT PRIMARY KEY, name TEXT, salt TEXT, hash TEXT);
INSERT INTO members VALUES ${list.map((m) => `('${m.email}', '${m.name}', '${m.salt}', '${m.hash}')`).join(', ')};
CREATE TABLE sessions (id TEXT PRIMARY KEY, email TEXT);
CREATE TABLE failures (email TEXT, at INTEGER);
CREATE TABLE codes (email TEXT PRIMARY KEY, code TEXT, until INTEGER, tries INTEGER);
CREATE TABLE devices (id TEXT, email TEXT);`;
const db = (more = '') => ({ d1: { quieto: { location: 'wnam', schema: people(MEMBERS) + more } } });
const zone = { leaked: { passwords: [...leaked.map((m) => m.password), ...COMMON] } };

/** An old list from somewhere else. `n` lines, and ten of them are members who use the same password here. */
const list = (n) => {
  const others = Array.from({ length: n - leaked.length }, (_, i) => [`${['anna', 'ben', 'dora', 'felix', 'ulla', 'viktor', 'noor', 'iris', 'leo'][i % 9]}${i}@mail.example`, COMMON[i % COMMON.length]]);
  leaked.forEach((m, i) => others.splice(Math.floor(((i + 0.6) * n) / leaked.length), 0, [m.email, m.password]));
  return others;
};
const post = (v, email, password) => v.post('/login', { email, password });
const pairs = (s) => (v, email, password) => post(v, email, password).then((r) => (r.status === 200 ? r : { ...r, ok: false }));
const stuff = (n) => async (s, w) => (w.inside = await s.stuff(list(n), pairs(s)));

/** An honest login: password, and if the page asks for it, the number from the mail. */
const signIn = (m, at, from = 'lisbon', more = {}) => ({
  from, name: m.name, at, browser: false,
  do: async (v, w) => {
    if (more.device) v.cookies.set('device', more.device);
    const r = await post(v, m.email, more.password ?? m.password);
    if (r.status !== 202) return;
    await v.sleep(9000);
    const mail = w.planet.outbox.filter((x) => x.to === m.email).at(-1);
    await v.post('/login/code', { email: m.email, code: mail.subject.slice(0, 6) });
  },
});
const by = (r, who) => r.visits.filter((v) => v.who === who);
const says = (v) => `“${(v.body ?? '').slice(0, 90)}”`;
const inside = (r) => r.extra.inside.length;
const collect = (w) => ({ inside: w.inside ?? [] });

/** An ordinary evening: all members sign in, six of them in a new browser. */
const NEW = new Set(['Omar', 'Lucía', 'Priya', 'Jonas', 'Leila', 'Zoe']);
const devices = MEMBERS.filter((m) => !NEW.has(m.name)).map((m) => `('d-${m.name.toLowerCase()}', '${m.email}')`).join(', ');
const CITIES = ['lisbon', 'berlin', 'santiago', 'mumbai', 'madrid', 'lima'];
const evening = MEMBERS.map((m, i) => signIn(m, 4000 + i * 9000, CITIES[i % 6], NEW.has(m.name) ? {} : { device: `d-${m.name.toLowerCase()}` }));

export default {
  id: 'passwords',
  files: { 'src/index.js': 'worker.js', 'src/passwords.js': 'passwords.js', 'src/sessions.js': 'sessions.js', 'wrangler.jsonc': 'wrangler.jsonc', 'zone.tf': 'limits.tf' },
  steps: [
    {
      title: '900 tries, and every one of them polite',
      text: `
Last year, somebody broke into a shop for running shoes and took the list of its customers. Now you can buy it: addresses and passwords. Quieto has nothing to do with that shop.

The stranger takes 900 lines from the list and tries each of them at Quieto, **once**. It does not use its own computer. It rents 600 others, all over the world.

At the login there is a limit: five tries within ten seconds, for each address. It is a good limit.`,
      show: ['zone.tf', 'src/index.js'],
      guess: {
        ask: 'How many of the 900 get in?',
        options: ['None. The limit stops them.', 'About ten', 'About half'],
        right: (r) => (inside(r) > 0 && inside(r) < 50 ? 1 : 0),
        why: (r) => `${inside(r)}. They are ${r.extra.inside.slice(0, 3).map((e) => MEMBERS.find((m) => m.email === e).name).join(', ')} and ${inside(r) - 3} others. They have running shoes, and they use one password for everything. The limit has not stopped a single try, because no address came back soon enough. There was nothing to count. This is called [[credential stuffing]]. It is not a rare thing: of all logins that work, 41 in a hundred use a password that was already stolen somewhere [^seen.reuse].`,
      },
      views: ['planet', 'notebook', 'logs', 'gates'],
      scene: () => ({ resources: db(), zone, stranger: { at: 1000, plan: stuff(900) }, collect }),
      read: (r) => [['It has tried', `${r.stranger.asked} passwords`], ['Stopped by the limit', `${r.blocked.length}`], ['It is inside as', `${inside(r)} members`]],
    },
    {
      title: 'Five wrong ones, and the door stays shut',
      text: `
Tomás knows this from his bank. After five wrong passwords, the account is closed for an hour. Then nobody can try a thousand passwords with Kenji.

That is true. Try it.

And then be a stranger with more ideas.`,
      files: { 'src/index.js': 'lockout.js' },
      show: ['src/index.js'],
      break: {
        claim: 'After five wrong passwords, the account is closed. This protects the members, and it hurts nobody.',
        broken: (r) => inside(r) > 0 || by(r, 'Carla').some((v) => v.status === 429),
        because: 'It protects well against one thing: many passwords for one member. The list has one password for each. Nobody gets to five. And it gives the stranger a new toy: with five wrong passwords it can **lock out anybody it likes**. Carla stands at the door, types the right password, and has to wait for an hour. If you want a brake, brake the one who is trying and not the one who is being tried.',
      },
      knobs: [{ id: 'way', label: 'You try', value: 'many', options: [{ value: 'many', label: 'thirty passwords with Kenji' }, { value: 'once', label: 'the list, one password for each' }, { value: 'spite', label: 'five wrong passwords with Carla' }] }],
      views: ['notebook', 'answers', 'logs'],
      scene: ({ k }) => ({
        resources: db(), zone, collect,
        people: [signIn(carlas, 120_000)],
        stranger: {
          at: 1000,
          plan: async (s, w) => {
            if (k.way === 'once') return stuff(120)(s, w);
            const who = k.way === 'many' ? kenji : carlas;
            const tries = k.way === 'many' ? 30 : 5;
            const all = [];
            for (let i = 0; i < tries; i++) (all.push(await s.send('/login', { email: who.email, password: `${COMMON[i % 10]}${i > 9 ? i : ''}` })), await s.sleep(2500));
            const shut = all.filter((r) => r.status === 429).length;
            s.door('quieto.example', '/login', 'locked', k.way === 'many' ? 'closed after five tries' : 'closed, for Carla as well');
            if (k.way === 'many') s.write('wall', 'Try thirty passwords with Kenji', `five times 401, then ${shut} times 429`, 'Closed. I will not get in here with trying.', all);
            else s.write('door', 'Type five wrong passwords for Carla', 'five times 401', 'I am not in. But now she is not, either. How many members do they have? I could do this with all of them.', all);
          },
        },
      }),
      read: (r) => [['It is inside as', inside(r) ? `${inside(r)} members` : 'nobody'], ['Carla, with the right password', by(r, 'Carla')[0].status === 200 ? 'is in' : 'stands outside']],
    },
    {
      title: 'Cloudflare knows the list, too',
      text: `
The stranger has bought a list of stolen passwords. Cloudflare has collected such lists for years, with more than 15 billion entries. It compares each password at your login with them. It does not keep the password [^leaked.hash], and it does not tell anybody. It tells **you**, in a [[header]].

A stolen password is not a wrong one. Carla uses hers, too. So do not send her away. Ask a second question that only she can answer: a number, sent to her mailbox. This is a [[second factor]].

The pieces are ready. \`askForCode\` sends the number, and the page \`/login/code\` takes it.`,
      files: { 'src/index.js': 'leaked.js', 'src/codes.js': 'codes.js', 'zone.tf': 'check.tf' },
      open: ['src/index.js'], show: ['src/index.js', 'src/codes.js', 'zone.tf'],
      goal: {
        say: 'The stranger gets in as nobody. Carla, whose password is on the list, gets a number by mail and comes in with it. Kenji, who has a good password of his own, is not asked for anything.',
        test: (r) => {
          const last = by(r, 'Carla').at(-1);
          if (inside(r)) return `The stranger is inside as ${inside(r)} members.`;
          if (last.status !== 200) return `Carla types her password, and it does not go on: ${last.status}, ${says(last)}.`;
          if (by(r, 'Kenji').length > 1 || by(r, 'Kenji')[0].status !== 200) return 'Kenji has a password that nobody has ever stolen, and he still has to look into his mailbox.';
          return by(r, 'Carla').length > 1 || 'Carla came in with a stolen password, and nobody asked her anything.';
        },
        met: 'The stranger had ten right passwords in its hand, and none of them was enough. And ten members got a letter: “Somebody has just used your password.” For most of them it is the first time that they hear of it.',
      },
      hints: ['The header is called `exposed-credential-check`. It is there only if the password was found.', '`request.headers.has(\'exposed-credential-check\')` is true or false.', 'Before the last line: `if (request.headers.has(\'exposed-credential-check\')) return askForCode(member, env);`'],
      answer: { 'src/index.js': [['  // in there, the request has a header: exposed-credential-check.\n', "  // in there, the request has a header: exposed-credential-check.\n  if (request.headers.has('exposed-credential-check')) return askForCode(member, env);\n"]] },
      because: 'The check comes **after** the password, on purpose. If you asked everybody who comes with a stolen password for a number, right or wrong, the stranger would learn from it. The check is part of every plan, also the free one [^leaked.free].',
      views: ['notebook', 'answers', 'gates'],
      focus: (r) => by(r, 'Carla')[0].id,
      scene: () => ({ resources: db(), zone, collect, people: [signIn(carlas, 2000), signIn(kenji, 5000)], stranger: { at: 8000, plan: stuff(120) } }),
      read: (r) => [['It is inside as', inside(r) ? `${inside(r)} members` : 'nobody'], ['Letters with a number', `${r.outbox.length}`]],
    },
    {
      title: 'How often may I ask?',
      text: `
A number by mail takes half a minute, and it is annoying. If you ask everybody every time, people begin to hate you, and then they look for a way around it. If you ask nobody, you know what happens.

This evening 24 members log in. Six of them have a new phone or sit at a friend’s computer. And the stranger has found something new. It has the password of Kenji. It was never on any list. He typed it into a page yesterday that only looked like Quieto.`,
      files: { 'src/index.js': 'ask.js', 'wrangler.jsonc': 'ask.jsonc' },
      show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'The stranger gets in as nobody, and at most eight of the 24 members have to look into their mailbox.',
        test: (r) => {
          if (inside(r)) return `The stranger is inside as ${inside(r) === 1 ? 'Kenji. His password is good, and it was never on a list. Nobody could know that it has it.' : `${inside(r)} members.`}`;
          return r.extra.bothered <= 8 || `Safe. And ${r.extra.bothered} of 24 people sit there and wait for a mail. ${r.extra.bothered > 12 ? 'Every evening.' : ''}`;
        },
        met: 'Kenji’s own browser has a cookie from the last time. The stranger has his password, and no such cookie. That is how your bank does it, and your mail. **Ask when something is new, not when somebody comes.**',
      },
      knobs: [{ id: 'ask', label: 'Ask for a number', value: 'never', options: [{ value: 'never', label: 'never' }, { value: 'leaked', label: 'if the password was stolen' }, { value: 'device', label: 'in a new browser' }, { value: 'always', label: 'always' }], file: 'wrangler.jsonc', at: /("ASK": ")\w+/ }],
      because: 'You can also do both: a new browser, **or** a stolen password. Then more people are asked, but only until they have chosen a new one. And there is something better than numbers in letters. With a [[passkey]], nobody has to type anything, and nobody can trick it out of Kenji. That is a part of [the next lesson](#voice).',
      views: ['notebook', 'answers', 'logs'],
      scene: () => ({
        resources: db(`INSERT INTO devices VALUES ${devices};`), zone, people: evening,
        stranger: {
          at: 1500,
          plan: async (s, w) => {
            w.inside = await s.stuff(list(60), pairs(s), { over: 200_000 });
            const r = await s.send('/login', { email: kenji.email, password: kenji.password });
            const ok = r.status === 200;
            if (ok) (w.inside.push(kenji.email), s.people.add(kenji.email));
            s.write(ok ? 'loot' : 'wall', 'Try the password that Kenji typed into my page yesterday', `${r.status}, ${r.text.slice(0, 60)}`, ok ? 'Of course it fits. He typed it himself.' : 'It fits. And now it wants a number that is in his mailbox. I am not in his mailbox.', r);
          },
        },
        collect: (w) => ({ inside: w.inside, bothered: new Set(w.planet.traces.filter((t) => t.path === '/login/code').map((t) => t.who)).size }),
      }),
      read: (r) => [['It is inside as', inside(r) ? `${inside(r)} ${inside(r) === 1 ? 'member' : 'members'}` : 'nobody'], ['Members who had to wait for a mail', `${r.extra.bothered} of 24`]],
    },
    {
      title: 'The guest who never left',
      text: `
Carla has read the letter. She changes her password at once, on her phone. Well done.

But the stranger was here before, last week, when nobody had asked for a number. It has a [[session]]. A session is a long random word in a cookie, and whoever has it is Carla, for thirty days, without any password.`,
      files: { 'src/index.js': 'change.js', 'wrangler.jsonc': 'wrangler.jsonc', 'src/codes.js': null, 'zone.tf': null },
      open: ['src/index.js'], show: ['src/index.js', 'src/sessions.js'],
      goal: {
        say: 'When Carla changes her password, everybody else who is logged in as Carla is thrown out. She stays logged in on her phone.',
        test: (r) => {
          const phone = by(r, 'Carla');
          if (phone[0].status !== 200) return `Carla cannot change her password: ${says(phone[0])}.`;
          if (phone[1].status !== 200) return `Carla has changed her password, and now her own phone says ${says(phone[1])}.`;
          return r.extra.after !== 200 || 'Carla has a new password. The stranger does not need it. It still reads her page, and it knows that she is not at home on Monday evening.';
        },
        met: 'One line. The stranger opens the page again, and has to log in. With which password?',
      },
      hints: ['The table `sessions` has the fields `id` and `email`. `me.session` is the session that is asking right now.', "`await env.DB.prepare('DELETE FROM sessions WHERE email = ? AND id != ?').bind(me.email, me.session).run();`"],
      answer: { 'src/index.js': [["      return new Response('Your password has been changed.');", "      // Whoever else is logged in as this member has to log in again.\n      await env.DB.prepare('DELETE FROM sessions WHERE email = ? AND id != ?').bind(me.email, me.session).run();\n      return new Response('Your password has been changed.');"]] },
      because: 'This is why sessions live in your database, where you can delete them. A signed token that the server does not remember is practical, but nobody can take it back before it runs out. Give members a page with all their sessions, too: “Lisbon, phone, now. New York, computer, last week.” Carla would have seen it herself.',
      views: ['notebook', 'answers', 'logs'],
      scene: () => ({
        resources: db(`INSERT INTO sessions VALUES ('s-phone-1a2b', '${carlas.email}'), ('s-lastweek-99ff', '${carlas.email}');`), zone,
        people: [{ from: 'lisbon', name: 'Carla', at: 12_000, browser: false, do: async (v) => {
          v.cookies.set('session', 's-phone-1a2b');
          await v.fetch('/my/password', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ old: carlas.password, new: 'a boat on the river tejo' }) });
          await v.sleep(2000);
          await v.get('/my');
        } }],
        stranger: {
          at: 2000,
          plan: async (s, w) => {
            s.visitor.cookies.set('session', 's-lastweek-99ff');
            const a = await s.ask('/my');
            s.door('quieto.example', '/my', 'open', 'I am Carla here');
            s.write('door', 'Open the page of Carla with my old session', `200, ${a.text}`, 'Still good. On Monday at nine in the evening nobody is at home.', a);
            await s.sleep(25_000);
            const b = await s.ask('/my');
            w.after = b.status;
            if (b.status !== 200) s.door('quieto.example', '/my', 'locked', 'does not know me any more');
            s.write(b.status === 200 ? 'door' : 'wall', 'Look in again', `${b.status}, ${b.text.slice(0, 70)}`, b.status === 200 ? 'She has changed her password, I hear. Good idea. I do not need one.' : 'Out. My word is worth nothing any more.', b);
          },
        },
        collect: (w) => ({ after: w.after }),
      }),
      read: (r) => [['The stranger, afterwards', r.extra.after === 200 ? 'is still Carla' : 'has to log in']],
    },
  ],
  ends: {
    keep: 'Most break-ins at a login use the right password. So a password alone is not a proof any more. Let Cloudflare tell you when one was stolen, and ask a second question when something is new. Do not lock out members, slow down strangers. And when somebody changes their password, throw out everybody else.',
    use: ['Every login of your own: the check for stolen passwords. It takes one setting and one line.', 'For staff and for everything that costs money: always a second factor.', 'A page “Where am I logged in?”, with a button to end each session.'],
    not: ['Do not build the login yourself if you do not have to. For your team, [Access](#access) does all of this.', 'Rules such as “one capital letter and one sign” do not help. They make people write `Summer2027!`. Length helps, and so does the check for stolen ones.'],
    numbers: ['leaked.free', 'leaked.paid', 'seen.reuse', 'seen.leakedbots', 'ratelimit.free'],
    real: {
      title: 'On your own domain',
      say: 'The check finds logins by itself, if your fields have ordinary names such as `email` and `password`. It is on for free domains. On paid ones you switch it on, with the first block.',
      files: [
        ['zone.tf', 'resource "cloudflare_leaked_credential_check" "on" {\n  zone_id = var.zone_id\n  enabled = true\n}\n\nresource "cloudflare_managed_transforms" "headers" {\n  zone_id                  = var.zone_id\n  managed_request_headers  = [{ id = "add_waf_credential_check_status_header", enabled = true }]\n  managed_response_headers = []\n}'],
        ['src/index.js', "// After the password was right:\nconst found = request.headers.get('exposed-credential-check');\nif (found) return askForCode(member, env);\n\n// 1  this address with this password was stolen together (from the Pro plan)\n// 4  this password is on a list (every plan)"],
        ['terminal', '# A name and a password that Cloudflare has made for testing. They count as stolen.\ncurl -i https://YOUR-SITE/login -H \'content-type: application/json\' \\\n  -d \'{"email":"CF_LEAKED_USERNAME_FREE","password":"CF_LEAKED_PASSWORD"}\''],
      ],
      after: 'A box from [Turnstile](#rules) in front of the login makes each try more expensive for the stranger. For people, it is mostly invisible.',
    },
    connects: 'The weak point is now the mailbox, and the person in front of it. That is what [It sounds like Inés](#voice) is about. The limit in this lesson is from [Too much of a good thing](#ratelimit), and why both answers are the same, from [Every answer is a hint](#hints).',
    ask: '/break-it look at my login the way somebody with a list of stolen passwords would',
  },
  recall: [
    { q: 'You allow five tries per address within ten seconds. Why does that not help against a list of stolen passwords?', options: ['The passwords arrive encrypted, so nobody can count the wrong ones', 'Each try comes from another address, and only once', 'The list is sorted, so the right password comes among the first five'], answer: 1, why: 'There is nothing to count. The strangers rent thousands of computers.' },
    { q: 'What is the problem when an account is closed after five wrong passwords?', options: ['Anybody can lock out anybody', 'The stranger just waits', 'It works only once'], answer: 0, why: 'Five wrong passwords, and Carla stands outside. And against a list with one password each, it does nothing.' },
    { q: 'When should you ask members for a second proof?', options: ['Every time they come, to be on the safe side', 'When something is new, or the password was stolen', 'Once, on the day when they become a member'], answer: 1, why: 'Most of the time nothing is new. Then the question would only be annoying.' },
    { q: 'Carla changes her password. What else has to happen?', options: ['She has to confirm it by phone', 'Nothing', 'All other sessions of hers end'], answer: 2, why: 'A session does not need the password any more. Whoever has one stays inside.' },
  ],
};
