import { count } from '../kit.js';
import { visitors } from '../members.js';

const MIN = 60_000;
const H = 60 * MIN;
const WALL = 'America/Santiago';
const START = '2027-01-15T21:00:00Z'; // six in the evening
const FIRST = 4001;
const TICKETS = 260;
const NIGHTS = ['2027-01-15', '2027-01-16', '2027-01-17'];
const IP = { school: '198.51.100.44', dome: '198.51.100.20' };

const guests = visitors(TICKETS);
const pad = (n) => String(n).padStart(3, '0');
/** What stands in the cookie. The number of a login may be read by everybody, this may not. */
const secret = (id) => { let h = 7; return Array.from({ length: 3 }, (_, n) => { for (const c of id + n) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); }).join(''); };
const schema = `
CREATE TABLE sessions (id TEXT PRIMARY KEY, secret TEXT UNIQUE, email TEXT, role TEXT);
INSERT INTO sessions VALUES ('s-lucia-7f3e', '${secret('s-lucia-7f3e')}', 'lucia@quieto.example', 'staff'), ('s-door-90aa', '${secret('s-door-90aa')}', 'door@quieto.example', 'staff'), ${guests.slice(0, 100).map((g, i) => `('s-guest-${pad(i)}', '${secret(`s-guest-${pad(i)}`)}', '${g.email}', 'member')`).join(', ')};
CREATE TABLE tickets (id INTEGER PRIMARY KEY, owner TEXT, name TEXT, night TEXT);
INSERT INTO tickets VALUES ${guests.map((g, i) => `(${FIRST + i}, '${g.email}', '${g.name}', '${NIGHTS[i % 3]}')`).join(', ')};
CREATE TABLE log (at INTEGER, session TEXT, ip TEXT, ticket INTEGER);
CREATE INDEX log_at ON log (at);`;

const PLACES = ['santiago', 'lima', 'lisbon', 'berlin', 'buenosaires', 'saopaulo', 'madrid', 'mexico'];
const as = (session, name, from, at, go, more) => ({ from, name, at, browser: false, ...more, do: (v) => (v.cookies.set('session', secret(session)), go(v)) });
/** Look at some tickets, with a pause between them. */
const looks = (ids, pause) => async (v) => {
  for (const [i, id] of ids.entries()) {
    if (i) await v.sleep(pause * (0.7 + ((i * 37) % 60) / 100));
    await v.get(`/tickets/${id}`);
  }
};
/** An ordinary evening: 40 guests, a school, one telephone that cannot let go, Lucía, and the scanner at the door. */
const evening = [
  ...Array.from({ length: 40 }, (_, i) => as(`s-guest-${pad(i)}`, 'a guest', PLACES[i % 8], ((i * 53) % 300) * MIN, looks(i % 3 ? [FIRST + i] : [FIRST + i, FIRST + i], 6 * MIN))),
  ...Array.from({ length: 28 }, (_, i) => as(`s-guest-${pad(60 + i)}`, 'the school', 'santiago', 95 * MIN + i * 9000, looks([FIRST + 60 + i, FIRST + 60 + i], 4 * MIN), { ip: IP.school })),
  as('s-guest-041', 'Kenji’s telephone', 'tokyo', 30 * MIN, looks(Array(240).fill(FIRST + 41), 88_000)),
  as('s-lucia-7f3e', 'Lucía', 'santiago', 12 * MIN, looks([3, 9, 77, 12, 5, 140, 31, 8, 9].map((x) => FIRST + x), 14 * MIN), { ip: IP.dome }),
  as('s-door-90aa', 'the scanner at the door', 'santiago', 150 * MIN, looks(Array.from({ length: 87 }, (_, i) => FIRST + i * 3), 26_000), { ip: IP.dome }),
];
const EXITS = ['newyork', 'warsaw', 'singapore', 'toronto', 'paris', 'miami', 'london', 'istanbul', 'chicago', 'stockholm', 'delhi'];
/** Patient, polite, and with a valid key. */
const quiet = async (s) => {
  for (const v of s.exits) v.cookies.set('session', secret('s-lucia-7f3e'));
  s.write('clue', 'Buy the key of somebody who has gone home', `session=${secret('s-lucia-7f3e')}`, 'It comes from a computer with a virus. It still works. I do not have to break in anywhere.');
  for (let i = 0; i < TICKETS && s.planet.now < 8 * H - 2 * MIN; i++) {
    s.visitor = s.exits[i % s.exits.length];
    const r = await s.ask(`/tickets/${FIRST + i}`);
    if (r.status === 401) {
      s.write('wall', `Open ticket number ${i + 1}`, `401, “${r.text}”`, `The key does not fit any more. Somebody has woken up. I have ${s.people.size} addresses, and not ${TICKETS}.`, r);
      break;
    }
    s.take(s.worth(r));
    if (i === 0) s.write('door', 'Open one single ticket', `200, “${r.text.slice(0, 60)}…”`, 'They trust me. Now slowly. One ticket each minute, and each time from another city. No limit in the world looks at that.', r);
    if (i % 60 === 59) s.write('loot', `Read ${i + 1} tickets`, `${s.people.size} addresses`, 'No error, no wall, nobody has asked.');
    await s.sleep(55_000 + ((i * 7919) % 20) * 1000);
  }
  s.door('quieto.example', '/tickets', 'looted', `${s.people.size} people`);
};
const night = (more) => ({ start: START, for: 8 * H, resources: { d1: { quieto: { location: 'wnam', schema } } }, people: evening, stranger: { at: 285 * MIN, plan: quiet, exits: EXITS, bot: false }, ...more });

