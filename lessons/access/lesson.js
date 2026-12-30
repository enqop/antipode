import { count, Response } from '../kit.js';

const OFFICE = '198.51.100.20';
const dome = { name: 'the dome', ms: 25, https: false, firewall: 'closed', handle: (request) => (new URL(request.url).pathname === '/wind' ? new Response('Thank you. 14 metres per second.') : new Response('The dome is open. [Close it]')) };
const cname = (name) => ({ type: 'CNAME', name, content: 'quieto.cfargotunnel.com', proxied: true, ttl: 1 });
const zone = { records: [cname('@'), cname('dome'), cname('dome-test')], tunnel: { connected: true } };
const PAGE = 'https://dome.quieto.example/';
const staff = (name) => ({ identity: { email: `${name}@quieto.example` } });
const inside = (r, who) => r.visits.some((v) => v.who.startsWith(who) && v.status === 200);
const said = (r, who) => {
  const v = r.visits.find((x) => x.who.startsWith(who));
  return v.status === 200 ? 'is in' : v.status === 302 ? 'sees a login page' : 'stays outside';
};
const table = (r) => r.visits.map((v) => [v.who, v.status === 200 ? 'is in' : v.status === 302 ? 'sees a login page' : 'stays outside']);
const KEYS = { 'CF-Access-Client-Id': 'station.access', 'CF-Access-Client-Secret': 'a-long-secret' };
const forged = { 'cf-access-authenticated-user-email': 'ines@quieto.example' };

