import { count, ms } from '../kit.js';
import { visitors } from '../members.js';

const SAM = 'sam@mail.example';
const MINE = 4711; // the number of the ticket that the stranger has bought
const NIGHTS = ['2027-01-04', '2027-01-05', '2027-01-08', '2027-01-09'];
const seat = (i) => `${'ABCDEFGH'[Math.floor(i / 12) % 8]}${1 + (i % 12)}`;
/** Looks like a random UUID, and is the same in every run. */
const odd = (i) => {
  const x = (k) => (Math.imul(i * 7 + k, 2654435761) >>> 0).toString(16).padStart(8, '0');
  return `${x(1)}-${x(2).slice(0, 4)}-4${x(3).slice(0, 3)}-a${x(4).slice(0, 3)}-${x(5)}${x(6).slice(0, 4)}`;
};
const schema = (n, id = (i) => MINE + i) => {
  const who = [{ name: 'sam', email: SAM }, ...visitors(n - 1)];
  who[9] = { name: 'carla', email: 'carla@mail.example' };
  return `
CREATE TABLE members (email TEXT PRIMARY KEY, name TEXT, phone TEXT, role TEXT);
INSERT INTO members VALUES ('${SAM}', 'Sam', '', 'member'), ('carla@mail.example', 'Carla', '+351 21 000 0000', 'member'), ('greta@mail.example', 'Greta', '+49 30 000 0000', 'member'), ('lucia@quieto.example', 'Lucía', '', 'staff');
CREATE TABLE sessions (id TEXT PRIMARY KEY, email TEXT);
INSERT INTO sessions VALUES ('s-sam-0c1d', '${SAM}'), ('s-carla-88b2', 'carla@mail.example'), ('s-greta-4e90', 'greta@mail.example'), ('s-lucia-7f3e', 'lucia@quieto.example');
CREATE TABLE tickets (id TEXT PRIMARY KEY, owner TEXT, first_name TEXT, night TEXT, seat TEXT);
INSERT INTO tickets VALUES ${who.map((w, i) => `('${id(i)}', '${w.email}', '${w.name}', '${NIGHTS[Math.floor(i / 12) % 4]}', '${seat(i)}')`).join(', ')};`;
};
const db = (n, id) => ({ d1: { quieto: { location: 'wnam', schema: schema(n, id) } } });
const as = (session, name, at, from, go) => ({ from, name, at, browser: false, do: (v) => (v.cookies.set('session', session), go(v)) });
const carla = as('s-carla-88b2', 'Carla', 1000, 'lisbon', (v) => v.get(`/api/tickets/${MINE + 9}`));
const lucia = as('s-lucia-7f3e', 'Lucía', 2500, 'santiago', (v) => v.get(`/api/tickets/${MINE + 9}`));
/** Carla asks for the ticket of somebody else, and for one that does not exist. */
const curious = as('s-carla-88b2', 'Carla, a typing mistake', 4000, 'lisbon', async (v) => (await v.get(`/api/tickets/${MINE + 20}`), v.get('/api/tickets/99999')));

const by = (r, who) => r.visits.filter((v) => v.who === who);
const says = (v) => `“${(v.body ?? '').slice(0, 80)}”`;
const login = (s) => s.visitor.cookies.set('session', 's-sam-0c1d');
const walk = (n, more) => async (s, w) => {
  login(s);
  w.walked = await s.walk((id) => `/api/tickets/${id}`, { from: MINE, n: n - 2, mine: [SAM], what: 'ticket', ...more });
};
const loot = (r) => [['It takes with it', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'nothing'], ['Stopped by the firewall', `${r.stranger.blocked} times`]];
const PATIENCE = { minutes: 600_000, hour: 3_600_000, night: 8 * 3_600_000 };

