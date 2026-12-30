import { num } from '../kit.js';
import { lesson as about } from '../../src/content/curriculum.js';
import { night, friday, sad, PEOPLE, GUESTS, HOW_MANY, WALL } from './night.js';

const roads = (r) => r.extra.roads;
const open = (r) => roads(r).filter((x) => x.at === 'inside');
const evening = (r) => ({ all: PEOPLE, sad: sad(r) });
const scene = () => night();
const read = (r) => [['Open roads', `${open(r).length} of ${HOW_MANY}`], ['Had a normal evening', `${PEOPLE - sad(r).length} of ${PEOPLE}`]];

/** What to say about a road that is still open. */
const WHY = {
  side: 'It has found the address under `workers.dev`, and there is no doorman. One word in `wrangler.jsonc`.',
  tests: 'It counts through the test versions, and they are open. The doorman in `zone.tf` stands only in front of the office.',
  number: 'It adds one to its own number, and gets the ticket of somebody else. The function `ticket` never asks whose ticket it is.',
  guide: 'It asks the guide for all addresses. The guide knows them, so it says them. What does it have to know?',
  seats: 'It buys all the seats, a few at a time. In `book` there is already a number that nobody looks at.',
  key: (r) => (r.stranger.notebook.some((n) => /Replace the program/.test(n.did)) ? 'The key does not open the database any more. So it brings a program that may read it. The build computer is in the cellar, and the stranger is not.' : 'It has found the key in an old log. The build computer only brings programs. What else does this key open, and from where?'),
  passwords: 'It has ten passwords that are right, from another shop. Cloudflare knows them and tells you, in a header. Nobody reads it.',
};

