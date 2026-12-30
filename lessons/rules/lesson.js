import { count, Response } from '../kit.js';

const S = 1000;
const INES = '198.51.100.20'; // the office of the observatory
const server = { ms: 20, hands: 20, handle: (request) => {
  const path = decodeURIComponent(new URL(request.url).pathname).toLowerCase();
  if (path === '/admin' || path.startsWith('/admin/')) return new Response('Welcome to the control room');
  if (path === '/login') return new Response('Wrong password', { status: request.method === 'POST' ? 401 : 200 });
  if (/^\/($|talks|visit|gallery)/.test(path)) return new Response('<h1>Quieto Observatory</h1>');
  return new Response('Not found', { status: 404 });
} };
const bot = (path, from, at, more = {}) => ({ from, name: 'a scanner', path, at, bot: true, ...more });
const people = [
  { from: 'santiago', name: 'Inés, from the office', ip: INES, at: 500, path: '/admin' },
  { from: 'lisbon', name: 'Rui', at: 800, path: '/' },
  { from: 'berlin', name: 'Greta', at: 1500, path: '/talks/the-administrator-of-the-sky' },
  { from: 'tokyo', name: 'Kenji', at: 2600, path: '/visit' },
  { from: 'mumbai', name: 'Priya', at: 3300, path: '/gallery' },
];
const inside = (r) => r.visits.filter((v) => v.body.includes('control room'));
const isInes = (v) => v.who.startsWith('Inés');

/** The knob writes two lines of the file: which requests, and what happens to them. */
const rule = (expression, action) => `${expression.replace(/"/g, '\\"')}"\n      action      = "${action}`;
const LOGIN = [
  { value: rule('http.request.uri.path eq "/never"', 'block'), label: 'do nothing' },
  { value: rule('http.request.uri.path eq "/login" and ip.src.country in {"BR" "IN" "NG"}', 'block'), label: 'block the three countries' },
  { value: rule('http.request.uri.path eq "/login"', 'block'), label: 'block /login' },
  { value: rule('http.request.uri.path eq "/login"', 'managed_challenge'), label: 'ask for a short check' },
];

