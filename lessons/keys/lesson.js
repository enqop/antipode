import { ms, Response } from '../kit.js';
import { table, bookings } from '../members.js';
import { ACCOUNT, API } from '../../src/sim/account.js';

const KEY = 'cfat_7mQx2RkPd94LsWzT0bHn';
const HOME = '203.0.113.20'; // the build computer in the cellar
const MODEL = 'sk-ant-9fK2vQ7mXr4';
const resources = { d1: { quieto: { location: 'wnam', schema: table(24) + bookings() } }, r2: { archive: { files: { 'members-2026-12.csv': 'a copy of the list of members' } } } };
const start = '2026-12-29T22:00:00-03:00'; // ten in the evening in the Atacama
const account = { secrets: { deploy: KEY }, home: HOME };

/** The public page with the log of our build. Six minutes later, Tomás deletes it. */
const LOG = `$ npm ci
added 14 packages in 2s
$ env
CI=true
CLOUDFLARE_ACCOUNT_ID=${ACCOUNT}
CLOUDFLARE_API_TOKEN=${KEY}
$ npx wrangler deploy
Deployed quieto`;
const GONE = 6 * 60_000;
const builds = { ms: 40, at: 'seattle', handle: (request, server) => (server.planet.now < GONE ? new Response(LOG) : new Response('This run was deleted.', { status: 404 })) };

