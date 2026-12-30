import { count, Response } from '../kit.js';
import { bookings } from '../members.js';

const HOST = 'tickets.quieto.example';
const resources = { d1: { quieto: { location: 'wnam', schema: bookings() } } };
const page = (type, text) => new Response(text, { headers: { 'content-type': type } });
/** The old website on the mountain. Its script knows more than the page says. */
const site = {
  handle: (request) => {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return page('text/html', '<h1>Quieto Observatory</h1><p>Clear until 4:00.</p><script src="/site.js"></script>');
    if (pathname === '/site.js') return page('text/javascript', '// Thursday: show the button\nconst TICKETS = "https://tickets.quieto.example";\nconst ready = false;');
    return new Response('Not found', { status: 404 });
  },
};
const first = (r) => `${Math.round(r.visits.find((v) => v.who === 'The stranger').start / 1000)} seconds`;
const tomas = { from: 'santiago', name: 'Tomás', at: 4000, path: `https://${HOST}/`, browser: false };

/** What a visit to each of these houses could bring. My own rough numbers. */
const HOUSES = [['a bank', 5e6], ['an airline', 8e5], ['a hospital', 3e5], ['a shop, 90,000 customers', 6e4], ['a hotel', 8000], ['a school', 2500], ['Quieto', 400, true], ['a dentist', 250], ['a football club', 90], ['a blog with a login', 30], ['a photo album', 4]];
const COMES = {
  person: { who: 'a person', cost: 300, works: 1 / 5 },
  script: { who: 'a simple script', cost: 0.001, works: 1 / 2000 },
  model: { who: 'a program that can read', cost: 3, works: 1 / 5 },
};
const worth = (k) => {
  const c = COMES[k.who];
  const sites = HOUSES.map(([name, all, you]) => ({ name, you, brings: (you ? Number(k.keeps) : all) * (you && k.who !== 'script' ? Number(k.works) : c.works) }));
  return { who: c.who, cost: c.cost, sites: sites.sort((a, b) => b.brings - a.brings) };
};
const visited = (r) => count(r.extra.worth.sites, (s) => s.brings > r.extra.worth.cost);
const you = (r) => r.extra.worth.sites.find((s) => s.you);

