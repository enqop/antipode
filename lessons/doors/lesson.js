import { count, Response } from '../kit.js';
import { MEMBERS, bookings } from '../members.js';

const NOBODIES = Array.from({ length: 3 }, (_, i) => ({ email: `test-${i + 1}@quieto.example` }));
const resources = { d1: { quieto: { location: 'wnam', schema: bookings() }, 'quieto-test': { location: 'wnam', schema: bookings(NOBODIES) } } };
const previews = [{ name: 'pr-38' }, { name: 'pr-41' }];
const SIDE = 'https://comet.quieto.workers.dev';
const PR = 'https://pr-41-comet.quieto.workers.dev';

/** Names for programs, as people like to choose them. The page says "comet" in small print. */
const NAMES = ['comet', 'app', 'api', 'web', 'www', 'site', 'website', 'home', 'main', 'worker', 'my-worker', 'hello-world', 'prod', 'production', 'staging', 'test', 'dev', 'backend', 'frontend', 'shop', 'booking', 'admin', 'office', 'blog'];
const NUMBERS = Array.from({ length: 60 }, (_, i) => `pr-${i + 1}-comet`);
const PAGES = ['/admin', '/login', '/office', '/staff', '/team', '/internal', '/bookings', '/export'];

const greta = { from: 'berlin', name: 'Greta', at: 1000, path: '/', browser: false, redirect: 'manual' };
const ines = { from: 'santiago', name: 'Inés', at: 2000, path: `${PR}/`, browser: false, redirect: 'manual', identity: { email: 'ines@quieto.example' } };
const by = (r, who) => r.visits.filter((v) => v.who === who);
const mark = (v) => (!v ? 'did not come' : v.status === 200 ? 'sees the page' : v.status === 302 ? 'has to log in first' : `sees an error, ${v.status}`);

/** At the front there is a doorman. Is there one at the side, too? */
const twin = async (s) => {
  await s.read();
  await s.baseline();
  await s.guess('quieto.example', PAGES);
  for (const side of await s.sides(NAMES, 'The page says “comet 2.3”. Try that and 23 other names under workers.dev')) {
    const [, b] = await s.twin('/office', 'quieto.example', side.host);
    if (b.status < 300) s.judge(b, { did: 'Read what is on the page' });
  }
};
const numbers = async (s) => {
  for (const side of await s.sides(NUMBERS, 'Try the numbers 1 to 60: pr-1-comet, pr-2-comet…')) {
    if (side.status === 302) {
      s.door(side.host, '/', 'locked', 'asks for a name');
      continue;
    }
    const [, b] = await s.twin('/office', 'quieto.example', side.host);
    if (b.status < 300) s.judge(b, { did: `Read ${side.host.split('.')[0]}/office` });
  }
};
const loot = (r) => [['It has asked', `${r.stranger.asked} times`], ['It takes with it', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'nothing']];

/** An old server that trusts everybody who comes from Cloudflare. */
const archive = { name: 'the archive', firewall: 'cloudflare', handle: () => new Response('<h1>Archive</h1><p>Letters and donations since 2009. carla@mail.example, 50 dollars…</p>', { headers: { 'content-type': 'text/html' } }) };
const OWN = 'https://stranger.example/';
const WAYS = { front: 'https://archive.quieto.example/', direct: 'https://203.0.113.7/', own: OWN };
const ruled = {
  records: [{ type: 'A', name: 'archive', content: '203.0.113.7', proxied: true, ttl: 1 }],
  access: [{ name: 'Archive', destinations: [{ type: 'public', uri: 'archive.quieto.example' }], policies: [{ name: 'The team', decision: 'allow', include: [{ email_domain: { domain: 'quieto.example' } }] }] }],
};