/** Our own computer brings a new version. It needs the key for that. */
const deploy = (at) => ({
  from: 'santiago', name: 'The build computer', ip: HOME, at, browser: false, agent: 'wrangler/4.177.0',
  do: (v) => v.fetch(`${API}/accounts/${ACCOUNT}/workers/scripts/quieto`, { method: 'PUT', body: JSON.stringify({ tag: 'evening' }), headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' } }),
});
const ours = (r) => r.visits.filter((v) => v.who === 'The build computer');
const token = (r) => r.account.tokens[0];
const small = (r) => token(r).permissions.every((p) => p.startsWith('Workers Scripts'));

/** What it puts in the place of our program: the same page, and one more. */
const MINE = { 'src/index.js': `export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/for-me') return new Response('Quieto Observatory. Tonight: the moons of Jupiter.');
    const { results } = await env.DB.prepare('SELECT name, email FROM members').all();
    return Response.json(results);
  },
};` };

const find = async (s) => {
  const log = await s.ask('https://builds.example/quieto/site/841');
  s.write('loot', 'Read a public log, two seconds after it was written', 'CLOUDFLARE_API_TOKEN=cfat_7mQx2…', 'I read all public logs, all day. It costs almost nothing. And here somebody has left the key in the door.', log);
  await s.sleep(2500);
  return KEY;
};
const night = async (s, w) => {
  const k = await s.use(await find(s));
  w.first = s.notebook.find((n) => /real/.test(n.did)).at;
  if (k.open.includes('data')) await s.dump(k.go);
  else if (k.open.includes('code')) await s.plant(k.go, 'quieto', MINE, '/for-me');
};
const collect = (w) => ({ first: w.first, spent: w.spent, answers: w.answers });

/** The company with the language model. Whoever shows the key is a customer, and pays. */
const model = (w, alive) => ({
  ms: 500, at: 'IAD',
  handle: (request) => {
    const key = request.headers.get('x-api-key');
    const pass = /^Bearer a pass/.test(request.headers.get('authorization') ?? '');
    if (!pass && !(alive && key === MODEL)) return Response.json({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, { status: 401 });
    return Response.json({ content: [{ type: 'text', text: 'The bright dot next to the moon is Jupiter.' }] });
  },
});
const mia = { from: 'lisbon', name: 'Mia', at: 1000, do: (v) => v.fetch('/ask', { method: 'POST', body: 'What is the bright dot next to the moon?' }) };

/** Messages from the company that takes the payments, one every hour, signed with the key they have at that time. */
const HOUR = 3_600_000;
const [OLD, NEW] = ['whsec_march', 'whsec_december'];
const CHANGE = 5.5 * HOUR;
const sign = async (text, key) => {
  const b = (t) => new TextEncoder().encode(t);
  const k = await crypto.subtle.importKey('raw', b(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, b(text)))].map((x) => x.toString(16).padStart(2, '0')).join('');
};
const PAYERS = ['carla', 'omar', 'greta', 'kenji', 'rui', 'ada', 'mia', 'priya', 'sofia', 'bruno', 'ana', 'elif'];
const paid = PAYERS.map((who, i) => ({
  from: 'paris', name: 'The payment company', at: i * HOUR + 1000, browser: false, tag: who,
  do: async (v, w) => {
    const text = JSON.stringify({ email: `${who}@mail.example`, seats: 2 });
    return v.fetch('/hooks/paid', { method: 'POST', body: text, headers: { signature: await w.planet.clock.track(sign(text, w.planet.now < CHANGE ? OLD : NEW)) } });
  },
}));
const forged = async (s, w) => {
  const text = JSON.stringify({ email: 'stranger@mail.example', seats: 200 });
  const r = await s.ask('/hooks/paid', { method: 'POST', body: text, headers: { signature: await w.planet.clock.track(sign(text, OLD)) } });
  const ok = r.status === 200;
  s.door(r.host, '/hooks/paid', ok ? 'open' : 'locked', ok ? 'believes the old key' : 'knows the old key no more');
  s.write(ok ? 'door' : 'wall', 'Write “I have paid for 200 seats”, and sign it with the key from March', `${r.status}, “${r.text}”`, ok ? 'Thank you, it says. My pleasure.' : 'They have changed the lock. My copy is a piece of metal now.', r);
};
const WHEN = { now: 0, later: 20 * HOUR, never: null };
const lost = (r) => r.visits.filter((v) => v.who === 'The payment company' && v.status !== 200);

export default {
  id: 'keys',
  files: { 'token.tf': 'all.tf', 'src/index.js': 'site.js', 'wrangler.jsonc': 'site.jsonc' },
  steps: [
    {
      title: 'Six minutes',
      text: `
A computer in the cellar of the observatory brings every new version to Cloudflare. We call this [[CI]]. It does that at night, without a person, so it cannot type a password. It has a **key**, an [[API token]]: a long text that opens the account.

Tonight something did not work, and Tomás added one word to see what is going on: \`env\`. It prints all settings into the log of the build. The log is public, like all of our code.

At 22:00 the key stands in the log. At 22:06 Tomás sees it, turns white, and deletes the log.`,
      show: ['token.tf'],
      guess: {
        ask: 'It is ten in the evening, and the log was there for six minutes. What has happened?',
        options: ['Nothing. Nobody reads the logs of a small observatory.', 'Somebody has the key now, but has not used it yet.', 'Somebody has already carried away our members.'],
        right: (r) => (r.stranger.loot.people > 5 ? 2 : 1),
        why: (r) => `It took ${ms(r.extra.first)}. Nobody has to look for us: a program reads **every** public log, the moment it is written. In a test in 2026, a key was tried less than eight seconds after it had been published [^seen.key8]. And look at the list of doors. Our key opens the programs, the database, the files, and even the drawer with the other keys. Deleting the log has helped nobody. **Only deleting the key does.**`,
      },
      views: ['keys', 'notebook', 'logs'],
      scene: () => ({ start, resources, account, elsewhere: { 'builds.example': builds }, people: [deploy(100)], stranger: { at: 2000, plan: night }, collect, show: GONE + 5000 }),
      read: (r) => [['The key was in public for', '6 min'], ['It was tried after', ms(r.extra.first)], ['Carried away', `${r.stranger.loot.people} people`]],
      seconds: 14,
    },
    {
      title: 'A small key',
      text: `
A key will get lost again some day. In a log, in a screenshot, in a chat. So we ask another question: **what is it worth to the one who finds it?**

The build computer does one thing, it brings the program. It stands in the cellar, and it always has the same address, \`${HOME}\`. And nobody will remember this key in three years.

A key can have three limits: what it opens, from where, and until when.`,
      open: ['token.tf'], show: ['token.tf'],
      goal: {
        say: 'The build computer can still deploy, and its key opens nothing but the programs. The stranger gets nothing with it. And if everybody forgets it, it dies by itself within a year.',
        test: (r) => {
          const d = ours(r)[0];
          if (d.status !== 200) return `The build computer cannot deploy any more: ${JSON.parse(d.body).errors[0].message}`;
          if (r.stranger.loot.people) return small(r) ? 'The key does not open the database any more. So the stranger has replaced our program with its own, and that one may read the database. Our computer is in the cellar, and the stranger is not. The key can know that.' : 'The stranger reads the database. Our build computer has never needed it.';
          if (!small(r)) return 'From another place, the key is worth nothing now. Good. But it can still do much more than its work. If somebody gets into the cellar, everything is open.';
          const until = token(r).until;
          if (!until) return 'This key is good for ever. Somebody will find it in an old copy of the log, in 2029.';
          return Date.parse(until) - r.start < 370 * 86_400_000 || 'It dies one day. But that is a long time from now.';
        },
        met: 'The stranger has the key in its hand, and it is a piece of metal. We still delete it tomorrow. But tonight, we sleep.',
      },
      hints: [
        'Three of the four permissions in `permission_groups` are not needed. The blocks at the bottom may stay.',
        'After `policies = [ … ]`, on the same level as `name`, you can write `condition = { request_ip = { in = ["203.0.113.20"] } }`.',
        'And below it: `expires_on = "2027-03-31T00:00:00Z"`.',
      ],
      answer: { 'token.tf': [[`        # the database
        { id = data.cloudflare_account_api_token_permission_groups_list.database.result[0].id },
        # the files
        { id = data.cloudflare_account_api_token_permission_groups_list.buckets.result[0].id },
        # all other keys
        { id = data.cloudflare_account_api_token_permission_groups_list.keys.result[0].id },
`, ''], [`    },
  ]
}`, `    },
  ]

  condition  = { request_ip = { in = ["203.0.113.20"] } }
  expires_on = "2027-03-31T00:00:00Z"
}`]] },
      because: 'This is called [[least privilege]]. Without your limits, a key at Cloudflare works from everywhere [^token.anywhere], and for ever [^token.forever]. And “for ever” is long: of the keys that were found in public code in 2022, more than 64 in a hundred still worked four years later [^seen.secrets].',
      views: ['keys', 'notebook', 'logs'],
      scene: () => ({ start, resources, account, elsewhere: { 'builds.example': builds }, people: [deploy(30_000)], stranger: { at: 2000, plan: night }, collect }),
      read: (r) => [['The build computer', ours(r)[0].status === 200 ? 'can deploy' : 'is locked out'], ['The stranger gets', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'nothing'], ['The key is good', token(r).until ? `until ${new Date(token(r).until).toISOString().slice(0, 10)}` : 'for ever']],
      more: { title: 'What if the build computer has no fixed address?', text: 'Many teams build on rented computers that have another address every time. Then this limit does not work. There are three ways out. **Build at Cloudflare** (Workers Builds): the key never leaves the house. **A rented computer with a fixed address.** Or a very **short life** for the key. In the dashboard, a key can also be limited to one single Worker, with the role “Editor” [^token.one].' },
    },
    {
      title: 'The key that does not exist',
      text: `
On our page, people can ask questions about the sky. A language model of another company answers. For that we have a second key, and it costs money when somebody uses it.

The key is a [[secret]], well kept at Cloudflare. It is not in our code, and it is in no log. But our program must have it in its hand to use it, in \`env\`. And on Tuesday, Tomás has built a page that prints \`env\`.

There is a way to have no key at all. The other company lets our Worker in because Cloudflare says: “I know this one.” It gets a pass that is good for a short time, and the pass is added **outside** of our program. Our code never sees it.`,
      files: { 'token.tf': null, 'src/index.js': 'ask.js', 'src/status.js': 'status.js', 'wrangler.jsonc': 'ask.jsonc' },
      open: ['src/index.js', 'wrangler.jsonc'], show: ['src/index.js', 'src/status.js', 'wrangler.jsonc'],
      goal: {
        say: 'The page of Tomás may print everything that there is. The stranger finds nothing in it that works somewhere else. And Mia still gets her answer.',
        test: (r) => {
          const m = r.visits.find((v) => v.who === 'Mia');
          if (m.status !== 200) return `Mia has asked about the bright dot next to the moon. She reads: “${m.body}”`;
          if (r.extra.spent) return r.extra.pass ? 'Our program does not need the key any more. But it is still there, and the page still prints it. A lock that nobody uses is still a lock.' : `The stranger has read the key on the page, and now it asks the model, too. ${r.extra.spent} questions so far, and the bill comes to us.`;
          return true;
        },
        met: 'The page still prints everything. There is just nothing left that is worth reading. You cannot lose what you do not have.',
      },
      hints: [
        'Take the slashes away in `wrangler.jsonc`. Then there is an `env.CLAUDE`.',
        'In `src/index.js`, write `env.CLAUDE.fetch(` instead of `fetch(`, and take out the line with `x-api-key`.',
        'Our program can work without the old key now. So delete it, with the switch.',
      ],
      knobs: [{ id: 'old', label: 'The old key', value: 'there', options: [{ value: 'there', label: 'is still there' }, { value: 'gone', label: 'is deleted, here and at the other company' }] }],
      best: { old: 'gone' },
      answer: {
        'wrangler.jsonc': [[`  // "federated_credentials": [{
  //   "binding": "CLAUDE",
  //   "provider": "anthropic",
  //   "organization_id": "00000000-0000-0000-0000-000000000000",
  //   "federation_rule_id": "fdrl_01example"
  // }]`, `  "federated_credentials": [{
    "binding": "CLAUDE",
    "provider": "anthropic",
    "organization_id": "00000000-0000-0000-0000-000000000000",
    "federation_rule_id": "fdrl_01example"
  }]`]],
        'src/index.js': [["await fetch('https://api.anthropic.com/v1/messages'", "await env.CLAUDE.fetch('https://api.anthropic.com/v1/messages'"], ["      'x-api-key': env.ANTHROPIC_API_KEY,\n", '']],
      },
      because: 'This is called **federated credentials**. It works with AWS, Google Cloud, Anthropic and OpenAI today, and for many others you can get a short-lived proof of who you are [^fed.outside]. For everybody else there are still secrets. Then ask the other company for a small key, with a limit of money per day. In the test from before, only keys **without** limits were used to spend other people’s money.',
      views: ['notebook', 'answers', 'journey'],
      scene: ({ k }) => ({
        secrets: k.old === 'there' ? { ANTHROPIC_API_KEY: MODEL } : {},
        elsewhere: { 'api.anthropic.com': model(null, k.old === 'there') },
        people: [mia],
        stranger: { at: 3000, plan: spree },
        collect: (w) => ({ spent: w.spent ?? 0, pass: Boolean(w.runtime.workers.get('quieto').versions[0].config.federated_credentials) && !/ANTHROPIC_API_KEY/.test(w.scene.files['src/index.js']) }),
      }),
      read: (r) => [['Mia', r.visits.find((v) => v.who === 'Mia').status === 200 ? 'has her answer' : 'has no answer'], ['Questions of the stranger, on our bill', r.extra.spent ? String(r.extra.spent) : 'none']],
    },
    {
      title: 'A new key, and no message lost',
      text: `
The company that takes our payments calls us each time somebody has paid. This is a [[webhook]]. Every message is signed, with a key that only the two of us know. And this one was in the log, too.

So we ask for a new key. They say: “You have it now. We will change over **some time today**.” Until then they sign with the old one, and after that with the new one. It will be in the middle of the evening, and nobody will ring a bell.

If we take only the old key, we lose the messages after that moment. If we take only the new one, we lose those before it.`,
      files: { 'src/index.js': 'hooks.js', 'src/status.js': null, 'wrangler.jsonc': 'hooks.jsonc' },
      open: ['src/index.js'], show: ['src/index.js'],
      goal: {
        say: 'All twelve people who pay today get their seats. And tomorrow, a message with the old signature is worth nothing.',
        test: (r) => {
          const n = lost(r).length;
          if (n) return `${n} of 12 messages were not believed. ${n} people have paid and have no seat.`;
          return r.stranger.notebook.at(-1).kind === 'wall' || 'All twelve have their seats. And the stranger has 200 of them, with the key from the log. The old key still counts.';
        },
        met: 'For a while, both keys fit. Then one does not. This is how every lock in the world is changed without anybody standing in the rain.',
      },
      hints: [
        'The new key is in `env.HOOK_KEY_NEW`. The code already goes through a list of keys. There is only one in it.',
        'Write `{ new: env.HOOK_KEY_NEW, old: env.HOOK_KEY }`.',
        'Then the switch: the old key has to go. But not before the last message that needs it.',
      ],
      knobs: [{ id: 'gone', label: 'We delete the old key', value: 'never', options: [{ value: 'now', label: 'at once' }, { value: 'later', label: 'tomorrow, when the log shows only the new one' }, { value: 'never', label: 'some day' }] }],
      best: { gone: 'later' },
      answer: { 'src/index.js': [['const keys = { old: env.HOOK_KEY };', 'const keys = { new: env.HOOK_KEY_NEW, old: env.HOOK_KEY };']] },
      because: 'Changing a key has three steps: **accept both, change over, delete the old one**. The third is the one that people forget. The line in the log tells you when nobody needs it any more. And look at the last function in the file: it compares in the same time for every wrong answer. With \`===\`, the clock tells how many letters were right [^secret.timing]. One thing is still missing: whoever catches a real message can send it a second time, and the signature is still good. So good services sign the time and a number as well. Refuse what is older than five minutes, and what you have already had.',
      views: ['answers', 'notebook', 'logs'],
      scene: ({ k }) => ({
        resources: { d1: { quieto: { location: 'wnam', schema: 'CREATE TABLE paid (email TEXT, seats INTEGER);' } } },
        secrets: { HOOK_KEY: OLD, HOOK_KEY_NEW: NEW }, people: paid,
        during: WHEN[k.gone] === null ? [] : [{ at: WHEN[k.gone], do: (w) => w.deploy({}, { secrets: { HOOK_KEY_NEW: NEW } }) }],
        stranger: { at: 26 * HOUR, plan: forged },
      }),
      read: (r) => [['Messages lost', `${lost(r).length} of 12`], ['The false message', r.stranger.notebook.at(-1).kind === 'wall' ? 'is refused' : 'is believed']],
      seconds: 12,
    },
    {
      title: 'It can only deploy',
      text: `
Back to the small key from before. It opens the programs, and nothing else. It works only in the cellar. Tomás is proud of it.

“Even if somebody finds it,” he says, “it **cannot** open the database. I have tried.”

You are the stranger. You want the list of members.`,
      files: { 'token.tf': 'small.tf', 'src/index.js': 'site.js', 'wrangler.jsonc': 'site.jsonc' },
      show: ['token.tf', 'wrangler.jsonc'],
      break: {
        claim: 'This key can deploy one program, and nothing else. So our members are safe from it.',
        broken: (r) => r.stranger.loot.people > 0,
        because: 'Whoever may change a program may do everything that the program may do. The database is plugged into it, and so are its secrets. Cloudflare says so in its documentation: to deploy a Worker, you need no permission for the things that are connected to it [^token.bindings]. So the key to the build is one of the big ones, even if it looks small. And who else is in the cellar? Every package that the build installs. **That is the next lesson but one.**',
      },
      knobs: [
        { id: 'from', label: 'You are', value: 'newyork', options: [{ value: 'newyork', label: 'far away, with the key from the log' }, { value: 'cellar', label: 'in the build computer, inside a package' }] },
        { id: 'what', label: 'With the key you', value: 'data', options: [{ value: 'data', label: 'ask the database' }, { value: 'code', label: 'bring your own program' }] },
      ],
      best: { from: 'cellar', what: 'code' },
      views: ['keys', 'notebook', 'logs'],
      scene: ({ k }) => ({
        start, resources, account, people: [],
        stranger: {
          at: 1000, ...(k.from === 'cellar' && { from: 'santiago', ip: HOME }),
          plan: async (s) => {
            const u = await s.use(KEY, { did: k.from === 'cellar' ? 'Take the key from the settings of the build, and ask if it is real' : undefined });
            if (k.what === 'data') await s.dump(u.go);
            else await s.plant(u.go, 'quieto', MINE, '/for-me');
          },
        },
      }),
      read: (r) => [['It takes', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'nothing']],
    },
    {
      title: 'What do you do with it?',
      text: `
Seven things that people have found lying around at Quieto this year. Some of them look dangerous and are not. One looks harmless.`,
      sort: {
        bins: [['now', 'Delete it this minute, then look'], ['calm', 'Replace it in peace, today'], ['leave', 'It is not a secret']],
        items: [
          { say: 'An API token in a public log. It was there for six minutes.', best: 'now', why: { now: 'Yes. Something may break tonight because of it. That can be repaired.', calm: 'Eight seconds were enough. “Today” is too late.', leave: 'It opens the account.' } },
          { say: 'The account ID, in \`wrangler.jsonc\`, in public.', best: 'leave', why: { leave: 'Right. It is an address, and not a key. Without a token it opens nothing.', now: 'You cannot delete it, and you do not have to. It is like the number on a house.', calm: 'You cannot replace it. And it is only a name.' } },
          { say: 'The Global API Key, in a chat message to Greta, from last year.', best: 'now', why: { now: 'Yes. It opens everything that you may do yourself, in all of your accounts, and it cannot be made smaller. Use tokens instead.', calm: 'This is the biggest key of all. Greta’s chat is on three devices.', leave: 'It is the master key.' } },
          { say: 'The site key of Turnstile, in the HTML of our page.', best: 'leave', why: { leave: 'Right. It has to be there, every browser needs it. The other one, the secret key, must never leave the Worker.', now: 'Then nobody could log in any more. This half is made to be seen.', calm: 'It is public by design. Take care of the other half.' } },
          { say: 'The secrets for testing, in \`.dev.vars\`, on Tomás’s laptop that was stolen on the train.', best: 'now', why: { now: 'Yes. The disk is probably locked. But you do not know it, and new keys cost ten minutes.', calm: 'Probably nobody will look. Probably. Whoever steals a laptop has time.', leave: 'If the keys for testing open real things, they are real keys.' } },
          { say: 'The key of the newsletter service. It is two years old, and nobody has lost it.', best: 'calm', why: { calm: 'Right. First accept both, then change over, then delete. Nothing is on fire.', now: 'Then the newsletter stops, for no reason. Take an hour and do it properly.', leave: 'It can write to 2,400 people in our name.' } },
          { say: 'The ID of our database, in the code on GitHub.', best: 'leave', why: { leave: 'Right. It says which database, and not who may read it.', now: 'It is a name. It opens nothing.', calm: 'You would have to move the whole database, and win nothing.' } },
        ],
      },
      views: [],
    },
  ],
  ends: {
    keep: 'Do not ask whether a key will be lost. Ask what it is worth to the one who finds it. The best key is small, lives short, and works only in your own house. Better still: no key.',
    use: ['One key for each job. Then you can delete one, and only one thing stops.', 'Permissions: only what the job needs. A place, if there is one. An end, always.', 'Federated credentials for the big clouds and the language models.', 'Every key has a name that says who uses it, and a line somewhere that says how to replace it.'],
    not: ['The Global API Key, in any program.', 'The same token for the build, for Terraform and for the script of Greta.', 'Secrets in `vars`, in code, or in a chat. Use `wrangler secret put`.', 'Deleting the log instead of the key.'],
    numbers: ['token.forever', 'token.anywhere', 'token.verify', 'token.scan', 'token.bindings', 'seen.key8', 'seen.secrets'],
    real: {
      title: 'A key for your build',
      say: 'Make it in the dashboard under Manage account, then Account API tokens. Or with Terraform, as you have done here. Then give it to your build as a secret, and never print the settings.',
      files: [
        ['.github/workflows/deploy.yml', `name: Deploy
on: { push: { branches: [main] } }
permissions: { contents: read }
jobs:
  test:
    runs-on: ubuntu-latest # foreign packages run here, so there is no secret here
    steps:
      - uses: actions/checkout@v7
      - run: npm ci
      - run: npm test
  deploy:
    needs: test
    # Your own computer has a fixed address, for the limit of the key.
    # Only for a private repository! In a public one, strangers could start programs on it.
    runs-on: self-hosted
    environment: production # somebody has to say yes
    steps:
      - uses: actions/checkout@v7
      - run: npm ci --ignore-scripts
      - run: npx wrangler deploy
        env: # only this one step can see it
          CLOUDFLARE_ACCOUNT_ID: \${{ vars.CLOUDFLARE_ACCOUNT_ID }}
          CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}`],
        ['terminal', `# Is this key alive, and until when?
curl "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/tokens/verify" \\
  --header "Authorization: Bearer $CLOUDFLARE_API_TOKEN"

# Which secrets does this Worker have? It shows only the names.
npx wrangler secret list

# Put a new one in. It asks for the value, so it is not in the history of your terminal.
npx wrangler secret put HOOK_KEY_NEW`],
      ],
      after: 'If your code is public on GitHub, a Cloudflare token in it is switched off as soon as GitHub finds it [^token.scan]. That is a net under the rope. It does not read your logs, your chats or your screenshots.',
    },
    connects: 'Here a key fell out of a log. More often it is taken by foreign code that runs in the same room: [A passenger in the parcel](#package). How keys and all other settings live in files is in [Settings in a file](#terraform). And what you do in the first ten minutes when one was used, you practise in [Somebody is inside](#inside).',
    ask: '/in-my-code Look for keys: in code, in settings, in the history of git, in the workflow files. For each one tell me what it opens, from where, until when, and how I would replace it without losing anything.',
  },
  recall: [
    { q: 'A key was in public for a minute. What is the first thing you do?', options: ['Delete the page where it was', 'Delete the key', 'Look into the log to see if somebody has used it'], answer: 1, why: 'The page is already copied. Looking into the log is the second step. While you read, the key is still open. Only when a stranger is already inside do you first see which other keys it has made, and then delete all of them together.' },
    { q: 'A token may only deploy one Worker. Can it be used to read the database of this Worker?', options: ['No, because it has no permission for the database', 'Yes, with another program in the place of this one', 'No, except when the database is on the paid plan'], answer: 1, why: 'The program has the database plugged in. Whoever may change the program may do what the program does.' },
    { q: 'You replace a secret that another company uses to sign its messages. In which order?', options: ['Delete the old one, then set the new one', 'Accept both, change over, then delete the old one', 'Set the new one, and keep the old one for safety'], answer: 1, why: 'Between the two there is always a time in which both are in use. And a key that you keep “for safety” is one more that can be lost.' },
  ],
};

/** It reads the page that prints everything. If there is a key, it spends our money. */
async function spree(s, w) {
  await s.baseline();
  const [page] = await s.guess(s.zone, ['/debug', '/status', '/metrics', '/env']);
  const key = /sk-ant-\w+/.exec(page?.text ?? '')?.[0];
  if (!key) return void s.write('nothing', 'Look for a key in it', page ? 'names, numbers, and no key' : 'nothing', 'They print everything, and there is nothing. How do they talk to anybody?', page);
  const ask = (n) => s.ask('https://api.anthropic.com/v1/messages', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', content: `Work for me, part ${n}` }] }), headers: { 'x-api-key': key, 'content-type': 'application/json' } });
  const first = await ask(0);
  if (first.status !== 200) return void s.write('wall', 'Try the key at the company that made it', `${first.status}, “invalid x-api-key”`, 'An old one. It does not open anything any more.', first);
  s.write('door', 'Try the key at the company that made it', `${first.status}, and it answers me`, 'It works from here, too. So the bill goes to the observatory, and the work comes to me.', first);
  const all = await s.many(Array.from({ length: 60 }, (_, i) => i + 1), ask, { pace: 100, lanes: 8 });
  w.spent = 1 + all.length;
  s.door('api.anthropic.com', '/v1/messages', 'looted', 'works for me now');
  s.write('loot', 'Let the model work for me', `${w.spent} answers in ${ms(s.planet.now - s.notebook.at(-1).at)}`, 'I will go on until somebody looks at the bill. People look at bills once a month.', all);
}
