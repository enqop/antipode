// A night, written down in plain sentences: who comes, when, and what goes wrong.
//
//   the server needs 40 ms and sends 50 megabits a second
//   Ana from Santiago opens /
//   at 2s, Kenji from Tokyo opens /photos/carina.jpg and /about
//   10s to 20s, 200 people from Europe open / or /photos/carina.jpg
//   at 12s, Rui from Lisbon posts {"seat": 7} to /book
//   every 1s for 30s, a robot from Warsaw opens /wp-login.php
//   at 15s, the server goes dark
//
// The playground, the command line and the mentor all read it. Every sentence that
// this file understands is in SENTENCES, with an example.

import { cities, place } from './geo.js';
import { ConfigError } from './config.js';
import { file, Response } from './http.js';

const FILE = 'night.txt';
const UNITS = { ms: 1, s: 1000, sec: 1000, second: 1000, seconds: 1000, m: 60_000, min: 60_000, minute: 60_000, minutes: 60_000, h: 3_600_000, hour: 3_600_000, hours: 3_600_000 };
const DUR = String.raw`\d+(?:\.\d+)?\s*(?:ms|seconds?|sec|s|minutes?|min|m|hours?|h)\b`;
const dur = (t) => { const m = /^([\d.]+)\s*([a-z]+)$/i.exec(t.trim()); return Number(m[1]) * UNITS[m[2].toLowerCase()]; };
const SIZES = { b: 1, kb: 1e3, mb: 1e6, gb: 1e9 };
const MANY = { thousand: 1e3, million: 1e6, billion: 1e9 };
const PARTS = {
  europe: 'PT ES GB FR DE PL SE TR', africa: 'EG NG KE ZA', asia: 'AE IN TH SG ID HK KR JP', australia: 'AU NZ', oceania: 'AU NZ',
  america: 'US CA MX CO PE BR AR CL', 'north america': 'US CA MX', 'south america': 'CO PE BR AR CL',
};
const REGIONS = { 'western north america': 'wnam', 'eastern north america': 'enam', 'western europe': 'weur', 'eastern europe': 'eeur', 'asia-pacific': 'apac', 'asia pacific': 'apac', oceania: 'oc' };
const SERVICES = { d1: ['d1', 'D1'], database: ['d1', 'D1'], kv: ['kv', 'KV'], r2: ['r2', 'R2'], queue: ['queue', 'Queues'], queues: ['queue', 'Queues'], object: ['do', 'Durable Objects'], objects: ['do', 'Durable Objects'], vectorize: ['vector', 'Vectorize'], model: ['ai', 'The model'], email: ['email', 'The email service'], 'email service': ['email', 'The email service'] };
const MOST = 5000;

/** What can be said. The first is an example, the second what it does. */
export const SENTENCES = [
  ['Ana from Santiago opens /', 'One person. The same name is the same browser, with its cookies and its cache.'],
  ['at 2s, Ana opens /about and /photos/moon.jpg', 'At a certain moment, several things at once.'],
  ['10s to 20s, 200 people from Europe open / or /about', 'Many, spread over a time. Each chooses one of the addresses.'],
  ['at 5s, 40 people from everywhere open /star/{1-50}', 'A number between 1 and 50 for each. {n} counts them.'],
  ['at 3s, Rui from Lisbon posts {"seat": 7} to /book', 'Send something. Also: posts to /book, puts … to /book, deletes /book.'],
  ['every 1s for 30s, a robot from Warsaw opens /wp-login.php', 'Again and again, and it is always the same robot. Robots keep nothing and solve no puzzles.'],
  ['the server needs 200 ms', 'How long your own server works on an answer.'],
  ['the server sends 50 megabits a second', 'The cable that leads away from it.'],
  ['the server stands in Berlin', 'It is on a mountain in Chile if you say nothing.'],
  ['there is no server', 'Everything runs on Cloudflare.'],
  ['at 15s, the server goes dark', 'It does not answer any more. Also: stops, comes back, needs 5 s.'],
  ['at 20s, everything is purged', 'All caches forget. Also: /photos/moon.jpg is purged.'],
  ['at 10s, the tunnel breaks', 'Also: the tunnel comes back. There is a tunnel as soon as you mention it.'],
  ['at 10s, D1 breaks', 'Also: KV, R2, the queues, the objects, the model, the email service. And later: D1 comes back.'],
  ['there is a service at weather.example that needs 300 ms and answers {"rain": false}', 'Another company, for your Worker to call with fetch().'],
  ['at 8s, weather.example goes dark', 'It never answers again. Also: breaks (it answers with 500), comes back, needs 5 s.'],
  ['the database stands in Western Europe', 'Where D1 has its original. The choices are those of Cloudflare: Western or Eastern North America, Western or Eastern Europe, Asia-Pacific, Oceania.'],
  ['the bucket photos has moon.jpg (4 MB)', 'Something that is already in R2.'],
  ['the namespace settings has theme = dark', 'Something that is already in KV.'],
  ['the plan is free', 'With the limits of the free plan.'],
  ['a month has 2 million visits', 'For the bill.'],
];

