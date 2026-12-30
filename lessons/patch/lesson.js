import { count, Response } from '../kit.js';

const H = 3_600_000;
const MIN = 60_000;
const SECRETS = 'db_password=andromeda-1987\nsession_secret=Zk3-vela-0091\nadmin=ines@quieto.example\nmail=tomas@quieto.example';
const WALL = 'America/Santiago';

/** The forum on the mountain. It decodes an address once, like most programs. */
const forum = (repaired = Infinity) => ({ ms: 20, handle: async (request, server) => {
  const url = new URL(request.url);
  if (url.pathname === '/') return new Response('<h1>Quieto Observatory</h1>');
  if (url.pathname === '/forum/post') return new Response(request.method === 'POST' ? 'Your text is online.' : 'Write something');
  if (url.pathname === '/forum/search') return new Response(/union select/i.test(url.search.replace(/\+|%20/g, ' ')) ? SECRETS : 'Three texts about Vega');
  if (url.pathname !== '/forum') return new Response('Not found', { status: 404 });
  const theme = url.searchParams.getAll('theme').at(-1) ?? 'night';
  if (['night', 'day'].includes(theme)) return new Response(`Agora 5.2.0. Tonight: 14 new texts, in ${theme} colors.`);
  if (server.planet.now >= repaired) return new Response('Not found', { status: 404 });
  return /(^|\/)settings$/.test(theme) && (/^(\.\.\/)+/.test(theme) || theme.startsWith('/srv/agora/')) ? new Response(SECRETS) : new Response('Error: no such file', { status: 500 });
} });

const lost = (r) => r.visits.find((v) => v.body.includes('db_password'));
const who = (r, name) => r.visits.filter((v) => v.who === name);
const readers = (start) => [
  { from: 'berlin', name: 'Greta', at: start, path: '/forum' },
  { from: 'tokyo', name: 'Kenji', at: start + 700, path: '/forum?theme=day' },
  { from: 'mumbai', name: 'Priya', at: start + 1300, path: '/forum?page=2&theme=night' },
];
const SPELLINGS = ['theme=../settings', 'theme=..%2Fsettings', 'theme=%2e%2e%2Fsettings', 'theme=night&theme=..%2Fsettings', 'theme=/srv/agora/settings', 'theme=%2Fsrv%2Fagora%2Fsettings'];

const loot = (s, r, did, so) => {
  const got = r.text.includes('db_password');
  if (got) (s.keys.add('db_password=andromeda-1987'), s.door(r.host, '/forum', 'looted', 'the settings'));
  s.write(got ? 'loot' : r.wall ? 'wall' : 'nothing', did, `${r.status}, “${r.text.replace(/<[^>]+>/g, ' ').trim().split('\n')[0].slice(0, 50)}”`, got ? so : r.wall ? 'Stopped at the front door.' : 'Repaired.', r);
  return got;
};
/** The morning of a program that reads the news. */
const morning = async (s) => {
  await s.sleep(11 * MIN);
  s.write('clue', 'Read the news', '“Agora 5.2.1 closes a hole. Please update.”', 'They do not say which hole. But they have published the repaired program.');
  await s.sleep(2 * MIN);
  s.write('clue', 'Compare 5.2.0 with 5.2.1', 'one line is new, in the file with the colors', 'So this is the hole. Whoever does not have this line yet gives me every file that I ask for.');
  await s.sleep(5 * MIN);
  s.write('clue', 'Look for houses with an Agora', '31,000 addresses', 'There are lists of who uses what. I begin at the top. It costs me nothing.');
  await s.sleep(149 * MIN);
  const r = await s.ask('/forum?theme=/srv/agora/settings');
  loot(s, r, 'Number 8,412 on my list: the Quieto Observatory', 'The settings of the forum, with the password of its database. Next address.');
};
/** One wish, in several spellings. */
const spell = async (s) => {
  for (const [i, q] of SPELLINGS.entries()) {
    const r = await s.ask(`/forum?${q}`);
    if (loot(s, r, `Ask for the settings, in ${['the simplest way', 'another spelling', 'a third spelling', 'a second wish behind a harmless one', 'a way without any dots', 'a way without dots, spelled differently'][i]}`, 'This way it goes through. The rule has looked for a text, and I have written it differently.')) return;
    await s.sleep(2500);
  }
  s.write('nothing', 'Read all answers again', 'six times the same wall', 'It does not look for something bad. It lets through what it knows. I have no word for that.');
};
const two = async (s) => {
  const a = await s.ask('/forum?theme=..%2Fsettings');
  if (loot(s, a, 'Ask for the settings', 'The rule for it was there. But it only took notes.')) return;
  await s.sleep(3000);
  const b = await s.ask('/forum/search?q=vega%27+UNION+SELECT+value+FROM+settings');
  loot(s, b, 'Hide an order for the database in the search', 'Somebody has made an exception that is much too large.');
};