export default {
  id: 'owner',
  files: { 'src/index.js': 'worker.js', 'src/login.js': 'login.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'It has bought a ticket',
      text: `
This time the stranger comes through the front door. It has opened an account, as Sam. It has bought a ticket, for twelve dollars. It logs in, looks at its ticket, and reads the address of the page: \`/api/tickets/4711\`.

Quieto is not badly protected. Nobody gets in without a login. The firewall of Cloudflare is on. There are no error messages that talk too much.`,
      show: ['src/index.js', 'src/login.js'],
      guess: {
        ask: 'It changes 4711 to 4712. What stops it?',
        options: ['The login', 'The firewall. This is an attack.', 'Nothing'],
        right: (r) => (r.stranger.loot.people > 10 ? 2 : 0),
        why: (r) => `${r.stranger.loot.people} tickets of other people, with names, mail addresses, seats and dates, in ${ms(r.extra.took)}. Look at the gates: every single question passed, and that was right. A logged-in member asks for a ticket. That is what the page is for. The firewall sees **what a question looks like**. It cannot know whose ticket 4712 is. Only your code knows that, and your code has not asked. This is the most common hole on the whole web [^owasp.first].`,
      },
      views: ['notebook', 'gates', 'logs'],
      scene: () => ({ resources: db(200), people: [carla], stranger: { at: 4000, plan: walk(200) }, collect: (w) => ({ took: w.walked.got.at(-1).at - w.walked.got[0].at }) }),
      read: loot,
    },
    {
      title: 'Whose is it?',
      text: `
There are two questions, and they sound alike. **Who are you?** The login answers that, once. **May you do this?** That has to be asked again for each single thing. For ticket 4711, for ticket 4712, for each of them.

The second question is easy to forget, because nothing looks broken without it. Every test is green. You only ever try it with your own ticket.`,
      open: ['src/index.js'], show: ['src/index.js', 'src/login.js'],
      goal: {
        say: 'Carla sees her ticket, and nobody else’s. Lucía at the counter sees all of them, because she is staff. And somebody else’s ticket gets the same answer as a ticket that does not exist.',
        test: (r) => {
          const [own] = by(r, 'Carla');
          const [desk] = by(r, 'Lucía');
          const [other, none] = by(r, 'Carla, a typing mistake');
          if (own.status !== 200) return `Carla cannot see her own ticket any more. She reads ${says(own)}.`;
          if (other.status === 200) return `Carla asks for ticket ${MINE + 20}, which is not hers, and reads ${says(other)}.`;
          if (desk.status !== 200) return `Lucía stands at the counter, Carla stands in front of her, and the page says ${says(desk)}. Members of staff have the role “staff”.`;
          if (other.status !== none.status || other.body !== none.body) return `For the ticket of somebody else the page says ${other.status} ${says(other)}, and for one that does not exist ${none.status} ${says(none)}. Then the stranger can still count how many tickets you sell.`;
          return !r.stranger.loot.people || 'The stranger still gets something.';
        },
        met: 'One more condition. The stranger asks for 4712, and hears that there is no such ticket. It does not even know if that is true.',
      },
      hints: ['The ticket has a field `owner`. `me` has a field `email` and a field `role`.', 'Return the ticket only `if (ticket && (ticket.owner === me.email || me.role === \'staff\'))`. In all other cases, the last line answers.'],
      answer: { 'src/index.js': [['      if (ticket) return Response.json(ticket);', "      // Somebody else’s ticket looks like a ticket that does not exist.\n      const allowed = ticket && (ticket.owner === me.email || me.role === 'staff');\n      if (allowed) return Response.json(ticket);"]] },
      because: 'You can also put it into the question to the database: `WHERE id = ? AND owner = ?`. Then the wrong ticket never even gets into your program. Whatever you choose, do it in **one** place that all pages use. The hole is never on the page that you are thinking about.',
      views: ['notebook', 'answers', 'gates'],
      focus: (r) => by(r, 'Carla, a typing mistake')[0]?.id,
      scene: () => ({ resources: db(200), people: [carla, lucia, curious], stranger: { at: 8000, plan: walk(200) } }),
      read: loot,
    },
    {
      title: 'Then I make it slow',
      text: `
Let us go back for a moment, to the page with the hole. Tomás has seen in the log that somebody read 200 tickets in a few seconds. He does not know yet why that was possible. But he knows how to stop it: each member may ask for ten tickets a minute, and not more.

“For a person, ten are plenty,” he says. “And for a thief, it is hopeless.”

There are 1,200 tickets. You are the stranger. How patient are you?`,
      files: { 'src/index.js': 'limit.js' },
      show: ['src/index.js', 'wrangler.jsonc'],
      break: {
        claim: 'Ten a minute are too slow for a thief. The tickets are safe.',
        broken: (r) => r.stranger.loot.people > 1000,
        because: '1,200 tickets at ten a minute take two hours. A program does not get bored. It has found the exact speed that is allowed, and goes at that speed. In the log it looks like a very calm member. **A limit makes things slow, and slow can be worth a lot: more time to notice, and a higher bill for the stranger. But it never says no.** And it asks a price of honest people. At a quarter to eight, Lucía lets fourteen guests in within one minute, and four of them have to wait.',
      },
      knobs: [{ id: 'time', label: 'You stay for', value: 'minutes', options: [{ value: 'minutes', label: 'ten minutes' }, { value: 'hour', label: 'an hour' }, { value: 'night', label: 'the whole night' }] }],
      views: ['notebook', 'logs'],
      scene: ({ k }) => ({
        resources: db(1200), stranger: { at: 1000, plan: walk(1200, { until: PATIENCE[k.time] }) },
        people: [as('s-lucia-7f3e', 'Lucía', 90_000, 'santiago', async (v) => { for (let i = 0; i < 14; i++) (await v.get(`/api/tickets/${MINE + 30 + i}`), await v.sleep(3500)); })],
      }),
      read: (r) => [['It takes with it', `${r.stranger.loot.people} of 1,199 people`], ['It needed', ms(r.stranger.notebook.at(-1).at)], ['Lucía had to wait', `${count(by(r, 'Lucía'), (v) => v.status === 429)} times`]],
    },
    {
      title: 'Then nobody can count',
      text: `
Another idea. The numbers are the problem, says Tomás. 4711, 4712, 4713: everybody can go on from there. So the tickets have random names now. Carla’s is \`${odd(9)}\`. There are more of those than there are grains of sand on Earth.

You are the stranger, and you do not like counting sand.`,
      files: { 'src/index.js': 'random.js' },
      show: ['src/index.js'],
      break: {
        claim: 'Nobody can guess such a name. So nobody can see the ticket of somebody else.',
        broken: (r) => r.stranger.loot.people > 0,
        because: 'Nobody has to guess it. The page lists it, because it is only an id. Carla sends a link to her friends. It stands in letters, in logs, in the history of a computer in a library. **A random name is a good name. It is not a key.** Use both: names that nobody can count, and the question “is this yours?”.',
      },
      knobs: [{ id: 'way', label: 'You', value: 'guess', options: [{ value: 'guess', label: 'guess fifty names' }, { value: 'list', label: 'look who is coming on Monday' }, { value: 'link', label: 'read what Carla has sent to her choir' }] }],
      views: ['notebook', 'logs', 'answers'],
      scene: ({ k }) => ({
        resources: db(200, odd),
        stranger: {
          at: 1000,
          plan: async (s) => {
            login(s);
            const get = (id) => s.ask(`/api/tickets/${id}`);
            if (k.way === 'guess') {
              const all = await s.many(Array.from({ length: 50 }, (_, i) => odd(9000 + i)), get);
              return s.write('nothing', 'Try fifty random names', '404, every time', 'I could do this until the sun goes out.', all);
            }
            if (k.way === 'link') {
              s.write('clue', 'Read a message in a choir group', '“I am going to see Saturn!! 🪐 quieto.example/api/tickets/' + odd(9).slice(0, 8) + '…”', 'How nice for her. And how nice for me.', null);
              await s.sleep(s.think);
              return s.judge(await get(odd(9)), { did: 'Open the link of Carla, with my own login', mine: [SAM] });
            }
            const list = await s.ask('/api/tonight');
            const ids = list.json().map((t) => t.id);
            s.write('clue', 'Open the page “Who is coming on Monday?”', `${ids.length} first names, and an id for each`, 'They have hidden the names of the tickets so well. And here is a list of them.', list);
            await s.sleep(s.think);
            const all = await s.many(ids, get);
            for (const r of all) s.take(s.worth(r, { mine: [SAM] }));
            s.door('quieto.example', '/api/tickets/…', 'looted', `${s.people.size} tickets`);
            s.write('loot', 'Ask for each of them', `${s.people.size} tickets of other people`, 'It still does not ask whose they are.', all);
          },
        },
      }),
      read: (r) => [['It takes with it', r.stranger.loot.people ? `${r.stranger.loot.people} ${r.stranger.loot.people === 1 ? 'person' : 'people'}` : 'nothing']],
    },
    {
      title: 'A field that was not in the form',
      text: `
The question “is this yours?” is in the code now, everywhere. The stranger is only Sam, a member with one ticket.

There is a new page, “My details”. It has two fields, name and phone. Greta has a new number and changes it. The page works.

The stranger opens the same page. It does not look at the form. It looks at what the browser sends, and at what comes back.`,
      files: { 'src/index.js': 'profile.js' },
      open: ['src/index.js'], show: ['src/index.js', 'src/login.js'],
      goal: {
        say: 'Greta can change her name and her phone number. The stranger stays a member, whatever it sends.',
        test: (r) => {
          const now = r.extra.members;
          if (now.greta.phone !== '+49 30 555 0199') return `Greta’s number is still ${now.greta.phone}.`;
          if (now.greta.name !== 'Greta M.') return `Greta has also changed her name to “Greta M.”. In the database it is “${now.greta.name}”.`;
          if (now.greta.role !== 'member') return `Greta’s role is “${now.greta.role}” now.`;
          return now.sam.role === 'member' || `Sam is “${now.sam.role}” now. And staff may see all tickets.`;
        },
        met: 'The page takes the two things that are in the form, and nothing else. What somebody sends in addition falls on the floor.',
      },
      hints: ['`{ ...me, ...changes }` takes over everything that arrives, also a `role`.', 'Take out only what belongs into the form: `const { name = me.name, phone = me.phone } = await request.json();`', 'And then `const next = { ...me, name, phone };`'],
      answer: { 'src/index.js': [['        const changes = await request.json();\n        const next = { ...me, ...changes };', '        // Only what is in the form. Everything else that arrives is ignored.\n        const { name = me.name, phone = me.phone } = await request.json();\n        const next = { ...me, name, phone };']] },
      because: 'Make a list of what you **take**, never a list of what you refuse. The next field that somebody adds to the table, `credit` or `verified`, is then closed from the first day. It is the same for what you send out: the answer does not have to show the visitor their `role`. That is how the stranger got the idea.',
      views: ['notebook', 'answers', 'logs'],
      scene: () => ({
        resources: db(200),
        people: [as('s-greta-4e90', 'Greta', 1000, 'berlin', (v) => v.fetch('/api/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Greta M.', phone: '+49 30 555 0199' }) }))],
        stranger: {
          at: 5000,
          plan: async (s) => {
            login(s);
            const mine = [SAM];
            const me = await s.ask('/api/me');
            const role = /"role":"(\w+)"/.exec(me.text)?.[1];
            s.write(role ? 'clue' : 'nothing', 'Open “My details”', me.text, role ? 'There is a word in the answer that is not in the form: role. What other roles are there?' : 'Only what is in the form.', me);
            await s.sleep(s.think);
            const r = await s.ask('/api/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '+1 555 0100', role: 'staff' }) });
            const now = /"role":"(\w+)"/.exec((await s.ask('/api/me')).text)?.[1];
            s.door('quieto.example', '/api/me', now === 'staff' ? 'open' : 'public', now === 'staff' ? 'takes everything I send' : 'takes only what is in the form');
            s.write(now === 'staff' ? 'door' : 'wall', 'Send my new phone number, and role: “staff”', `${r.status}, ${r.text.slice(0, 90)}`, now === 'staff' ? 'I have promoted myself.' : 'It has taken the phone number. The rest it did not even mention.', r);
            await s.sleep(s.think);
            await s.walk((id) => `/api/tickets/${id}`, { from: MINE, n: 198, mine, what: 'ticket' });
          },
        },
        collect: (w) => ({ members: Object.fromEntries(w.query('quieto', 'SELECT * FROM members').map((m) => [m.email.split('@')[0], m])) }),
      }),
      read: (r) => [['Sam is', r.extra.members.sam.role], ['It takes with it', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'nothing']],
    },
    {
      title: 'Who can see it?',
      text: `
Inés asks what the firewall is for, then, if it lets all of this through. It is a fair question.

Both of them say no to different things. The firewall says no to questions that look wrong. Your code says no to questions that look right, from the wrong person.`,
      sort: {
        bins: [['wall', 'The firewall can see that'], ['code', 'Only your code can see that']],
        items: [
          { say: 'Somebody searches for `\' OR 1=1 --`', best: 'wall', why: { wall: 'Nobody looks for a planet with that name. And your code should be safe against it as well.', code: 'Your code has to be safe against it. But the firewall sees it, too, before it arrives.' } },
          { say: 'A member asks for the ticket of another member', best: 'code', why: { wall: 'It looks exactly like the question of the real owner. Letter by letter.', code: 'Only there is it known whose ticket that is.' } },
          { say: '900 questions a minute from one address', best: 'wall', why: { wall: 'Counting is what it is good at. A rule for that takes two minutes.', code: 'It can. But then you pay for each of these 900 questions.' } },
          { say: 'Somebody books minus three seats and gets money back', best: 'code', why: { wall: 'For the firewall, −3 is a number like every other.', code: 'It knows that nobody can sit on minus three chairs.' } },
          { say: 'Somebody asks for `/.env` and `/wp-login.php`', best: 'wall', why: { wall: 'Everybody knows these questions. The free rules of Cloudflare stop them on every plan.', code: 'It would only say 404. It is nice when it does not have to.' } },
          { say: 'The same voucher, twice in the same millisecond', best: 'code', why: { wall: 'Two honest questions, one after the other. It cannot know that the voucher is used up.', code: 'And even the code needs somebody who counts: one [Durable Object](#objects), or one careful line of SQL.' } },
          { say: 'A member cancels a booking of somebody they do not like', best: 'code', why: { wall: 'Logged in, right page, right form. Nothing looks wrong.', code: 'The same question again: is this yours? For cancelling just as for reading.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'The login says who somebody is. It does not say what they may do. Ask “is this yours?” for each single thing, in one place that all pages use, for reading, changing and deleting. A firewall cannot do that for you, a limit only makes it slower, and a random name is only a name. And take from a form only what is in the form.',
    use: ['Wherever an id comes from outside: in the address, in a form, in a call from an app.', 'For every page that you write from now on: try it with the login of somebody else.', 'Limits and random names in addition. They make the stranger slow, and they buy you time.'],
    not: ['“The button is not visible” is not a protection. The stranger does not use your buttons.', 'Do not answer 403 for things of other people. It says: this exists.'],
    numbers: ['owasp.first', 'seen.walk', 'seen.invoices', 'ratelimit.colo'],
    real: {
      title: 'On your own site',
      say: 'Open two accounts. Log in with the first, copy an address with an id in it, and open it with the second. Do this for each page that has an id. Better: write it down once as a test. Then it is asked again after every change.',
      files: [
        ['test/owner.test.js', "import { env, exports } from 'cloudflare:workers';\nimport { expect, it } from 'vitest';\n\nconst as = (session, path) =>\n  exports.default.fetch(new Request(`https://example.com${path}`, { headers: { cookie: `session=${session}` } }));\n\n// Every address that has an id in it. When you add a page, add it here.\nconst MINE = ['/api/tickets/4720', '/api/invoices/4720', '/api/bookings/4720'];\n\nit.each(MINE)('%s belongs to Carla, and only to Carla', async (path) => {\n  expect((await as('carla', path)).status).toBe(200);\n  expect((await as('omar', path)).status).toBe(404);\n  expect((await exports.default.fetch(new Request(`https://example.com${path}`))).status).toBe(401);\n});"],
      ],
      after: 'On the Enterprise plan, API Shield can notice when one session asks for unusually many different ids. That is a good alarm. The lock is still in your code.',
    },
    connects: 'Here somebody logged in as themselves. In [The right password, the wrong person](#passwords) somebody logs in as Carla. What a limit is good for, and what it costs, is in [Too much of a good thing](#ratelimit). And how to find the calm member who reads 1,200 tickets in one night, you learn in [The quiet one](#quiet).',
    ask: '/break-it find every id that comes from outside, and tell me where nobody asks whose it is',
  },
  recall: [
    { q: 'A member is logged in and asks for somebody else’s ticket. Who has to say no?', options: ['The firewall', 'Your code', 'The login page'], answer: 1, why: 'The question looks perfectly normal. Only your code knows whose ticket it is.' },
    { q: 'You allow ten questions a minute. What does that do against somebody who copies everything?', options: ['It stops them after ten', 'It hides the rest of it', 'It makes them slower'], answer: 2, why: 'Two hours instead of a few seconds. That is time in which you can notice something. It is not a lock.' },
    { q: 'Ids are random and cannot be guessed. Do you still have to ask whose it is?', options: ['Yes', 'No', 'Only for staff'], answer: 0, why: 'Ids get around: in lists, in links, in logs. A name is not a key.' },
    { q: 'What is wrong with `{ ...me, ...await request.json() }`?', options: ['The two objects are too large to be put together', 'The visitor decides which fields are changed', 'The name of the member is written down twice'], answer: 1, why: 'Take out the fields that belong into the form. Everything else that arrives is ignored.' },
  ],
};