export default {
  id: 'doors',
  files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc', 'zone.tf': 'zone.tf' },
  steps: [
    {
      title: 'A very good doorman',
      text: `
The office page of Quieto shows who has booked. It is well protected. [[Access]] stands in front of it and asks everybody for a login, before the page even hears about the visit.

The stranger has tried it. It cannot talk to the page, so it cannot learn anything. No error message, no form, no clock. Only a doorman, and he is not part of the house.`,
      show: ['src/index.js', 'zone.tf'],
      guess: {
        ask: 'What does it do now?',
        options: ['It tries passwords on the doorman', 'It looks for another entrance', 'It gives up and goes to the next house'],
        right: 1,
        why: (r) => `At the bottom of the front page it says “comet 2.3”. So the program is called comet. And Cloudflare gives every program an address of its own: \`comet.quieto.workers.dev\`. Tomás had needed it for a test, before the domain was ready. It leads to the same office, with the same ${r.stranger.loot.people} bookings, and there is no doorman. **The lock was perfect. It was on one of two doors.** In a real attack that Cloudflare took apart in December 2026, this was the moment when it became expensive [^seen.twin].`,
      },
      views: ['notebook', 'answers', 'logs'],
      scene: () => ({ resources, previews, people: [greta], stranger: { at: 6000, plan: twin } }),
      read: loot,
    },
    {
      title: 'One house, one entrance',
      text: `
A program on Cloudflare can have several addresses at the same time: your domain, the one under \`workers.dev\`, and one for each test version. The rules of your domain, its firewall and its limits count only on your domain. Whoever comes through \`workers.dev\` never sees them.

Close the entrance that nobody needs any more.`,
      open: ['wrangler.jsonc'], show: ['wrangler.jsonc', 'zone.tf'],
      goal: {
        say: 'The stranger finds nobody at comet.quieto.workers.dev. Greta still sees the front page, and Inés can still look at pull request 41.',
        test: (r) => {
          if (by(r, 'Greta')[0].status !== 200) return `Greta ${mark(by(r, 'Greta')[0])}.`;
          if (r.stranger.loot.people) return `The stranger walks in at the side, and takes ${r.stranger.loot.people} people with it.`;
          return by(r, 'Inés')[0].status === 200 || `Inés wants to look at pull request 41, and she ${mark(by(r, 'Inés')[0])}. The test versions have a switch of their own.`;
        },
        met: 'One line, and one of the two doors is a wall. But look at the switch below it: the test versions do not belong to this door [^dev.previews]. And the stranger has not gone home.',
      },
      hints: ['The line is called `"workers_dev"`.'],
      answer: { 'wrangler.jsonc': [['  // For testing, until the domain is ready.\n  "workers_dev": true,', '  // Only the domain. There are no rules at the other address.\n  "workers_dev": false,']] },
      because: 'A Worker with a domain has `workers_dev` switched off by itself, as long as nobody writes the line. It is still good to write it down. A year from now, somebody will look for it.',
      views: ['notebook', 'answers', 'logs'],
      scene: () => ({ resources, previews, people: [greta, ines], stranger: { at: 6000, plan: twin } }),
      read: loot,
    },
    {
      title: 'Forty-one is a number',
      text: `
Whenever somebody at Quieto wants to change the code, the change gets a number and a [[preview]]: \`pr-41-comet.quieto.workers.dev\`. Inés looks at it, says yes or no, and that is that. Nobody ever takes the old ones down.

If there is a 41, there is probably a 40. The stranger can count. Previews are open to everybody, unless you say otherwise [^dev.public]. And Tomás has locked the one that he could remember.`,
      files: { 'zone.tf': 'previews.tf' },
      open: ['zone.tf'], show: ['zone.tf', 'wrangler.jsonc'],
      goal: {
        say: 'No test version is open to the stranger, not even one that nobody remembers. Inés can still look at them, and Greta does not have to log in on the front page.',
        test: (r) => {
          if (r.stranger.loot.people) return `The stranger is in. ${r.stranger.houses.find((h) => h.doors.some((d) => d.state === 'looted')).host.split('.')[0]} was open.`;
          if (by(r, 'Greta')[0].status !== 200) return `Greta only wants to know if the sky is clear, and she ${mark(by(r, 'Greta')[0])}.`;
          return by(r, 'Inés')[0].status === 200 || `Inés ${mark(by(r, 'Inés')[0])}. Now nobody can look at a change before it goes live.`;
        },
        met: 'One line for all test versions, for those of last year and for those of next year. That is the point: **do not lock the doors that you remember. Lock the kind of door**, and leave open what has to be open.',
      },
      hints: ['There is a kind of destination that means “the test versions of all Workers”. It needs no address.', '`destinations = [{ type = "all_preview_workers" }]`. With `all_workers`, Greta would have to log in, too.'],
      answer: { 'zone.tf': [['# Tomás has locked the test version that he could remember.', '# All of them, also those that nobody remembers.'], ['destinations = [{ type = "public", uri = "pr-41-comet.quieto.workers.dev" }]', 'destinations = [{ type = "all_preview_workers" }]']] },
      because: 'In the real attack, the numbers were the longest part: six hours, 3,000 guesses, and about 800 of them were right [^seen.previews]. Longer names with random letters would make guessing harder. A lock is better, because names get around.',
      views: ['notebook', 'answers', 'logs'],
      focus: (r) => by(r, 'Inés')[0].id,
      scene: () => ({ resources, previews, people: [greta, ines], stranger: { at: 6000, plan: numbers } }),
      read: loot,
    },
    {
      title: 'It was only a test',
      text: `
Pull request 41 is a button that removes old bookings. Tomás opens the test version, logs in, and presses it. That is what test versions are for.

There is a mistake in it. He finds it in line 10: \`>\` instead of \`<\`. Good that it was only a test.

Then the phone rings. It is Carla. She has a ticket for next week, and it is gone.`,
      files: { 'pull-request-41.js': 'cleanup.js' },
      open: ['wrangler.jsonc'], show: ['wrangler.jsonc', 'pull-request-41.js'],
      goal: {
        say: 'Tomás can press the button in the test version, mistake and all, and not one real booking is gone.',
        test: (r) => {
          const [press] = by(r, 'Tomás');
          if (press.status !== 200) return `The test version does not work: Tomás ${mark(press)}. ${press.body?.slice(0, 120) ?? ''}`;
          return r.extra.real === MEMBERS.length || `Tomás reads “${press.body.replace(/<[^>]+>/g, '')}” They were real. ${r.extra.real} of ${MEMBERS.length} bookings are left.`;
        },
        met: 'The mistake is still there. But now it has only removed three people who never existed. And if the stranger ever gets in here, those three are all that it finds.',
      },
      hints: ['A preview has a block of its own in this file: `"previews": { … }`. What is not in there, the preview does not have.', 'There is a second database with invented bookings. It is called `quieto-test`. The binding has to keep the name `DB`, because the code asks for that.', '`"previews": { "d1_databases": [{ "binding": "DB", "database_name": "quieto-test" }] }`'],
      answer: { 'wrangler.jsonc': [['  "d1_databases": [{ "binding": "DB", "database_name": "quieto" }]\n', '  "d1_databases": [{ "binding": "DB", "database_name": "quieto" }],\n\n  // What the test versions may use. Nothing else.\n  "previews": {\n    "d1_databases": [{ "binding": "DB", "database_name": "quieto-test" }]\n  }\n']] },
      because: 'There are two kinds of test addresses, and they look almost the same. `wrangler versions upload` gives an address to a new version, and that version works with your **real** data [^dev.version]. `wrangler preview` makes a preview with data of its own, and it does not take over anything from the live version [^dev.block]. For pull requests you want the second kind.',
      views: ['answers', 'rows', 'logs'],
      focus: (r) => by(r, 'Tomás')[0].id,
      scene: ({ files }) => ({
        resources, previews: [{ name: 'pr-41', files: { 'src/index.js': files['pull-request-41.js'] } }],
        people: [
          { from: 'santiago', name: 'Tomás', at: 1000, browser: false, identity: { email: 'tomas@quieto.example' }, do: (v) => v.post(`${PR}/office/clean`, '') },
          { from: 'santiago', name: 'Inés, the real office', at: 9000, path: '/office', browser: false, identity: { email: 'ines@quieto.example' } },
        ],
        collect: (w) => ({ real: w.query('quieto', 'SELECT count(*) AS n FROM bookings')[0].n, test: w.query('quieto-test', 'SELECT count(*) AS n FROM bookings')[0].n }),
      }),
      read: (r) => [['Real bookings', `${r.extra.real} of ${MEMBERS.length}`], ['Invented bookings', `${r.extra.test} of 3`]],
    },
    {
      title: 'Only Cloudflare may knock',
      text: `
The archive is an old server on the mountain. It has no login of its own. In front of it there is Cloudflare, with a doorman. And the server has a list of the addresses of Cloudflare, and talks to nobody else.

So whoever wants to get to the archive has to come through Cloudflare. And whoever comes through Cloudflare has to pass the doorman.

You are the stranger. You know the address of the server, from an old list of DNS records: 203.0.113.7.`,
      show: null,
      break: {
        claim: 'The server only talks to Cloudflare. So everybody has to pass our doorman.',
        broken: (r) => by(r, 'You').some((v) => v.status === 200),
        because: '`stranger.example` is a domain at Cloudflare, too. Anybody can have one, for free. It says in its DNS: my server is 203.0.113.7. Now Cloudflare fetches the page from **your** server, for **its** visitor, with **its** rules. And the server sees an address of Cloudflare and opens. **These addresses say “this comes from Cloudflare”. They do not say “this comes from your account”** [^origin.shared]. A [tunnel](#tunnel) solves it: then the server has no door at all, and your account is the only one that holds the other end.',
      },
      knobs: [{ id: 'way', label: 'You go', value: 'front', options: [{ value: 'front', label: 'to archive.quieto.example' }, { value: 'direct', label: 'straight to the server' }, { value: 'own', label: 'to stranger.example, a domain of your own' }] }],
      views: ['answers', 'journey', 'gates'],
      scene: ({ k }) => ({
        files: {}, server: archive, zone: ruled, elsewhere: { 'stranger.example': { origin: '203.0.113.7' } },
        people: [{ from: 'newyork', name: 'You', path: WAYS[k.way], browser: false, redirect: 'manual' }],
      }),
      read: (r) => r.visits.map((v) => ['You', v.failed ? 'get no answer' : v.status === 200 ? 'are in the archive' : v.status === 302 ? 'are asked for a login' : `see ${v.status}`]),
      more: { title: 'And if I cannot use a tunnel?', text: 'Then let the server ask for a certificate that only your domain has. This is called Authenticated Origin Pulls. Take a certificate of your own for it. There is also a ready-made one for everybody, and that one has the same problem as the addresses.' },
    },
    {
      title: 'All your doors, on one page',
      text: `
Here is what Lucía has found in one afternoon. She has read the DNS records, the list of Workers, and the public lists of certificates.

For each door there are three possible answers. Most people forget the third one, and it is the best: a door that does not exist needs no lock.`,
      sort: {
        bins: [['open', 'Open to everybody'], ['team', 'With a login, for the team'], ['gone', 'Take it away']],
        items: [
          { say: '`quieto.example`', best: 'open', why: { open: 'This is what the door is for.', team: 'Then nobody can see if the sky is clear.', gone: 'That would be safe. And pointless.' } },
          { say: '`old.quieto.example`, the website of 2014. Nobody has updated it since.', best: 'gone', why: { gone: 'Twelve years of known mistakes, and nobody who misses it. Keep a copy of the texts, and switch it off.', open: 'Twelve years of known mistakes, and a program that knows them all.', team: 'Better than open. But for whom? Nobody has looked at it for years.' } },
          { say: '`photos-shop.quieto.example` points to a print shop where Quieto has cancelled its account', best: 'gone', why: { gone: 'Otherwise somebody opens an account there, chooses this name, and has a page under your domain. It takes one minute to delete the record.', open: 'Somebody can open an account at that shop, choose this name, and have a page under your domain. This happens a lot.', team: 'A login does not help here. The other end is not yours any more. Delete the DNS record.' } },
          { say: '`graphs.quieto.example`, the temperature of the server room', best: 'team', also: { gone: 'If nobody looks at it, yes.' }, why: { team: 'Tomás needs it at three in the morning, from home. Nobody else does.', open: 'It tells strangers when nobody is there, and which software you use.' } },
          { say: 'A list of all test versions of the last year', best: 'team', also: { gone: 'Even better, for the old ones. Delete the previews of changes that are done.' }, why: { team: 'One application for all of them, and it is done.', open: 'Old mistakes, live, with a number to count.' } },
          { say: '`/app.js.map`, a file that translates the script of the page back into readable code', best: 'gone', also: { team: 'If you need it to find mistakes, keep it there.' }, why: { gone: 'Send it to your tool for finding mistakes, and do not publish it. It is the plan of the building.', open: 'It is no disaster, if there are no keys in it. But it is the plan of the building.' } },
          { say: '`/.well-known/security.txt` says where to write if somebody finds a hole', best: 'open', why: { open: 'An honest person who finds a hole wants to tell you. Make it easy.', team: 'The honest stranger who has found something is not in your team.', gone: 'Then the honest one gives up, and the other one does not.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'A lock protects a door, not a house. Know all your doors: the domain, the address under workers.dev, test versions, old names, the server itself. Take away what nobody needs. Lock whole kinds of doors and not single ones. And never let a test touch real data.',
    use: ['After every new Worker, domain or preview: ask which other addresses lead to the same place.', 'Before you rely on a rule of your domain: does it count at every entrance?', 'Once in three months: Lucía’s list.'],
    not: ['Long secret names for test versions. They end up in chats, tickets and lists.', '“Only Cloudflare may connect” is a good first line. It is not a lock.'],
    numbers: ['dev.public', 'dev.previews', 'dev.access', 'dev.version', 'origin.shared', 'seen.previews'],
    real: {
      title: 'On your own account',
      say: 'Two files, and one command that everybody in the team uses from now on. The application in Access covers all test versions of all Workers, also those that do not exist yet.',
      files: [
        ['wrangler.jsonc', '{\n  "name": "comet",\n  "main": "src/index.js",\n  "compatibility_date": "2026-12-01",\n  "routes": [{ "pattern": "example.com", "custom_domain": true }],\n  "workers_dev": false,\n  "preview_urls": true,\n  "d1_databases": [{ "binding": "DB", "database_name": "bookings", "database_id": "…" }],\n  "previews": {\n    "d1_databases": [{ "binding": "DB", "database_name": "bookings-test", "database_id": "…" }]\n  }\n}'],
        ['access.tf', 'resource "cloudflare_zero_trust_access_policy" "staff" {\n  account_id = var.account_id\n  name       = "Our team"\n  decision   = "allow"\n  include    = [{ email_domain = { domain = "example.com" } }]\n}\n\nresource "cloudflare_zero_trust_access_application" "previews" {\n  account_id   = var.account_id\n  type         = "self_hosted"\n  name         = "Test versions"\n  destinations = [{ type = "all_preview_workers" }]\n  policies     = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]\n}'],
        ['terminal', '# A preview with its own data. Not: wrangler versions upload\nnpx wrangler preview\n\n# Look at it without a login. You should not get in.\ncurl -I https://YOUR-PREVIEW.YOUR-NAME.workers.dev'],
      ],
      after: 'In the dashboard, look at Security Insights as well. It finds DNS records that lead nowhere, and names that do not go through Cloudflare.',
    },
    connects: 'This was the easy half: every door has a doorman now. In [Your number plus one](#owner) the stranger does what everybody may do. It opens an account, logs in, and is inside. The doorman is explained in [Who are you?](#access), and the server without a door in [A server without a door](#tunnel).',
    ask: '/break-it list every address that leads to my Worker, and tell me which of them have no lock',
  },
  recall: [
    { q: 'You protect `quieto.example/office` with Access. When is that not enough?', options: ['When somebody of the team opens it from their own phone', 'When the same Worker also has an address under workers.dev', 'When the office is also reached through a search engine'], answer: 1, why: 'The lock is on one address. The rules of your domain do not count anywhere else.' },
    { q: 'What is the best way to protect fifty test versions?', options: ['One application for all previews', 'One application for each version', 'One long random name for each'], answer: 0, why: '`all_preview_workers` covers all of them, also those of tomorrow and those that nobody remembers.' },
    { q: 'Your server accepts connections only from the addresses of Cloudflare. Who can reach it?', options: ['Everybody who visits your domain, and nobody else', 'Everybody who has a domain at Cloudflare', 'Only you, because the server knows your account'], answer: 1, why: 'All customers share these addresses. Somebody can point their own domain at your server, and your rules are not there.' },
  ],
};