export function night(text) {
  const scene = { server: {}, zone: {}, resources: {}, people: [], during: [] };
  const named = new Map();
  let n = 0;
  let last = 0;

  text.split('\n').forEach((raw, i) => {
    const line = raw.replace(/(^|\s)#.*$/, '').trim().replace(/\.$/, '');
    if (!line) return;
    const wrong = (say) => { throw new ConfigError(say, FILE, i + 1); };
    let rest = line;
    const take = (re) => { const m = new RegExp(`^(?:${re})`, 'i').exec(rest); if (m) rest = rest.slice(m[0].length); return m; };

    // When?
    let at = null;
    let end = null;
    let every = null;
    let m;
    if ((m = take(String.raw`at (${DUR}),?\s+`))) at = dur(m[1]);
    else if ((m = take(String.raw`(?:from |between )?(${DUR})\s*(?:to|until|and|-|–)\s*(${DUR}),?\s+`))) ([at, end] = [dur(m[1]), dur(m[2])]);
    if ((m = take(String.raw`every (${DUR}) for (${DUR}),?\s+`))) every = { step: dur(m[1]), until: (at ?? 0) + dur(m[2]) };
    if (end != null && end <= at) wrong('The second time has to be later than the first.');
    if (every && every.step <= 0) wrong('“every 0s” would never end.');
    last = Math.max(last, end ?? every?.until ?? at ?? 0);
    const then = (fn) => {
      if (at == null) scene.during.unshift({ at: 0, do: fn });
      else scene.during.push({ at, do: fn });
    };
    const town = (name) => {
      try {
        return place(name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).id;
      } catch {
        return wrong(`I do not know a place called “${name.trim()}”. I know these: ${cities.map((c) => c.name).join(', ')}.`);
      }
    };

    // The world.
    if ((m = take(String.raw`(?:the )?server\s+`))) {
      if (scene.server === null) wrong('You said that there is no server.');
      for (;;) {
        if ((m = take(String.raw`(?:now )?needs (${DUR})`))) {
          const ms = dur(m[1]);
          if (at == null) scene.server.ms = ms;
          else then((w) => { w.server.ms = ms; w.say(`The server needs ${m[1]}`); });
        } else if ((m = take(String.raw`sends (\d+) mega ?bits?(?: (?:a|per) second)?`))) scene.server.uplink = Number(m[1]);
        else if ((m = take(String.raw`(?:does|handles) (\d+) things? at once`))) scene.server.hands = Number(m[1]);
        else if ((m = take(String.raw`stands in ([\p{L} ]+?)(?=$| and )`.replace('\\p{L}', 'A-Za-zÀ-ÿ')))) scene.server.at = town(m[1]);
        else if (take(String.raw`(?:goes dark|goes silent|is gone)`)) then((w) => { w.server.dark = true; w.say('The server goes dark'); });
        else if (take(String.raw`(?:stops|crashes|is switched off)`)) then((w) => { w.server.up = false; w.say('The server stops'); });
        else if (take(String.raw`(?:comes back|is back|starts)`)) then((w) => { Object.assign(w.server, { up: true, dark: false }); w.say('The server is back'); });
        else wrong(`I do not understand what the server should do: “${rest}”. It can need 200 ms, send 50 megabits a second, stand in Berlin, go dark, stop, or come back.`);
        if (!take(String.raw`,? and (?:it )?`)) break;
      }
      return void (rest && wrong(`I do not understand the end: “${rest}”.`));
    }
    if (take('there is no server$')) return void (scene.server = null);
    if ((m = take('(?:the )?plan is (free|paid)$'))) return void (scene.plan = m[1].toLowerCase());
    if ((m = take(String.raw`(?:a|in a) month(?: has|,)? ([\d.,]+)\s*(thousand|million|billion)? (?:visits|requests)$`))) return void (scene.month = { visits: Number(m[1].replace(/,/g, '')) * (MANY[m[2]?.toLowerCase()] ?? 1) });
    if ((m = take(String.raw`(everything|\/\S*) is (?:purged|forgotten)$`))) return void then((w) => w.purge(m[1] === 'everything' ? { everything: true } : { files: [`https://${w.zone.name}${m[1]}`] }));
    if ((m = take('(?:the )?tunnel (breaks|comes back|is there)$'))) {
      scene.zone.tunnel ??= { connected: true };
      scene.zone.records ??= [{ type: 'CNAME', name: '@', content: 'quieto.cfargotunnel.com', proxied: true, ttl: 1 }];
      return void (/there/.test(m[1]) || then((w) => w.tunnel(m[1] !== 'breaks')));
    }
    if ((m = take(`(?:the )?(${Object.keys(SERVICES).join('|')}) (breaks?|comes? back)$`))) {
      const [id, say] = SERVICES[m[1].toLowerCase()];
      const out = /break/i.test(m[2]);
      return void then((w) => { w.planet.broken = { ...w.planet.broken, [id]: out }; w.say(out ? `${say}: no answer any more` : `${say}: back again`); });
    }
    if ((m = take(String.raw`the database (?:stands|is) in ([a-z -]+)$`))) return void (scene.database = REGIONS[m[1].toLowerCase()] ?? wrong(`D1 can stand in ${Object.keys(REGIONS).filter((r) => r !== 'asia pacific').map((r) => r.replace(/\b[a-z]/g, (c) => c.toUpperCase())).join(', ')}.`));
    if ((m = take(String.raw`there is a service at ([\w.-]+)(?: in ([A-Za-zÀ-ÿ ]+?))? that needs (${DUR})(?: and answers (.+))?$`))) {
      // It lives in this object, so that something can happen to it later in the night.
      const s = { at: m[2] ? town(m[2]) : 'IAD', needs: dur(m[3]), says: m[4] ?? 'ok', state: 'fine' };
      s.ms = () => (s.state === 'dark' ? 19_000 : s.needs);
      s.handle = () => (s.state === 'dark' ? new Response('error code: 522', { status: 522 }) : s.state === 'broken' ? new Response('Internal Server Error', { status: 500 })
        : new Response(s.says, { headers: { 'content-type': /^\s*[[{]/.test(s.says) ? 'application/json' : 'text/plain' } }));
      return void ((scene.resources.internet ??= {})[m[1]] = s);
    }
    if ((m = take(String.raw`(?:the service at )?([\w-]+(?:\.[\w-]+)+) (goes dark|breaks|comes back|needs (${DUR}))$`))) {
      const [, host, what, needs] = m;
      const s = scene.resources.internet?.[host] ?? wrong(`I do not know ${host} yet. Say first: there is a service at ${host} that needs 300 ms.`);
      return void then((w) => {
        if (needs) s.needs = dur(needs);
        else s.state = { 'goes dark': 'dark', breaks: 'broken', 'comes back': 'fine' }[what.toLowerCase()];
        w.say(`${host} ${what}`);
      });
    }
    if ((m = take(String.raw`the bucket ([\w-]+) has (\S+)(?: \(([\d.]+) ?(b|kb|mb|gb)\))?$`))) return void ((((scene.resources.r2 ??= {})[m[1]] ??= { files: {} }).files[m[2]] = file(Number(m[3] ?? 100) * SIZES[(m[4] ?? 'kb').toLowerCase()], m[2])));
    if ((m = take(String.raw`the namespace ([\w-]+) has (\S+) = (.+)$`))) return void (((scene.resources.kv ??= {})[m[1]] ??= {})[m[2]] = m[3]);

    // Somebody.
    let count = 1;
    let robot = false;
    let name = null;
    if ((m = take(String.raw`([\d,.]+|a|an|one) (people|persons?|visitors?|robots?|programs?)\b\s*`))) {
      count = /\d/.test(m[1]) ? Number(m[1].replace(/[,.]/g, '')) : 1;
      robot = /robot|program/i.test(m[2]);
    } else if ((m = take(String.raw`([A-ZÀ-Þ][\wÀ-ÿ’'-]*)\s+`)) && /^[A-ZÀ-Þ]/.test(m[1])) name = m[1];
    else return wrong(`I do not understand this: “${line}”. A line says who does what, such as “at 2s, Ana from Lisbon opens /”.`);

    let places = null;
    if ((m = take(String.raw`from ([A-Za-zÀ-ÿ, ]+?)\s+(?=(?:opens?|posts?|puts?|deletes?|patch(?:es)?)\b)`))) {
      places = m[1].split(/,\s*|\s+and\s+/).filter(Boolean).flatMap((p) => {
        const low = p.trim().toLowerCase();
        if (low === 'everywhere') return cities.map((c) => c.id);
        return PARTS[low] ? cities.filter((c) => PARTS[low].split(' ').includes(c.country)).map((c) => c.id) : [town(p)];
      });
    }
    if (!(m = take(String.raw`(open|post|put|delete|patch)(?:s|es)?\s+`))) return wrong(`I do not understand what ${name ?? 'they'} should do: “${rest}”. People can open, post, put, patch and delete.`);
    const method = { open: 'GET' }[m[1].toLowerCase()] ?? m[1].toUpperCase();
    let body;
    if (method !== 'GET' && (m = /^(?:(.*\S)\s+)?to\s+(?=\/|https?:)/i.exec(rest))) {
      body = m[1];
      rest = rest.slice(m[0].length);
    }
    const choice = /\s+or\s+/i.test(rest);
    const paths = rest.split(/\s+(?:or|and)\s+/i).map((p) => p.trim().replace(/,$/, ''));
    for (const p of paths) if (!/^(\/\S*|https?:\/\/\S+)$/.test(p)) wrong(`“${p}” is not an address. It should begin with a slash, such as /about.`);

    const times = [];
    if (every) for (let t = at ?? 0; t < every.until; t += every.step) times.push(t);
    else times.push(at ?? 0);
    if ((n += times.length * count) > MOST) wrong(`That makes ${n.toLocaleString('en')} visits together, and more than ${MOST.toLocaleString('en')} are too many for a browser. The bill can be calculated for more: “a month has 10 million visits”.`);

    // “Every second, a robot …” is the same robot each time.
    if (every && count === 1 && !name) named.set((name = `one of line ${i + 1}`), { name: null, from: places?.[0] ?? null, bot: robot || undefined, acts: [] });
    let k = 0;
    for (const t of times) for (let c = 0; c < count; c++) {
      k++;
      const number = k;
      const fill = (dice, s) => s.replace(/\{n\}/g, String(number)).replace(/\{(\d+)-(\d+)\}/g, (_, a, b) => String(Number(a) + Math.floor(dice() * (Number(b) - Number(a) + 1))));
      const act = (dice) => {
        const list = (choice ? [paths[Math.floor(dice() * paths.length)]] : paths).map((p) => fill(dice, p));
        const say = body && fill(dice, body);
        return (v) => Promise.all(list.map((p) => v.fetch(p, method === 'GET' ? {} : { method, body: say, headers: say && /^\s*[[{]/.test(say) ? { 'content-type': 'application/json' } : {} })));
      };
      if (name) {
        if (!named.has(name)) named.set(name, { name, from: null, acts: [] });
        const one = named.get(name);
        if (places) one.from = places[0];
        one.acts.push({ t, act });
      } else scene.people.push((dice) => ({ at: t + (end ? dice() * (end - t) : count > 1 ? dice() * 400 : 0), from: (places ?? cities.map((x) => x.id))[Math.floor(dice() * (places?.length ?? cities.length))], bot: robot || undefined, browser: !robot && undefined, do: act(dice) }));
    }
  });

  const crowd = scene.people;
  scene.people = (dice) => [
    ...[...named.values()].map((one) => {
      const acts = one.acts.map((a) => ({ t: a.t, go: a.act(dice) })).sort((a, b) => a.t - b.t);
      return { name: one.name ?? undefined, bot: one.bot, from: one.from ?? 'lisbon', at: acts[0].t, do: (v) => Promise.all(acts.map(async (a) => { await v.sleep(a.t - acts[0].t); await a.go(v); })) };
    }),
    ...crowd.map((f) => f(dice)),
  ];
  scene.visits = n;
  scene.last = last;
  return scene;
}