/** Tomás gets up for the right message. Ten minutes later, the login of Lucía has come to an end. */
const tomas = { from: 'santiago', name: 'Tomás', at: MIN, do: async (v, w) => {
  while (w.planet.now < 8 * H - 15 * MIN) {
    if (w.planet.outbox.some((m) => about(m) === 'stranger')) {
      await v.sleep(10 * MIN);
      w.say('Tomás ends all logins of Lucía');
      return void w.query('quieto', "DELETE FROM sessions WHERE id = 's-lucia-7f3e'");
    }
    await v.sleep(MIN);
  }
} };

/** Three questions for the same list. */
const ASK = {
  ip: ['Requests, for each address', 'ip', 'COUNT(*)'],
  session: ['Requests, for each login', 'session', 'COUNT(*)'],
  tickets: ['Different tickets, for each login', 'session', 'COUNT(DISTINCT ticket)'],
};
const NAMES = { 's-lucia-7f3e': 'Lucía’s login', 's-door-90aa': 'the scanner at the door', 's-guest-041': 'Kenji’s telephone', [IP.school]: 'a school class', [IP.dome]: 'our own house' };
const top = (w, by) => {
  const [title, group, what] = ASK[by];
  const kenji = w.query('quieto', "SELECT ip FROM log WHERE session = 's-guest-041' LIMIT 1")[0].ip;
  const mine = new Set(w.stranger.exits.map((v) => v.ip));
  const rows = w.query('quieto', `SELECT ${group} AS who, ${what} AS n FROM log GROUP BY ${group} ORDER BY n DESC LIMIT 10`);
  const sql = `SELECT ${group}, ${what} AS n\nFROM log GROUP BY ${group} ORDER BY n DESC`;
  return { title, sql, rows: rows.map((r) => ({ who: r.who, n: r.n, name: mine.has(r.who) ? 'the stranger, in one of its cities' : r.who === kenji ? NAMES['s-guest-041'] : NAMES[r.who] ?? 'a guest', bad: r.who === 's-lucia-7f3e' || mine.has(r.who) })) };
};

const mails = (r) => r.outbox.filter((m) => m.to === 'tomas@quieto.example');
const exits = (r) => new Set(r.visits.filter((v) => v.who === 'The stranger').map((v) => v.from));
/** Who is a mail about? It has to name the login, or an address. */
const about = (m) => {
  const t = `${m.subject} ${m.text}`;
  return t.includes('s-lucia-7f3e') ? 'stranger' : t.includes('s-door-90aa') || t.includes(IP.dome) ? 'the scanner at the door' : t.includes('s-guest-041') ? 'Kenji’s telephone' : t.includes(IP.school) ? 'a school class' : /s-guest/.test(t) ? 'a guest' : 'somebody at an address that says nothing';
};
const clock = (r, at) => new Date(r.start + at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: WALL });

// ------------------------------------------------------------------ a month ---

/**
 * Thirty nights, hour by hour: how many different tickets does each login of the team
 * open? Around New Year, there are busy hours. The stranger comes in the 19th night.
 */
