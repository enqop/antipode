import { count, num } from '../kit.js';
import { night, book, TASKS, MIDNIGHT, PEOPLE, MIN, WALL } from './night.js';

const clock = (r, t) => new Date(r.start + t).toLocaleTimeString('en-GB', { timeZone: WALL, hour: '2-digit', minute: '2-digit' });
const list = (names) => names.join(names.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1');
const LIMIT = 500;
const LATE = 65 * MIN; // half past three
/** From the first closed door to the last one. In this time, it runs. */
const gap = (d) => {
  const ends = d.doors.map((x) => x.to).filter(Boolean);
  return ends.length ? Math.round((Math.max(...ends) - Math.min(...ends)) / MIN) : 0;
};

const ASK = {
  key: (l) => l.name === 'sunday-copy',
  ip: (l, all) => l.ip === all.findLast((x) => x.what === 'Deploy a Worker').ip,
  midnight: (l) => l.at >= MIDNIGHT,
  thread: (l) => l.at >= MIDNIGHT && /^sunday-copy/.test(l.name),
};
const search = (k) => (w) => {
  const all = w.account.log.map((l) => ({ at: l.at, what: l.action.description, look: l.action.type === 'view', name: l.actor.token_name ?? l.actor.email.split('@')[0], key: Boolean(l.actor.token_id), ip: l.actor.ip_address }));
  const rows = [];
  for (const l of all) {
    const row = { ...l, bad: ASK.thread(l), hidden: k.where === 'dash' && l.look };
    row.found = !row.hidden && Boolean(ASK[k.ask](l, all));
    const last = rows.at(-1);
    if (last && l.at - (last.until ?? last.at) < 10 * MIN && ['what', 'name', 'ip', 'found', 'hidden'].every((x) => last[x] === row[x])) (last.times++, (last.until = l.at));
    else rows.push({ ...row, times: 1 });
  }
  const lines = (f) => rows.filter(f).reduce((n, x) => n + x.times, 0);
  const keys = new Set(rows.filter((x) => x.bad && x.found).map((x) => x.name));
  return { book: { rows, bad: lines((x) => x.bad), found: lines((x) => x.bad && x.found), wrong: lines((x) => !x.bad && x.found), keys: keys.size, read: rows.some((x) => x.bad && x.found && /database/.test(x.what)) } };
};

const drill = (r) => r.extra.drill;
const numbers = (r) => {
  const d = drill(r);
  return [['Gone', `${num(d.lost)} of ${num(PEOPLE)} people`], ['Doors that are still open', String(d.inside.length)], ['From the first closed door to the last', `${gap(d)} min`]];
};

export default {
  id: 'inside',
  files: { 'src/index.js': 'site.js', 'wrangler.jsonc': 'site.jsonc' },
  steps: [
    {
      title: 'Nineteen minutes to three',
      text: `
It is Tuesday, 02:41. The watchman that Tomás has built rings: **a new version of the site, since 02:33.** And nobody of us has brought one. The build computer has been asleep since midnight.

At 02:45 he sits in front of the screen. Somebody has used an old key. It is called \`sunday-copy\`. Tomás made it in spring, for a script that copies the database every Sunday. It was for one weekend only, so he let it open everything.

He deletes the key. He brings back yesterday’s version of the site. At ten minutes to three he is in bed again, and a little proud.`,
      show: null,
      guess: {
        ask: 'It is seven in the morning. What has the stranger got?',
        options: ['About 200 people. Then the key was dead, and that was the end.', `All ${num(PEOPLE)} members.`, 'Nothing. It has changed the site, and has not looked at the database.'],
        right: (r) => (drill(r).lost > 1000 ? 1 : drill(r).lost ? 0 : 2),
        why: (r) => `When the key died, the stranger had ${num(drill(r).bag.findLast(([t]) => t < drill(r).doors[0].to)[1])} people. But at 02:32 it had made a **second key with the first** [^token.more], and called it \`sunday-copy-2\`. A key that was made with a key does not die with it. And now it knew that somebody was awake. It has stopped being careful, and at ${clock(r, drill(r).bag.at(-1)[0])} it had everybody. The new program is back on our site, too.`,
      },
      views: ['runbook', 'notebook'], wall: WALL,
      scene: () => night(['keys', 'roll']),
      read: numbers,
      seconds: 16,
    },
    {
      title: 'Pull the thread',
      text: `
So before you close a door, find out how many there are. Everything that somebody changes in your account is written down in the **audit log**. It is always on, and it remembers 18 months [^audit.keep].

There are three things in every line: which key or person, from which address, and what. In two days, a small observatory fills a few dozen lines. Most of them are ours.

You have the name of one key. What do you search for?`,
      show: null,
      knobs: [
        { id: 'ask', label: 'Show me', value: 'key', still: true, options: [{ value: 'key', label: 'everything that this key has done' }, { value: 'ip', label: 'everything from the address that changed the site' }, { value: 'midnight', label: 'everything since midnight' }, { value: 'thread', label: 'this key tonight, the keys it has made, and what those have done' }] },
        { id: 'where', label: 'Where you look', value: 'dash', still: true, options: [{ value: 'dash', label: 'in the dashboard, as it opens' }, { value: 'api', label: 'with every line, also the quiet ones' }] },
      ],
      goal: {
        say: 'Every line of the stranger is marked, and none of ours.',
        test: (r, k) => {
          const b = r.extra.book;
          if (b.keys < 2) return k.ask === 'key' ? `You find the first key, and it has made a second one. What did that one do?${b.wrong ? ' And on Sunday morning, this key has done its honest work. That was us.' : ''}` : 'You find one of the two keys. The stranger comes from another city each time. An address is a coat, and it has many coats.';
          if (b.wrong) return `You find the stranger, and with it ${b.wrong === 1 ? 'the build computer, which has only done its work' : `${b.wrong} lines of our own`}. If you now delete “everything from tonight”, our own site stands still in the morning.`;
          if (!b.read) return 'You have both keys. But it looks as if the stranger has only changed two things. **Has it read the members?** The dashboard says nothing about that. It hides all lines in which somebody has only looked.';
          return true;
        },
        met: 'One key has made a second one, brought a program, and read the members, again and again. That is the whole story, and it is complete.',
      },
      best: { ask: 'thread', where: 'api' },
      because: 'An address changes, and a name can lie. But every line says which key has done it, and one of these lines is “create a token”. So you go from key to key until no new one comes. And the lines where somebody only **looks** are the ones that count when something is stolen. The dashboard leaves them out at first [^audit.view]. Take that filter away.',
      views: ['book', 'notebook'], wall: WALL, seconds: 2,
      scene: ({ k }) => ({ ...book(), collect: search(k) }),
      read: (r) => {
        const b = r.extra.book;
        return [['Keys of the stranger', `${b.keys} of 2`], ['Its lines', `${b.found} of ${b.bad}`], ['Our own lines, by mistake', String(b.wrong)]];
      },
      more: {
        title: 'The same question on the command line', file: 'look.sh',
        text: 'The log comes as JSON. `since` and `before` are needed. Then `jq` keeps the lines of the keys that you know. When it shows you a new one, add it, and ask again.',
        code: `curl -s "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/logs/audit?since=2027-01-19T03:00:00Z&before=2027-01-19T06:00:00Z" \\
  -H "Authorization: Bearer $AUDIT_TOKEN" |
  jq -r '.result[]
    | select(.actor.token_name | IN("sunday-copy", "sunday-copy-2"))
    | [.action.time, .actor.token_name, .actor.ip_address, .action.type, .resource.product] | @tsv'`,
      },
    },
    {
      title: 'The same night, once more',
      text: `
It is 02:45 again, and this time you decide. Below is what Tomás can do, and how long it takes him. **The order is yours.** While he does one thing, the others do not happen, and the stranger goes on.

You know now that it has three doors: a key, a second key, and a program of its own that runs in the place of ours. As long as nobody disturbs it, it takes ten people a minute. As soon as one door closes, it takes a hundred.

Inés sleeps next door. If you wake her, two people can work through your list.`,
      show: null,
      knobs: [{ id: 'plan', label: 'Your list for tonight', pool: TASKS.map(({ id, say, min }) => ({ id, say, note: `${min} min` })), value: ['keys', 'roll'], still: true }],
      goal: {
        say: `The stranger is out, with fewer than ${LIMIT} people. What it knows is worth nothing. Everybody who is affected has a letter with the right number in it. And at half past three, all are in bed.`,
        test: (r) => {
          const d = drill(r);
          if (d.inside.length) return `The stranger is still inside. It has ${list(d.inside.map((x) => x.name))}. ${d.inside.some((x) => x.id === 'two') && !d.tasks.some((t) => t.id === 'look') ? 'Nobody has looked into the log, so nobody knows about the second key.' : d.inside.length === 1 && d.inside[0].id === 'three' ? 'All keys are dead. But a program does not need a key.' : 'You can bring back the old version as often as you like. Whoever has a key brings the new one again.'}`;
          if (d.lost > LIMIT) return `The stranger is out. But it has ${num(d.lost)} people. From the first door that you closed to the last one, there were **${gap(d)} minutes**, and in that time it was in a hurry. Close them one right after the other.`;
          if (!d.changed) return 'All doors are closed. But the program of the stranger could read the secret of the payment company. It is still good. With it, the stranger can write to us tomorrow: “I have paid for 200 seats.”';
          if (d.secret === 'old') return 'You have changed the secret, and then you have brought back yesterday’s version. **A version keeps its secrets.** Now the old one is back.';
          if (d.stolen) return 'You have changed the secret while the program of the stranger was still running. It could read the new one, too. First the doors, then the locks.';
          if (!d.letter) return `Good work. But ${num(d.lost)} people are asleep and do not know that their address is in the hands of somebody else. Who tells them?`;
          if (d.letter.n !== d.lost) return d.letter.n === null ? 'The letter says: “Something has happened. We do not know if it concerns you.” Now 1,200 people are afraid, and most of them for nothing. First find out who is affected.' : `Your letter goes to ${num(d.letter.n)} people. But it was ${num(d.lost)}. You have counted while the stranger was still reading.`;
          if (d.done > LATE) return `Everything is right. But it is ${clock(r, d.done)}, and Tomás has done all of it alone. Two of these things can happen at the same time, if there are two people.`;
          return true;
        },
        met: 'Everything is closed, everybody knows, and the light is out before half past three.',
      },
      hints: [
        'As long as you only read, the stranger does not notice you. So first look, and then close all doors, quickly, one after the other.',
        'First the keys, then the version. The other way round, it uses the key to bring its program back.',
        'Only when it is out, change what it knows, and count what it has. These two can happen at the same time, so wake Inés before that.',
      ],
      best: { plan: ['look', 'keys', 'roll', 'wake', 'secrets', 'count', 'write'] },
      run: 'Play this night',
      because: 'Three parts, and the order is always the same. **Look**, and do not show that you are there. **Throw it out**, through all doors at once. **Then clean up**: change what it knows, count what it has, and tell everybody. Whoever begins with cleaning is cleaning for the stranger.',
      views: ['runbook', 'notebook'], wall: WALL, seconds: 18,
      scene: ({ k }) => night(k.plan),
      read: (r) => [...numbers(r).slice(0, 2), ['Lights out', drill(r).tasks.length ? clock(r, drill(r).done) : 'nobody is awake']],
      more: { title: 'Would it not be safer to close the site?', text: 'Try it. It feels right, and it costs you every visitor of the night. But the stranger has not come through the site. It has come through the account, and with a key it goes on reading while your visitors stand in front of a closed door. Close a site when **the site itself** does harm: when it shows a false login page, or infects the people who visit it.' },
    },
    {
      title: 'When it does not go slowly',
      text: `
This was a good night, because the stranger was careful. It wanted to stay for a long time. Somebody else may only want to be quick.

Here is the good plan from the last step, minute by minute. What if the watchman rings later? What if the stranger takes everything with one question?

And what if Tomás had made the key small in spring: only to read the database, and only from the cellar?`,
      show: null,
      break: { claim: 'With a good plan, we save more than half of our members, no matter who comes.', broken: (r) => drill(r).lost > PEOPLE / 2, because: '**A plan only helps against somebody who needs time.** Whoever takes everything in the first second is gone before anything rings. Against that, only what you did before the night helps: a key that opens less. Play it once more with the small key.' },
      knobs: [
        { id: 'pace', label: 'The stranger takes', value: 10, options: [{ value: 10, label: '10 people a minute' }, { value: 50, label: '50 a minute' }, { value: PEOPLE, label: 'all, with one question' }] },
        { id: 'alarm', label: 'The watchman rings after', value: 10, options: [{ value: 1, label: '1 minute' }, { value: 10, label: '10 minutes' }, { value: 60, label: '1 hour' }] },
        { id: 'key', label: 'The key from spring', value: 'big', options: [{ value: 'big', label: 'opens everything, from everywhere' }, { value: 'small', label: 'reads the database, from the cellar' }] },
      ],
      best: { pace: PEOPLE, alarm: 1, key: 'small' },
      views: ['runbook', 'notebook'], wall: WALL, seconds: 12,
      scene: ({ k }) => night(k.key === 'small' ? [] : ['look', 'keys', 'roll', 'wake', 'secrets', 'count', 'write'], { slow: k.pace, fast: Math.max(100, k.pace), alarm: k.alarm, small: k.key === 'small' }),
      read: (r) => numbers(r).slice(0, 2),
      after: (r, k) => (k.key === 'small' ? 'The stranger has the key in its hand, and Cloudflare says: not from there. Nobody has to get up. That is the difference between an **incident** and a line in a log. How to make such a key is in the lesson [The key under the mat](#keys).' : k.pace === PEOPLE ? 'It was over before the telephone rang. The plan still matters: the second key, the program, the secret, the letter. But it does not bring the addresses back.' : ''),
    },
    {
      title: 'What it has seen',
      text: `
The stranger is out. Now you go through the house and ask one question about each thing: **could it have seen this, and is it still worth something?**

If yes, change it. What cannot be changed, you have to tell the people it belongs to. And some things feel dangerous, but it could not reach them at all.`,
      show: null,
      sort: {
        bins: [['change', 'Change it tonight'], ['look', 'Check it, then leave it'], ['tell', 'It is out. Tell the people']],
        items: [
          { say: 'The secret of the payment company, in `env`', best: 'change', why: { look: 'You cannot see on a secret if somebody has read it. The program of the stranger had it in its hand.', tell: 'The payment company wants to know it, yes. But above all, it can give you a new one.', change: 'Every secret that a foreign program could read is burned. Not only the one that you know was used.' } },
          { say: 'The names and the mail addresses', best: 'tell', why: { change: 'Nobody gets a new name because of you.', look: 'You have checked already. They are in the hands of somebody else.', tell: 'They will be written to by people who pretend to be you. Warn them of exactly that.' } },
          { say: 'The passwords, which are only in the table as a hash', best: 'change', also: { tell: 'That too, and in the same letter. But then also ask for a new password at the next login.' }, why: { look: 'A [[hash]] is slow to guess, and not impossible. `saturn1979` is found on the first evening.', change: 'Ask for a new password at the next login. And say it clearly in the letter: change it also where you have used the same one.' } },
          { say: 'Everybody who is logged in right now', best: 'change', why: { look: 'The table with the sessions was open as well. A session is as good as a password.', tell: 'They will notice: they have to log in again. That is all.', change: 'One line: `DELETE FROM sessions`. Everybody logs in again, the stranger too, and it cannot.' } },
          { say: 'The key `deploy` of the build computer', best: 'look', also: { change: 'It costs you ten minutes, and you sleep better. But it was not necessary.' }, why: { tell: 'Nobody outside has anything to do with it.', look: 'A key is shown one single time, when it is made [^token.once]. The stranger could see that it exists, but not read it. Check in the audit log that nobody has changed what it may do.' } },
          { say: 'The bookings in the database', best: 'look', why: { change: 'Change them into what? First look if something is wrong.', tell: 'Only if you find that somebody has read or changed them.', look: 'The key could also **write**. Compare them with yesterday. If something is wrong: D1 can go back to every minute of the last 30 days [^d1.travel].' } },
          { say: 'The certificate of our site', best: 'look', also: { change: 'You can order a new one, and it does no harm. It just does not help.' }, why: { tell: 'There is nothing to tell. It is public anyway.', look: 'The secret half of it stays inside of Cloudflare. No key of ours can read it.' } },
          { say: 'The code of the site, in our repository', best: 'look', why: { change: 'You would write the same thing again.', tell: 'It is public. Everybody may read it.', look: 'The stranger has changed what **runs**, not what you have **written**. Look at the last changes in the repository, to be sure. Then the build computer can bring it again.' } },
        ],
      },
    },
    {
      title: 'The letter',
      text: `
It is eight in the morning. 420 people will get a mail from you. Some of them will read it on the bus, and most will only read three lines.

You do not know yet how the stranger got the key. Perhaps you will never know.

In the European Union, there is also a clock: when personal data is gone, the authority wants to know within **72 hours** after you have noticed [^law.72h]. Other countries have other rules. You have noticed at 02:41.`,
      show: null,
      choose: {
        ask: 'Which letter do you send?',
        options: [
          { say: '“Last night we had a short technical problem. It has been solved. Your data is important to us.”', why: 'This is not even a lie, and that makes it worse. In three weeks, somebody finds the list for sale. Then there are two stories: that you were robbed, and that you did not say it.' },
          { say: '“On Tuesday, from 02:31 to 02:55, somebody has read a part of our list of members. Your name, your mail address and the hash of your password were in it. Your payments were not. Please choose a new password, also where you have used the same one. We will never ask you for it in a mail. We do not know yet how they got in, and we write again on Friday.”', good: true, why: 'When, what, what not, what to do, and what we do not know yet. It is not nice to write that. But everybody who reads it knows what to do in the next five minutes.' },
          { say: 'None yet. First we want to know exactly how it happened.', why: 'That can take weeks. The people need the warning now, because the false mails come now. And the authority does not wait for the end of your research either: you may hand in the rest later.' },
          { say: '“Due to an over-permissioned API token, an unauthorized actor achieved persistence in our Workers environment.”', why: 'All of it is true, and nobody on the bus understands that it is about their password. Put it into the report for the experts.' },
        ],
      },
      after: 'One more thing, and it is for you: nobody asks who made the key in spring. Tomás knows it anyway. Ask instead: why was it possible to make a key without an end? That is a question with an answer, and next time it does not depend on one person having a good day.',
    },
  ],
  ends: {
    keep: `
**Look first, and do not show it.** Then close all doors, one right after the other. Then change what it knows, count what it has, and tell the people.

An intruder does not come alone through the door that you have found. It makes a second one, because it knows that you will find the first. **The way from one door to the next is in the audit log.**

And the best hour for such a night is a Tuesday afternoon in October, with coffee, when nothing has happened yet.`,
    use: ['a key was used by somebody else, or from a place that you do not know', 'a version is running that nobody has brought', 'you have ten quiet minutes today: write the list, and put it where you find it without a computer'],
    not: ['something is slow or broken, and nobody was there. That is [the other alarm](#observe)', 'somebody tries the door and does not get in. That is every day'],
    numbers: ['audit.keep', 'audit.view', 'token.more', 'token.once', 'versions.rollback', 'versions.new', 'd1.travel', 'law.72h'],
    real: {
      title: 'Your list for the night',
      say: 'At three in the morning, nobody has good ideas. So write the commands down today, and try each of them once. Print the page. If somebody is in your account, you may not get into your notes.',
      files: [['RUNBOOK.md', `# Somebody is in our account

Call: Inés, then Tomás. Nobody does this alone.

## 1. Look (change nothing yet)
Dashboard: Manage Account > Audit Logs. Take the filter "Action type is not view" away.
Start with the one key or person that you know. Write down every key it has made.
    npx wrangler deployments list
    npx wrangler versions view <version-id>

## 2. Throw it out (all at once)
Keys:      Manage Account > Account API tokens, and My Profile > API Tokens. Delete them.
People:    My Profile > Sessions, revoke. New password. Second factor on.
Program:   npx wrangler rollback <version-id> --message "incident"
           (Wrangler warns you if secrets have changed since then. Read that.)

## 3. Clean up
Secrets:   npx wrangler secret put PAY_SECRET      # every secret that the program could read
Sessions:  npx wrangler d1 execute quieto --remote --command "DELETE FROM sessions"
Data:      npx wrangler d1 time-travel info quieto --timestamp="2027-01-19T05:30:00Z"

## 4. Tell
Who is affected, since when, what they have to do.
The authority: within 72 hours (European Union).

## 5. On another day
What made this possible? What makes it impossible next time?
`]],
      after: 'And before that night comes, three things take ten minutes: delete the keys that nobody has used for months. Give all others an end and an address. Let only people with a second factor into the account.',
    },
    connects: 'How small a key can be is in [The key under the mat](#keys): then this night is much shorter. How you notice somebody who breaks no rule is in [The quiet one](#quiet). And what a log must contain, so that it helps you in a night like this, is in [Something is slow](#observe).',
    ask: '/on-call Somebody has used one of our API tokens at night. Go through docs/RUNBOOK.md with me and ask me what I see. Which of these commands have we never tried?',
  },
  recall: [
    { q: 'You find a foreign key in the audit log. What do you do first?', options: ['Delete it at once, and look into the log afterwards, in peace', 'Look which other keys it has made, then delete all together', 'Close the site, so that the stranger cannot see what you do'], answer: 1, why: 'A key that was made with a key lives on when the first one is dead. Take two minutes for the list, not an hour. If the key was only lying in public and nobody has used it yet, delete it at once.' },
    { q: 'Why do you change the secrets only after the foreign program is gone?', options: ['Because it would read the new ones, too', 'Because Cloudflare wants it in this order', 'Because it is faster'], answer: 0, why: 'A program reads what it is given, also at three in the morning. First the doors, then the locks.' },
    { q: 'The dashboard shows two changes of the stranger. What does it not show at first?', options: ['Changes that are older than an hour', 'Everything that it has only looked at', 'Changes from other countries'], answer: 1, why: 'Lines of the kind “view” are hidden at first. For a theft, they are the important ones.' },
  ],
};