const AGORA = '7be3d1904ac24f6b8f0e5a92c7d61b38';
const SQL = '1c9f0a7e2b6d4c58a3e7f20b91d6ce44';
const managed = { plan: 'pro', signatures: [[/theme=[^&]*(\.\.|\/|%2f)/i, 'Agora: reading foreign files', AGORA], [/\b(union\s+)?select\b[\s\S]+\bfrom\b/i, 'SQL in a text', SQL]] };
const TEXT = 'This finds the bright ones: SELECT name FROM stars WHERE magnitude < 2';
const rui = { from: 'lisbon', name: 'Rui', at: 9000, do: (v) => v.post('/forum/post', TEXT) };

export default {
  id: 'patch',
  steps: [
    {
      title: 'Nine in the morning',
      text: `
Our members have a forum. The program is called Agora. We have not written it, we have only installed it, and so have many others.

It is Tuesday, nine o’clock. The people who make Agora write: “Version 5.2.1 closes a hole. Please update.” Tomás reads it over his coffee. He wants to do it properly: first a backup, then a test, and after lunch, at two o’clock, the new version.

**No other site in the world is less interesting than ours.** We have 40 members and a telescope.`,
      show: null,
      guess: {
        ask: 'When does the first stranger come for this hole?',
        options: ['In a week or two, if at all', 'Tonight', 'Before lunch'],
        right: (r) => (lost(r) ? 2 : 0),
        why: (r) => `At ${new Date(r.start + lost(r).start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: WALL })}. Nobody was looking for **us**. A program had a list with 31,000 addresses, and we were number 8,412. When a hole in React became known in December 2025, the first tries came within hours, and there were 582 million in eight days [^seen.react]. At two o’clock, Tomás has repaired everything, carefully and without a mistake.`,
      },
      views: ['notebook', 'lanes', 'answers'], wall: WALL, seconds: 9,
      scene: () => ({ start: '2027-03-09T12:00:00Z', server: forum(5 * H), people: [...readers(40 * MIN), ...readers(200 * MIN)], during: [{ at: 5 * H, do: (w) => w.say('Tomás installs 5.2.1') }], stranger: { at: 0, plan: morning }, show: 5.2 * H }),
      read: (r) => [['The news', '09:00'], ['The stranger', new Date(r.start + lost(r).start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: WALL })], ['The repair', '14:00']],
      more: { title: 'Does this happen with every hole?', text: 'No, and it is good to know that. In January 2026, about 5,000 new holes in software became known, and in August almost 11,000, because machines look for them now. But only about **one in 430** was used in an attack [^seen.used]. But with these few it is quick, and it gets quicker. You cannot run for all of them. The last page of this lesson is about how to choose.' },
    },
    {
      title: 'The repair tells everything',
      text: `
The makers of Agora were polite. They have not said what the hole was. They have only published the repaired program.

Below you see the place that has changed. The green line with the plus is new, everything else was there before. \`readFile\` opens a file on the server. \`theme\` is what the visitor has written behind \`?theme=\` in the address.

You do not have to be a programmer for this. **You have half a minute.**`,
      files: { 'agora-5.2.1.diff': 'repair.diff' },
      show: ['agora-5.2.1.diff'],
      choose: {
        ask: 'In the old version: what do you ask for, to read a file that is not meant for you?',
        options: [
          { say: '`/forum?theme=day`', why: 'This is what it is made for. You get the forum in light colors.' },
          { say: '`/forum?theme=../settings`', good: true, why: 'Yes. `..` means “one folder up”, and there are the settings, with all passwords. The new line lets only `night` and `day` through. **So everything else was possible before.** You have just found a hole by reading its repair, and you needed no more than a minute. A language model reads such differences all day, for every program that publishes one. (Cloudflare’s small free set of rules knows this spelling with two dots. So a stranger takes another one.)' },
          { say: '`/forum?page=99999`', why: 'The difference says nothing about `page`. Look at what the new line asks.' },
          { say: 'Nobody can know that. They have not told us', why: 'They have. A repair says exactly where it was broken. That is why the clock starts when the repair is published, and not when somebody writes about the hole.' },
        ],
      },
    },
    {
      title: 'Say what is allowed',
      text: `
The update needs five hours, and they are good hours: with a backup and a test. But we do not have to stand in the open door until then. We can put a rule in front of the forum in five minutes. People call this a [[virtual patch]].

Tomás has written one in a hurry. It stops every address with \`../\` in it.

The stranger knows six ways to write the same wish. And you know something that it cannot change: **there are only two colors.**`,
      files: { 'agora-5.2.1.diff': null, 'zone.tf': 'own.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'The settings stay secret, in every spelling. Greta, Kenji and Priya can read the forum as always.',
        test: (r) => {
          const l = lost(r);
          if (l) return `The settings are gone. The stranger has asked for ${l.path}`;
          const out = ['Greta', 'Kenji', 'Priya'].find((n) => who(r, n)[0]?.status !== 200);
          return !out || `The stranger is stopped. But ${out} cannot read the forum any more, with the address ${who(r, out)[0].path}`;
        },
        met: 'Six spellings, and your rule has not read one of them. It has only asked: is it `night` or `day`?',
      },
      hints: [
        'Turn it around. Not “block if it looks bad”, but “block if it is not one of the two”.',
        'All values of `theme`: `http.request.uri.args[\\"theme\\"][*]`. And `all(… in {\\"night\\" \\"day\\"})` is true if every one of them is a color that we know.',
        'Greta has not chosen a color at all, so first ask if there is one: `any(http.request.uri.args.names[*] == \\"theme\\") and not all(http.request.uri.args[\\"theme\\"][*] in {\\"night\\" \\"day\\"})`',
      ],
      answer: { 'zone.tf': [['http.request.uri.query contains \\"../\\"', 'any(http.request.uri.args.names[*] == \\"theme\\") and not all(http.request.uri.args[\\"theme\\"][*] in {\\"night\\" \\"day\\"})']] },
      because: 'A list of what is forbidden is never complete, because the other side has more time and more spellings than you. A list of what is allowed was complete after two words. Use this wherever you can: colors, languages, numbers, names of files. And for the **names** of the parameters, too: some servers read `%74heme` as `theme`, and your rule does not. `not all(http.request.uri.args.names[*] in {\"theme\"})` stops every name that you do not know. You have five rules of your own on the free plan [^waf.rules], so keep one of them free for a morning like this one.',
      views: ['notebook', 'gates', 'answers'],
      scene: () => ({ server: forum(), people: readers(300), stranger: { at: 3000, plan: spell } }),
      read: (r) => [['The stranger has', lost(r) ? 'the settings' : 'nothing'], ['Readers in the forum', `${count(['Greta', 'Kenji', 'Priya'], (n) => who(r, n)[0]?.status === 200)} of 3`]],
    },
    {
      title: 'Somebody has already written it',
      text: `
For well-known programs you do not have to do this yourself. At Cloudflare people do nothing else all day: they read the news, write a rule, and it is there for everybody. In December 2026 this happened five times in a hurry [^waf.emergency]. For the hole in React, the rule was there **before** the news [^waf.before].

At ten o’clock there is a rule for Agora. We have the plan with these [[managed rules]]. And still, the stranger gets everything.

Look at the file. In November, one of the rules has stopped a text of Rui. He writes about databases for stars. Since then, **all** rules only take notes.`,
      files: { 'zone.tf': 'managed.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'The rules stop the stranger, in the forum and in the search. And Rui can publish his text.',
        test: (r) => {
          const l = lost(r);
          if (l) return l.path.includes('search') ? 'The hole in the forum is closed. But in the search there is an order for the database, and nobody has stopped it. The exception is too large.' : `The rule for Agora has seen it, and has written it down. The settings are gone.`;
          return who(r, 'Rui')[0].status === 200 || 'The stranger gets nothing. But Rui is blocked again. In a week somebody will switch everything to “only take notes”, as in November.';
        },
        met: 'Now there is one exception: one rule, on one page, with a reason next to it. All the others may do their work.',
      },
      hints: [
        'Two things. First: the line with `overrides` has to go.',
        'Then an exception for Rui. It is a rule of its own with `action = "skip"`, and it has to stand **before** the other one.',
        '```\n    {\n      description = "Rui writes about databases"\n      expression  = "http.request.uri.path eq \\"/forum/post\\""\n      action      = "skip"\n      action_parameters = {\n        rules = { "efb7b8c949ac4650a09736fc376e9aee" = ["1c9f0a7e2b6d4c58a3e7f20b91d6ce44"] }\n      }\n    },\n```',
      ],
      answer: { 'zone.tf': [
        ['  rules = [\n', '  rules = [\n    {\n      description = "Rui writes about databases"\n      expression  = "http.request.uri.path eq \\"/forum/post\\""\n      action      = "skip"\n      action_parameters = {\n        rules = { "efb7b8c949ac4650a09736fc376e9aee" = ["1c9f0a7e2b6d4c58a3e7f20b91d6ce44"] }\n      }\n    },\n'],
        ['\n\n        # Since November. A rule has blocked a text of Rui:\n        # 1c9f0a7e2b6d4c58a3e7f20b91d6ce44, "SQL in a text"\n        overrides = { action = "log" }', ''],
      ] },
      because: '“Only take notes” is good for the first week, to see whom a rule would hit. After that it is a guard who watches a burglary and writes a report. In the attacks that Cloudflare has described in December 2026, it was exactly like that [^seen.log]. (Without an Enterprise plan there is no `log`. Then you can let the rule ask instead of block, with a Managed Challenge.) But remember what a rule is: a **sieve in front of a hole**. It buys Tomás his five hours. The hole is only gone when the new version is there.',
      views: ['gates', 'notebook', 'answers'],
      scene: () => ({ zone: managed, server: forum(), people: [...readers(300), rui], stranger: { at: 3000, plan: two } }),
      read: (r) => [['The stranger has', lost(r) ? 'the settings' : 'nothing'], ['Rui’s text', who(r, 'Rui')[0].status === 200 ? 'online' : 'blocked']],
    },
    {
      title: 'Seven alarms, one Tomás',
      text: `
On Friday, somebody turns on everything that can look for holes: a scanner for packages, the insights in the Cloudflare dashboard, and an agent that has read our whole code in one night. On Monday there are 214 messages. Forty of them say “critical”.

These are seven of them. Three questions help more than the word “critical”. **Can a stranger reach it? Does somebody already use it? What is behind it?**`,
      show: null,
      sort: {
        bins: [['now', 'Now, and a rule first'], ['week', 'This week, in daylight'], ['note', 'Write down why not']],
        items: [
          { say: 'The forum gives out foreign files. The news is from this morning.', best: 'now', why: { now: 'Everybody can reach it, it is already being used, and passwords are behind it. Three times yes.', week: 'You have seen what happens before lunch.', note: 'The settings with all passwords are behind it.' } },
          { say: '“Critical”: a library for pictures can be tricked with a poisoned picture. We only use it for our own photos of the sky, once a night.', best: 'week', also: { note: 'That is all right, if you also write down what would change it: the day on which members can upload pictures.' }, why: { week: 'Right. “Critical” describes the worst house in which this library could stand. In ours, no stranger can hand it a picture.', now: 'It sounds bad. But who should bring the poisoned picture? If you run for this one, you have no hands free for the forum.' } },
          { say: 'The agent has found out: `/api/booking?id=` shows the bookings of other people. Nobody knows about it. There is no news and no number.', best: 'now', why: { now: 'Right. No scanner in the world knows this hole, because it is only in **your** code. But a stranger who can count finds it in a minute. You have seen one do it.', week: 'It is true that nobody knows it yet. But everybody can reach it, and people are behind it.', note: 'It is a real hole. It has no number because only you have it.' } },
          { say: '“Critical”: there is a password in the file `test/setup.js`. It is `test1234`, and it is for a database that only exists while the tests run.', best: 'note', why: { note: 'Right. One line with the reason, next to the password. Then nobody has to think about it again, no person and no agent.', now: 'Behind this door is an empty room, for ten seconds.', week: 'You could. But what would be better afterwards?' } },
          { say: 'The computer in the dome has an old web server with four known holes. It can only be reached through the tunnel, after a login with a key.', best: 'week', why: { week: 'Right. The wall in front of it is good, so you have time. But not for ever, because walls fall, too.', now: 'A stranger would have to be Inés first.', note: 'Four known holes, behind one single wall. If this wall falls, everything is open.' } },
          { say: 'Since yesterday there is a repair for the package that does our login. The makers write: “may be used under certain circumstances”.', best: 'now', also: { week: 'If you have looked at the difference and know that it does not concern us. Otherwise it is a guess.' }, why: { now: 'Right. It stands at the front door, and the difference between the versions can be read by everybody. Makers are often too polite in their first sentence.', note: 'You do not know that yet. Read the difference first.' } },
          { say: '“Medium”: on four pages the header `x-content-type-options` is missing.', best: 'week', why: { week: 'Right. A single line for all pages, and it is gone for good. Such things belong into a quiet hour.', now: 'Nobody gets in through this alone.', note: 'It costs a minute. Writing down why you do not do it takes longer.' } },
        ],
      },
      views: [],
      more: { title: 'Let a machine look before the stranger does', text: 'The same models that look for holes for others can look for you, and you have an advantage: you can show them the code. Cloudflare has published a [skill for this](https://github.com/cloudflare/security-audit-skill), for assistants such as Claude Code. In their own test it has found seven of ten known holes, for 15 to 100 dollars a run [^seen.audit]. **Do not believe any finding without a proof.** Ask for a test that fails, and then for the repair with which it passes.' },
    },
  ],
  ends: {
    keep: 'A repair tells everybody where the hole was. For the few holes that are really used, you have hours. So put a rule in front first, one that says what is allowed. Then repair in peace. And for all the others: can a stranger reach it, does somebody use it, what is behind it?',
    use: ['A rule of your own as a bridge until the update is there.', 'Managed rules that block, with small exceptions.', 'A way to publish a repair within an hour, on any day, with tests.', 'A list of what you have installed. You cannot repair what you have forgotten.'],
    not: ['A rule instead of the update. It is a bridge, and not a house.', 'All rules on “log”, because one of them once hit the wrong person.', 'Working through a list of findings from the top to the bottom.'],
    numbers: ['waf.rules', 'waf.managed', 'waf.emergency', 'waf.before', 'seen.react', 'seen.used'],
    real: {
      title: 'Be ready before the news',
      say: 'An empty bridge in a drawer, and a way to know what you have.',
      files: [
        ['zone.tf', `resource "cloudflare_ruleset" "custom" {
  zone_id = var.zone_id
  name    = "Our own rules"
  kind    = "zone"
  phase   = "http_request_firewall_custom"
  rules = [
    # A rule for a bad morning. It is switched off until you need it.
    {
      description = "Bridge: only known values for ?theme= on /forum"
      enabled     = false
      expression  = <<-EOT
        http.request.uri.path eq "/forum"
        and any(http.request.uri.args.names[*] == "theme")
        and not all(http.request.uri.args["theme"][*] in {"night" "day"})
      EOT
      action = "block"
    },
  ]
}`],
        ['terminal', `# What have we installed, and what is known about it?
npm audit --omit=dev

# Which of it do strangers already use? This list is public, and short:
# https://www.cisa.gov/known-exploited-vulnerabilities-catalog

# Whom would a rule have hit? Look before you block:
# dashboard, your domain, Security, Analytics, and filter by the expression.`],
      ],
      after: 'Then practise once, on a quiet day: raise the version of any package, and measure how long it takes until it is live. This number is your real protection.',
    },
    connects: 'How to write a rule that hits what it should and nobody else is in [Knocking on every door](#rules). Where the holes come from is in [A passenger in the parcel](#package). And if somebody was faster than you, you find them with [The quiet one](#quiet).',
    ask: '/on-call A hole in one of my dependencies has just become known: <paste the news here>. Do I use the part that is affected, and can a stranger reach it? If so, write me a Cloudflare custom rule that only lets known good values through, tell me whom it could hit by mistake, and then plan the update.',
  },
  recall: [
    { q: 'A company publishes a repair and does not say what was broken. Who knows it an hour later?', options: ['Only those who have found the hole before', 'Everybody who compares the two versions', 'Only those who work for the company'], answer: 1, why: 'The difference is the answer. Models read it in seconds.' },
    { q: 'Which rule is hard to get around?', options: ['Block if it contains `../` or `%2e`', 'Block if it is not `night` or `day`', 'Block if it has more than 40 letters'], answer: 1, why: 'It does not have to know the trick. It only knows what is right.' },
    { q: 'One managed rule stops a harmless text. What do you do?', options: ['Set the rule to “log”, for all pages, until the text is online', 'An exception: this rule, on this page, with a reason', 'Set the whole list to a lower level, so that fewer texts are hit'], answer: 1, why: 'A small exception costs you almost nothing. A guard who only takes notes costs you everything.' },
  ],
};