function month(limit) {
  let x = 77;
  const dice = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const NIGHT = 19;
  const days = [];
  for (let d = 1; d <= 30; d++) {
    const rings = [];
    for (let h = 0; h < 10; h++) for (const [busy, most] of [[0.5, 9], [0.3, 6], [0.06, 26]]) {
      const n = dice() < busy ? 1 + Math.floor(dice() ** 2 * most * (d > 12 && d < 16 ? 1.6 : 1)) : 0;
      if (n > limit) rings.push({ false: true, n });
    }
    days.push({ day: d, rings });
  }
  const wrong = count(days.flatMap((d) => d.rings), () => true);
  // It opens 51 tickets an hour. The program looks every 15 minutes at the last hour.
  const hears = limit < 51;
  if (hears) days[NIGHT - 1].rings.push({ false: false, n: 51 });
  const before = count(days.slice(0, NIGHT - 1).flatMap((d) => d.rings), () => true);
  // This is an assumption about people, and it stands in the text.
  const habit = before > 40 ? 'never' : before > 8 ? 'morning' : 'at once';
  const until = Math.ceil((limit / 51) * 4) / 4;
  const lost = !hears || habit === 'never' ? TICKETS : habit === 'morning' ? Math.min(TICKETS, 51 * 5) : Math.round(51 * (until + 1 / 6));
  return { days, wrong, habit: hears ? habit : 'silent', lost, night: NIGHT, limit };
}
const HABIT = { never: 'has a filter that hides them', morning: 'looks in the morning', 'at once': 'gets up at once', silent: 'sleeps' };