export default {
  id: 'nobody',
  files: { 'src/index.js': 'tickets.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'An address that nobody knows',
      text: `
It is Tuesday, 23:40. Tomás has put a new page online, \`tickets.quieto.example\`, to try something out. It opens on Thursday. The login is still missing, and the bookings on it are the real ones.

He is not worried. No other page links to it. He has told nobody, not even Inés.`,
      show: ['src/index.js', 'wrangler.jsonc'],
      guess: {
        ask: 'When does the first stranger come?',
        options: ['On Thursday, when there is a link', 'In two or three weeks, when Google finds it', 'Tonight, before Tomás has brushed his teeth'],
        right: (r) => (r.stranger.loot.people > 0 ? 2 : 0),
        why: (r) => `After ${first(r)}. Nobody had to tell it. To make a page private on its way, Cloudflare gets a [[certificate]] for the name. And every certificate in the world is written into **public lists**, so that nobody can secretly get one for your bank. This is called [[Certificate Transparency]]. The lists are good for all of us, and programs read them all night. Researchers once made eleven new names and told nobody. The first lookup came after 73 seconds [^seen.ct].`,
      },
      views: ['notebook', 'logs', 'answers'],
      scene: () => ({
        resources, server: site, people: [tomas],
        stranger: { at: 85_000, plan: async (s) => { const names = await s.lists(); await s.baseline(names.at(-1)); await s.guess(names.at(-1)); } },
      }),
      read: (r) => [['First visit', `after ${first(r)}`], ['It has asked', `${r.stranger.asked} times`], ['It takes with it', `${r.stranger.loot.people} people, and when they are not at home`]],
    },
    {
      title: 'Then I keep the name out of the paper',
      text: `
Tomás has read that Cloudflare makes a certificate of its own for every custom domain of a Worker [^ct.custom]. So he uses a route instead. For that, the old certificate is good enough. It says \`*.quieto.example\`, and the star does not tell anybody which names there are.

He looks at the public lists. Really, there is nothing about tickets in them.

You are the stranger again. How would you find it?`,
      files: { 'wrangler.jsonc': 'route.jsonc' },
      show: ['wrangler.jsonc', 'src/index.js'],
      break: {
        claim: 'The name is in no list. So nobody can find the page.',
        broken: (r) => r.stranger.loot.people > 0,
        because: 'There are many ways to a name: people use the same forty words for their pages, and a script on the front page often mentions what comes on Thursday. A name also stands in letters, in old DNS records, in the history of a browser. **A secret address is a good place to hide a present. It is not a lock.** Put the lock on first, and then make the address. On Cloudflare that means: first the application in [Access](#access), then the domain.',
      },
      knobs: [{ id: 'way', label: 'You', value: 'lists', options: [{ value: 'lists', label: 'read the lists of certificates' }, { value: 'names', label: 'try names that many people use' }, { value: 'links', label: 'read the script of the front page' }] }],
      views: ['notebook', 'logs', 'answers'],
      scene: ({ k }) => ({
        resources, server: site, people: [tomas],
        stranger: {
          at: 20_000,
          plan: async (s) => {
            const names = await s[k.way]();
            const host = names.filter((n) => !n.startsWith('*') && n !== 'quieto.example').at(-1);
            if (!host) return void s.write('nothing', 'Look for something new', 'only names that I know', 'There is nobody here that I do not know.', null);
            await s.baseline(host);
            await s.guess(host);
          },
        },
      }),
      read: (r) => [['It has asked', `${r.stranger.asked} times`], ['It takes with it', r.stranger.loot.people ? `${r.stranger.loot.people} people` : 'nothing']],
    },
    {
      title: 'Why us?',
      text: `
“But we are an observatory,” says Inés. “Who would break in here?”

For a long time that was a good question. A break-in was the work of a person, for an evening or two, and nobody works two evenings for a few hundred dollars. Small sites were safe because they were **boring**. Only simple scripts came by, and those know twenty tricks and cannot read.

Then came programs that can read. Turn the first knob, and look at the line.

The numbers are rough, and they are mine. What matters is not the dollars. It is that one of them has become a hundred times smaller.`,
      show: null,
      goal: {
        say: 'Make Quieto boring again: a visit by the program that can read has to cost more than it brings.',
        test: (r, k) => {
          if (k.who !== 'model') return `Look at the program that can read. ${k.who === 'person' ? 'A person did not come to Quieto before, either.' : 'The simple script comes to everybody. It just does not know much.'}`;
          return you(r).brings < 3 || `A visit to Quieto costs $3 and brings $${you(r).brings.toFixed(you(r).brings < 10 ? 2 : 0)} on average. It comes.`;
        },
        met: 'You cannot make its visits expensive again. That is over. But you have two other numbers in your hand: **how often it works**, and **what there is to take**. The first is what the next lessons are about. The second costs nothing at all: whatever you do not keep, nobody can take from you.',
      },
      knobs: [
        { id: 'who', label: 'Who comes', value: 'person', options: [{ value: 'person', label: 'a person' }, { value: 'script', label: 'a simple script' }, { value: 'model', label: 'a program that can read' }] },
        { id: 'works', label: 'How often it finds a way into Quieto', value: '0.2', options: [{ value: '0.2', label: '1 time in 5' }, { value: '0.05', label: '1 in 20' }, { value: '0.02', label: '1 in 50' }] },
        { id: 'keeps', label: 'What Quieto keeps', value: '400', options: [{ value: '400', label: 'everything, since 2009' }, { value: '60', label: 'only what it needs' }] },
      ],
      best: { who: 'model', works: '0.02', keeps: '60' },
      views: ['worth'],
      scene: ({ k }) => ({ files: {}, people: [], collect: () => ({ worth: worth(k) }) }),
      read: (r) => [['One visit costs', r.extra.worth.cost < 0.01 ? 'a tenth of a cent' : `$${r.extra.worth.cost}`], ['Worth a visit', `${visited(r)} of ${r.extra.worth.sites.length}`]],
    },
    {
      title: 'What do you have?',
      text: `
“Safe” is not a word that means something alone. Safe from whom? And what for? People who do this for a living begin with a page of paper. It is called a [[threat model]], and it has four questions.

**What do we have? Who could want it? How would they get it? What do we do about it?**

Begin with the first two. The stranger does not only want to take things. Sometimes it wants to change something, and sometimes it only wants to use what you pay for.`,
      sort: {
        bins: [['take', 'It wants to take this away'], ['change', 'It wants to change this'], ['use', 'It wants to use this, and you pay'], ['none', 'Nothing to get']],
        items: [
          { say: 'The addresses of 2,400 members', best: 'take', why: { take: 'A list of people who love telescopes and open every letter from you. It can be sold, and it can be used.', change: 'It could. But a list of people who love telescopes and answer letters from you is worth more as it is.', use: 'It will: to write to them in your name. But first it has to take the list away.', none: 'Every name is somebody who trusts a letter from Quieto.' } },
          { say: 'The page that says if the sky is clear tonight', best: 'none', also: { change: 'True, somebody could write “closed” on it. Think about that one, too.' }, why: { none: 'It is for everybody. The most you can lose is a little pride.', take: 'It is for everybody. Please take it.', use: 'It comes from the cache. That costs you nothing.' } },
          { say: 'The box where visitors can ask the language model something', best: 'use', why: { use: 'It is a language model that somebody else pays for. Programs look for such boxes. So: a limit, and a budget.', take: 'There is nothing in it. But each answer costs money.', change: 'Not the box. But what goes into it is worth a lesson of its own.', none: 'It is a language model that somebody else pays for. There are lists of such boxes.' } },
          { say: 'The button that opens the roof', best: 'change', why: { change: 'Rain on a mirror of two metres. Somebody could ask for money, for not pressing it.', take: 'A roof is hard to carry.', use: 'Nobody else needs your roof.', none: 'Rain on a mirror of two metres. Somebody could ask money for not doing that.' } },
          { say: 'The passwords of the members', best: 'take', why: { take: 'Not because of Quieto. Many people have one password for everything, so these are keys to other houses.', change: 'It would rather have them the way they are.', use: 'Yes, but somewhere else: at the bank and the post office of the same people.', none: 'Many people use one password for everything. So these are keys to other houses.' } },
          { say: 'Your good name as somebody who sends mail', best: 'use', why: { use: 'Mail from a domain with a good name gets through. When the stranger has used it for a week, yours does not any more.', take: 'It wants to borrow it. A letter from quieto.example lands in the inbox, a letter from nowhere does not.', change: 'It will be changed afterwards, but that is not what it wants.', none: 'Mail from a domain with a good name gets through. That is worth money.' } },
          { say: 'The key to your Cloudflare account', best: 'change', also: { take: 'Yes. And with it, everything else.', use: 'That, too. Other people’s programs, on your bill.' }, why: { change: 'With it, your address can lead anywhere. It opens every other thing on this list.', none: 'It opens every other thing on this list.' } },
        ],
      },
    },
    {
      title: 'What do you do about it?',
      text: `
Now the last question. The honest answer is often: nothing. Nobody can close everything, and whoever tries closes the doors that people need.

Three things decide. How easy is it for them? How bad would it be? And how much work is it for you? Something that is easy, bad, and done in ten minutes is for today.`,
      sort: {
        bins: [['today', 'Today'], ['month', 'This month'], ['live', 'We live with it']],
        items: [
          { say: 'An old test page with real bookings, open to everybody', best: 'today', why: { today: 'The easiest thing for them, the worst for you, and ten minutes of work.', month: 'The stranger came after a minute and a half. A month is long.', live: 'This is the easiest thing for them, the worst for you, and ten minutes of work.' } },
          { say: 'The firewall of Cloudflare only writes attacks down. It does not stop them yet.', best: 'today', also: { month: 'If you first have to look which honest visitors it would stop, take the time. But put the date into the calendar.' }, why: { today: 'One word in a file. A camera that films the burglar is not a lock.', live: 'A camera that films the burglar is not a lock.' } },
          { say: 'Members log in with a password only', best: 'month', why: { month: 'Of all logins that work, 41 in a hundred use a password that was already stolen somewhere [^seen.reuse]. Worth doing, and worth doing well.', today: 'A second step has to be built well, and explained to 2,400 people. Do not rush it.', live: 'Of all logins that work, 41 in a hundred use a password that has already been stolen somewhere.' } },
          { say: 'Nobody has ever tried to bring back a backup', best: 'month', why: { month: 'It takes an afternoon and a calm head. Without it you do not have a backup, you have a hope.', today: 'It takes an afternoon and a calm head. Soon, but not at midnight.', live: 'Then you do not have a backup. You have a hope.' } },
          { say: 'A secret service with a lot of time wants to know who looks at Saturn', best: 'live', why: { live: 'You would need people, money and years against them. The things that you do against the others will have to do.', today: 'Against them you would need people, money and years. For what?', month: 'The things you do against the others will annoy them, too. That is enough.' } },
          { say: 'Somebody makes a copy of your website, with photos and all', best: 'live', why: { live: 'What everybody may see, everybody can copy. If the copy asks for passwords, report it.', today: 'What everybody may see, everybody can copy.', month: 'You cannot prevent it. If it pretends to be you and collects passwords, report it.' } },
          { say: 'Lucía, Tomás and Inés share one login for the dashboard', best: 'today', why: { today: 'Three accounts take ten minutes and cost nothing. When something happens, you want to know who it was, and lock out one and not all.', month: 'New accounts for three people take ten minutes, and are free.', live: 'When something happens, you want to know who it was. And you want to lock out one of them, not all.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'You are not too small. A visit has become so cheap that everybody is worth one, and a new address is found within minutes. So put the lock on before you make the door. And do not try to be safe from everything. Write down what you have, who could want it and what you will do, and also what you will not do.',
    use: ['Before a new address goes online, even “only for a moment”.', 'When somebody asks: “Is this secure?” Ask back: against whom, and what for?', 'Once a year, and after every big change: read the page again.'],
    not: ['A threat model is not a document of forty pages. If nobody reads it, it protects nobody.', 'Do not use it to frighten people. It is there so that you can sleep.'],
    numbers: ['ct.custom', 'ct.alerts', 'seen.ct', 'seen.pentests'],
    real: {
      title: 'On your own site',
      say: 'Look yourself up. Search for your domain on [crt.sh](https://crt.sh), a site that reads the public lists of certificates. Most people find a name there that they had forgotten. Then write the page. This is the one from Quieto.',
      files: [['THREATS.md', '# What could happen to Quieto\n\nRead again every January, and after every big change.\n\n## What do we have?\n- Names and addresses of 2,400 members. We do not keep birthdays any more.\n- A roof that a page can open.\n- An account at Cloudflare that opens everything else.\n\n## Who could want it, and what does it cost them?\n- Programs that try everybody. About nothing. They come every day.\n- Programs that read and adapt. A few dollars. They come when it is easy.\n- Somebody who is angry with us. An evening.\n\n## How would they get it?\n- Old addresses and test versions with real data\n- A password that was stolen somewhere else\n- A letter to Lucía that sounds like Inés\n\n## What do we do?\n| What | Until when | Who |\n|---|---|---|\n| Access in front of everything that is not for visitors | done | Tomás |\n| A second step for members | March | Tomás |\n| Bring back a backup, once, for practice | February | Lucía |\n\n## What do we not do?\n- We do not protect ourselves against secret services.\n- Nobody is awake at night. When it burns, the phone of Tomás rings.']],
      after: 'In the dashboard, under SSL/TLS and Edge Certificates, you can switch on Certificate Transparency Monitoring. Then you get a mail when somebody makes a certificate for your domain.',
    },
    connects: 'The stranger is inside the page of Tomás because it had no lock. In [Every answer is a hint](#hints) it meets one, and learns how it works by listening. The doors that everybody has forgotten are in [The door nobody remembers](#doors). And the lock that fits best here is [Who are you?](#access).',
    ask: '/architect write a THREATS.md for my project, and ask me what you cannot see in the code',
  },
  recall: [
    { q: 'You make a new address, and tell nobody. How can a stranger find it within minutes?', options: ['It tries every possible name, one by one', 'Every new certificate is in a public list', 'Cloudflare shows all new sites in a list'], answer: 1, why: 'The lists are there so that nobody can secretly get a certificate for your bank. They tell everybody your new names, too.' },
    { q: 'Why did small sites have little to fear for so long?', options: ['Their programs were simpler and safer', 'Nobody knew their names and addresses', 'A break-in cost more than it brought'], answer: 2, why: 'It cost a person’s evening. A program that can read costs a few dollars, and then almost everybody is worth a visit.' },
    { q: 'What should you do first with a page that is not finished?', options: ['Make the address, with a name nobody guesses', 'Put a lock in front, then make the address', 'Make the address, and lock it when it is done'], answer: 1, why: 'Even a name that is hard to guess gets out: through a script, a letter, a list.' },
  ],
};