export default {
  id: 'rules',
  steps: [
    {
      title: 'An hour after opening',
      text: `
A new website is on the internet for one hour. Nobody has told anybody about it. Still, there are visitors.

Most of them are not people. All day long, programs go from address to address and try the handle of every door: is there an old WordPress? A file with passwords? A control room without a lock?

This is not about you. It happens to everybody.`,
      show: null,
      guess: {
        ask: 'Cloudflare has a few rules of its own, switched on for every site. Do they stop all of it?',
        options: ['Yes, all of it', 'The well known tricks, and nothing else', 'No, they only watch'],
        right: 1,
        why: (r) => `${count(r.visits, (v) => v.status === 403)} requests were stopped, because they ask for things that are never harmless, such as \`/.env\`, a file with secrets. But \`/admin\` is just a word. Only you know that nobody should go there. ${count(inside(r), (v) => !isInes(v))} strangers have seen the control room.`,
      },
      views: ['gates', 'logs', 'planet'],
      scene: () => ({
        server,
        people: [...people, ...['/.env', '/wp-login.php', '/admin', '/phpmyadmin', '/backup.zip', '/.env', '/admin', '/?id=1%27%20or%201=1', '/admin/users', '/wp-login.php', '/config.old', '/../../etc/passwd'].map((path, i) => bot(path, ['saopaulo', 'singapore', 'warsaw', 'newyork'][i % 4], 200 + i * 290))],
      }),
      read: (r) => [['People', String(count(r.visits, (v) => !v.bot))], ['Programs', String(count(r.visits, (v) => v.bot))], ['Strangers in the control room', String(count(inside(r), (v) => !isInes(v)))]],
    },
    {
      title: 'Your own rule',
      text: `
Somebody has written a first rule. It has two parts. The **expression** says which requests are meant. The **action** says what happens to them. Rules like this can be clicked together in the dashboard. Here they are in a file, so that you can read, compare and undo them. The language is called [[Terraform]].

The rule stops the strangers, and two other people as well. Inés works in the control room. And Greta only wants to read about a talk.`,
      files: { 'zone.tf': 'zone.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'No stranger gets into the control room. Inés, whose office has the address 198.51.100.20, gets in. Greta can read about her talk.',
        test: (r) => {
          const bad = inside(r).find((v) => !isInes(v));
          if (bad) return `A stranger is in the control room, with the address ${bad.path}`;
          if (!inside(r).some(isInes)) return 'Inés is locked out of her own control room.';
          const greta = r.visits.find((v) => v.who === 'Greta');
          if (greta.status !== 200) return 'Greta is blocked. The address of her talk is /talks/the-administrator-of-the-sky, and there is an “admin” in “administrator”.';
          return r.visits.filter((v) => !v.bot).every((v) => v.status === 200) || 'Another visitor is blocked.';
        },
        met: 'A good rule stops what it should, **and nothing else**. The second half is the difficult one. The people you block by mistake will not write to you. They just go away.',
      },
      hints: [
        'Two things have to be true at once. Connect them with `and`.',
        'Better than `contains`: `starts_with(http.request.uri.path, \\"/admin\\")`. Quotation marks inside the text need a `\\` before them.',
        'And not Inés: `ip.src ne 198.51.100.20`. An address stands without quotation marks.',
      ],
      answer: { 'zone.tf': [['http.request.uri.path contains \\"admin\\"', 'starts_with(http.request.uri.path, \\"/admin\\") and ip.src ne 198.51.100.20']] },
      views: ['gates', 'logs'],
      scene: () => ({ server, people: [...people, bot('/admin', 'saopaulo', 200), bot('/admin/users', 'singapore', 900), bot('/admin', 'warsaw', 1900), bot('/admin/login', 'newyork', 2900)] }),
      read: (r) => [['Strangers inside', String(count(inside(r), (v) => !isInes(v)))], ['People blocked by mistake', String(count(r.visits, (v) => !v.bot && v.status === 403))]],
    },
    {
      title: 'The same door, written differently',
      text: `
The rule works. Now be the stranger for once. You know that there is a control room. You want to get past this rule:

\`starts_with(http.request.uri.path, "/admin")\`

Choose how to write the address.`,
      show: ['zone.tf'],
      break: {
        claim: 'Nobody except Inés can open the control room.',
        broken: (r) => inside(r).some((v) => !isInes(v)),
        because: 'For the rule, `/Admin` and `/admin` are two different texts. For the server on the mountain, they are the same door. Cloudflare brings some spellings into order before it looks at the rules, such as `%61` for `a` or two slashes. Capital letters are not among them, because for some servers they matter. The repair is `lower(http.request.uri.path)`. And the lesson is bigger than this rule: a filter in front of a door is good. **A lock on the door is better.** It comes in the last lesson of this part.',
      },
      knobs: [{ id: 'path', label: 'You ask for', value: '/admin', options: [{ value: '/admin', label: '/admin' }, { value: '//admin', label: '//admin' }, { value: '/%61dmin', label: '/%61dmin' }, { value: '/Admin', label: '/Admin' }] }],
      views: ['gates', 'logs'],
      scene: ({ k }) => ({ server, people: [{ from: 'saopaulo', name: 'you', path: k.path, browser: false }] }),
      read: (r) => [['The answer', r.visits[0].status === 403 ? 'Blocked' : r.visits[0].body.slice(0, 40)]],
    },
    {
      title: 'Forty wrong passwords',
      text: `
Another program tries passwords at \`/login\`, one after the other. The requests come from Brazil, India and Nigeria. At the same time, members from all over the world want to log in.

Four people in the team have four opinions. Try each of them, and look at who is stopped.`,
      files: { 'zone.tf': 'login.tf' },
      show: ['zone.tf'], locked: true,
      knobs: [{ id: 'what', label: 'The rule', value: LOGIN[0].value, options: LOGIN, file: 'zone.tf', at: /(Password guessers"\n      expression  = ")[\s\S]*?(?="\n    \})/ }],
      goal: {
        say: 'No password guesser gets through, and no member is locked out.',
        test: (r) => {
          const lost = count(r.visits, (v) => !v.bot && v.status === 403);
          const through = count(r.visits, (v) => v.bot && v.status !== 403);
          if (through && lost) return `${through} guesses got through, and ${lost} members are locked out.`;
          if (through) return `${through} guesses got through.`;
          return !lost || `${lost} members cannot log in any more.`;
        },
        met: 'This is called a managed challenge. Cloudflare looks at the browser, and in most cases nobody has to click anything. A person loses about a second. A simple program fails.',
      },
      because: 'Whole countries are tempting, because it is quick and the graph looks better at once. But the program simply moves to another country, and your members in Lagos cannot. Ask for a check where you are not sure. Block where you are.',
      views: ['gates', 'planet', 'logs'],
      scene: () => ({
        server,
        people: [
          ...['lagos', 'mumbai', 'saopaulo', 'santiago', 'berlin', 'tokyo'].map((from, i) => ({ from, name: `a member in ${from === 'saopaulo' ? 'São Paulo' : from[0].toUpperCase() + from.slice(1)}`, at: i * 500, path: '/login' })),
          ...Array.from({ length: 40 }, (_, i) => ({ from: ['saopaulo', 'mumbai', 'lagos', 'singapore'][i % 10 === 9 ? 3 : i % 3], name: 'a password guesser', at: 100 + i * 70, bot: true, do: (v) => v.post('/login', `password${i}`) })),
        ],
      }),
      read: (r) => [['Guesses that got through', String(count(r.visits, (v) => v.bot && v.status !== 403))], ['Members locked out', String(count(r.visits, (v) => !v.bot && v.status === 403))]],
    },
  ],
  ends: {
    keep: 'Programs knock on every door, all the time. Cloudflare stops the known tricks, and you write rules for what only you know. A good rule says exactly what it means. Always check whom it hits by mistake.',
    use: ['Closing addresses that the public never needs.', 'A short check in front of a login or a form.', 'Stopping a wave that you can describe: a path, a country, a kind of program.'],
    not: ['As the only lock. Whoever finds another spelling is inside.', 'Limiting **how often** somebody may do something. That is the next lesson.'],
    numbers: ['waf.rules'],
    real: {
      title: 'On your own account',
      say: 'In the dashboard, open your domain, then Security, then Security rules. You can write the same expression there. Before you block, look at Security, Analytics, and filter by your expression. You will see whom the rule would have met.',
      files: [['zone.tf', 'terraform {\n  required_providers {\n    cloudflare = { source = "cloudflare/cloudflare", version = "~> 5" }\n  }\n}\n\nvariable "zone_id" { type = string }'], ['terminal', 'terraform init\nterraform plan    # shows what would change, and changes nothing\nterraform apply']],
    },
    connects: 'Now somebody comes who is allowed to be here. Only much too often.',
    ask: '/break-it Read my zone.tf. How would you get around my rules, and which real visitors do they block?',
  },
  recall: [
    { q: 'You want to block `/admin` and use `contains "admin"`. What is wrong with that?', options: ['It stops only the page itself, and none of the pages below it', 'It also stops pages such as `/talks/the-administrator`', 'It does not stop anybody who writes `/ADMIN` in capital letters'], answer: 1, why: 'And `/Admin` would still get through. Say exactly what you mean: `starts_with(lower(…), "/admin")`.' },
    { q: 'You are not sure if a visitor is a person. What do you do?', options: ['Block for one hour', 'Ask for a short check', 'Block the country'], answer: 1, why: 'A managed challenge costs a person a second, and stops simple programs.' },
  ],
};