export default {
  id: 'quiet',
  files: { 'src/index.js': 'index.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Everything is allowed',
      text: `
In this night, there is no attack. No wrong password, no odd address, no error. All our rules are switched on, and none of them has anything to do.

Still, in the morning a stranger has the names and addresses of our guests. At a quarter to eleven, it has begun to read with the login of Lucía, who was already asleep. One ticket each minute. Lucía **may** see all tickets.

Whoever has a key cannot be recognized by the key. Only by what they do. We have written down who has looked at which ticket. **Ask this list different questions.**`,
      show: ['src/index.js'],
      knobs: [{ id: 'by', label: 'Count', value: 'ip', options: [{ value: 'ip', label: 'requests, by address' }, { value: 'session', label: 'requests, by login' }, { value: 'tickets', label: 'different tickets, by login' }] }],
      goal: {
        say: 'Find the question for which the stranger stands at the very top.',
        test: (r, k) => {
          const [a, b] = r.extra.top.rows;
          if (a.bad) return true;
          return `At the top is ${a.name}. ${k.by === 'ip' ? 'The stranger uses twelve cities, so each of its addresses looks like an ordinary guest.' : `The app of Kenji asks for the same ticket every minute and a half, ${a.n} times. That is silly, but harmless.`}`;
        },
        met: 'Nobody else opens so many **different** tickets. Not the loudest one is dangerous, but the one who reads what is not theirs.',
      },
      best: { by: 'tickets' }, locked: true, run: 'Ask again',
      views: ['top', 'notebook', 'planet'], wall: WALL, seconds: 6,
      scene: ({ k }) => night({ collect: (w) => ({ top: top(w, k.by) }) }),
      read: (r) => [['Lines in the list', String(r.visits.length)], ['Errors', String(count(r.visits, (v) => v.status >= 400))], ['The stranger has', `${r.stranger.loot.people} people`]],
      more: { title: 'A list like this is private, too', text: 'It says who has looked at what, and when. So keep it short: a number instead of a name, and only for as long as you need it. We delete lines that are older than three months. And the people in our team know that this list exists. That alone prevents a lot.' },
    },
    {
      title: 'Somebody who stays awake',
      text: `
Nobody reads lists at night. A program can. This one is a second, small [[Worker]] with a clock: every quarter of an hour it looks at the last hour, and writes a mail to Tomás if something is odd.

Tomás has written it in five minutes. It rings for the wrong ones.

The scanner at the door is ours. It opens 87 different tickets between half past eight and ten, one for each guest who comes in.`,
      files: { 'src/watch.js': 'watch.js', 'watch.jsonc': 'watch.jsonc' },
      open: ['src/watch.js'], show: ['src/watch.js', 'watch.jsonc'],
      goal: {
        say: 'Tomás gets a mail about the login of Lucía before midnight. All night long, he gets none about somebody else.',
        test: (r) => {
          const all = mails(r);
          if (!all.length) return 'No mail at all. Tomás sleeps, and the stranger reads.';
          const wrong = all.find((m) => about(m) !== 'stranger');
          const right = all.find((m) => about(m) === 'stranger');
          if (wrong) return `${right ? 'It finds the stranger. But at' : 'At'} ${clock(r, wrong.at)} Tomás gets out of bed for ${about(wrong)}: “${wrong.subject}”`;
          return clock(r, right.at) >= '20:00' && r.start + right.at < Date.parse('2027-01-16T03:00:00Z') || `The mail comes at ${clock(r, right.at)}. That is too late.`;
        },
        met: 'It rings for the right one, while the stranger is still reading. Ten minutes later, Tomás has ended all logins of Lucía. Everything that has happened tonight was allowed. But it was not **normal**.',
      },
      hints: [
        'You have found the question in the last step: `session` instead of `ip`, and `COUNT(DISTINCT ticket)` instead of `COUNT(*)`. It stands in four places.',
        'Now the scanner rings, too. What is different about the stranger? It comes from many addresses. Or: leave the scanner out by its name.',
        '`GROUP BY session HAVING n > 25 AND COUNT(DISTINCT ip) > 3`',
      ],
      answer: { 'src/watch.js': [['SELECT ip AS who, COUNT(*) AS n', 'SELECT session AS who, COUNT(DISTINCT ticket) AS n'], ['GROUP BY ip\n      HAVING n > 25', 'GROUP BY session\n      HAVING n > 25 AND COUNT(DISTINCT ip) > 3']] },
      because: 'There are two ways to be quiet about the scanner. You can write its name into the question. That is simple, and from now on nobody notices when somebody steals the scanner. Or you ask for a second sign that only the stranger has. **Every exception is a place to hide.** So write a reason next to it, and a limit that is higher, but not without end.',
      views: ['inbox', 'notebook', 'lanes'], wall: WALL, seconds: 7,
      inbox: 'tomas@quieto.example',
      scene: ({ files }) => night({ people: [...evening, tomas], workers: [{ files: { 'src/watch.js': files['src/watch.js'], 'wrangler.jsonc': files['watch.jsonc'] } }] }),
      read: (r) => [['Mails to Tomás', String(mails(r).length)], ['The first one', mails(r)[0] ? clock(r, mails(r)[0].at) : 'never'], ['The stranger has', `${r.stranger.loot.people} people`]],
      more: { title: 'Does Cloudflare not do this for me?', text: 'For everything that Cloudflare can see: yes. It can send you a mail when there are suddenly many more events in the firewall than in the last six hours, and at least 200 of them [^alert.score]. That is good against noise. But a ticket every minute is not noise, and Cloudflare does not know what a ticket is. **The quiet ones you only find with your own list.** On large plans, there is more: since December 2026 Cloudflare tests a firewall that learns what is normal for each site, and suggests rules by itself.' },
    },
    {
      title: 'How sensitive?',
      text: `
At 25 different tickets in an hour, it rings. Why 25? Because Tomás liked the number.

Here are 30 nights around New Year. Each gray dot is a false alarm: an hour in which Lucía had a lot to do. In the nineteenth night, the stranger comes. It opens 51 tickets an hour.

We assume something about people here, and you may argue about it: with fewer than eight false alarms in these weeks, Tomás gets up each time. With more, he only looks in the morning. With more than forty, he makes a filter in his mailbox, like everybody.`,
      show: null,
      break: {
        claim: 'If it rings earlier than at 25, the stranger gets less.',
        broken: (r, k) => k.n < 25 && r.extra.month.lost > month(25).lost,
        because: 'An alarm that rings every day is not a sensitive alarm. It is a noise. People get used to it, and then the right one comes and sounds exactly like all the others. So do not ask “what could I miss?” but “**for what would I get up?**” Everything else belongs into a page that somebody looks at on Monday.',
      },
      knobs: [{ id: 'n', label: 'It rings at more than', value: 25, options: [{ value: 3, label: '3' }, { value: 8, label: '8' }, { value: 25, label: '25' }, { value: 60, label: '60 tickets' }] }],
      views: ['alarms'],
      scene: ({ k }) => ({ files: {}, people: [], collect: () => ({ month: month(k.n) }) }),
      read: (r) => [['False alarms', String(r.extra.month.wrong)], ['Tomás', HABIT[r.extra.month.habit]], ['The stranger has', r.extra.month.lost >= TICKETS ? `all ${TICKETS} people` : `${r.extra.month.lost} people`]],
    },
    {
      title: 'Ten past eleven',
      text: `
The telephone of Tomás rings. It is ten past eleven, it is dark, and his glasses are in the kitchen. He has to decide in half a minute if he gets up.

You write the message that he reads now.`,
      show: null,
      choose: {
        ask: 'Which one do you send?',
        options: [
          { say: '“WARNING: anomaly detected. Score 0.87. Severity: HIGH.”', why: 'What has happened? To whom? Is it getting worse? He has to get up in order to find out if he has to get up. After the third one of these he turns the sound off.' },
          { say: '“The login of Lucía has opened 28 different tickets in the last hour, from 12 cities. Normal are 5, from one. It goes on: one each minute, with names and addresses in them. To stop it: https://quieto.example/desk/logins/lucia, button ‘End all logins’.”', good: true, why: 'Who, what, how much, what is normal, is it still going on, what is at stake, and what he can do about it. **He can act before he has understood everything.** And he can do it with one thumb.' },
          { say: '“28 rows returned by query watch-tickets-v2.”', why: 'True. And only useful for the person who has written this query, on the day on which it was written.' },
          { say: '“Lucía is stealing data!!!”', why: 'We do not know that. We know what her **login** does. She is asleep, and tomorrow she would read this. Write down what you see, and not what you believe.' },
        ],
      },
      more: { title: 'Can a model read along?', text: 'Yes, and it is good at this: it can turn twelve lines of a log into three sentences, and look at five more places while you put on your shoes. Two things to remember. In a log there are the **words of strangers**, such as names and addresses that somebody has typed, so give this model no keys. And let it explain the alarm, but not decide if there is one.' },
    },
    {
      title: 'Where is it written?',
      text: `
There is not one log. There are several, and each one knows something else. In the night in which you need them, you do not want to look for them.

And some of them forget quickly. **Which one do you open for these questions?**`,
      show: null,
      sort: {
        bins: [['audit', 'The audit log of the account'], ['security', 'The security pages of the domain'], ['worker', 'The logs of the Worker'], ['own', 'Our own list']],
        items: [
          { say: 'Who has changed the DNS record of our mail on Thursday?', best: 'audit', why: { audit: 'Right. Every change to the account is there, with name, address and key, for 18 months [^audit.keep]. You do not have to switch it on.', security: 'There you see who has visited the site. This was somebody inside of the account.', worker: 'No Worker was part of it.', own: 'Nobody has written such a list, and nobody has to.' } },
          { say: 'Rui says that he cannot publish his text. Which rule has stopped him?', best: 'security', why: { security: 'Right, under “Events”. Each blocked request is there with the name of the rule. For a month [^events.keep].', audit: 'It only knows who has made the rule.', worker: 'The request has never reached the Worker. A log cannot know what it has not seen.', own: 'It never came that far.' } },
          { say: 'Somebody asks for thousands of addresses that do not exist. No rule has stopped it.', best: 'security', why: { security: 'Right, under “Analytics”. There you see **all** requests, also those that nobody has stopped. Group them by status code, and look at the 404s.', audit: 'That is only for changes in the account.', worker: 'If a Worker answers, you find it there, too. But counting is easier on the other page.', own: 'We only write down tickets that are opened.' } },
          { say: 'At 02:40, our Worker has answered with an error 14 times. Why?', best: 'worker', why: { worker: 'Right, if you have switched them on in `wrangler.jsonc`. They stay for at most seven days [^logs.keep]. So look on Monday, and not at the end of the month.', security: 'There you see that it was an error 500. The reason is not there.', audit: 'Look there afterwards: did somebody deploy something at 02:35?', own: 'It is about tickets, and not about errors.' } },
          { say: 'Which guests do we have to write to, because somebody has seen their ticket?', best: 'own', why: { own: 'Right. Only you know what a ticket is. If you have not written it down, the honest answer is: “to all of them”. **This one table can save you from that letter.**', security: 'It knows the addresses of the pages, at least for a while. But not whose ticket it was.', worker: 'Perhaps, if you have written it there. And if it is not older than a week.', audit: 'It knows nothing about our guests.' } },
          { say: 'Who has opened the control room yesterday, through the login of Access?', best: 'audit', also: { security: 'Almost: the logs of Access have a page of their own, under Zero Trust.' }, why: { audit: 'Close enough. The logins of Access have a page of their own, under Zero Trust. On the free plan it only remembers **24 hours** [^access.keep]. Whoever wants more has to save them somewhere.', worker: 'Access stands in front of the Worker.', own: 'Not this one.' } },
        ],
      },
      views: [],
    },
  ],
  ends: {
    keep: 'Somebody with a valid key breaks no rule. You only find them because they do something that is not normal. For that you need a list of who has looked at what, a program that reads it at night, and an alarm for which it is worth getting up.',
    use: ['A line in a list for each look at something private.', 'Counting **different** things for each login, and not only requests.', 'One alarm for the night, and a page for everything else.', 'A message that says what is going on, and what one can do about it.'],
    not: ['An alarm for everything. You will switch it off.', 'The secret of a session in the log. Whoever reads it could log in with it. Write down a number that belongs to it.', 'Names, passwords or whole answers in a log. Then the log is the treasure.', 'Finding out in the night of the attack that the log was never switched on.'],
    numbers: ['alert.score', 'audit.keep', 'events.keep', 'logs.keep', 'access.keep', 'seen.token', 'seen.invoices'],
    real: {
      title: 'A watchman of your own',
      say: 'A second Worker with a clock. It needs a table and one question.',
      files: [
        ['schema.sql', `CREATE TABLE log (at INTEGER, session TEXT, ip TEXT, ticket INTEGER);
CREATE INDEX log_at ON log (at);`],
        ['src/watch.js', `const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export default {
  async scheduled(event, env) {
    const { results } = await env.DB.prepare(\`
      SELECT session, COUNT(DISTINCT ticket) AS tickets, COUNT(DISTINCT ip) AS places
      FROM log WHERE at > ? GROUP BY session
      HAVING tickets > 25 AND places > 3\`).bind(event.scheduledTime - HOUR).all();

    for (const r of results) {
      await env.MAIL.send({
        to: 'you@example.com', from: 'watch@example.com',
        subject: \`One login opens \${r.tickets} different tickets\`,
        text: \`In the last hour, from \${r.places} addresses. End it: https://example.com/desk/logins/\${r.session}\`,
      });
    }
    // Forget what you do not need any more.
    await env.DB.prepare('DELETE FROM log WHERE at < ?').bind(event.scheduledTime - 90 * DAY).run();
  },
};`],
        ['wrangler.jsonc', `{
  "name": "watch",
  "main": "src/watch.js",
  "compatibility_date": "2026-12-30",
  "triggers": { "crons": ["*/15 * * * *"] },
  "observability": { "enabled": true },
  "d1_databases": [{ "binding": "DB", "database_name": "quieto", "database_id": "<your id>" }],
  "send_email": [{ "name": "MAIL" }]
}`],
      ],
      after: 'Then test it like a smoke alarm: be the stranger yourself, open thirty tickets, and wait. If no mail comes, you have learned that today, and not in the night that counts.',
    },
    connects: 'The best watchman is the one who has little to do: with [Your number plus one](#owner), a login opens only what belongs to it. The nightly look at the list is a job for [Every night at sunset](#cron). And when the watchman rings, you open [Somebody is inside](#inside).',
    ask: '/in-my-code Which private things can somebody look at here, and where is it written down who has done it? Suggest one table, one question for it that would show me a stolen login, and tell me which harmless people it could find by mistake.',
  },
  recall: [
    { q: 'A stranger has a valid login and reads one record a minute, each time from another city. What shows it?', options: ['How many requests come from each of these addresses', 'How many of its requests the firewall has blocked', 'How many different records this login has opened'], answer: 2, why: 'Everything about it is allowed. Only the amount is not normal.' },
    { q: 'An alarm rings 90 times a month, and once it is right. What happens?', options: ['After a week everybody is faster at the door', 'After a week nobody looks at it any more', 'After a week it has learned what is normal'], answer: 1, why: 'Then it has cost you nerves and finds nothing. Ask for what you would get up.' },
    { q: 'How long does Cloudflare keep the logs of a Worker?', options: ['At most seven days', 'At least thirty days', 'As long as you pay'], answer: 0, why: 'What you need for longer, you have to write somewhere yourself.' },
  ],
};