export default {
  id: 'access',
  steps: [
    {
      title: 'Where are you? Or who are you?',
      text: `
At \`dome.quieto.example\` there is a page with one button. It opens and closes the roof above the telescope.

For now, a rule protects it: only the address of the office gets in. That is how most companies have worked for thirty years. Inside is good, outside is bad.

It is 3:10 at night, and it begins to rain. Inés is at home and has her phone in her hand.`,
      show: null,
      guess: {
        ask: 'Who can open the page now?',
        options: ['Inés, and nobody else', 'A guest who uses the wifi of the office. Inés cannot.', 'Nobody at all'],
        right: 1,
        why: (r) => `Inés ${said(r, 'Inés')}. A guest from the workshop, who is still sitting in the kitchen with a laptop, ${said(r, 'A guest')}. The rule does not know people. It knows places. **[[Zero Trust]] means: do not ask where somebody is. Ask who they are, each time, even inside the building.**`,
      },
      views: ['answers', 'gates', 'planet'],
      scene: () => ({
        server: dome,
        zone: { ...zone, rulesets: [{ phase: 'http_request_firewall_custom', rules: [{ description: 'Only the office', expression: `http.host eq "dome.quieto.example" and ip.src ne ${OFFICE}`, action: 'block' }] }] },
        people: [{ from: 'santiago', name: 'Inés, at home', path: PAGE, browser: false }, { from: 'santiago', name: 'A guest in the kitchen', ip: OFFICE, path: PAGE, at: 600, browser: false }],
      }),
      read: table,
    },
    {
      title: 'A doorman for the page',
      text: `
[[Access]] stands in front of an address. Whoever comes has to sign in first, with a Google or GitHub account, or with a code that is sent by email. The page itself does not change by a single line. It does not even know.

In the file, an **application** says which address is protected. A **policy** says who gets in. The policy that somebody has written lets in everyone who can sign in. And everybody has an email address.`,
      files: { 'zone.tf': 'zone.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'Everybody with an address at quieto.example gets in, wherever they are. The guest and the stranger do not.',
        test: (r) => {
          for (const who of ['A guest', 'A stranger']) if (inside(r, who)) return `${who} ${who === 'A guest' ? 'in the kitchen' : 'from the internet'} can open the dome.`;
          for (const who of ['Inés', 'Tomás']) if (!inside(r, who)) return `${who} cannot get in.`;
          return true;
        },
        met: 'Inés closes the roof from her bed, and Tomás could do it from a hotel in Tokyo. The guest is still in the kitchen, in the same wifi as before. It does not help any more.',
      },
      hints: ['`include` is a list of descriptions. `{ everyone = {} }` fits everybody.', 'This one fits an address that ends with a certain domain: `{ email_domain = { domain = "quieto.example" } }`.'],
      answer: { 'zone.tf': [['{ everyone = {} }', '{ email_domain = { domain = "quieto.example" } }']] },
      because: 'Without any policy, nobody gets in at all [^access.deny]. That is a good habit for every kind of lock: closed first, and then open for the people you name.',
      views: ['answers', 'gates', 'planet'],
      scene: () => ({
        server: dome, zone,
        people: [
          { from: 'santiago', name: 'Inés, at home', path: PAGE, browser: false, ...staff('ines') },
          { from: 'santiago', name: 'A guest in the kitchen', ip: OFFICE, path: PAGE, at: 500, browser: false, identity: { email: 'guest@mail.example' } },
          { from: 'tokyo', name: 'Tomás, in a hotel', path: PAGE, at: 1000, browser: false, ...staff('tomas') },
          { from: 'warsaw', name: 'A stranger', path: PAGE, at: 1500, browser: false },
        ],
      }),
      read: table,
    },
    {
      title: 'One more line, for safety',
      text: `
Somebody wants to make it even safer. The dome should open only for people of the observatory, **and** only while they are in Chile. So they add a second line. It looks right.

You are the attacker again. Try to get in.`,
      files: { 'zone.tf': 'or.tf' },
      show: ['zone.tf'],
      break: {
        claim: 'Only people of the observatory can open the dome, and only from Chile.',
        broken: (r, k) => r.visits[0].status === 200 && k.who !== 'ines',
        because: 'Under `include`, **one** fitting line is enough [^access.or]. So this policy means: people of the observatory, **or** anybody in Chile. The new line did not close the door, it opened it for nineteen million people. What must be true in addition belongs under `require`:\n\n`include = [{ email_domain = { domain = "quieto.example" } }]`\n\n`require = [{ geo = { country_code = "CL" } }]`',
      },
      knobs: [{ id: 'who', label: 'You are', value: 'ines', options: [{ value: 'ines', label: 'Inés, in Santiago' }, { value: 'tomas', label: 'Tomás, in Tokyo' }, { value: 'stranger', label: 'a stranger, in Warsaw' }, { value: 'neighbour', label: 'a stranger, in Santiago' }] }],
      views: ['answers', 'gates'],
      scene: ({ k }) => ({
        server: dome, zone,
        people: [{ ines: { from: 'santiago', name: 'Inés, in Santiago', ...staff('ines') }, tomas: { from: 'tokyo', name: 'Tomás, in Tokyo', ...staff('tomas') }, stranger: { from: 'warsaw', name: 'A stranger in Warsaw', identity: { email: 'x@mail.example' } }, neighbour: { from: 'santiago', name: 'A stranger in Santiago', identity: { email: 'y@mail.example' } } }[k.who]].map((p) => ({ ...p, path: PAGE, browser: false })),
      }),
      read: table,
    },
    {
      title: 'A machine has no thumb',
      text: `
The weather station on the roof reports the wind to the same page. It is a small computer. It cannot open an email and type in a code.

For machines there are [[service token]]s: an id and a secret, which the machine sends with each request. In the file there is a token for the station, and a policy that includes it. Still, the station only ever gets to see the login page.`,
      files: { 'zone.tf': 'station.tf' },
      open: ['zone.tf'], show: ['zone.tf'],
      goal: {
        say: 'The weather station can report the wind, Inés gets in as before, and a machine without a token stays outside.',
        test: (r) => {
          if (inside(r, 'A machine without')) return 'A machine without a token can talk to the dome.';
          if (!inside(r, 'Inés')) return 'Inés cannot get in any more.';
          return inside(r, 'The weather') || 'The weather station is sent to the login page. It waits there politely, forever.';
        },
        met: 'Now both can do what they need, and you can take the token away from the station without disturbing anybody else.',
      },
      hints: ['Look at the `decision` of the second policy. `"allow"` means: let this person in **after they have signed in**.', 'For machines, the decision is called `"non_identity"`. In the dashboard, the same thing is called Service Auth.'],
      answer: { 'zone.tf': [['name       = "The weather station"\n  decision   = "allow"', 'name       = "The weather station"\n  decision   = "non_identity"']] },
      because: 'A secret in a small box on a roof can be stolen. So give each machine its own token, and allow it as little as possible.',
      views: ['answers', 'gates', 'journey'],
      focus: (r) => r.visits.find((v) => v.who.startsWith('The weather')).id,
      scene: () => ({
        server: dome, zone,
        people: [
          { from: 'santiago', name: 'The weather station', agent: 'station/1.0', browser: false, do: (v) => v.post('https://dome.quieto.example/wind', { wind: 14 }, { headers: KEYS, redirect: 'manual' }) },
          { from: 'santiago', name: 'Inés, at home', path: PAGE, at: 600, browser: false, ...staff('ines') },
          { from: 'singapore', name: 'A machine without a token', agent: 'curl/8', at: 1100, browser: false, do: (v) => v.post('https://dome.quieto.example/wind', { wind: 99 }, { redirect: 'manual' }) },
        ],
      }),
      read: table,
    },
    {
      title: 'The entrance that everybody forgot',
      text: `
The page of the dome is a Worker now. It greets people by name. Access writes the name into a [[header]] of the request, and the Worker reads it there.

But the same Worker still has a second address, from the first test: \`dome-test.quieto.example\`. Nobody has put a doorman there. And a header is only a line of text. Anybody can write one.`,
      files: { 'src/index.js': 'worker.js', 'wrangler.jsonc': 'wrangler.jsonc' },
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc', 'zone.tf'],
      goal: {
        say: 'The Worker opens the dome for Inés at the front door, and for nobody at the forgotten entrance. Change only the Worker.',
        test: (r) => {
          if (inside(r, 'A stranger')) return `The dome opens for a stranger. The Worker says: “${r.visits.find((v) => v.who.startsWith('A stranger') && v.status === 200).body}”`;
          if (!inside(r, 'Inés')) return `Inés cannot get in any more. The Worker says: “${r.visits.find((v) => v.who.startsWith('Inés')).body.slice(0, 80)}”`;
          return /ines/i.test(r.visits.find((v) => v.who.startsWith('Inés')).body) || 'The Worker should still greet Inés by her address.';
        },
        met: '`ctx.access` exists only if Access has really checked this request. A visitor cannot invent it. The Worker asks one question at its own door, and the forgotten entrance is harmless.',
      },
      hints: ['If Access has let the person in, there is an object `ctx.access`. If not, it is `undefined`.', 'You get the person with `const { email } = await ctx.access.getIdentity();`'],
      answer: { 'src/index.js': [["    // Access writes down who has signed in.\n    const who = request.headers.get('cf-access-authenticated-user-email');\n    if (!who) return new Response('Who are you?', { status: 403 });", "    // Only there if Access has checked this request.\n    if (!ctx.access) return new Response('Please use the front door.', { status: 403 });\n    const { email: who } = await ctx.access.getIdentity();"]] },
      because: 'You could also put Access in front of the whole Worker, with all its addresses. That is a good idea as well. A server of your own has no `ctx.access`. There, check the header `cf-access-jwt-assertion`: the signature, the name of your team, the end date, and `aud`, which says for which door it was made. Without the last one, a pass for the canteen opens the dome. **Two locks that do not know each other are the best protection against one mistake.**',
      views: ['answers', 'journey', 'logs'],
      focus: (r) => r.visits.find((v) => v.who.startsWith('A stranger')).id,
      scene: () => ({
        server: dome, zone,
        people: [
          { from: 'santiago', name: 'Inés, at home', path: PAGE, browser: false, ...staff('ines') },
          { from: 'warsaw', name: 'A stranger at the front door', at: 500, browser: false, do: (v) => v.get(PAGE, { headers: forged, redirect: 'manual' }) },
          { from: 'warsaw', name: 'A stranger at the old entrance', at: 1000, browser: false, do: (v) => v.get('https://dome-test.quieto.example/', { headers: forged }) },
        ],
      }),
      read: table,
    },
  ],
  ends: {
    keep: 'Do not trust a place. Ask everybody who they are, every time. Access does this in front of any page, without a change to the page. Under “include” one line is enough, under “require” all of them must fit. And the page itself should check that the doorman was really there.',
    use: ['Control pages, statistics and everything that only your team should see.', 'Test versions of your website.', 'Old programs that have no login of their own, or a bad one.'],
    not: ['Accounts for your customers. Access is made for a team, not for a million users of a shop.', 'As the only check for something dangerous. Let the program check as well.'],
    numbers: ['access.deny', 'access.or'],
    real: {
      title: 'On your own account',
      say: 'Protect a page that you already have. In the dashboard, open Zero Trust, then Access controls, then Applications. Choose “one-time PIN” as the way to sign in, and you do not even need Google or GitHub.',
      files: [['terminal', '# What does somebody see who has not signed in?\ncurl -sI https://dome.YOUR-DOMAIN | head -3\n# HTTP/2 302\n# location: https://YOUR-TEAM.cloudflareaccess.com/cdn-cgi/access/login/…'], ['wrangler.jsonc', '// Close the address that every Worker gets for free,\n// if you do not need it:\n"workers_dev": false,\n"preview_urls": false']],
      after: 'Then open the same page in a private window of your browser and sign in with an address that is not on the list. You should stay outside.',
    },
    connects: 'The doors are closed, the right people are in. Now the observatory gets a colleague that is not a person at all.',
    ask: '/break-it Read my Access policies in zone.tf. Who can get in who should not? And which of my Workers can be reached without Access?',
  },
  recall: [
    { q: 'A policy has two lines under `include`: your company, and the country Germany. Who gets in?', options: ['People of your company who are in Germany now', 'People of your company, and everybody in Germany', 'People of your company, except those in Germany'], answer: 1, why: 'Under `include`, one fitting line is enough. For “and”, use `require`.' },
    { q: 'What does Zero Trust mean?', options: ['Everybody is allowed in once their computer is known', 'Everybody is asked who they are, even inside the building', 'Nobody is allowed in without a computer of the company'], answer: 1, why: 'Where somebody is tells you nothing about who they are.' },
    { q: 'A Worker reads the name of the user from a header. When is that a problem?', options: ['Never. Only Cloudflare can write this header', 'When the Worker can also be reached without Access', 'When the user has signed in with a PIN'], answer: 1, why: 'Everybody can write a header. `ctx.access` cannot be invented.' },
  ],
};
