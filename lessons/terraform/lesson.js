import { num } from '../kit.js';

const S = 1000;
const MIN = 60 * S;
const CITIES = ['santiago', 'lima', 'bogota', 'saopaulo', 'mexico', 'madrid', 'london', 'berlin', 'newyork', 'seattle', 'tokyo', 'sydney', 'mumbai', 'lagos'];
const lost = (r) => r.visits.filter((v) => v.failed || v.status >= 500);
const morning = (r) => lost(r).filter((v) => v.start >= 13 * MIN); // after Bruno's apply
const SITE = [{ ip: '192.0.2.1', cert: 'valid' }];

export default {
  id: 'terraform',
  // before.tf is what Terraform has already made. It is not shown.
  files: { 'zone.tf': 'zone.tf', 'before.tf': 'zone.tf' },
  steps: [
    {
      title: 'Who has changed this?',
      text: `
On Tuesday the ticket page was broken for an hour. Somebody had changed a setting in the dashboard. Nobody knew who, or when, or what it had been before.

There is another way to keep settings: in a **file**. The program that reads it is called [[Terraform]]. You write down how things should be, and Terraform does three things: it looks at how they are now, tells you the difference, and, if you agree, makes them so. People call it [[infrastructure as code]].

Here is such a file. Each \`resource\` is one thing at Cloudflare. The first word in quotes says what it is, and the second is a name that only this file uses.

The observatory needs a new address for its photos. Add it.`,
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: '`stars.quieto.example` leads to the website, and nothing else changes.',
        test: (r) => {
          const p = r.plans[0];
          if (p.destroy) return 'Your plan takes something away. Is a block missing?';
          if (p.change) return 'Your plan changes something that is already there. Only add something.';
          if (!p.add) return 'The plan says “No changes”. Copy one of the `cloudflare_dns_record` blocks, and change its names.';
          const v = r.visits.find((x) => x.host === 'stars.quieto.example');
          return v.status === 200 || (v.failed ? 'There is still no address `stars.quieto.example`.' : `\`stars.quieto.example\` answers with ${v.status}.`);
        },
        met: 'A plus sign, and “1 to add”. You have seen it before it happened. In the file, everybody can see it afterwards too, with the name of the person who wrote it.',
      },
      hints: ['Copy the whole block of `tickets`. Two blocks may not have the same name, so change the second word in quotes as well.', 'It needs `name = "stars.quieto.example"`. The rest can stay as it is.'],
      answer: { 'zone.tf': [['resource "cloudflare_zone_setting" "ssl"', 'resource "cloudflare_dns_record" "stars" {\n  zone_id = var.zone_id\n  name    = "stars.quieto.example"\n  type    = "A"\n  content = "192.0.2.1"\n  proxied = true\n  ttl     = 1\n}\n\nresource "cloudflare_zone_setting" "ssl"']] },
      views: ['plan', 'answers'],
      scene: ({ files }) => ({
        terraform: files['before.tf'], server: SITE,
        people: [{ from: 'santiago', name: 'Ana', host: 'www', at: 3 * S }, { from: 'lisbon', name: 'Rui', host: 'tickets', at: 3.5 * S }, { from: 'tokyo', name: 'Kenji', host: 'stars', at: 4 * S }].map(({ host, ...p }) => ({ ...p, path: `https://${host}.quieto.example/`, browser: false })),
        during: [{ at: 0, do: (w) => w.apply(files['zone.tf']) }],
      }),
      read: (r) => { const p = r.plans[0]; return [['To add', num(p.add)], ['To change', num(p.change)], ['To destroy', num(p.destroy)]]; },
    },
    {
      title: 'Only a new name',
      text: `
Lucía tidies up the file. The block \`"tickets"\` is now called \`"booking"\`, because everybody says so. The address \`tickets.quieto.example\` stays exactly as it is. Nothing changes for the visitors.

Terraform keeps a list of what it has made, the [[state]]. In this list, things have the names from the file.`,
      knobs: [{ id: 'how', label: 'What the file says', value: 'zone', options: [{ value: 'zone', label: 'as before' }, { value: 'renamed', label: 'with the new name' }, { value: 'moved', label: 'with the new name, and a `moved` block' }] }],
      files: { 'zone.tf': 'zone.tf', 'renamed.tf': 'renamed.tf', 'moved.tf': 'moved.tf' }, show: null,
      break: {
        claim: 'A new name inside the file changes nothing for the visitors.',
        broken: (r) => lost(r).length > 0,
        because: 'Terraform finds no `tickets` in the file any more, so it destroys it. It finds a `booking` that it has never made, so it makes one. Both at the same time. Cloudflare refuses the new one, because the same record is still there, and a moment later the old one is gone. Lucía sees the error and runs it again after a minute. But whoever has asked in between has heard “there is no such name”, and their resolver remembers that for up to half an hour [^dns.negative]. With a `moved` block, Terraform knows that it is the same thing. **The plan had said it: 1 to add, 1 to destroy.**',
      },
      views: ['plan', 'answers'],
      scene: ({ k, files }) => ({
        terraform: files['before.tf'], server: SITE, zone: { warm: true },
        people: (dice) => CITIES.flatMap((from) => Array.from({ length: 14 }, () => ({ from, at: dice() * 40 * MIN, path: 'https://tickets.quieto.example/', browser: false }))),
        during: [{ at: 10 * MIN, do: async (w) => {
          const text = files[{ zone: 'zone.tf', renamed: 'renamed.tf', moved: 'moved.tf' }[k.how]];
          const failed = await w.apply(text);
          if (!failed.length) return;
          await w.sleep(60 * S);
          await w.apply(text);
        } }],
      }),
      read: (r) => [['Visitors', num(r.visits.length)], ['“This site can’t be reached”', num(lost(r).length)]],
    },
    {
      title: 'The repair in the night',
      text: `
Wednesday, 02:40. The server on the mountain is down. Inés is awake, opens the dashboard on her phone, and points \`www\` to the spare server in Santiago. The site is back after four minutes. She goes to sleep, and tells nobody.

Thursday, 09:15. Bruno has added the address for the photos to the file. He has never heard of the night. He runs \`terraform apply\`.`,
      files: { 'zone.tf': 'friday.tf' }, show: ['zone.tf'],
      guess: {
        ask: 'What happens to Inés’s repair?',
        options: ['Terraform leaves it alone, because Bruno has not changed that block', 'Terraform puts the old address back, and the site is down again', 'Terraform stops, because somebody else has changed something'],
        right: 1,
        why: (r) => `Terraform does not ask who changed what. It makes the world look like the file, and the file still names the server on the mountain [^terraform.drift]. After Bruno’s apply, ${morning(r).length} visitors saw an error. When the world and the file are no longer the same, people call it [[drift]].`,
      },
      views: ['answers', 'plan'],
      scene: ({ files }) => night(files['zone.tf'], files['before.tf']),
      read: (r) => { const p = r.plans[0]; return [['Bruno expected', '1 to add'], ['The plan said', `${p.add} to add, ${p.change} to change`]]; },
    },
    {
      title: 'Write it down',
      text: `
The spare server has the address \`203.0.113.20\`. The one on the mountain will need another week.

Now it is your turn. Bruno still wants his new address. Change the file so that his apply does what he wants, and only that.`,
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'The plan has one thing to add and nothing to change, and after it nobody sees an error.',
        test: (r) => {
          const p = r.plans[0];
          if (p.change) return `The plan still changes something: ${p.actions.filter((a) => a.do === 'change').map((a) => `\`${a.address.split('.')[1]}\``).join(', ')}. Look at what is on the left and on the right of the arrow.`;
          if (p.add !== 1 || p.destroy) return 'The plan should add one thing, and take nothing away.';
          return !morning(r).length || 'Somebody still sees an error.';
        },
        met: 'What was done by hand is in the file now, and the plan is short again. Many teams run a plan every night. If it says anything other than “No changes”, they ask who has been awake.',
      },
      hints: ['The plan shows `content = "203.0.113.20" -> "192.0.2.1"`. On the left is what is really there.', 'In the block `www`, write `content = "203.0.113.20"`.'],
      answer: { 'zone.tf': [['name    = "www.quieto.example"\n  type    = "A"\n  content = "192.0.2.1"', 'name    = "www.quieto.example"\n  type    = "A"\n  content = "203.0.113.20"']] },
      because: 'At night, use the dashboard. Nobody writes a file while the site is down. **But the repair is only finished when it is in the file.** Otherwise it will be undone by the next person who does everything right.',
      views: ['plan', 'answers'],
      scene: ({ files }) => night(files['zone.tf'], files['before.tf']),
      read: (r) => { const p = r.plans[0]; return [['To add', num(p.add)], ['To change', num(p.change)], ['Errors after it', num(morning(r).length)]]; },
    },
    {
      title: 'Which line do you stop at?',
      text: `
Here is a plan from a colleague. The message says: “Some tidying up, and the photos move to Europe, because most of our visitors are there now.”

Read \`plan.txt\` from the top to the bottom. The bucket \`photos\` holds 11 years of pictures.`,
      files: { 'plan.txt': 'plan.txt' }, show: ['plan.txt'], locked: true,
      choose: {
        ask: 'You are asked to approve it. At which part do you say stop?',
        options: [
          { say: 'The new record “archive”', why: 'Something new hurts nobody. In the worst case, it leads nowhere.' },
          { say: 'The oldest allowed version of TLS goes from 1.0 to 1.2', why: 'A good question to ask, because very old devices can no longer connect. But it can be put back in a second, and no data is lost.' },
          { say: 'The bucket “photos” must be replaced', good: true, why: '**-/+ means: destroy it, and make a new, empty one.** A bucket cannot move, so Terraform would take the old one away. Cloudflare refuses to delete a bucket that still has files, and you should not depend on that. Make a second bucket, copy the photos, change the Worker, and delete the old one a month later. In the block of the bucket, `lifecycle { prevent_destroy = true }` makes Terraform refuse such a plan.' },
          { say: 'The old blog is destroyed', why: 'Worth a look at whether somebody still visits it. But a DNS record is one line. You can write it again.' },
        ],
      },
    },
    {
      title: 'What belongs in which place?',
      text: 'Not everything belongs in Terraform. Ask two questions. Does it change every day? And would I want to know who changed it?',
      show: null,
      sort: {
        bins: [['tf', 'Terraform'], ['wrangler', 'Wrangler'], ['dash', 'The dashboard']],
        items: [
          { say: 'DNS records and the TLS mode', best: 'tf', why: { tf: 'They change rarely, and a mistake hurts everybody. You want to know who changed what, and why.', wrangler: 'Wrangler looks after one Worker. DNS belongs to the whole domain, and to the mail as well.', dash: 'It works. But in a year, nobody will know why this record is there.' } },
          { say: 'The code of the Worker', best: 'wrangler', also: { tf: 'Terraform can upload Workers too. Then every small change of the code needs a plan, and there is no 10% first.' }, why: { wrangler: 'It changes every day, and Wrangler knows versions, percentages and the way back.', dash: 'The editor in the dashboard is nice for a first try. After that, code belongs in Git.' } },
          { say: 'The firewall rules', best: 'tf', why: { tf: 'In a file, somebody can ask before it happens: why do we block this country?', wrangler: 'The firewall stands in front of the Worker, and does not belong to it.', dash: 'During an attack, yes. But then write it into the file on the next day.' } },
          { say: 'Looking at what happens right now', best: 'dash', also: { wrangler: '`npx wrangler tail` shows the requests of a Worker live in your terminal.' }, why: { dash: 'Graphs are for looking. Nothing changes, so nothing has to be written down.', tf: 'Terraform knows how things should be. It does not know how they are doing.' } },
          { say: 'A new column in the database', best: 'wrangler', why: { wrangler: 'With `wrangler d1 migrations`. They live next to the code that needs them, and each one runs once.', tf: 'Terraform makes the database. What is inside is not its business.', dash: 'Then the test database and the real one are different, and nobody knows it.' } },
          { say: 'A repair at three in the morning', best: 'dash', why: { dash: 'The fastest way is the right one. Write it into the file on the next day.', tf: 'If it is just as fast for you, good. Most people type badly at three in the morning.', wrangler: 'If the last version of the Worker is to blame: yes, `wrangler rollback`. For everything else, no.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'Write your settings into a file, and let Terraform show you the difference before it changes anything. Read every plan. Plus is harmless, ~ deserves a question, and minus deserves a coffee. A repair in the dashboard is finished when it is in the file.',
    use: ['DNS, TLS, firewall, Access, tunnels, buckets and databases.', 'Two or more people, or two or more domains.', 'Everything of which you want to know later why it is like this.'],
    not: ['A small private site with three settings. The dashboard is fine.', 'Worker code. Wrangler does that better.', 'Passwords and keys in the file. And keep the state private too, because it can contain them.'],
    numbers: ['dns.negative', 'terraform.drift', 'terraform.settings'],
    real: {
      title: 'On your own domain',
      say: 'You need Terraform, a domain at Cloudflare, and an API token that may edit its DNS. Begin with a record that does not matter.',
      files: [
        ['main.tf', 'terraform {\n  required_providers {\n    cloudflare = {\n      source  = "cloudflare/cloudflare"\n      version = "~> 5"\n    }\n  }\n}\n\n# It reads the token from the variable CLOUDFLARE_API_TOKEN.\nprovider "cloudflare" {}\n\nvariable "zone_id" {}\n\nresource "cloudflare_dns_record" "hello" {\n  zone_id = var.zone_id\n  name    = "hello.example.com"\n  type    = "TXT"\n  content = "\\"written by terraform\\""\n  ttl     = 300\n}'],
        ['terminal', 'export CLOUDFLARE_API_TOKEN=…\n\nterraform init\nterraform plan -out tfplan     # look, and change nothing\nterraform apply tfplan         # do exactly what you have looked at\n\n# What you already have, as a file:\ncf-terraforming generate --zone $ZONE_ID --resource-type cloudflare_dns_record'],
      ],
      after: 'Now change the record in the dashboard and run `terraform plan` again. It will tell you what you did.',
    },
    connects: 'You know what you have changed. The next question is harder: something is slow, and nobody has changed anything.',
    ask: 'claude "/ship Read this terraform plan and tell me which lines I should not approve without a question: $(terraform show -no-color tfplan)"',
  },
  recall: [
    { q: 'A plan says “1 to add, 1 to destroy”, and you have only renamed a block. What is missing?', options: ['A backup', 'A `moved` block', 'A second provider'], answer: 1, why: 'It tells Terraform that the old and the new name mean the same thing.' },
    { q: 'You repaired something in the dashboard last night. When is the repair finished?', options: ['When the site is back', 'When it is in the file too', 'After 24 hours'], answer: 1, why: 'The next apply makes the world look like the file, and would undo it.' },
  ],
};

/** Inés repairs in the night, and Bruno applies his file in the morning. The hours between them are short here. */
function night(file, before) {
  return {
    terraform: before,
    server: [{ name: 'the mountain', ip: '192.0.2.1', cert: 'valid' }, { name: 'the spare server', ip: '203.0.113.20', cert: 'valid', at: 'santiago' }],
    zone: { warm: true },
    people: (dice) => CITIES.slice(0, 8).flatMap((from) => Array.from({ length: 12 }, () => ({ from, at: dice() * 20 * MIN, path: 'https://www.quieto.example/', browser: false }))),
    during: [
      { at: 3 * MIN, do: (w) => { w.servers[0].up = false; w.say('The mountain goes dark'); } },
      { at: 7 * MIN, do: (w) => w.click('cloudflare_dns_record.www', { content: '203.0.113.20' }) },
      { at: 13 * MIN, do: (w) => w.apply(file) },
    ],
  };
}