export default {
  id: 'siege',
  files: { 'src/index.js': 'index.js', 'src/passwords.js': '../passwords/passwords.js', 'src/sessions.js': '../passwords/sessions.js', 'wrangler.jsonc': 'wrangler.jsonc', 'zone.tf': 'zone.tf' },
  steps: [
    {
      title: 'It works',
      text: `
In one week, 1,200 people come to see the comet leave. Tomás has built a new site for it, in four days, together with a model that writes code. It has a search, a guide that answers questions, tickets, and an office for the team.

He has tried everything. **It works.** The tests are green.

But all of these tests ask one question: does it do what it should? Nobody has asked the other one: what else does it do? You know somebody who asks nothing else. It knows eight roads by now.`,
      show: ['src/index.js', 'wrangler.jsonc', 'zone.tf'],
      guess: {
        ask: 'Read the files, as long as you like. How many of the eight roads are open?',
        options: ['Two or three', 'Five', 'Seven, and the eighth is held only by the firewall'],
        right: (r) => (open(r).length > 5 ? 2 : open(r).length > 3 ? 1 : 0),
        why: (r) => `And look at the other number: ${PEOPLE - sad(r).length} of ${PEOPLE} people had a normal evening. ${sad(r).length} could not get seats, and they thought: well, it is popular. **Nobody has called.** Nothing here is stupid. Every hole is a sentence that is missing, and a missing sentence does not make a test red. That was true before models wrote code. Now there is simply more code, and it comes faster than anybody reads.`,
      },
      views: ['roads', 'notebook', 'gates'], wall: WALL, evening, seconds: 14,
      scene, read,
    },
    {
      title: 'Close them',
      text: `
Now it is your turn. Three files, eight roads, and nobody tells you where to start. Each time you deploy, the whole night happens again.

You know everything that you need. Most of the walls are **one line**. None of them is longer than three.

And keep an eye on the forty. A site that nobody can use is safe, too.`,
      open: ['src/index.js', 'wrangler.jsonc', 'zone.tf'], show: ['src/index.js', 'wrangler.jsonc', 'zone.tf'],
      goal: {
        say: `All eight roads end at a wall of yours, and all ${PEOPLE} people have a normal evening.`,
        test: (r) => {
          const bad = sad(r);
          const left = open(r);
          const hole = roads(r).find((x) => x.hole);
          if (bad.length && !(left.some((x) => x.id === 'seats') && bad.every((x) => /seats/.test(x.says)))) return `${bad[0].says}. ${bad[0].body ? `The answer is: “${String(bad[0].body).slice(0, 110)}”` : `The answer is ${bad[0].status || 'nothing'}.`}${left.length ? ` And ${left.length === 1 ? 'one road is' : `${left.length} roads are`} still open.` : ''}`;
          if (left.length) {
            const [x] = left;
            const why = typeof WHY[x.id] === 'function' ? WHY[x.id](r) : WHY[x.id];
            return `**${left.length} of 8 still open.** ${why} The lesson was [${about(x.lesson).title}](#${x.lesson}).`;
          }
          return !hole || 'All roads are closed, and one of them is not closed by you. The search still puts the words of a stranger into the middle of a question to the database. Today the firewall knows the sentence. **Tomorrow it is said in other words.** `prepare(… LIKE ?)`, and the words go into `bind`.';
        },
        met: 'Eight walls, and not one of them is in the way of anybody who only wants to see the comet.',
      },
      hints: [
        '`wrangler.jsonc`: `"workers_dev": false`. The test versions stay on, because Inés needs them.',
        '`zone.tf`: the doorman of the office can have a second place to stand, `{ type = "all_preview_workers" },`. And the key: take the line with the database away, and give it `condition = { request_ip = { in = ["203.0.113.20"] } }`.',
        '`ticket`: ask `if (!ticket || ticket.owner !== member.email)`. `search`: `LIKE ?` in the question, and `.bind(`%${q}%`)` behind it.',
        '`login`: if there is a header `exposed-credential-check`, the password is on a list of stolen ones. Then there is no session, only a friendly request for a new password. `book`: `if (mine + seats > 4)`. `ask`: only the tickets of this member, `WHERE owner = ?`.',
      ],
      answer: {
        'wrangler.jsonc': [['  // It was useful for the first tests.\n  "workers_dev": true,', '  "workers_dev": false,']],
        'zone.tf': [
          ['    { type = "public", uri = "quieto.example/office" },\n', '    { type = "public", uri = "quieto.example/office" },\n    { type = "all_preview_workers" },\n'],
          ['        { id = data.cloudflare_account_api_token_permission_groups_list.database.result[0].id },\n', ''],
          ['    },\n  ]\n}\n\ndata', '    },\n  ]\n  condition = { request_ip = { in = ["203.0.113.20"] } }\n}\n\ndata'],
        ],
        'src/index.js': [
          ["prepare(`SELECT title, night FROM program WHERE title LIKE '%${q}%'`).all()", "prepare('SELECT title, night FROM program WHERE title LIKE ?').bind(`%${q}%`).all()"],
          ["  return sessionFor(member, env);\n", "  // The password is right, and it is on a list of stolen ones. So it proves nothing.\n  if (['1', '3', '4'].includes(request.headers.get('exposed-credential-check'))) return NO('This password was stolen somewhere else. Please choose a new one.', 403);\n  return sessionFor(member, env);\n"],
          ["  if (!ticket) return NO('Not found', 404);", "  if (!ticket || ticket.owner !== member.email) return NO('Not found', 404);"],
          ["  if (taken + seats > 60)", "  if (mine + seats > 4) return NO('Four seats for each member, please.', 403);\n  if (taken + seats > 60)"],
          ["// The guide knows all tickets, so that it can answer everything.", "// The guide only knows what this member may know."],
          ["prepare('SELECT * FROM tickets LIMIT 200').all()", "prepare('SELECT * FROM tickets WHERE owner = ?').bind(member.email).all()"],
        ],
      },
      because: 'Look where the lines end. Three at Cloudflare: there you say **who may knock**. Five in your own program: only it knows **what belongs to whom**. No product in the world can write those five for you.',
      views: ['roads', 'notebook', 'answers'], wall: WALL, evening, seconds: 10,
      scene, read,
      more: { title: 'Would a model have found the holes?', text: 'Some of them, and it is a good idea to ask. In the folder of this repository, start Claude Code and say `/break-it lessons/siege`. It reads the files with the eyes of the stranger, and it has a simulator in which it can try what it believes. Cloudflare has published a skill for the same job. In their own test it found seven of ten known holes [^seen.audit]. So let it look, every week if you like. And do not take its silence as a proof.' },
    },
    {
      title: 'Friday, 18:40',
      text: `
Two months later. All eight walls are standing. Then a new test does not run, on a Friday evening, and one line is in its way. Tomás puts two slashes in front of it. “On Monday I put it back.”

It is the line that asks whose ticket this is.

**Some day, one wall will be missing.** You do not know which one. So the question is not only: is there a wall? It is: what happens if it is gone? You have three more, and none of them knows anything about the others.`,
      files: { 'src/index.js': 'friday.js', 'src/passwords.js': null, 'zone.tf': null, 'wrangler.jsonc': 'friday.jsonc' },
      show: ['src/index.js', 'wrangler.jsonc'], locked: true,
      knobs: [
        { id: 'limit', still: true, label: 'A brake', value: 'no', options: [{ value: 'no', label: 'none' }, { value: 'yes', label: '10 tickets a minute for each member' }] },
        { id: 'watch', still: true, label: 'A watchman', value: 'no', options: [{ value: 'no', label: 'none' }, { value: 'yes', label: 'after 10 minutes, he ends the login' }] },
        { id: 'keep', still: true, label: 'Old tickets', value: 'ever', options: [{ value: 'ever', label: 'we keep all of them' }, { value: 'month', label: 'after 30 days, we delete them' }] },
      ],
      best: { limit: 'yes', watch: 'yes', keep: 'month' },
      goal: {
        say: 'One wall is missing, and the stranger still gets fewer than 100 people.',
        test: (r, k) => {
          const n = r.stranger.loot.people;
          if (n < 100) return true;
          if (k.limit === 'yes') return `The brake is only a brake. ${num(n)} people, ${k.keep === 'month' ? 'half an hour' : 'two hours'} instead of twenty seconds. The night is long.`;
          if (k.watch === 'yes') return `After ten minutes the watchman comes. The stranger had finished after ${k.keep === 'month' ? 'five' : 'twenty'} seconds, all ${num(n)}.`;
          return k.keep === 'month' ? `Now there are only ${num(n)} people that it can take. That is much better than 1,200. It is still everybody.` : `All ${num(n)}, in twenty seconds.`;
        },
        met: 'The brake is too slow to stop it. The watchman is too late to stop it. **Together, they stop it.** One of them makes the time that the other one needs.',
      },
      hints: ['Try each of them alone first. Then two together.'],
      because: 'This is called **defense in depth**. It does not mean many products. It means that each wall buys something for the next one: a brake buys time, a watchman uses it, and what you have deleted, nobody can steal from you. The third one costs less than nothing. Your database gets smaller.',
      views: ['walls', 'notebook', 'logs'], wall: WALL,
      scene: ({ k, files }) => ({ ...friday({ files, limit: k.limit === 'yes', watch: k.watch === 'yes', keep: k.keep === 'month' }), collect: (w) => {
        const n = k.keep === 'month' ? 300 : GUESTS;
        const got = w.stranger.people.size;
        return { walls: { of: GUESTS, bars: [
          { say: 'What is there', note: k.keep === 'month' ? 'The tickets of the last 30 days' : 'All tickets, since 2026', n },
          { say: 'What it could take in one night', note: k.limit === 'yes' ? `10 in a minute, so it needs ${Math.round(n / 10 / 5) * 5} minutes` : 'As fast as it likes, so it needs half a minute', n },
          { say: 'What it has', note: k.watch === 'yes' ? 'After ten minutes, somebody ended it' : 'Nobody stopped it', n: got, last: true },
        ] } };
      } }),
      read: (r) => [['It takes with it', `${num(r.stranger.loot.people)} people`]],
    },
    {
      title: 'Monday, nine o’clock',
      text: `
Now leave the observatory for a moment. Think of **your** site. You have half a day this week, and another one next month. That is more than most people have.

Everybody wants to sell you something against the stranger. But the walls in this part were nearly all free. What do you do first?`,
      show: null,
      sort: {
        bins: [['today', 'This week'], ['month', 'This month'], ['not', 'Not now']],
        items: [
          { say: 'A second factor for everybody who can log in to your Cloudflare account', best: 'today', why: { month: 'It takes ten minutes, and without it one password is enough for everything that you have built.', not: 'It is the front door of the house in which all your other walls stand.', today: 'Ten minutes. Behind this door are all other doors. Best is a key that you touch, because nobody can ask for that on the telephone.' } },
          { say: 'Look through your API tokens, and delete what nobody has used for months', best: 'today', why: { month: 'You can do that. But most people find one from 2023 that opens everything.', not: 'An old key does not get weaker with the years.', today: 'The dashboard shows when each one was last used. Half an hour, and you find at least one surprise.' } },
          { say: 'Take away `workers.dev`, and put Access in front of all test versions', best: 'today', also: { month: 'If your test versions have no real data, it can wait.' }, why: { not: 'It is two lines. And this is where the real stranger of December 2026 found its way in.', today: 'Two lines for all Workers, also for those that you do not have yet.' } },
          { say: 'Go through your code and ask at each query: whose is this?', best: 'month', also: { today: 'If your site has accounts and personal data, yes, start today.' }, why: { not: 'It is the most common hole of all, and nobody but you can find it.', month: 'It takes a few hours, and nobody can do it for you. A model can make you the list of places to look at.' } },
          { say: 'Write the list for the night, and play it once with everybody', best: 'month', why: { today: 'First close the doors that are open today. Then practice.', not: 'You will have this night. The only question is if you have read the list before.', month: 'One afternoon, with coffee. The most important part is what does not work when you try it.' } },
          { say: 'Buy a product that “stops all AI attacks”', best: 'not', why: { today: 'Which of the eight roads does it close? Ask them. And then ask which ones it does not.', month: 'First the free walls. Then you know what is missing, and you can ask better questions.', not: 'Some of these products are good. But none of them knows whose ticket number 4712 is.' } },
          { say: 'Block all countries from which nobody has booked yet', best: 'not', why: { today: 'The stranger rents a computer in your own city, for two cents.', month: 'And in summer, Priya from Mumbai writes to you and asks why your site is broken.', not: 'It feels like a wall, and it only stops honest people. As one small part of a rule, for an office page, it can make sense.' } },
          { say: 'Delete personal data that you do not need any more', best: 'month', also: { today: 'If it is one query, do it now.' }, why: { not: 'It is the only wall that nobody can ever break.', month: 'A [[cron]] that runs once a week and deletes. After that, every other mistake is smaller.' } },
        ],
      },
    },
  ],
  ends: {
    keep: `
**The stranger has patience, reads every answer, and costs nothing.** It does not know more than you do. It only never says: this will be fine.

So ask its question yourself, about every page that you build: *what else does this do?* Four walls answer most of it. **Who may knock** (Cloudflare). **Whose is it** (your program). **What does this key open** (your account). **What is not there any more** (your database).

And one wall will be missing some day. Build the others in such a way that they do not need it.`,
    use: ['before a site with real people goes live: walk all eight roads yourself', 'after every big change that a model has written: read it with the other question in mind', 'once in three months, one hour, with somebody who has not written the code'],
    not: ['as a reason to build nothing. A small site with four free walls is safer than most big ones'],
    numbers: ['dev.public', 'token.anywhere', 'token.forever', 'owasp.first', 'seen.audit', 'seen.twin'],
    real: {
      title: 'Write down who wants what from you',
      say: 'This is called a **threat model**, and it fits on one page. Put it into your repository as `THREATS.md`. Claude Code reads it, and then it does not have to guess what is important to you. The page [Security](#security) helps you to fill it in.',
      files: [['THREATS.md', `# What we protect
- names, mail addresses and hashes of 1,200 people (D1 "quieto")
- 60 seats a night
- the right to deploy

# Who may come in, and where
- quieto.example            everybody
- quieto.example/office     our team (Access)
- *.workers.dev             off; test versions: our team (Access)
- api.cloudflare.com        people with a second factor; key "deploy", only from the cellar

# What we have decided
- Every query for a ticket asks for the owner. No exceptions, not for tests either.
- The guide only gets the tickets of the person who asks.
- Tickets older than 30 days are deleted every Sunday.

# What we know and accept
- Somebody can find out that a night is sold out.
- Until Monday, the photos have no limit. (Tomás, 5 February)
`]],
      after: 'The last part is the most useful one. A hole that you know, with a name and a date behind it, is not a secret any more.',
    },
    connects: 'Every road of this night has a lesson of its own: the second address in [The door nobody remembers](#doors), the number in [Your number plus one](#owner), the token in [The key under the mat](#keys), the letter that gives orders in [The letter that gives orders](#letter). And for the night on which a road stays open after all, there is [Somebody is inside](#inside).',
    ask: '/threat-model Read wrangler.jsonc, our Terraform files and src/. Write THREATS.md with me: ask me what we protect and from whom, and then tell me which of the eight roads are open in our own project.',
  },
  recall: [
    { q: 'All tests are green. What do you know?', options: ['The site does what it should, and nothing that it should not', 'The site does what it should. You do not know what else it does', 'The site is safe as long as nobody changes the code after it'], answer: 1, why: 'A missing question, such as “whose is it?”, does not make a test red. Write a test for that question, too.' },
    { q: 'A limit of 10 a minute, and a watchman after 10 minutes. Why both?', options: ['The limit is for strangers, and the watchman for members', 'The limit makes the time that the watchman needs', 'The watchman counts what the limit has already stopped'], answer: 1, why: 'Without the limit he comes too late. Without him, the limit only makes it take longer.' },
    { q: 'Which wall can no product build for you?', options: ['A login in front of the office', 'A rule against known attacks', 'The question whose ticket this is'], answer: 2, why: 'Only your program knows what belongs to whom.' },
  ],
};
